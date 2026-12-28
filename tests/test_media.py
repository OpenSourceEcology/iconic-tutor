import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import media_index
import media_server
from media_copy import copy_verified


def test_copy(tmp_path):
    root = tmp_path/'source'
    root.mkdir()
    (root/'sample').write_bytes(b'original')
    target = tmp_path/'ose'
    initial = copy_verified(root,target)
    assert initial == copy_verified(root,target)
    (target/'sample').write_bytes(b'other')
    with pytest.raises(ValueError,match='Checksum mismatch'):
        copy_verified(root,target)
    assert (target/'sample').read_bytes()==b'other'


def test_frames(tmp_path,monkeypatch):
    db = media_index.connect(tmp_path/'db')
    source = tmp_path/'source'
    source.mkdir()
    for name in ['A.jpg','B.jpg','C.jpg']:
        (source/name).write_bytes(b'x' if name!='C.jpg' else b'y')
    monkeypatch.setattr(media_index,'preview',lambda p:p.read_bytes())

    class Stub:
        def encode(self,raw):
            return raw

    assert not media_index.index(db,source,'test',Stub())
    assert not media_index.index(db,source,'test',Stub())
    assert db.execute('SELECT count(*) FROM sources').fetchone()[0]==3
    ids = [row[0] for row in db.execute('SELECT id FROM frames')]
    assert len(ids)==2

    def mock(content):
        assert len([c for c in content if c['type']=='image_url'])==2
        assert 'municipal water-service tap' in content[0]['text']
        return json.dumps([dict(frame=n,parts='meter',gap='size unknown') for n in (1,2)])

    assert [r['id'] for r in media_server.review(db,'ICHL-011',ids,mock)]==ids
    for bad in [[],ids*2,['missing']]:
        with pytest.raises(ValueError):
            media_server.review(db,'ICHL-011',bad,mock)
    with pytest.raises(ValueError):
        media_server.review(db,'ICHL-011',ids,lambda _: '[]')
