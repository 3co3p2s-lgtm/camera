#!/bin/bash
# 가상 폰에서 음량 키 촬영·저장 확인
mkdir -p out; adb install -r -g debug.apk; adb logcat -c; adb emu geo fix 127 37.5
adb shell am start -n com.ppossha.cam/.MainActivity; sleep 25
adb shell settings list system | grep volume_music > out/vol0.txt; adb exec-out screencap -p > out/1-start.png
PID=$(adb shell pidof com.ppossha.cam); adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
node test/drive.mjs > out/drive.txt 2>&1
adb shell settings list system | grep volume_music > out/vol1.txt
for t in images video; do echo "== $t"; adb shell content query --uri content://media/external/$t/media --projection _display_name:relative_path:_size:is_pending; done > out/media.txt 2>&1
echo "== downloads" >> out/media.txt; adb shell content query --uri content://media/external/downloads --projection _display_name:relative_path:_size >> out/media.txt 2>&1
adb logcat -d | grep -iE 'E AndroidRuntime|chromium|crash|died|com.ppossha' | tail -80 > out/log.txt
cat out/*.txt
# 실제로 나눠 주는 서명된 파일도 설치해 확인
adb uninstall com.ppossha.cam; curl -sSfL -o live.apk "https://3co3p2s-lgtm.github.io/camera/app/ppossha.apk?t=$RANDOM"; sha256sum live.apk > out/live.txt
curl -sSfL -o v10.apk https://raw.githubusercontent.com/3co3p2s-lgtm/camera/5dc1aba/app/ppossha.apk; adb install -g v10.apk >> out/live.txt 2>&1   # 1.0 위에 덮어 설치되는지
adb install -r -g live.apk >> out/live.txt 2>&1; adb shell am start -n com.ppossha.cam/.MainActivity; adb shell dumpsys package com.ppossha.cam | grep versionName >> out/live.txt; sleep 90; adb shell input keyevent 24; sleep 25; adb exec-out screencap -p > out/8-live.png; adb shell input keyevent 24; sleep 15; adb exec-out screencap -p > out/9-live.png
adb shell content query --uri content://media/external/images/media --projection _display_name:_size >> out/live.txt; adb shell settings list system | grep volume_music >> out/live.txt; cat out/live.txt
