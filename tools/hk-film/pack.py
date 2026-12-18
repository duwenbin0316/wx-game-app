"""Split one fast-start MP4 into equal byte ranges for on-demand packages."""
import hashlib
import sys
from pathlib import Path

destination = Path(sys.argv[1])
movie = Path('hd.mp4').read_bytes()
chunk = (len(movie) + 4) // 5
assert 0 < chunk < 1950000
parts = []
for i in range(5):
    path = destination.parent / f'pkg-hk-hd{i+1}' / 'part.mp4'
    path.write_bytes(movie[i*chunk:(i+1)*chunk])
    parts.append(path)
assert b''.join(p.read_bytes() for p in parts) == movie
digest = hashlib.sha256(movie).hexdigest()[:16]
(destination / 'manifest.js').write_text(
    f"module.exports = {{ id: '{digest}', bytes: {len(movie)} }};\n")
print('Verified all 5 HD ranges, max bytes', chunk)
