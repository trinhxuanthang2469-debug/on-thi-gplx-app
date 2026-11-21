#!/usr/bin/env bash
# Cài và chạy thử trên máy ảo: bản .apk (video trong app), rồi bản dựng từ .aab (video trong gói tài nguyên).
set -uo pipefail
PKG=vn.onthibanglai.app
mkdir -p shots
rc=0

echo "===== 1. Bản .apk ====="
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
node tools/smoke-android.mjs apk || rc=1
adb uninstall "$PKG" || true

echo "===== 2. Bản cài từ .aab (có gói video) ====="
# Khóa tạm chỉ để cài lên máy ảo, bỏ đi sau khi chạy xong
keytool -genkeypair -keystore "$RUNNER_TEMP/chay-thu.jks" -storepass android -keypass android -alias chaythu \
  -keyalg RSA -keysize 2048 -validity 2 -dname "CN=Chay thu" >/dev/null 2>&1
java -jar "$RUNNER_TEMP/bundletool.jar" build-apks --bundle android/app/build/outputs/bundle/debug/app-debug.aab \
  --output "$RUNNER_TEMP/app.apks" --connected-device \
  --ks "$RUNNER_TEMP/chay-thu.jks" --ks-pass pass:android --ks-key-alias chaythu --key-pass pass:android
java -jar "$RUNNER_TEMP/bundletool.jar" install-apks --apks "$RUNNER_TEMP/app.apks"
adb shell pm path "$PKG"
node tools/smoke-android.mjs aab || rc=1

adb logcat -d -t 400 '*:E' > shots/logcat-loi.txt 2>/dev/null || true
exit $rc
