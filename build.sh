#!/usr/bin/env bash
# BundaCare by Arunika Group — manual APK build (aapt2 + javac + d8 + apksigner)
# Regenerates HTML from mockup+fragments, bundles offline CSS/fonts, then packages.
set -euo pipefail
cd "$(dirname "$0")"

export JAVA_HOME="$HOME/tools/jdk17"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$HOME/tools/android-sdk/build-tools/35.0.0"
AJAR="$HOME/tools/android-sdk/platforms/android-35/android.jar"
KS="${BUNDACARE_KEYSTORE:-bundacare.keystore}"
KSPASS="${BUNDACARE_KEYSTORE_PASSWORD:?Set BUNDACARE_KEYSTORE_PASSWORD}"
OUT="${OUT:-$PWD/BundaCare-Arunika-v1.9.7.apk}"

echo "[0/7] assemble html v1.9.7 (mockup mode terpisah + Arunika/Saweria) + icon"
python3 tools/build_html_v2.py
python3 tools/make_icon.py

rm -rf build
mkdir -p build/gen build/classes build/dex "$(dirname "$OUT")"

echo "[1/7] aapt2 compile"
"$BT/aapt2" compile --dir app/src/main/res -o build/res.zip

echo "[2/7] aapt2 link"
"$BT/aapt2" link -o build/app-base.apk \
  -I "$AJAR" \
  --manifest app/src/main/AndroidManifest.xml \
  -A app/src/main/assets \
  --java build/gen \
  build/res.zip

echo "[3/7] javac"
find build/gen app/src/main/java -name "*.java" > build/sources.txt
javac -encoding UTF-8 -cp "$AJAR" -d build/classes @build/sources.txt

echo "[4/7] d8"
"$BT/d8" --lib "$AJAR" --output build/dex $(find build/classes -name "*.class")

echo "[5/7] package + align"
cp build/app-base.apk build/app-unsigned.apk
( cd build/dex && zip -q ../app-unsigned.apk classes.dex )
"$BT/zipalign" -p -f 4 build/app-unsigned.apk build/app-aligned.apk

echo "[6/7] sign"
"$BT/apksigner" sign \
  --ks "$KS" --ks-key-alias bundacare \
  --ks-pass "pass:$KSPASS" --key-pass "pass:$KSPASS" \
  --out "$OUT" build/app-aligned.apk

echo "[7/7] verify"
"$BT/apksigner" verify --print-certs "$OUT" > build/certs.txt
head -4 build/certs.txt
"$BT/aapt2" dump badging "$OUT" > build/badging.txt
head -8 build/badging.txt
echo "APK OK: $OUT ($(stat -c%s "$OUT") bytes)"
