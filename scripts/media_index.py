"""Local visual search for a read-only OSE collection. See docs/media.md."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import sqlite3

MODEL = 'openai/clip-vit-base-patch32'
FORMATS = {'.jpg','.jpeg','.png','.webp','.heic','.heif','.tiff','.tif'}
VIDEO = {'.mp4','.mov','.m4v','.webm','.mkv'}
WEB = Path(__file__).resolve().parents[1] / 'web'


def connect(folder):
    folder.mkdir(exist_ok=True, parents=True)
    db = sqlite3.connect(folder / 'clip-b32.sqlite')
    db.row_factory = sqlite3.Row
    db.executescript('''
        CREATE TABLE IF NOT EXISTS frames (
          id TEXT PRIMARY KEY, preview BLOB NOT NULL, vector BLOB NOT NULL);
        CREATE TABLE IF NOT EXISTS sources (
          collection TEXT, path TEXT, stamp TEXT, id TEXT, metadata TEXT,
          PRIMARY KEY(collection,path));
    ''')
    return db


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def preview(path):
    from PIL import Image, ImageOps
    if path.suffix.lower() in VIDEO:
        import imageio_ffmpeg
        frames = imageio_ffmpeg.read_frames(str(path), pix_fmt='rgb24')
        try:
            size = next(frames)['size']
            image = Image.frombytes('RGB', size, next(frames))
        finally:
            frames.close()
    else:
        if path.suffix.lower() in {'.heic','.heif'}:
            from pillow_heif import register_heif_opener
            register_heif_opener()
        with Image.open(path) as im:
            im.thumbnail((1280,1280))
            image = ImageOps.exif_transpose(im).convert('RGB')
    image.thumbnail((1280,1280))
    out = io.BytesIO()
    image.save(out, 'JPEG', quality=90)
    return out.getvalue()


class Clip:
    def __init__(self):
        import torch
        from transformers import CLIPModel, CLIPProcessor
        self.processor = CLIPProcessor.from_pretrained(MODEL, use_fast=False)
        self.model = CLIPModel.from_pretrained(MODEL).eval()
        self.device = 'mps' if torch.backends.mps.is_available() else 'cpu'
        self.model.to(self.device)

    def encode(self, value):
        import torch
        from PIL import Image
        with torch.inference_mode():
            if isinstance(value, bytes):
                pixels = self.processor(images=Image.open(io.BytesIO(value)), return_tensors='pt')
                v = self.model.get_image_features(**pixels.to(self.device))
            else:
                tokens = self.processor(text=[value], return_tensors='pt', truncation=True)
                v = self.model.get_text_features(**tokens.to(self.device))
            return (v / v.norm()).cpu().numpy().astype('<f4').tobytes()


def index(db, root, collection, clip):
    if not root.is_dir():
        raise ValueError('Source directory unavailable')
    failed = []
    for path in sorted(root.rglob('*')):
        ext = path.suffix.lower()
        if path.is_symlink() or ext not in FORMATS | VIDEO or not path.is_file():
            continue
        rel = path.relative_to(root).as_posix()
        try:
            info = path.stat()
            stamp = f'{info.st_size}/{info.st_mtime_ns}'
            old = db.execute('SELECT stamp,id FROM sources WHERE collection=? AND path=?',
                             (collection,rel)).fetchone()
            key = old['id'] if old and old['stamp']==stamp else digest(path)
            meta = {'kind':'video first frame' if ext in VIDEO else 'image'}
            side = path.with_suffix('.json')
            if side.is_file() and not side.is_symlink() and side.stat().st_size < 50000:
                try:
                    row = json.loads(side.read_text())
                    if isinstance(row,dict):
                        meta.update({k:row[k] for k in ('album','photo','sequence','kind') if k in row})
                except (ValueError, UnicodeError):
                    pass
            with db:
                if not db.execute('SELECT 1 FROM frames WHERE id=?',(key,)).fetchone():
                    jpg = preview(path)
                    db.execute('INSERT INTO frames VALUES(?,?,?)',(key,jpg,clip.encode(jpg)))
                db.execute('INSERT OR REPLACE INTO sources VALUES(?,?,?,?,?)',
                           (collection,rel,stamp,key,json.dumps(meta)))
        except Exception as e:
            failed.append((rel,str(e)))
            print(rel,e,flush=True)
    print('Sources, unique files:',tuple(db.execute('SELECT count(*),count(distinct id) FROM sources').fetchone()))
    return failed


def search(db, clip, query, limit=24, folder='', offset=0, collections=None):
    import numpy as np
    v = np.frombuffer(clip.encode(query),dtype='<f4') if query else None
    hits = {}
    for row in db.execute('SELECT collection,path,id,metadata,vector FROM sources JOIN frames USING(id) ORDER BY collection,path'):
        if collections is not None and row['collection'] not in collections:
            continue
        if folder.casefold() not in (row['collection']+'/'+row['path']).casefold():
            continue
        if row['id'] in hits:
            continue
        score = float(np.frombuffer(row['vector'],dtype='<f4') @ v) if query else 0
        hits[row['id']] = dict(id=row['id'],collection=row['collection'],path=row['path'],
                                metadata=json.loads(row['metadata']),score=score)
    return dict(total=len(hits),items=sorted(hits.values(),key=lambda h:-h['score'])[offset:offset+limit])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store',type=Path,default=Path.home()/'ose-media/index')
    actions = parser.add_subparsers(dest='action',required=True)
    add = actions.add_parser('index')
    add.add_argument('root',type=Path)
    add.add_argument('--collection',required=True)
    find = actions.add_parser('search')
    find.add_argument('query')
    find.add_argument('--folder',default='')
    find.add_argument('--limit',type=int,default=10)
    serve = actions.add_parser('serve')
    serve.add_argument('--port',type=int,default=8779)
    args = parser.parse_args()
    db = connect(args.store)
    clip = Clip()
    if args.action=='index':
        raise SystemExit(bool(index(db,args.root.resolve(),args.collection,clip)))
    if args.action=='search':
        print(json.dumps(search(db,clip,args.query,args.limit,args.folder),indent=2))
    else:
        from media_server import serve
        serve(db,clip,args.port)


if __name__=='__main__':
    main()
