"""Copy a collection into a new NAS folder. Never replace mismatched files."""
import argparse
import json
from pathlib import Path
from media_index import digest


def copy_verified(source, destination):
    source, destination = source.resolve(), destination.resolve()
    if not source.is_dir() or source == destination or source in destination.parents or destination in source.parents:
        raise ValueError('Use separate source and destination directories')
    if not destination.parent.is_dir():
        raise ValueError('Mount the destination first and use an existing parent')
    destination.mkdir(exist_ok=True)
    records = []
    for path in sorted(source.rglob('*')):
        if path.is_symlink() or not path.is_file() or path.name=='.DS_Store':
            continue
        rel = path.relative_to(source)
        target = destination / rel
        if target.is_symlink() or destination not in target.resolve().parents:
            raise ValueError(f'Unexpected link at {rel}')
        target.parent.mkdir(parents=True,exist_ok=True)
        expected = digest(path)
        if not target.exists():
            with path.open('rb') as incoming, target.open('xb') as outgoing:
                while chunk := incoming.read(4*1024*1024):
                    outgoing.write(chunk)
        if digest(target)!=expected:
            raise ValueError(f'Checksum mismatch at {rel}. Preserve both files for review.')
        records.append(dict(path=rel.as_posix(),sha256=expected,bytes=path.stat().st_size))
    if not records:
        raise ValueError('No files to copy')
    return records


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('destination',type=Path)
    parser.add_argument('manifest',type=Path)
    args = parser.parse_args()
    result = copy_verified(args.source,args.destination)
    with args.manifest.open('x') as out:
        json.dump(result,out,indent=2)
    print('Verified',len(result),'files')
