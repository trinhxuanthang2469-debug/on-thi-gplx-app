#!/usr/bin/env python3
"""Video 9:16 cho thầy dạy lái: lấy mã lớp, học viên nhập mã, thầy xem tiến độ, thưởng theo quý.
Ảnh màn hình lấy từ thay/demo.html (dữ liệu mẫu, tên học viên giả). python3 thay.py"""
import os, subprocess, sys
from PIL import Image, ImageDraw
from quiz import font, wrap, ease, F7, F5, ICON, MUSIC, YEL, NAVY, WHITE, W, H, FPS

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, 'thay')
BLUE = (30, 64, 175)
TOP = 300


def shot(name, width):
    im = Image.open(os.path.join(D, name)).convert('RGB')
    return im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)


SHOT_MA, SHOT_DS = shot('shot-ma.png', 880), shot('shot-ds.png', 880)
app = Image.open(os.path.join(D, 'shot-app.png')).convert('RGB')
SHOT_APP = app.crop((0, int(app.height * 0.47), app.width, app.height)).resize((720, int(app.height * 0.53 * 720 / app.width)), Image.LANCZOS)


def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255); return m


def base(t, step, title):
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    a = ease(t / 0.35)
    if step:
        d.ellipse((60, TOP + 5, 160, TOP + 105), fill=NAVY); d.text((110, TOP + 55), step, font=font(F7, 60), fill=YEL, anchor='mm')
    y = TOP + int((1 - a) * 30)
    for ln in wrap(d, title, font(F7, 70), 760 if step else 940):
        d.text((190 if step else W / 2, y), ln, font=font(F7, 70), fill=NAVY, anchor='lt' if step else 'mt'); y += 92
    return im, d, y


def slide(im, pic, x, y, t, delay=0.15, r=36):
    a = ease((t - delay) / 0.45)
    if a <= 0: return
    im.paste(pic, (x, y + int((1 - a) * 80)), rounded(pic, r))


FLOW = '/home/claude/vbee/thay/flow.mp4'
_flow = {}


def flow_frame():
    if 'p' not in _flow:
        _flow['p'] = subprocess.Popen(['ffmpeg', '-v', 'error', '-stream_loop', '-1', '-i', FLOW, '-vf', f'scale={W}:{H},fps={FPS}',
                                       '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    return Image.frombytes('RGB', (W, H), _flow['p'].stdout.read(W * H * 3))


def f_hook(t):
    im = flow_frame(); d = ImageDraw.Draw(im)
    chip = 'Dành cho thầy dạy lái xe'; fc = font(F7, 46); tw = d.textlength(chip, font=fc)
    cx = 50 + (W - 190) / 2
    d.rounded_rectangle((cx - tw / 2 - 40, 1000, cx + tw / 2 + 40, 1095), 48, fill=NAVY); d.text((cx, 1047), chip, font=fc, fill=YEL, anchor='mm')
    a = ease(t / 0.4)
    if a > 0:
        y0 = 1120 + int((1 - a) * 40)
        d.rounded_rectangle((50, y0, W - 140, y0 + 390), 44, fill=YEL)
        y = y0 + 40
        for ln in ['Giới thiệu học viên', 'dùng app ôn thi,', 'mỗi quý nhận thưởng']:
            d.text((cx, y), ln, font=font(F7, 78), fill=NAVY, anchor='mt'); y += 104
    return im


def f_ma(t):
    im, d, y = base(t, '1', 'Thầy lấy mã lớp miễn phí trên web')
    slide(im, SHOT_MA, 60, y + 80, t)
    return im


def f_app(t):
    im, d, y = base(t, '2', 'Học viên nhập mã lớp trong app Ôn thi GPLX')
    slide(im, SHOT_APP, (W - SHOT_APP.width) // 2, y + 40, t, r=44)
    return im


def f_ds(t):
    im, d, y = base(t, '3', 'Thầy xem từng em ôn tới đâu, ai sẵn sàng đi thi')
    slide(im, SHOT_DS, 60, y + 50, t)
    return im


TIERS = [('100 học viên', '50.000 đ'), ('300 học viên', '200.000 đ'), ('600 học viên', '400.000 đ')]


def f_thuong(t):
    im, d, y = base(t, '', 'Thưởng mỗi quý cho thầy')
    y += 80
    for k, (a_, b_) in enumerate(TIERS):
        a = ease((t - 0.3 - k * 0.35) / 0.4)
        if a <= 0: continue
        yy = y + k * 190 + int((1 - a) * 40)
        d.rounded_rectangle((60, yy, W - 140, yy + 160), 40, fill=WHITE)
        d.text((105, yy + 80), 'Từ ' + a_, font=font(F5, 46), fill=NAVY, anchor='lm')
        d.text((W - 185, yy + 80), b_, font=font(F7, 58), fill=BLUE, anchor='rm')
    if t > 1.6:
        yy = y + 3 * 190 + 30
        for ln in wrap(d, 'Tính học viên học đều: làm từ 10 bài thi thử, trong ít nhất 3 ngày khác nhau.', font(F5, 44), 860):
            d.text((W / 2 - 40, yy), ln, font=font(F5, 44), fill=NAVY, anchor='mt'); yy += 60
    return im


def f_end(t):
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    ic = Image.open(ICON).convert('RGB').resize((240, 240), Image.LANCZOS)
    im.paste(ic, (420, 400), rounded(ic, 56))
    y = 700
    for ln, f in [('Lấy mã lớp tại', font(F5, 56)), ('on-thi-gplx-chinh-sach', font(F7, 66)), ('.netlify.app/thay-giao', font(F7, 66))]:
        d.text((W / 2, y), ln, font=f, fill=NAVY, anchor='mt'); y += 96
    cta = 'Miễn phí cho thầy và học viên'; fc = font(F7, 48); tw = d.textlength(cta, font=fc); bw = int(tw + 100)
    d.rounded_rectangle(((W - bw) / 2, y + 60, (W + bw) / 2, y + 180), 60, fill=NAVY); d.text((W / 2, y + 120), cta, font=fc, fill=WHITE, anchor='mm')
    return im


VO = '/home/claude/vbee/thay'
GAP, LEAD = 0.45, 0.15


def vo_len(i):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{VO}/p{i}.wav']))


SEGS = [(f, round(vo_len(i) + GAP, 2)) for i, f in enumerate([f_hook, f_ma, f_app, f_ds, f_thuong, f_end])]


def main():
    if len(sys.argv) > 1 and sys.argv[1] == 'frames':
        for i, (f, dur) in enumerate(SEGS): f(dur - 0.01).save(f'/tmp/thay-{i}.png')
        return
    dur = sum(int(d * FPS) for _, d in SEGS) / FPS
    os.makedirs('/tmp/quizmusic', exist_ok=True)
    subprocess.run([sys.executable, MUSIC, f'{dur:.2f}'], cwd='/tmp/quizmusic', check=True, capture_output=True)
    ins, flt, t0 = [], [], 0.0
    for i, (_, d_) in enumerate(SEGS):
        ins += ['-i', f'{VO}/p{i}.wav']; ms = int((t0 + LEAD) * 1000)
        flt.append(f'[{i + 1}:a]adelay={ms}|{ms},aresample=44100[v{i}]'); t0 += int(d_ * FPS) / FPS
    flt.append('[0:a]volume=0.12[m]')
    flt.append('[m]' + ''.join(f'[v{i}]' for i in range(len(SEGS))) + f'amix=inputs={len(SEGS) + 1}:normalize=0,atrim=0:{dur:.2f}[a]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/quizmusic/music.wav'] + ins + ['-filter_complex', ';'.join(flt), '-map', '[a]', '/tmp/quizmusic/mix.wav'], check=True)
    out = os.path.join(HERE, 'thay-giao-ma-lop.mp4'); tmp = out + '.part.mp4'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-i', '/tmp/quizmusic/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22',
                          '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', tmp], stdin=subprocess.PIPE)
    for f, d_ in SEGS:
        n = int(d_ * FPS); last = None
        for i in range(n):
            t = i / FPS
            fr = f(t) if (f is f_hook or t < 2.4 or last is None) else last
            last = fr; p.stdin.write(fr.tobytes())
    p.stdin.close(); assert p.wait() == 0
    os.replace(tmp, out); print(out)


if __name__ == '__main__':
    main()
