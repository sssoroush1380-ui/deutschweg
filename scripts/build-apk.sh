#!/bin/sh
# Builds the signed APK into release/. Needs ANDROID_HOME and the key folder release/android-signing-key.
set -e
cd "$(dirname "$0")/.."
K=$PWD/release/android-signing-key
export DW_KEYSTORE=$K/deutschweg.jks DW_KEYSTORE_PASSWORD=$(sed -n 's/.*PASSWORD: //p' "$K/README.txt")
npm run -s build
cd android && gradle -q assembleRelease && cp app/build/outputs/apk/release/app-release.apk ../release/Deutschweg-1.0.0.apk
