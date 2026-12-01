#!/usr/bin/env python3
"""Cắt 1 file Vbee (3 câu cách nhau bằng <break time=3s/>) thành 3 đoạn cho nguyhiem.py.
python3 vochia.py duong-dan.mp3 33   ->  vo/s33a.mp3, vo/s33b.mp3, vo/s33c.mp3"""
import re, subprocess, sys, os
src, sid = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
out = subprocess.run(['ffmpeg', '-i', src, '-af', 'silencedetect=noise=-40dB:d=1.5', '-f', 'null', '-'], capture_output=True, text=True).stderr
st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', out)]
d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]))
segs, a = [], 0.0
for s, e in zip(st, en):
    if s > 0.3:
        segs.append((a, s + 0.1))
    a = e - 0.1
if d - a > 0.5:
    segs.append((a, d))
if len(segs) != 3:
    sys.exit(f'Cần đúng 3 đoạn, tìm thấy {len(segs)}: {segs}')
for k, (x, y) in zip('abc', segs):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ss', f'{x:.2f}', '-to', f'{y:.2f}', '-b:a', '96k', f'{HERE}/vo/s{sid}{k}.mp3'], check=True)
    print(f's{sid}{k}', round(y - x, 2))
