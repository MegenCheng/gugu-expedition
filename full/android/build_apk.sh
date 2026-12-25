#!/usr/bin/env bash
# 菇菇远征 · Android APK 构建脚本（不使用 Gradle：aapt2 + javac + d8 + zipalign + apksigner）
# 依赖 D:/andtools 下的 JDK 17 与 Android SDK（platform android-34 / build-tools 34.0.0）
# 说明：Android 构建工具在 Windows 上不支持中文路径，因此中间产物放在 ASCII 临时目录构建，最后拷回 release/
set -euo pipefail

ROOT="D:/工作/小游戏/full"
AND="$ROOT/android"
OUT="$ROOT/release"
SDK="/d/andtools/sdk"
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
JDK="/d/andtools/jdk-17.0.21+9/bin"
JAVA="$JDK/java.exe"
JAVAC="$JDK/javac.exe"
KEYTOOL="$JDK/keytool.exe"
if command -v cygpath >/dev/null 2>&1 && [ -n "${LOCALAPPDATA:-}" ]; then
  WORK="$(cygpath -u "$LOCALAPPDATA")/Temp/gugu_android_build"
else
  WORK="/c/Users/cheng/AppData/Local/Temp/gugu_android_build"
fi
VER_NAME="2.0.0"
VER_CODE="16"
APK_NAME="gugu-expedition-v${VER_NAME}.apk"
KS="$AND/gugu-release.keystore"
KS_PASS="gugugugu2026"

rm -rf "$WORK"
mkdir -p "$WORK/assets/www/js" "$WORK/classes" "$WORK/dex" "$WORK/gen" "$OUT"

echo "== 1/7 拷贝资源到构建目录: $WORK"
cp -r "$AND/res" "$WORK/res"
cp "$AND/AndroidManifest.xml" "$WORK/AndroidManifest.xml"
cp -r "$AND/src" "$WORK/src"
cp "$ROOT/index.html" "$ROOT/style.css" "$WORK/assets/www/"
cp "$ROOT"/js/*.js "$WORK/assets/www/js/"
mkdir -p "$WORK/assets/www/assets"
cp -r "$ROOT/assets/art" "$WORK/assets/www/assets/"

echo "== 2/7 aapt2 compile & link"
"$BT/aapt2.exe" compile --dir "$WORK/res" -o "$WORK/res.zip"
"$BT/aapt2.exe" link -o "$WORK/base.apk" -I "$PLATFORM" \
  --manifest "$WORK/AndroidManifest.xml" -R "$WORK/res.zip" -A "$WORK/assets" \
  --java "$WORK/gen" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VER_CODE" --version-name "$VER_NAME" --auto-add-overlay

echo "== 3/7 javac"
"$JAVAC" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLATFORM" -d "$WORK/classes" \
  "$WORK/gen/com/gugu/expedition/R.java" "$WORK/src/com/gugu/expedition/MainActivity.java" 2>&1 | grep -v "bootstrap class path" || true

echo "== 4/7 d8 → classes.dex"
"$JAVA" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 24 --lib "$PLATFORM" \
  --output "$WORK/dex" $(find "$WORK/classes" -name "*.class")

echo "== 5/7 写入 dex & zipalign"
python - "$WORK/base.apk" "$WORK/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(dex, 'classes.dex')
print('classes.dex added')
PY
"$BT/zipalign.exe" -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"

echo "== 6/7 签名密钥"
if [ ! -f "$KS" ]; then
  "$KEYTOOL" -genkeypair -keystore "$KS" -alias gugu -keyalg RSA -keysize 2048 -validity 10950 \
    -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -dname "CN=GuGu Expedition, OU=Game, O=GuGu, L=Beijing, ST=Beijing, C=CN"
fi

echo "== 7/7 apksigner 签名并校验"
"$JAVA" -jar "$BT/lib/apksigner.jar" sign --ks "$KS" --ks-key-alias gugu \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --out "$WORK/signed.apk" "$WORK/aligned.apk"
"$JAVA" -jar "$BT/lib/apksigner.jar" verify --verbose "$WORK/signed.apk" | head -6
"$BT/aapt2.exe" dump badging "$WORK/signed.apk" | grep -E "^package|^sdkVersion|^targetSdkVersion|^application-label|^launchable-activity" || true
cp "$WORK/signed.apk" "$OUT/$APK_NAME"
cp "$OUT/$APK_NAME" "$OUT/菇菇远征-v${VER_NAME}.apk"
rm -f "$OUT"/gugu-expedition-v1.8.0.apk "$OUT"/菇菇远征-v1.8.0.apk "$OUT"/gugu-expedition-v1.9.0.apk "$OUT"/菇菇远征-v1.9.0.apk "$OUT"/gugu-expedition-v1.9.1.apk "$OUT"/菇菇远征-v1.9.1.apk "$OUT"/gugu-expedition-v1.9.2.apk "$OUT"/菇菇远征-v1.9.2.apk "$OUT"/gugu-expedition-v1.9.2.apk "$OUT"/菇菇远征-v1.9.2.apk
ls -la "$OUT/$APK_NAME" "$OUT/菇菇远征-v${VER_NAME}.apk"
