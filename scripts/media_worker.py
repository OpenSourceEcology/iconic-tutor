"""Private photo worker for the hosted workshop. The workshop decides who may see what.

Listens on loopback, requires a shared token, and opens the index read-only. See docs/media.md.
"""
import argparse
from contextlib import closing
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import sqlite3
import threading

from media_index import Clip, search
from media_server import review

PAGE = 48


def open_index(store):
    db = sqlite3.connect((Path(store)/'clip-b32.sqlite').resolve().as_uri()+'?mode=ro',uri=True)
    db.row_factory = sqlite3.Row
    return db


class Locked:
    """The search model handles one request at a time."""
    def __init__(self,clip):
        self.clip, self.lock = clip, threading.Lock()

    def encode(self,value):
        with self.lock:
            return self.clip.encode(value)


def allowed(db,key,collections):
    marks = ','.join('?'*len(collections))
    return db.execute(f'SELECT 1 FROM sources WHERE id=? AND collection IN ({marks})',(key,*collections)).fetchone()


class Worker(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass  # Search text and frame ids stay out of the journal.

    def reply(self,code,data,mime='application/json'):
        if not isinstance(data,bytes):
            data = json.dumps(data).encode()
        self.send_response(code)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        given = self.headers.get('Authorization','').encode()
        if not hmac.compare_digest(given,b'Bearer '+self.server.token.encode()):
            return self.reply(403,{'error':'Forbidden'})
        try:
            size = int(self.headers.get('Content-Length','0'))
            if not 0<size<=8192:
                raise ValueError('Invalid request size')
            body = json.loads(self.rfile.read(size))
            collections = body['collections']
            if not isinstance(collections,list) or not collections or not all(isinstance(c,str) for c in collections):
                raise ValueError('No collection')
            with closing(open_index(self.server.store)) as db:
                return self.answer(db,collections,body)
        except (KeyError,TypeError,ValueError,AttributeError,IndexError) as e:
            # A model reply that is not JSON also lands here. Its text is not useful to a reviewer.
            text = 'The model returned unreadable notes. Try again or use fewer photos.' if isinstance(e,json.JSONDecodeError) else str(e)
            return self.reply(422,{'error':text[:200]})
        except (OSError,sqlite3.Error):
            return self.reply(503,{'error':'Photo search or the vision model is unavailable. Try again shortly.'})

    def answer(self,db,collections,body):
        if self.path=='/search':
            page = body.get('page',0)
            page = page if isinstance(page,int) and 0<=page<10**6 else 0
            result = search(db,self.server.clip,str(body.get('q',''))[:250],PAGE,str(body.get('folder',''))[:250],
                            page*PAGE,collections=collections)
            result.update(model=os.getenv('STUDIO_LLM_MODEL'),effort=os.getenv('OSE_REASONING_EFFORT','model default'))
            return self.reply(200,result)
        if self.path=='/frame':
            row = allowed(db,body['id'],collections) and db.execute(
                'SELECT preview FROM frames WHERE id=?',(body['id'],)).fetchone()
            return self.reply(200,row[0],'image/jpeg') if row else self.reply(404,{'error':'Unknown frame'})
        if self.path=='/review':
            ids = body['ids']
            if not isinstance(ids,list) or not all(isinstance(i,str) and allowed(db,i,collections) for i in ids[:5]):
                raise ValueError('Unknown frame')
            if not self.server.reviews.acquire(blocking=False):
                return self.reply(429,{'error':'Another review is running. Retry in a moment.'})
            try:
                return self.reply(200,review(db,str(body['module']),ids,self.server.model))
            finally:
                self.server.reviews.release()
        return self.reply(404,{'error':'Unknown route'})


def make_server(store,clip,token,port,model=None):
    from media_server import infer
    if len(token)<32:
        raise SystemExit('Set OSE_MEDIA_TOKEN to at least 32 characters.')
    server = ThreadingHTTPServer(('127.0.0.1',port),Worker)
    server.store, server.clip, server.token, server.model = store, Locked(clip), token, model or infer
    server.reviews = threading.BoundedSemaphore(2)
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store',type=Path,required=True)
    parser.add_argument('--port',type=int,default=8779)
    args = parser.parse_args()
    server = make_server(args.store,Clip(),os.getenv('OSE_MEDIA_TOKEN',''),args.port)
    print(f'Photo worker ready on 127.0.0.1:{args.port}',flush=True)
    server.serve_forever()


if __name__=='__main__':
    main()
