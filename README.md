# Ôn thi GPLX: bản đóng gói cho CH Play và App Store

Dự án Capacitor bọc nội dung web trong thư mục `www/` thành app Android và iOS. Mã app: `vn.onthibanglai.app`.

## Thư mục

- `www/`: toàn bộ app (giống bản web), gồm 120 video.
- `android/`, `ios/`: dự án gốc cho từng hệ máy.
- `.github/workflows/`: máy chủ GitHub dựng app (tab **Actions**).
- `store/`: biểu tượng, ảnh bìa, ảnh chụp màn hình, mô tả và chính sách quyền riêng tư để đăng kho.

## Dựng bản Android

1. Vào tab **Actions**, chọn **Android**, bấm **Run workflow**.
2. Khi chạy xong, tải tệp kết quả ở cuối trang của lần chạy đó: `.aab` để đưa lên CH Play, `.apk` để cài trực tiếp.

Muốn đưa lên CH Play, bản dựng phải được ký bằng khóa của bạn.

**Cách dễ nhất (không cần cài gì):** vào tab **Actions**, chọn **Tạo khóa ký Android**, bấm **Run workflow** (chỉ chạy một lần). Chạy xong, tải tệp `khoa-ky-android` ở cuối trang lần chạy đó, giải nén, mở `4-muc-secrets.txt` và làm theo: tạo 4 mục Secrets với giá trị ghi sẵn trong tệp. Giữ kỹ thư mục vừa tải; tệp trên GitHub tự xóa sau 1 ngày.

**Cách tự làm trên máy (cần Java):** Tạo khóa một lần trên máy bạn (cần Java) rồi giữ tệp và mật khẩu thật kỹ:

```
keytool -genkeypair -v -keystore upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Sau đó vào **Settings > Secrets and variables > Actions** của kho này, thêm 4 mục:

| Tên | Giá trị |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | nội dung tệp `upload.jks` mã hóa base64 (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.jks"))`) |
| `ANDROID_KEYSTORE_PASSWORD` | mật khẩu của tệp khóa |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | mật khẩu của khóa (thường trùng mật khẩu tệp) |

120 video (174 MB) được tách thành gói tài nguyên cài cùng app, vì phần chính của tệp `.aab` không được quá 200 MB.

## Dựng bản iPhone

Thêm 4 mục vào Secrets:

| Tên | Giá trị |
|---|---|
| `APPLE_TEAM_ID` | Team ID (developer.apple.com > Membership) |
| `ASC_KEY_ID` | Key ID của khóa App Store Connect API |
| `ASC_ISSUER_ID` | Issuer ID (App Store Connect > Users and Access > Integrations) |
| `ASC_KEY_P8` | toàn bộ nội dung tệp `AuthKey_XXXX.p8` (khóa cần quyền Admin để tự tạo chứng chỉ) |

Rồi vào **Actions > iOS > Run workflow**. Tích ô "upload" để gửi thẳng bản dựng lên TestFlight. Trước đó cần tạo app trong App Store Connect với bundle ID `vn.onthibanglai.app`.

Chưa có Secrets thì lần chạy chỉ dựng thử để kiểm tra dự án biên dịch được.

## Chạy thử tự động

Mỗi lần dựng, máy chủ GitHub cài app lên máy ảo Android (cả bản `.apk` lẫn bản cài từ `.aab`) rồi tự kiểm tra: mở app, đọc video, phát một tình huống, mở sa hình 3D, bấm nút quay lại. Bản iPhone được mở trên iPhone mô phỏng và chụp màn hình. Ảnh chụp nằm ở hai nhánh `chay-thu-android` và `chay-thu-ios` của kho này.

## Cập nhật nội dung app

Thay nội dung trong `www/`, đẩy lên nhánh `main`. Số bản dựng tự tăng theo số lần chạy; tên phiên bản sửa ở `android/app/build.gradle` (`versionName`) và `MARKETING_VERSION` trong dự án iOS.
