#!/bin/bash
# 가상 폰에서 음량 키 촬영·저장 확인
mkdir -p out; adb install -r -g debug.apk; adb logcat -c
adb shell am start -n com.ppossha.cam/.MainActivity; sleep 25
adb shell settings list system | grep volume_music > out/vol0.txt; adb exec-out screencap -p > out/1-start.png
PID=$(adb shell pidof com.ppossha.cam); adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
node test/drive.mjs > out/drive.txt 2>&1
adb shell settings list system | grep volume_music > out/vol1.txt
for t in images video; do echo "== $t"; adb shell content query --uri content://media/external/$t/media --projection _display_name:relative_path:_size:is_pending; done > out/media.txt 2>&1
echo "== downloads" >> out/media.txt; adb shell content query --uri content://media/external/downloads --projection _display_name:relative_path:_size >> out/media.txt 2>&1
adb logcat -d | grep -iE 'E AndroidRuntime|chromium|crash|died|com.ppossha' | tail -80 > out/log.txt
cat out/*.txt
