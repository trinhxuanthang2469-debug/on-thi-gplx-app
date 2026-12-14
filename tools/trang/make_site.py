"""Dựng trang chủ (giới thiệu app), trang chính sách quyền riêng tư, sitemap và robots cho site/.
Sửa nội dung chính sách ở tools/trang/chinh-sach.html rồi chạy: python3 tools/trang/make_site.py"""
import json, pathlib
R = pathlib.Path(__file__).resolve().parents[2]
SITE = 'https://on-thi-gplx-chinh-sach.netlify.app'
PLAY = 'https://play.google.com/store/apps/details?id=vn.onthibanglai.app'
IOS = 'https://apps.apple.com/app/id6839920481'
CS = (R / 'tools/trang/chinh-sach.html').read_text(encoding='utf8')

CUR = [('A1', 25, 19, 21), ('A', 25, 19, 23), ('B1', 25, 19, 23), ('B', 30, 20, 27), ('C1', 35, 22, 32), ('C', 40, 24, 36),
       ('D1, D2, D', 45, 26, 41), ('BE, C1E, CE, D1E, D2E, DE', 45, 26, 41)]
NEXT = [('A1', 40, 27, 36), ('A', 40, 27, 36), ('B1', 50, 33, 45), ('B', 50, 33, 45), ('C1', 60, 40, 54), ('C', 70, 47, 63),
        ('D1, D2, D', 80, 53, 72), ('BE, C1E, CE, D1E, D2E, DE', 90, 60, 81)]

FAQ = [
 ('Thi lý thuyết bằng B bao nhiêu câu, đúng bao nhiêu câu thì đạt?',
  'Hiện nay đề hạng B có 30 câu, làm trong 20 phút, đúng từ 27 câu trở lên là đạt và không được sai câu điểm liệt. Từ ngày 1/3/2027, theo Thông tư 108/2026/TT-BCA, đề hạng B tăng lên 50 câu, làm trong 33 phút, đạt từ 45 câu.'),
 ('Thi bằng xe máy A1 bao nhiêu câu?',
  'Hiện nay đề hạng A1 có 25 câu, làm trong 19 phút, đạt từ 21 câu. Từ ngày 1/3/2027 tăng lên 40 câu, 27 phút, đạt từ 36 câu.'),
 ('Còn thi mô phỏng 120 tình huống không?',
  'Không. Từ ngày 1/7/2026 phần thi mô phỏng tình huống giao thông trên máy tính đã được bỏ. Thí sinh ô tô thi lần lượt lý thuyết, sa hình, đường trường; đạt phần trước mới được thi phần sau. App vẫn giữ 120 tình huống để bạn luyện phản xạ nếu muốn.'),
 ('Câu điểm liệt là gì?',
  'Là những câu về tình huống mất an toàn giao thông nghiêm trọng. Trong đề hiện hành có 1 câu điểm liệt, trả lời sai câu này là trượt dù đủ điểm. Bộ 600 câu có 60 câu điểm liệt, app có mục ôn riêng.'),
 ('App có mất phí không, có cần mạng không?',
  'App miễn phí, có quảng cáo sau khi nộp bài thi thử. Không cần tạo tài khoản. Sau khi cài, bạn ôn lý thuyết và thi thử được cả khi không có mạng.'),
 ('Tôi là thầy dạy lái, dùng app với học viên thế nào?',
  'Thầy lấy một mã lớp ở trang Dành cho thầy, gửi cho học viên. Học viên nhập mã trong app, thầy xem được từng em đã thi thử bao nhiêu bài, đạt bao nhiêu bài và sai câu điểm liệt bao nhiêu lần.'),
]

def table(rows):
    return ''.join(f'<tr><th scope="row">{h}</th><td>{n} câu</td><td>{m} phút</td><td>{p}/{n}</td></tr>' for h, n, m, p in rows)

ld = [
 {'@context': 'https://schema.org', '@type': 'MobileApplication', 'name': 'Ôn thi GPLX: 600 câu, sa hình',
  'operatingSystem': 'ANDROID, IOS', 'applicationCategory': 'EducationalApplication', 'inLanguage': 'vi',
  'url': SITE + '/', 'image': SITE + '/anh/gioi-thieu.png', 'downloadUrl': [PLAY, IOS],
  'description': 'Ôn 600 câu lý thuyết lái xe cho 15 hạng A1 đến DE, thi thử đúng cấu trúc đề, sa hình và đường trường 3D.',
  'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'VND'},
  'publisher': {'@type': 'Organization', 'name': 'Công ty Cổ phần Y Dược Thanh Hải'}},
 {'@context': 'https://schema.org', '@type': 'FAQPage',
  'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]},
]

STORE = f'''<div class="kho">
<a class="nut-kho" href="{PLAY}" rel="noopener"><img src="/anh/googleplay.svg" alt="" width="22" height="22"><span><small>Tải trên</small>Google Play</span></a>
<a class="nut-kho" href="{IOS}" rel="noopener"><img src="/anh/apple.svg" alt="" width="22" height="22"><span><small>Tải trên</small>App Store</span></a>
</div>'''

CSS = '''@font-face{font-family:BVP;src:url(/fonts/bvp-400.woff2) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:BVP;src:url(/fonts/bvp-700.woff2) format("woff2");font-weight:700;font-display:swap}
:root{--vang:#FFCB2E;--xanh:#162954;--lam:#2459E0;--nen:#F8FAFC;--mo:#475569;--vien:#E2E8F0}
*{box-sizing:border-box}
body{margin:0;font:17px/1.6 BVP,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--xanh);background:var(--nen)}
a{color:var(--lam)}
h1,h2,h3{line-height:1.2;margin:0 0 12px}
.w{max-width:68rem;margin:0 auto;padding:0 20px}
.hero{background:var(--vang)}
.hero .w{display:grid;grid-template-columns:1.1fr .9fr;gap:24px;align-items:center;padding-top:40px;padding-bottom:40px}
.hero h1{font-size:clamp(2rem,5vw,3.2rem);font-weight:700;letter-spacing:-.01em}
.hero p{font-size:1.15rem;max-width:34rem;margin:0 0 22px}
.hero .w>img{width:100%;height:auto;display:block}
.nut-kho img{flex:none}
.kho{display:flex;flex-wrap:wrap;gap:12px}
.nut-kho{display:inline-flex;align-items:center;gap:10px;background:var(--xanh);color:#fff;text-decoration:none;border-radius:14px;padding:10px 18px 10px 14px;font-weight:700;font-size:1.05rem;line-height:1.1}
.nut-kho small{display:block;font-weight:400;font-size:.75rem;opacity:.85}
.nut-kho:focus-visible,.nut:focus-visible{outline:3px solid var(--lam);outline-offset:3px}
.nho{font-size:.92rem;color:var(--xanh);opacity:.85;margin:14px 0 0}
section{padding:44px 0}
section h2{font-size:clamp(1.5rem,3vw,2rem)}
.lead{color:var(--mo);max-width:44rem;margin:0 0 24px}
.the{display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:14px}
.the div{background:#fff;border:1px solid var(--vien);border-radius:18px;padding:18px 18px 14px}
.the h3{font-size:1.08rem;margin-bottom:6px}
.the p{margin:0;color:var(--mo);font-size:.97rem}
.anh{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 12px;scroll-snap-type:x mandatory}
.anh figure{margin:0;flex:0 0 12.5rem;scroll-snap-align:start}
.anh img{width:100%;height:auto;border-radius:22px;border:1px solid var(--vien);display:block;background:#fff}
.anh figcaption{font-size:.9rem;color:var(--mo);text-align:center;margin-top:6px}
.moc{display:grid;grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));gap:14px}
.moc div{background:#fff;border-left:6px solid var(--vang);border-radius:14px;padding:16px 18px}
.moc b{display:block;font-size:1.05rem}
.moc p{margin:4px 0 0;color:var(--mo);font-size:.97rem}
.bang{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(20rem,100%),1fr));gap:18px}
.bang>div{min-width:0}
.bang>div{background:#fff;border:1px solid var(--vien);border-radius:18px;padding:16px;overflow-x:auto}
.bang h3{font-size:1.05rem}
table{border-collapse:collapse;width:100%;font-size:.95rem}
th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--vien);white-space:nowrap}
thead th{color:var(--mo);font-weight:400;font-size:.85rem}
tbody th{font-weight:700;white-space:normal;min-width:4.5rem}
@media(max-width:420px){th,td{padding:8px 4px;font-size:.9rem}}
details{background:#fff;border:1px solid var(--vien);border-radius:14px;padding:14px 18px;margin:0 0 10px}
summary{font-weight:700;cursor:pointer}
details p{margin:10px 0 0;color:var(--mo)}
.hai{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(18rem,100%),1fr));gap:16px}
.hai>div{border-radius:20px;padding:22px}
.hai .v{background:var(--vang)}.hai .x{background:var(--xanh);color:#fff}
.hai .x a.nut{background:#fff;color:var(--xanh)}
.hai p{margin:0 0 16px}
.nut{display:inline-block;background:var(--xanh);color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px}
.cs{background:#fff;border-top:1px solid var(--vien)}
.cs .w{max-width:46rem}
.cs h3{font-size:1.05rem;margin-top:22px}
.cs a{overflow-wrap:anywhere}
.mo{color:var(--mo);font-size:.92rem}
footer{background:var(--xanh);color:#fff;padding:28px 0;font-size:.92rem}
footer a{color:#fff}
footer p{margin:0 0 6px;opacity:.9}
@media(max-width:720px){.hero .w{grid-template-columns:1fr;padding-top:28px}.hero .w>img{max-width:22rem;margin:0 auto}}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}'''

HEAD = lambda title, desc, path, extra='': f'''<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{SITE}{path}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/anh/icon-180.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="vi_VN">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}/anh/gioi-thieu.png">
<meta name="theme-color" content="#FFCB2E">
{extra}<style>
{CSS}
</style>
</head>'''

FOOT = '''<footer><div class="w">
<p><b>Ôn thi GPLX</b> do Công ty Cổ phần Y Dược Thanh Hải phát hành. Liên hệ: <a href="mailto:trinhxuanthang2469@gmail.com">trinhxuanthang2469@gmail.com</a></p>
<p>Ứng dụng hỗ trợ ôn tập, không phải ứng dụng của cơ quan nhà nước. Quy định có thể thay đổi, hãy đối chiếu thông báo chính thức của cơ quan sát hạch.</p>
<p><a href="/chinh-sach-quyen-rieng-tu/">Chính sách quyền riêng tư</a> · <a href="/dang-ky/?nguon=web">Đăng ký học lái xe</a> · <a href="/thay-giao/">Dành cho thầy dạy lái</a></p>
</div></footer>'''

TITLE = 'Ôn thi GPLX 600 câu, sa hình 3D: app ôn thi bằng lái xe miễn phí'
DESC = 'App ôn thi giấy phép lái xe miễn phí: 600 câu lý thuyết có giải thích, thi thử đúng cấu trúc đề 15 hạng A1, A, B, C1, C, D, cả đề mới từ 1/3/2027, sa hình và đường trường 3D, dùng không cần mạng.'

index = HEAD(TITLE, DESC, '/', '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>\n') + f'''
<body>
<header class="hero"><div class="w">
<div>
<h1>Ôn thi GPLX: 600 câu lý thuyết, sa hình 3D</h1>
<p>App ôn thi bằng lái xe miễn phí cho đủ 15 hạng, từ xe máy A1 đến ô tô DE. Thi thử đúng cấu trúc đề, giải thích từng câu, ôn được cả khi không có mạng.</p>
{STORE}
<p class="nho">Android 7 trở lên · iPhone iOS 15 trở lên</p>
</div>
<img src="/anh/xe-mau.webp" width="425" height="380" alt="Xe ô tô mô hình chạy trên sa hình có biển báo và cọc tiêu">
</div></header>

<main>
<section><div class="w">
<h2>Trong app có gì</h2>
<p class="lead">Câu hỏi lấy nguyên từ Bộ 600 câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ do Cục Cảnh sát giao thông công bố năm 2025.</p>
<div class="the">
<div><h3>Đủ 600 câu, có giải thích</h3><p>Học theo 6 chương, mỗi câu có lời giải thích ngắn và mẹo ghi nhớ. Tìm câu hỏi theo từ khóa.</p></div>
<div><h3>Thi thử đúng cấu trúc đề</h3><p>Mỗi hạng đúng số câu, thời gian, điểm đạt. Có 21 đề cố định hạng B và chế độ đề áp dụng từ 1/3/2027.</p></div>
<div><h3>60 câu điểm liệt</h3><p>Ôn riêng câu điểm liệt, câu làm sai, câu đã đánh dấu và những câu nhiều người hay nhầm.</p></div>
<div><h3>Sa hình ô tô 3D</h3><p>Ngồi trong buồng lái với vô lăng, ga, phanh, số tự động và số sàn. 11 bài sa hình có xe mẫu lái trước.</p></div>
<div><h3>Sa hình xe máy, đường trường</h3><p>Vòng số 8, đường thẳng, vạch cản, đường gồ ghề. Lái đường phố 4 làn với 11 tình huống chấm điểm.</p></div>
<div><h3>Biển báo, mức phạt</h3><p>Tra cứu biển báo, đèn cảnh báo trên táp-lô và mức phạt theo Nghị định 168/2024/NĐ-CP.</p></div>
</div>
</div></section>

<section style="padding-top:0"><div class="w">
<div class="anh" role="list" aria-label="Ảnh màn hình app">
<figure role="listitem"><img src="/anh/trang-chinh.webp" width="432" height="768" loading="lazy" alt="Trang chính: chọn hạng B, 30 câu, 20 phút, điểm đạt 27/30"><figcaption>Trang chính</figcaption></figure>
<figure role="listitem"><img src="/anh/cac-muc.webp" width="432" height="768" loading="lazy" alt="Các mục ôn: thi thử, câu điểm liệt, học theo chương"><figcaption>Các mục ôn</figcaption></figure>
<figure role="listitem"><img src="/anh/cau-hoi.webp" width="432" height="768" loading="lazy" alt="Màn hình một câu hỏi lý thuyết có giải thích"><figcaption>Câu hỏi có giải thích</figcaption></figure>
<figure role="listitem"><img src="/anh/ket-qua.webp" width="432" height="768" loading="lazy" alt="Kết quả thi thử"><figcaption>Kết quả thi thử</figcaption></figure>
<figure role="listitem"><img src="/anh/sa-hinh.webp" width="432" height="768" loading="lazy" alt="Sa hình ô tô 3D trong buồng lái"><figcaption>Sa hình 3D</figcaption></figure>
</div>
</div></section>

<section style="background:#fff"><div class="w">
<h2>Quy định mới cần biết</h2>
<p class="lead">Theo Nghị định 94/2026/NĐ-CP và Thông tư 108/2026/TT-BCA.</p>
<div class="moc">
<div><b>Từ 1/7/2026: bỏ thi mô phỏng</b><p>Ô tô thi lần lượt lý thuyết, sa hình, đường trường. Đạt phần trước mới được thi phần sau.</p></div>
<div><b>Từ 1/3/2027: đề lý thuyết dài hơn</b><p>Hạng B lên 50 câu trong 33 phút, đạt 45 câu. Hạng A1, A lên 40 câu trong 27 phút, đạt 36 câu.</p></div>
<div><b>Từ 1/3/2027: thi đường trường 12 bài</b><p>Đoạn đường sát hạch ô tô tối thiểu 5 km, đủ các tình huống ngã ba, ngã tư, đường nhánh ra đường chính.</p></div>
</div>
</div></section>

<section><div class="w">
<h2>Số câu, thời gian và điểm đạt từng hạng</h2>
<p class="lead">Điểm đạt là số câu trả lời đúng tối thiểu. Đề hiện hành áp dụng đến hết ngày 28/2/2027.</p>
<div class="bang">
<div><h3>Đề hiện hành</h3><table><thead><tr><th>Hạng</th><th>Số câu</th><th>Thời gian</th><th>Đạt</th></tr></thead><tbody>{table(CUR)}</tbody></table></div>
<div><h3>Đề từ 1/3/2027</h3><table><thead><tr><th>Hạng</th><th>Số câu</th><th>Thời gian</th><th>Đạt</th></tr></thead><tbody>{table(NEXT)}</tbody></table></div>
</div>
</div></section>

<section style="background:#fff"><div class="w">
<h2>Câu hỏi thường gặp</h2>
{''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q, a in FAQ)}
</div></section>

<section><div class="w">
<div class="hai">
<div class="v"><h2>Muốn học lái xe?</h2><p>Để lại số điện thoại, trung tâm đào tạo lái xe đối tác ở khu vực của bạn sẽ gọi tư vấn học phí và lịch khai giảng. Không mất phí đăng ký.</p><a class="nut" href="/dang-ky/?nguon=web">Đăng ký học lái xe</a></div>
<div class="x"><h2>Thầy dạy lái xe</h2><p>Lấy mã lớp miễn phí, gửi cho học viên và theo dõi kết quả thi thử của từng em ngay trên điện thoại.</p><a class="nut" href="/thay-giao/">Dành cho thầy</a></div>
</div>
</div></section>
</main>

<section class="cs" id="chinh-sach" aria-labelledby="chinh-sach-tieu-de"><div class="w">
{CS}
</div></section>
{FOOT}
</body>
</html>
'''
(R / 'site/index.html').write_text(index, encoding='utf8')

cs_page = HEAD('Chính sách quyền riêng tư: Ôn thi GPLX', 'Chính sách quyền riêng tư của ứng dụng Ôn thi GPLX: dữ liệu lưu trên thiết bị, quảng cáo, đăng ký học lái xe và Học cùng thầy.', '/chinh-sach-quyen-rieng-tu/') + f'''
<body>
<main class="cs"><div class="w" style="padding-top:32px;padding-bottom:40px">
<p><a href="/">← Ôn thi GPLX</a></p>
{CS.replace('<h2 id="chinh-sach-tieu-de">', '<h1>').replace('</h2>', '</h1>', 1)}
</div></main>
{FOOT}
</body>
</html>
'''
(R / 'site/chinh-sach-quyen-rieng-tu/index.html').write_text(cs_page, encoding='utf8')
(R / 'store/chinh-sach-quyen-rieng-tu.html').write_text(cs_page, encoding='utf8')

(R / 'site/robots.txt').write_text(f'User-agent: *\nDisallow: /quan-tri/\nDisallow: /cam-on/\n\nSitemap: {SITE}/sitemap.xml\n', encoding='utf8')
urls = ['/', '/dang-ky/', '/thay-giao/', '/chinh-sach-quyen-rieng-tu/']
(R / 'site/sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + ''.join(f'<url><loc>{SITE}{u}</loc><lastmod>2026-12-15</lastmod></url>\n' for u in urls) + '</urlset>\n', encoding='utf8')
print('ok')
