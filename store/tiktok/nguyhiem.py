#!/usr/bin/env python3
"""Loạt video TikTok "Tình huống nguy hiểm": dùng clip mô phỏng trong app (www/videos/thNNN.mp4),
dừng hình đúng lúc mối nguy lộ rõ, khoanh vùng nguy hiểm, hiện lời cảnh báo và cách xử lý, rồi thẻ kết.
python3 nguyhiem.py [id ...]"""
import json, os, subprocess, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'www')
F7, F5 = os.path.join(HERE, 'fonts', 'bvp-700.ttf'), os.path.join(HERE, 'fonts', 'bvp-500.ttf')
ICON = os.path.join(os.path.dirname(HERE), 'icon-512.png')
MUSIC = os.path.join(os.path.dirname(HERE), 'ads', 'music.py')
YEL, NAVY, WHITE, RED = (255, 203, 46), (22, 41, 84), (255, 255, 255), (214, 69, 69)
W, H, FPS = 1080, 1920, 30
RX = W - 110
SIMS = {x['id']: x for x in json.load(open(f'{WWW}/data/sims.json'))}

# id: (tiêu đề video, giây dừng hình, vùng nguy hiểm (x0,y0,x1,y1) theo khung 854x480, cảnh báo, cách xử lý)
CASES = {
    75: ('Quả bóng lăn ra đường|là dấu hiệu gì?', 9.5, (470, 190, 590, 310),
         'Bóng lăn ra đường thì gần như chắc chắn sẽ có trẻ em chạy theo nhặt.',
         'Nhả ga và phanh ngay khi thấy bóng, đừng đợi thấy người. Đi chậm qua khu dân cư, trường học.'),
    87: ('Qua đường sắt ban đêm,|không đèn, không rào chắn', 7.0, (405, 110, 585, 250),
         'Đoạn giao cắt không có đèn và rào chắn: tàu có thể tới bất ngờ, ban đêm rất khó nhận ra.',
         'Giảm tốc từ xa, dừng lại nhìn hai phía và lắng nghe rồi mới qua. Không bám đuôi xe trước qua đường ray.'),
    33: ('Gần trường học,|bạn có thấy em nhỏ này?', 10.2, (540, 200, 640, 310),
         'Trẻ em thường chạy ra đường bất ngờ, không nhìn xe, nhất là giờ tan học.',
         'Giảm tốc khi thấy biển trường học hoặc học sinh, sẵn sàng phanh, đi cách xa lề đường.'),
    18: ('Xe đỗ ven đường,|tài xế sắp mở cửa', 10.3, (415, 215, 505, 285),
         'Cửa mở bất ngờ có thể đập trúng người đi xe máy, xe đạp hoặc khiến bạn đánh lái gấp.',
         'Giảm tốc, đi cách xe đỗ ít nhất một cánh cửa. Khi chính bạn mở cửa: nhìn kỹ phía sau trước.'),
    42: ('Đèn xanh vừa bật,|xe máy rẽ cắt ngang', 8.8, (550, 210, 620, 275),
         'Đèn xanh không có nghĩa là đường đã trống: xe đang rẽ vẫn có thể cắt ngang trước đầu xe.',
         'Đừng vội tăng ga khi đèn vừa xanh. Quan sát hai bên, đi chậm qua giao lộ, sẵn sàng phanh.'),
    1: ('Người đi bộ ló ra|từ sau xe tải', 8.7, (335, 210, 405, 290),
        'Xe tải lớn che khuất tầm nhìn: người đi bộ bước ra thường xuất hiện rất gần đầu xe bạn.',
        'Đến gần vạch qua đường hoặc xe lớn đang đỗ: giảm tốc, sẵn sàng nhường đường cho người đi bộ.'),
    5: ('Xe máy phía trước|bất ngờ rẽ trái', 11.3, (415, 220, 480, 295),
        'Xe máy có thể rẽ đột ngột, không bật xi nhan, cắt ngang ngay trước đầu xe bạn.',
        'Giữ khoảng cách đủ xa, không bám sát. Thấy người lái quay đầu hay nghiêng xe là chuẩn bị phanh.'),
    30: ('Đường làng,|đàn bò ở phía trước', 12.5, (330, 195, 550, 255),
         'Gia súc di chuyển khó đoán: có thể đứng yên hoặc bất ngờ đi ngang qua đường.',
         'Giảm tốc từ xa, không bấm còi dồn dập, đi thật chậm qua và giữ khoảng cách an toàn.'),
    78: ('Đèn vừa xanh,|xe máy vẫn cố vượt đèn đỏ', 12.3, (615, 195, 700, 265),
         'Lúc đèn vừa chuyển, xe ở hướng kia vẫn cố lao qua cho kịp, ngay trước đầu xe bạn.',
         'Đèn vừa xanh: chờ một hai giây, nhìn các hướng cho chắc rồi mới đi.'),
    89: ('Xe đạp băng qua đường|không nhìn xe', 11.2, (270, 195, 375, 290),
         'Người đi xe đạp băng qua đường không quan sát, cắt ngang ngay phía trước bạn.',
         'Thấy xe đạp hay người đi bộ hướng ra đường: giảm tốc sớm và sẵn sàng nhường đường.'),
    32: ('Ban đêm bị đèn pha chói,|có người qua đường', 11.4, (395, 215, 465, 300),
         'Đèn pha xe ngược chiều làm lóa mắt, người đi bộ gần như biến mất trong vùng chói.',
         'Bị chói: giảm tốc ngay, nhìn về mép phải đường, không nhìn thẳng vào đèn, đi chậm đến khi nhìn rõ.'),
    2: ('Đèn đã xanh,|vẫn có người qua đường', 15.4, (345, 215, 395, 290),
        'Người đi bộ vượt đèn hoặc chưa qua hết vẫn còn trên vạch khi đèn bên bạn đã xanh.',
        'Đèn xanh vẫn phải nhường người còn trên vạch. Đi chậm, quan sát hết vạch rồi mới tăng tốc.'),
    13: ('Xe đạp từ vỉa hè|lao xuống qua đường', 10.2, (465, 235, 530, 295),
         'Người đi xe đạp từ vỉa hè có thể lao xuống đường bất ngờ, ngay trước mũi xe.',
         'Gần vạch qua đường: giảm tốc, để ý vỉa hè hai bên, sẵn sàng dừng nhường đường.'),
    36: ('Đường làng,|xe máy từ ngõ lao ra', 15.8, (605, 210, 755, 300),
         'Ngõ nhỏ bị tường che khuất: xe máy từ trong ngõ có thể lao thẳng ra đường.',
         'Qua đầu ngõ khuất tầm nhìn: giảm tốc, đi xa mép đường, sẵn sàng phanh.'),
    47: ('Nhường xe cứu thương,|xe bên trái lại tạt đầu', 15.9, (275, 225, 430, 300),
         'Lúc mọi người nhường xe ưu tiên, có xe lợi dụng tăng tốc, cắt ngang đầu xe bạn.',
         'Nhường xe ưu tiên nhưng chuyển làn từ từ, nhìn gương, giữ khoảng cách với xe xung quanh.'),
}
T_LEAD, T_FREEZE, T_AFTER, T_END = 1.0, 7.0, 2.5, 3.0
VOICE = os.path.join(HERE, 'vo')                                            # giọng đọc Vbee đã cắt theo đoạn
VO = {75: ('seg1', 'seg2', 'seg3'), 87: ('seg4', 'seg5', 'seg6'), 33: ('s33a', 's33b', 's33c'), 18: ('s18a', 's18b', 's18c'), **{i: (f's{i}a', f's{i}b', f's{i}c') for i in (42, 1, 5, 30, 78, 89, 32, 2, 13, 36, 47)}}
VO_END = 'seg7'


def dur(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout)
VY, VH = 560, 608                                                     # khung video 1080x608
_f = {}


def font(p, s):
    if (p, s) not in _f: _f[(p, s)] = ImageFont.truetype(p, s)
    return _f[(p, s)]


def wrap(d, text, f, width):
    if '|' in text: return sum((wrap(d, t, f, width) for t in text.split('|')), [])
    out, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width or not cur: cur = t
        else: out.append(cur); cur = w
    return out + ([cur] if cur else [])


def ease(x): x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3


def frames_of(sid, t0, t1):
    """Đọc khung hình clip từ t0 đến t1 (giây), đã phóng lên 1080x608."""
    p = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t0:.3f}', '-to', f'{t1:.3f}', '-i', f'{WWW}/videos/th{sid:03d}.mp4',
                        '-vf', f'fps={FPS},scale={W}:{VH}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True)
    n = W * VH * 3
    return [Image.frombytes('RGB', (W, VH), p.stdout[i:i + n]) for i in range(0, len(p.stdout) - n + 1, n)]


def base(head, sid):
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    chip = f'Tình huống nguy hiểm · số {sid}/120'; fc = font(F7, 36); tw = d.textlength(chip, font=fc)
    d.rounded_rectangle((60, 150, 60 + tw + 60, 216), 33, fill=RED); d.text((90, 183), chip, font=fc, fill=WHITE, anchor='lm')
    y = 250
    for ln in wrap(d, head, font(F7, 64), RX - 60):
        d.text((60, y), ln, font=font(F7, 64), fill=NAVY); y += 82
    return im


def compose(bg, vid, t_in_freeze=None, box=None, panel=None, prompt=None, zoom=0.0):
    im = bg.copy(); d = ImageDraw.Draw(im)
    if zoom > 0 and box is not None:                                  # phóng dần về phía vùng nguy hiểm
        s0 = W / 854; cx = (box[0] + box[2]) / 2 * s0; cy = (box[1] + box[3]) / 2 * s0
        z = 1 + zoom; cw, ch = W / z, VH / z
        lx = min(max(cx - cw / 2, 0), W - cw); ly = min(max(cy - ch / 2, 0), VH - ch)
        vid = vid.crop((int(lx), int(ly), int(lx + cw), int(ly + ch))).resize((W, VH), Image.LANCZOS)
        bx = [(box[0] * s0 - lx) * z, (box[1] * s0 - ly) * z, (box[2] * s0 - lx) * z, (box[3] * s0 - ly) * z]
    elif box is not None:
        s0 = W / 854; bx = [v * s0 for v in box]
    im.paste(vid, (0, VY))
    if t_in_freeze is not None:
        x0, y0, x1, y1 = [int(v) for v in bx]
        y0 += VY; y1 += VY
        pulse = 0.5 + 0.5 * math.sin(t_in_freeze * 7)
        w = 6 + int(4 * pulse)
        d.rounded_rectangle((x0, y0, x1, y1), 24, outline=RED, width=w)
        lab = 'NGUY HIỂM'; fl = font(F7, 40); tw = d.textlength(lab, font=fl)
        ly = y0 - 66 if y0 - 66 > VY else y1 + 12
        d.rounded_rectangle((x0, ly, x0 + tw + 44, ly + 56), 14, fill=RED); d.text((x0 + 22, ly + 28), lab, font=fl, fill=WHITE, anchor='lm')
    y = VY + VH + 40
    if prompt:
        d.text((60, y), prompt, font=font(F7, 46), fill=NAVY)
    if panel:
        a, warn, fix, tfix = panel
        fe = font(F5, 42)
        for title, text, k in (('Cảnh báo', warn, 0), ('Cách xử lý', fix, 1)):
            s = ease((a - k * tfix) / 0.4)
            if s <= 0: continue
            lines = wrap(d, text, fe, RX - 150); hgt = len(lines) * 54 + 96
            yy = y + int((1 - s) * 30)
            d.rounded_rectangle((60, yy, RX, yy + hgt), 26, fill=WHITE if k else NAVY)
            d.text((96, yy + 24), title, font=font(F7, 40), fill=RED if not k else (34, 160, 90))
            ty = yy + 78
            for ln in lines: d.text((96, ty), ln, font=fe, fill=NAVY if k else WHITE); ty += 54
            y += hgt + 22
    return strip(im)


BADGES = os.path.join(os.path.dirname(HERE), 'badges')


def badge(kind, h):
    """Huy hiệu tải app (nền đen, viền xám) cao h px."""
    w = int(h * (3.0 if kind == 'ios' else 3.35)); s = 3                 # vẽ to gấp 3 rồi thu nhỏ cho mịn
    im = Image.new('RGBA', (w * s, h * s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w * s - 1, h * s - 1), int(h * s * 0.2), fill=(0, 0, 0, 255), outline=(166, 166, 166, 255), width=max(2, s * 2))
    lg = Image.open(os.path.join(BADGES, 'apple.png' if kind == 'ios' else 'googleplay_color.png')).convert('RGBA')
    ls = int(h * s * (0.62 if kind == 'ios' else 0.58)); lg = lg.resize((ls, ls), Image.LANCZOS)
    lx = int(h * s * 0.2); im.alpha_composite(lg, (lx, (h * s - ls) // 2))
    tx = lx + ls + int(h * s * 0.16)
    small, big = ('Tải về trên', 'App Store') if kind == 'ios' else ('TẢI NỘI DUNG TRÊN', 'Google Play')
    d.text((tx, int(h * s * 0.33)), small, font=font(F5, int(h * s * 0.2)), fill=WHITE, anchor='lm')
    d.text((tx, int(h * s * 0.66)), big, font=font(F7, int(h * s * 0.38)), fill=WHITE, anchor='lm')
    return im.resize((w, h), Image.LANCZOS)


def badges_row(h, gap):
    a, b = badge('ios', h), badge('android', h)
    row = Image.new('RGBA', (a.width + gap + b.width, h), (0, 0, 0, 0))
    row.alpha_composite(a, (0, 0)); row.alpha_composite(b, (a.width + gap, 0))
    return row


STRIP_Y = 452
_strip = {}


def strip(im):
    """Dải huy hiệu cố định ở đáy khung, có từ giây đầu tiên."""
    if 'r' not in _strip: _strip['r'] = badges_row(80, 22)
    r = _strip['r']; im.paste(r, ((W - r.width) // 2, STRIP_Y), r)
    return im


def frame_end():
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    ic = Image.open(ICON).convert('RGB').resize((280, 280), Image.LANCZOS)
    m = Image.new('L', (840, 840), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 839, 839), 190, fill=255); m = m.resize((280, 280), Image.LANCZOS)
    im.paste(ic, (400, 520), m)
    d.text((W / 2, 860), 'Luyện phản xạ với 120', font=font(F7, 70), fill=NAVY, anchor='mt')
    d.text((W / 2, 955), 'tình huống nguy hiểm', font=font(F7, 70), fill=NAVY, anchor='mt')
    d.text((W / 2, 1080), 'trong app Ôn thi GPLX, có chấm điểm phản xạ', font=font(F5, 42), fill=NAVY, anchor='mt')
    r = badges_row(130, 30); im.paste(r, ((W - r.width) // 2, 1180), r)
    d.text((W / 2, 1360), 'Miễn phí · tìm “Ôn thi GPLX”', font=font(F7, 50), fill=NAVY, anchor='mt')
    pill = 'Link tải ở phần bình luận'; fc = font(F7, 44); bw = int(d.textlength(pill, font=fc) + 100)
    d.rounded_rectangle(((W - bw) / 2, 1460, (W + bw) / 2, 1560), 50, fill=RED); d.text((W / 2, 1510), pill, font=fc, fill=WHITE, anchor='mm')
    return im


HOOK_T, REW_T = 1.4, 0.7                                                # giây: cảnh "gây sốc" đầu video, rồi tua lại


def hook_bg(sid):
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    chip = f'Tình huống nguy hiểm · số {sid}/120'; fc = font(F7, 36); tw = d.textlength(chip, font=fc)
    d.rounded_rectangle((60, 150, 60 + tw + 60, 216), 33, fill=RED); d.text((90, 183), chip, font=fc, fill=WHITE, anchor='lm')
    return im


def hook_frame(hbg, still, t, box):
    """0–HOOK_T giây: khung hình đúng lúc nguy hiểm, phóng to, khung đỏ nháy, chữ lớn bật ra, chớp trắng lúc mở."""
    im = compose(hbg, still, t, box, zoom=0.45)
    d = ImageDraw.Draw(im)
    k = ease(t / 0.25); sz = int(90 * (0.6 + 0.4 * k))
    for i, ln in enumerate(('BẠN CÓ', 'PHANH KỊP?')):
        yy = 232 + i * int(sz * 1.32)
        d.text((W / 2 + 4, yy + 4), ln, font=font(F7, sz), fill=NAVY, anchor='mt')
        d.text((W / 2, yy), ln, font=font(F7, sz), fill=RED, anchor='mt')
    d.text((W / 2, VY + VH + 60), 'Chỉ có khoảng 1 giây', font=font(F7, 64), fill=NAVY, anchor='mt')
    d.text((W / 2, VY + VH + 150), 'để nhận ra mối nguy này', font=font(F7, 64), fill=NAVY, anchor='mt')
    if 0.04 < t < 0.22:                                                   # chớp trắng (khung đầu giữ nguyên để làm ảnh bìa)
        a = 0.85 * (1 - (t - 0.04) / 0.18); im = Image.blend(im, Image.new('RGB', (W, H), WHITE), a)
    return strip(im)


def rewind_frame(hbg, vid, t):
    im = compose(hbg, vid.convert('L').convert('RGB'))
    d = ImageDraw.Draw(im)
    x, y = 70, VY + 40
    for k in range(2):
        d.polygon([(x + k * 44 + 40, y), (x + k * 44 + 40, y + 60), (x + k * 44, y + 30)], fill=WHITE)
    d.text((x + 110, y + 30), 'TUA LẠI', font=font(F7, 54), fill=WHITE, anchor='lm')
    for yy in range(VY, VY + VH, 6): d.line((0, yy, W, yy), fill=(40, 40, 40))  # vạch quét như băng tua
    d.text((W / 2, VY + VH + 50), 'Xem lại: tìm mối nguy trước khi nó xảy ra', font=font(F7, 46), fill=NAVY, anchor='mt')
    return strip(im)


def sfx(path, total):
    """Tiếng "bùm" lúc mở và tiếng tua băng, ghi ra wav."""
    import numpy as np
    sr = 44100; out = np.zeros(int(sr * total))
    t = np.arange(int(sr * 0.6)) / sr
    boom = (np.sin(2 * np.pi * 55 * t) * 0.9 + np.random.randn(t.size) * 0.25 * np.exp(-t * 30)) * np.exp(-t * 7)
    out[:boom.size] += boom
    t2 = np.arange(int(sr * REW_T)) / sr; ph = 2 * np.pi * np.cumsum(1800 - 1400 * t2 / REW_T) / sr
    whoosh = np.sin(ph) * 0.12 * np.sin(np.pi * t2 / REW_T) + np.random.randn(t2.size) * 0.05 * np.sin(np.pi * t2 / REW_T)
    i0 = int(sr * HOOK_T); out[i0:i0 + whoosh.size] += whoosh[:max(0, out.size - i0)]
    import wave
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(out, -1, 1) * 32000).astype('<i2').tobytes())


def render(sid):
    head, tf, box, warn, fix = CASES[sid]
    v_hook, v_warn, v_fix = [f'{VOICE}/{n}.mp3' for n in VO[sid]]
    v_end = f'{VOICE}/{VO_END}.mp3'
    d_hook, d_warn, d_fix, d_end = map(dur, (v_hook, v_warn, v_fix, v_end))
    bg = base(head, sid)
    lead = max(6.0, d_hook + 0.8)
    pre = frames_of(sid, max(0.0, tf - lead), tf)
    post = frames_of(sid, tf, min(SIMS[sid]['dur'] - 0.05, tf + T_AFTER))
    still = pre[-1]
    t_warn = 0.6; t_fix = t_warn + d_warn + 0.5                       # giây tính từ lúc dừng hình
    freeze = t_fix + d_fix + 0.8
    end_len = max(T_END, d_end + 0.6)
    n_hk, n_rw = int(HOOK_T * FPS), int(REW_T * FPS)
    n_pre, n_fr, n_post, n_end = len(pre), int(freeze * FPS), len(post), int(end_len * FPS)
    total = (n_hk + n_rw + n_pre + n_fr + n_post + n_end) / FPS
    hk = (n_hk + n_rw) / FPS
    t0 = hk + n_pre / FPS
    os.makedirs('/tmp/nhmusic', exist_ok=True)
    subprocess.run([sys.executable, MUSIC, f'{total:.2f}'], cwd='/tmp/nhmusic', check=True, capture_output=True)
    starts = [0.25, t0 + t_warn, t0 + t_fix, hk + (n_pre + n_fr + n_post) / FPS + 0.3]
    sfx('/tmp/nhmusic/sfx.wav', total)
    voices = [v_hook, v_warn, v_fix, v_end]
    fc = ''.join(f'[{i + 1}:a]aresample=44100,adelay={int(st * 1000)}|{int(st * 1000)},volume=1.6[v{i}];' for i, st in enumerate(starts))
    fc += ''.join(f'[v{i}]' for i in range(4)) + 'amix=inputs=4:normalize=0[vo];'
    fc += '[0:a]volume=0.08[mu];[5:a]aresample=44100,volume=1.0[fx];[mu][vo][fx]amix=inputs=3:normalize=0,loudnorm=I=-16:TP=-1.5[a]'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/nhmusic/music.wav', *sum((['-i', v] for v in voices), []), '-i', '/tmp/nhmusic/sfx.wav',
                    '-filter_complex', fc, '-map', '[a]', '-t', f'{total:.2f}', '-ar', '44100', '/tmp/nhmusic/mix.wav'], check=True)
    out = os.path.join(HERE, f'nguy-hiem-{sid:03d}.mp4'); tmp = out + '.part.mp4'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-i', '/tmp/nhmusic/mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22',
                          '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', tmp],
                         stdin=subprocess.PIPE)
    w = p.stdin.write
    hbg = hook_bg(sid)
    for i in range(n_hk): w(hook_frame(hbg, still, i / FPS, box).tobytes())
    back = pre[::-1][:int(4 * FPS)]
    for i in range(n_rw): w(rewind_frame(hbg, back[min(len(back) - 1, int(i * len(back) / n_rw))], i / FPS).tobytes())
    for f in pre: w(compose(bg, f, prompt='Bạn thấy nguy hiểm ở đâu?').tobytes())
    for i in range(n_fr):
        t = i / FPS
        w(compose(bg, still, t, box, (t - t_warn, warn, fix, t_fix - t_warn), zoom=0.35 * ease(t / 2.5)).tobytes())
    for f in post: w(compose(bg, f, panel=(99, warn, fix, 1)).tobytes())
    end = frame_end().tobytes()
    for _ in range(n_end): w(end)
    p.stdin.close(); assert p.wait() == 0
    os.replace(tmp, out); return out, total


if __name__ == '__main__':
    ids = [int(a) for a in sys.argv[1:]] or list(CASES)
    for s in ids: print(*render(s), flush=True)
