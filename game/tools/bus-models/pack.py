# makes the lighter copies for phones: the same file with the sheet at 1024 (needs pillow).  python pack.py brt.glb brt-1k.glb
import sys, json, struct, io
from PIL import Image
d = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); bin_ = d[28 + n:]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 1024; out = b''; img = {i['bufferView'] for i in j['images']}
for k, v in enumerate(j['bufferViews']):
    a = v.get('byteOffset', 0); b = bin_[a:a + v['byteLength']]
    if k in img: im = Image.open(io.BytesIO(b)).convert('RGB').resize((size, size), Image.LANCZOS); f = io.BytesIO(); im.save(f, 'WEBP', quality=90, method=6); b = f.getvalue()
    out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(b); out += b
out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(out)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + out)
