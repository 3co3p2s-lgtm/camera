#!/bin/bash
# 사용: build.sh <결과.apk> [debug]
set -euo pipefail
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[4-6]* | sort -V | tail -1); P="$ANDROID_HOME/platforms/android-34/android.jar"; W=$(mktemp -d)
"$BT/aapt2" compile --dir res -o "$W/res.zip"
"$BT/aapt2" link -o "$W/a.apk" -I "$P" --manifest AndroidManifest.xml --min-sdk-version 29 --target-sdk-version 34 ${2:+--debug-mode} "$W/res.zip"
javac -encoding UTF-8 -source 11 -target 11 -classpath "$P" -d "$W/c" $(find src -name '*.java')
"$BT/d8" --release --min-api 29 --lib "$P" --output "$W" $(find "$W/c" -name '*.class')
(cd "$W" && zip -qj a.apk classes.dex)
"$BT/zipalign" -f -p 4 "$W/a.apk" "$1"
