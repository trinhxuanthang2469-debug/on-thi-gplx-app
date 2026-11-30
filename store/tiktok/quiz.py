#!/usr/bin/env python3
"""Video câu hỏi lý thuyết 9:16 cho TikTok: đặt câu hỏi, đếm ngược, hiện đáp án và giải thích, thẻ kết mời tải app.
Câu hỏi, đáp án, lời giải thích lấy nguyên từ dữ liệu của app (www/data). python3 quiz.py [ten ...]"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = '/home/claude/gplx-app/www/data'
F7, F5 = '/home/claude/advid/bvp-700.ttf', '/home/claude/advid/bvp-500.ttf'
ICON = os.path.join(os.path.dirname(HERE), 'icon-512.png')
MUSIC = os.path.join(os.path.dirname(HERE), 'ads', 'music.py')
YEL, NAVY, WHITE, GREEN, RED = (255, 203, 46), (22, 41, 84), (255, 255, 255), (34, 160, 90), (214, 69, 69)
W, H, FPS = 1080, 1920, 30
RX = W - 110                                                    # chừa cột phải cho các nút của TikTok
Q = {x['id']: x for x in json.load(open(f'{DATA}/questions.json'))}
EX = json.load(open(f'{DATA}/explain.json'))['explain']
LIET = set(json.load(open(f'{DATA}/meta.json'))['liet'])

VIDEOS = [
    ('lui-xe-khuat', 'Lùi xe ở chỗ bị|che khuất tầm nhìn|thì làm sao?', [86]),
    ('vong-xuyen', 'Vòng xuyến:|nhường xe bên trái|hay bên phải?', [92, 93]),
    ('vuot-xe-uu-tien', 'Xe CSGT, xe cứu thương|phía trước:|vượt được không?', [97, 98]),
]
T_HOOK, T_ASK, T_SHOW, T_END = 2.2, 6.5, 5.5, 3.0          # giây
_f = {}


def font(p, s):
    k = (p, s)
    if k not in _f: _f[k] = ImageFont.truetype(p, s)
    return _f[k]


def wrap(d, text, f, width):
    if '|' in text: return sum((wrap(d, t, f, width) for t in text.split('|')), [])
    out, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width or not cur: cur = t
        else: out.append(cur); cur = w
    return out + ([cur] if cur else [])


def ease(x): x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3


def blend(c1, c2, a): return tuple(int(c1[i] + (c2[i] - c1[i]) * a) for i in range(3))


def headline(d, text, y, size=72):
    f = font(F7, size)
    for ln in wrap(d, text, f, 960):
        d.text((W / 2, y), ln, font=f, fill=NAVY, anchor='mt'); y += int(size * 1.32)
    return y


def frame_hook(t, head):
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    a = ease(t / 0.4)
    chip = 'Câu điểm liệt hay sai'; fc = font(F7, 40); tw = d.textlength(chip, font=fc)
    cy = 640 + int((1 - a) * 40)
    d.rounded_rectangle((W / 2 - tw / 2 - 34, cy, W / 2 + tw / 2 + 34, cy + 78), 39, fill=RED)
    d.text((W / 2, cy + 39), chip, font=fc, fill=WHITE, anchor='mm')
    headline(d, head, cy + 140, 68)
    return im


def frame_q(t, qid, idx, nq, show):
    """show: None khi đang hỏi, hoặc thời gian (giây) kể từ lúc hiện đáp án."""
    x = Q[qid]; im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    a = ease(t / 0.35)
    top = 330 + int((1 - a) * 50)
    lab = f'Câu {qid}/600 · điểm liệt' + (f' · {idx + 1}/{nq}' if nq > 1 else '')
    d.text((80, top), lab, font=font(F7, 36), fill=NAVY)
    fq = font(F7, 50); y = top + 70
    lines = wrap(d, x['q'], fq, RX - 150)
    card_h = len(lines) * 66 + 60
    d.rounded_rectangle((60, y, RX, y + card_h), 34, fill=NAVY)
    yy = y + 30
    for ln in lines: d.text((100, yy), ln, font=fq, fill=WHITE); yy += 66
    y += card_h + 36
    fo = font(F5, 44); letters = 'ABCD'
    for k, opt in enumerate(x['a']):
        ak = ease((t - 0.25 - k * 0.15) / 0.3)
        if ak <= 0: continue
        ol = wrap(d, opt, fo, RX - 220); oh = len(ol) * 56 + 44
        ok = k == x['c']
        if show is None: bg, fg, lc = WHITE, NAVY, NAVY
        else:
            s = ease(show / 0.35)
            bg = blend(WHITE, GREEN if ok else (236, 226, 190), s); fg = blend(NAVY, WHITE if ok else (120, 110, 80), s); lc = blend(NAVY, WHITE if ok else (150, 140, 110), s)
        xo = int((1 - ak) * 60)
        d.rounded_rectangle((60 + xo, y, RX + xo, y + oh), 28, fill=bg)
        d.ellipse((88 + xo, y + oh / 2 - 30, 148 + xo, y + oh / 2 + 30), outline=lc, width=4)
        d.text((118 + xo, y + oh / 2), letters[k], font=font(F7, 36), fill=lc, anchor='mm')
        yy = y + 22
        for ln in ol: d.text((176 + xo, yy), ln, font=fo, fill=fg); yy += 56
        y += oh + 22
    if show is None:                                                   # đếm ngược
        left = max(0.0, T_ASK - t); n = int(left) + 1 if left > 0 else 0
        y += 20; d.rounded_rectangle((60, y, RX, y + 16), 8, fill=(236, 226, 190))
        d.rounded_rectangle((60, y, 60 + int((RX - 60) * left / T_ASK), y + 16), 8, fill=NAVY)
        if t > 1.0 and n <= 3: d.text(((60 + RX) / 2, y + 60), f'{n}', font=font(F7, 110), fill=NAVY, anchor='mt')
        elif t > 1.0: d.text(((60 + RX) / 2, y + 70), 'Bạn chọn đáp án nào?', font=font(F7, 46), fill=NAVY, anchor='mt')
    else:
        s = ease((show - 0.3) / 0.4)
        if s > 0:
            fe = font(F5, 42); el = wrap(d, EX[str(qid)], fe, RX - 150); eh = len(el) * 56 + 100
            y += 14 + int((1 - s) * 30)
            d.rounded_rectangle((60, y, RX, y + eh), 28, fill=WHITE)
            d.text((100, y + 26), f'Đáp án {letters[x["c"]]}', font=font(F7, 40), fill=GREEN)
            yy = y + 82
            for ln in el: d.text((100, yy), ln, font=fe, fill=NAVY); yy += 56
    return im


def frame_end(t):
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    ic = Image.open(ICON).convert('RGB').resize((280, 280), Image.LANCZOS)
    m = Image.new('L', (280 * 3, 280 * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 839, 839), 190, fill=255); m = m.resize((280, 280), Image.LANCZOS)
    im.paste(ic, (400, 520), m)
    d.text((W / 2, 860), 'Ôn đủ 60 câu điểm liệt', font=font(F7, 74), fill=NAVY, anchor='mt')
    d.text((W / 2, 960), 'trong app Ôn thi GPLX', font=font(F7, 74), fill=NAVY, anchor='mt')
    d.text((W / 2, 1090), 'Có giải thích từng câu, thi thử đúng cấu trúc đề', font=font(F5, 42), fill=NAVY, anchor='mt')
    cta = 'Tải miễn phí trên CH Play'; fc = font(F7, 50); tw = d.textlength(cta, font=fc); bw = int(tw + 110)
    d.rounded_rectangle(((W - bw) / 2, 1200, (W + bw) / 2, 1320), 60, fill=NAVY); d.text((W / 2, 1260), cta, font=fc, fill=WHITE, anchor='mm')
    return im


def render(name, head, qids):
    for q in qids: assert q in LIET, q
    segs = [(lambda t: frame_hook(t, head), T_HOOK)]
    for k, q in enumerate(qids):
        segs.append((lambda t, q=q, k=k: frame_q(t, q, k, len(qids), None), T_ASK))
        segs.append((lambda t, q=q, k=k: frame_q(T_ASK, q, k, len(qids), t), T_SHOW))
    segs.append((frame_end, T_END))
    dur = sum(int(d * FPS) for _, d in segs) / FPS
    os.makedirs('/tmp/quizmusic', exist_ok=True)
    subprocess.run([sys.executable, MUSIC, f'{dur:.2f}'], cwd='/tmp/quizmusic', check=True, capture_output=True)
    out = os.path.join(HERE, f'quiz-{name}.mp4'); tmp = out + '.part.mp4'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-i', '/tmp/quizmusic/music.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22',
                          '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-16:TP=-1.5', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
    for fn, d in segs:
        for i in range(int(d * FPS)): p.stdin.write(fn(i / FPS).tobytes())
    p.stdin.close(); assert p.wait() == 0
    os.replace(tmp, out); return out, dur


if __name__ == '__main__':
    want = sys.argv[1:]
    for name, head, qids in VIDEOS:
        if want and name not in want: continue
        print(*render(name, head, qids), flush=True)
