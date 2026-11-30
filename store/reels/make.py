#!/usr/bin/env python3
"""Video ngắn dọc 9:16 (TikTok, Reels, Shorts) quay thẳng từ chế độ Xem mẫu của app.
python3 make.py [ten ...]   (cần máy chủ tĩnh phục vụ thư mục www ở cổng 8810)"""
import json, os, shutil, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
WWW = '/home/claude/gplx-app/www'
F7, F5 = '/home/claude/advid/bvp-700.ttf', '/home/claude/advid/bvp-500.ttf'
ICON = os.path.join(os.path.dirname(HERE), 'icon-512.png')
MUSIC = os.path.join(os.path.dirname(HERE), 'ads', 'music.py')
YEL, NAVY = (255, 203, 46), (22, 41, 84)
W, H, FPS = 1080, 1920, 30

# tên, bài (0..10), số sàn?, bắt đầu quay từ chặng, bước mô phỏng mỗi khung (4 = nhanh gấp đôi), tiêu đề
REELS = [
    ('ghep-doc', 6, False, 0, 4, 'Ghép xe dọc:|lùi chuồng không đè vạch'),
    ('ghep-ngang', 9, False, 35, 4, 'Ghép xe ngang:|nhớ 2 lần đánh lái'),
    ('chu-z', 3, False, 0, 6, 'Qua chữ Z|không để bánh đè vạch'),
    ('doc-so-san', 2, True, 7, 4, 'Dừng ngang dốc số sàn|không để xe tụt'),
]


def font(p, s): return ImageFont.truetype(p, s)


def wrap(d, text, f, width):
    if '|' in text:
        return sum((wrap(d, t, f, width) for t in text.split('|')), [])
    out, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width or not cur: cur = t
        else: out.append(cur); cur = w
    return out + ([cur] if cur else [])


def rmask(w, h, r, s=3):
    m = Image.new('L', (w * s, h * s), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * s - 1, h * s - 1), r * s, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def capture(name, bai, manual, from_leg, spf, raw):
    shutil.rmtree(raw, ignore_errors=True); os.makedirs(raw)
    caps = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=1.3, has_touch=True).new_page()
        pg.add_init_script("localStorage.setItem('gplx.v2', JSON.stringify({chosen:true, hang:'B'}))")
        pg.goto('http://127.0.0.1:8810/index.html'); pg.wait_for_selector('.home-header')
        pg.click('.func-card[data-act="sim-open"]'); pg.wait_for_selector('.sim .ov .go', timeout=30000)
        pg.evaluate("""([bai, manual, from]) => { const S = __sim, G = S.guide; G.act('drv', 'real'); G.act('mode', manual ? 'manual' : 'auto');
          G.start({ bai, demo: true }); G.paused = true; let k = 0; while (G.pil && G.pil.P.li < from && k < 40000) { S.run(1/60); k++; } }""", [bai, manual, from_leg])
        pg.add_style_tag(content='#sToast,#sDemo,.tg-row,.mini-row{visibility:hidden!important}')
        pg.wait_for_timeout(1200)
        n = 0
        while True:
            st = pg.evaluate("""(spf) => { const S = __sim; for (let i = 0; i < spf; i++) S.run(1/60);
              const em = document.querySelector('#sBai em'); return { done: S.done, em: em ? em.textContent : '', tip: document.querySelector('#sTip').textContent, score: S.score }; }""", spf)
            pg.wait_for_timeout(30)
            pg.screenshot(path=f'{raw}/f{n:05d}.jpg', type='jpeg', quality=90); caps.append(st); n += 1
            if st['done'] or n > 2400: break
        b.close()
    json.dump(caps, open(f'{raw}/caps.json', 'w'), ensure_ascii=False)
    return caps


def compose(name, head, raw, out_dir):
    caps = json.load(open(f'{raw}/caps.json'))
    shutil.rmtree(out_dir, ignore_errors=True); os.makedirs(out_dir)
    fh, fs, fb, fm = font(F7, 68), font(F5, 44), font(F7, 40), font(F5, 34)
    base = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(base)
    y = 330
    for ln in wrap(d, head, fh, 980):
        d.text((W / 2, y), ln, font=fh, fill=NAVY, anchor='mt'); y += 94
    vy = y + 50; vw = W; vh = round(vw * 780 / 1688); vx = 0
    cy = vy + vh + 44
    d.text((W / 2, cy + 400), 'Xe mẫu trong app Ôn thi GPLX: 600 câu, sa hình', font=fm, fill=NAVY, anchor='mt')
    vm = Image.new('L', (vw, vh), 255)
    last = None
    for i, c in enumerate(caps):
        im = base.copy()
        fr = Image.open(f'{raw}/f{i:05d}.jpg').convert('RGB').resize((vw, vh), Image.LANCZOS)
        im.paste(fr, (vx, vy), vm)
        step = c['em'].replace(' · Đang xem mẫu', '')
        if step or c['tip']:
            dd = ImageDraw.Draw(im)
            lines = wrap(dd, c['tip'], fs, 880)[:4]
            bh = 40 + 52 + len(lines) * 58 + 26
            dd.rounded_rectangle((60, cy, W - 60, cy + bh), 28, fill=NAVY)
            dd.text((100, cy + 32), step, font=fb, fill=YEL)
            for k, ln in enumerate(lines): dd.text((100, cy + 32 + 60 + k * 58), ln, font=fs, fill=(255, 255, 255))
        im.save(f'{out_dir}/f{i:05d}.jpg', quality=92)
        last = im
    # thẻ kết: 2,5 giây
    end = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(end)
    ic = Image.open(ICON).convert('RGB').resize((300, 300), Image.LANCZOS)
    rr = rmask(316, 316, 72); end.paste(Image.new('RGB', (316, 316), (255, 255, 255)), (382, 492), rr); end.paste(ic, (390, 500), rmask(300, 300, 66))
    d.text((W / 2, 870), 'Ôn thi GPLX', font=font(F7, 110), fill=NAVY, anchor='mt')
    d.text((W / 2, 1010), 'Xe mẫu lái trước đủ 11 bài sa hình', font=font(F5, 46), fill=NAVY, anchor='mt')
    d.text((W / 2, 1072), '600 câu lý thuyết, thi thử đúng cấu trúc đề', font=font(F5, 46), fill=NAVY, anchor='mt')
    cta = 'Tải miễn phí trên Google Play'; fc = font(F7, 50); tw = d.textlength(cta, font=fc)
    bw, bh = int(tw + 110), 120; bx = (W - bw) // 2
    end.paste(Image.new('RGB', (bw, bh), NAVY), (bx, 1190), rmask(bw, bh, 60)); d.text((W / 2, 1190 + bh / 2), cta, font=fc, fill=(255, 255, 255), anchor='mm')
    n = len(caps)
    for k in range(int(2.5 * FPS)):
        a = min(1, k / 8)
        Image.blend(last, end, a).save(f'{out_dir}/f{n + k:05d}.jpg', quality=92)
    return (n + int(2.5 * FPS)) / FPS


def encode(name, frames, dur):
    os.makedirs('/tmp/reelmusic', exist_ok=True)
    subprocess.run([sys.executable, MUSIC, f'{dur:.2f}'], cwd='/tmp/reelmusic', check=True, capture_output=True)
    out = os.path.join(HERE, f'reel-{name}.mp4'); tmp = out + '.part.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{frames}/f%05d.jpg', '-i', '/tmp/reelmusic/music.wav',
                    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
                    '-af', 'loudnorm=I=-16:TP=-1.5', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', tmp], check=True)
    os.replace(tmp, out)
    return out


if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if not a.startswith('--')]
    for name, bai, manual, frm, spf, head in REELS:
        if want and name not in want: continue
        raw, fr = f'/tmp/reel-raw-{name}', f'/tmp/reel-fr-{name}'
        caps = json.load(open(f'{raw}/caps.json')) if '--compose' in sys.argv else capture(name, bai, manual, frm, spf, raw)
        dur = compose(name, head, raw, fr)
        print(name, len(caps), 'khung', round(dur, 1), 'giây', 'điểm', caps[-1]['score'], encode(name, fr, dur), flush=True)
