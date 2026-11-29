#!/usr/bin/env python3
"""Ảnh chụp màn hình CH Play 1080x1920: nền vàng, tiêu đề xanh đậm, màn hình app thật trong khung điện thoại."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
STORE = os.path.dirname(HERE)
RAW = '/tmp/shots'
F7, F5 = '/home/claude/advid/bvp-700.ttf', '/home/claude/advid/bvp-500.ttf'
YEL, NAVY, BEZEL = (255, 203, 46), (22, 41, 84), (24, 30, 44)
W, H = 1080, 1920

SHOTS = [
    ('01-xe-mau', f'{RAW}/demo7.png', 'Xe mẫu lái trước|từng bài sa hình', 'Sa hình ô tô hạng B, đủ 11 bài'),
    ('02-trang-chinh', f'{STORE}/play-1-trang-chinh.png', 'Đủ 600 câu,|ôn đúng hạng bạn thi', 'Số câu, thời gian, điểm đạt theo từng hạng'),
    ('03-che-do-de', f'{RAW}/easy10.png', 'Mới tập lái?|Chế độ dễ chỉ 4 nút', 'Trái, phải, đi, phanh. App tự vào số tiến, lùi'),
    ('04-cach-lam', f'{RAW}/lesson7.png', 'Cách làm và lỗi|trừ điểm từng bài', 'Có sơ đồ đường đi cho mỗi bài'),
    ('05-thi-thu', f'{STORE}/play-4-ket-qua.png', 'Thi thử đúng|cấu trúc đề từng hạng', 'Có đồng hồ, chấm điểm ngay khi nộp bài'),
    ('06-cac-muc', f'{STORE}/play-2-cac-muc.png', 'Ôn riêng câu điểm liệt,|câu làm sai', 'Cùng câu đã đánh dấu và câu hay sai'),
    ('07-cau-hoi', f'{STORE}/play-3-cau-hoi.png', 'Ôn theo chương,|biết ngay đúng sai', 'Lời giải thích cho từng câu'),
    ('08-buong-lai', f'{STORE}/play-5-sa-hinh.png', 'Buồng lái 3D,|số tự động và số sàn', 'Vô lăng, ga, phanh, côn, cần số'),
]


def wrap(d, text, f, width):
    if '|' in text:
        return sum((wrap(d, t, f, width) for t in text.split('|')), [])
    out, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width or not cur:
            cur = t
        else:
            out.append(cur); cur = w
    return out + ([cur] if cur else [])


def mask(w, h, r, s=3):
    m = Image.new('L', (w * s, h * s), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * s - 1, h * s - 1), r * s, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def make(name, src, head, sub):
    im = Image.new('RGB', (W, H), YEL); d = ImageDraw.Draw(im)
    fh, fs = ImageFont.truetype(F7, 80), ImageFont.truetype(F5, 44)
    y = 110
    for ln in wrap(d, head, fh, 940):
        d.text((W / 2, y), ln, font=fh, fill=NAVY, anchor='mt'); y += 110
    y += 14
    for ln in wrap(d, sub, fs, 940):
        d.text((W / 2, y), ln, font=fs, fill=NAVY, anchor='mt'); y += 58
    top = max(y + 40, 440)
    shot = Image.open(src).convert('RGB')
    ar = shot.width / shot.height
    sh = H - top - 70; sw = int(sh * ar)
    if sw > 800: sw = 800; sh = int(sw / ar)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    b, R = 18, 58
    x = (W - sw) // 2
    sd = Image.new('L', (W, H), 0)
    ImageDraw.Draw(sd).rounded_rectangle((x - b + 10, top - b + 24, x + sw + b + 10, top + sh + b + 24), R + b, fill=120)
    im.paste(Image.new('RGB', (W, H), (150, 110, 10)), (0, 0), sd.filter(ImageFilter.GaussianBlur(26)))
    im.paste(Image.new('RGB', (sw + 2 * b, sh + 2 * b), BEZEL), (x - b, top - b), mask(sw + 2 * b, sh + 2 * b, R + b))
    im.paste(shot, (x, top), mask(sw, sh, R))
    im.save(os.path.join(HERE, f'play-{name}.png'), optimize=True)


if __name__ == '__main__':
    for s in SHOTS:
        make(*s)
    print('ok')
