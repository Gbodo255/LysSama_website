# HEIC (grille de tuiles HEVC, iPhone) -> PNG, sans dépendance : extrait les tuiles et les décode avec ffmpeg.
import struct, subprocess, sys, os, tempfile
from PIL import Image

def boxes(d, a, b):
    while a < b:
        size, typ = struct.unpack('>I4s', d[a:a+8]); h = 8
        if size == 1: size = struct.unpack('>Q', d[a+8:a+16])[0]; h = 16
        if size == 0: size = b - a
        yield typ.decode('latin1'), a + h, a + size
        a += size

def parse(d):
    meta = next((s, e) for t, s, e in boxes(d, 0, len(d)) if t == 'meta')
    ms = meta[0] + 4  # FullBox
    info = {'items': {}, 'iloc': {}, 'dimg': {}, 'props': [], 'ipma': {}}
    info['idat'] = next((s for t, s, e in boxes(d, ms, meta[1]) if t == 'idat'), 0)
    for t, s, e in boxes(d, ms, meta[1]):
        if t == 'pitm': info['primary'] = struct.unpack('>H', d[s+4:s+6])[0]
        elif t == 'iinf':
            v = d[s]; n_off = s + 4; cnt = struct.unpack('>H' if v == 0 else '>I', d[n_off:n_off+(2 if v == 0 else 4)])[0]
            p = n_off + (2 if v == 0 else 4)
            for bt, bs, be in boxes(d, p, e):
                iv = d[bs]
                iid = struct.unpack('>H', d[bs+4:bs+6])[0] if iv < 3 else struct.unpack('>I', d[bs+4:bs+8])[0]
                o = bs + (8 if iv < 3 else 10)
                info['items'][iid] = d[o:o+4].decode('latin1')
        elif t == 'iloc':
            v = d[s]; p = s + 4
            a, b2 = d[p], d[p+1]; os_, ls, bos = a >> 4, a & 15, b2 >> 4; isz = (b2 & 15) if v in (1, 2) else 0; p += 2
            cnt = struct.unpack('>H' if v < 2 else '>I', d[p:p+(2 if v < 2 else 4)])[0]; p += 2 if v < 2 else 4
            rd = lambda n, q: (int.from_bytes(d[q:q+n], 'big') if n else 0, q + n)
            for _ in range(cnt):
                iid, p = rd(2 if v < 2 else 4, p)
                cm = 0
                if v in (1, 2): cm = d[p+1] & 15; p += 2
                p += 2  # data_reference_index
                base, p = rd(bos, p)
                ec, p = rd(2, p); ext = []
                for _ in range(ec):
                    if v in (1, 2) and isz: _, p = rd(isz, p)
                    off, p = rd(os_, p); ln, p = rd(ls, p); ext.append((base + off, ln))
                info['iloc'][iid] = [(o + (info['idat'] if cm == 1 else 0), l) for o, l in ext]
        elif t == 'iref':
            v = d[s]; idn = 2 if v == 0 else 4
            for rt, rs, re in boxes(d, s + 4, e):
                fr = int.from_bytes(d[rs:rs+idn], 'big'); n = struct.unpack('>H', d[rs+idn:rs+idn+2])[0]
                to = [int.from_bytes(d[rs+idn+2+i*idn:rs+idn+2+(i+1)*idn], 'big') for i in range(n)]
                if rt == 'dimg': info['dimg'][fr] = to
        elif t == 'iprp':
            for pt, ps, pe in boxes(d, s, e):
                if pt == 'ipco': info['props'] = [(t2, s2, e2) for t2, s2, e2 in boxes(d, ps, pe)]
                elif pt == 'ipma':
                    v = d[ps]; fl = int.from_bytes(d[ps+1:ps+4], 'big'); p = ps + 4
                    cnt = struct.unpack('>I', d[p:p+4])[0]; p += 4
                    for _ in range(cnt):
                        iid = struct.unpack('>H' if v < 1 else '>I', d[p:p+(2 if v < 1 else 4)])[0]; p += 2 if v < 1 else 4
                        n = d[p]; p += 1; lst = []
                        for _ in range(n):
                            if fl & 1: x = struct.unpack('>H', d[p:p+2])[0] & 0x7fff; p += 2
                            else: x = d[p] & 0x7f; p += 1
                            lst.append(x)
                        info['ipma'][iid] = lst
    return info

def prop(d, info, iid, name):
    for idx in info['ipma'].get(iid, []):
        t, s, e = info['props'][idx - 1]
        if t == name: return s, e
    return None

def annexb_params(d, s, e):
    p = s + 22; n = d[p]; p += 1; out = b''
    for _ in range(n):
        p += 1; k = struct.unpack('>H', d[p:p+2])[0]; p += 2
        for _ in range(k):
            l = struct.unpack('>H', d[p:p+2])[0]; p += 2; out += b'\0\0\0\1' + d[p:p+l]; p += l
    return out

def convert(src, dst, ffmpeg):
    d = open(src, 'rb').read(); info = parse(d); pid = info['primary']
    assert info['items'][pid] == 'grid', info['items'][pid]
    off, ln = info['iloc'][pid][0]; g = d[off:off+ln]
    rows, cols = g[2] + 1, g[3] + 1
    W, H = (struct.unpack('>HH', g[4:8]) if not (g[1] & 1) else struct.unpack('>II', g[4:12]))
    tiles = info['dimg'][pid]; assert len(tiles) == rows * cols
    hs, he = prop(d, info, tiles[0], 'hvcC'); params = annexb_params(d, hs, he)
    stream = b''
    for t in tiles:
        data = b''.join(d[o:o+l] for o, l in info['iloc'][t]); p = 0; stream += params
        while p < len(data):
            l = struct.unpack('>I', data[p:p+4])[0]; stream += b'\0\0\0\1' + data[p+4:p+4+l]; p += 4 + l
    tmp = tempfile.mkdtemp()
    open(os.path.join(tmp, 's.hevc'), 'wb').write(stream)
    subprocess.run([ffmpeg, '-hide_banner', '-loglevel', 'error', '-f', 'hevc', '-i', os.path.join(tmp, 's.hevc'), os.path.join(tmp, 't%03d.png')], check=True)
    tw, th = Image.open(os.path.join(tmp, 't001.png')).size
    canvas = Image.new('RGB', (cols * tw, rows * th))
    for i in range(len(tiles)):
        canvas.paste(Image.open(os.path.join(tmp, 't%03d.png' % (i + 1))).convert('RGB'), ((i % cols) * tw, (i // cols) * th))
    img = canvas.crop((0, 0, W, H))
    r = prop(d, info, pid, 'irot')
    if r: img = img.rotate(90 * (d[r[0]] & 3), expand=True)  # irot : anti-horaire, comme PIL
    img.save(dst)
    assert img.size[0] * img.size[1] == W * H  # self-check : dimensions de la grille respectées
    return img.size, rows, cols, bool(r)

if __name__ == '__main__':
    ff, out = sys.argv[1], sys.argv[2]
    for f in sys.argv[3:]:
        print(os.path.basename(f), convert(f, os.path.join(out, os.path.basename(f).rsplit('.', 1)[0] + '.png'), ff))
