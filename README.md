# LGND Squad App

Mobile app for LGND Squad volunteers. Built with Expo / React Native.

<p align="center">
  <a href="https://apps.apple.com/br/app/id6762421460">
    <img alt="Download on the App Store" src="https://tools.applemediaservices.com/api/badges/download-on-the-app-store/black/en-us?size=250x83" height="56">
  </a>
  &nbsp;
  <a href="https://play.google.com/store/apps/details?id=com.lgndsquad">
    <img alt="Get it on Google Play" src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" height="56">
  </a>
</p>

## Download

| Platform | Link |
| --- | --- |
| iOS (iPhone / iPad) | [App Store](https://apps.apple.com/br/app/id6762421460) |
| Android | [Google Play](https://play.google.com/store/apps/details?id=com.lgndsquad) |

## Screenshots

<p align="center">
  <img src="docs/screenshots/01.jpg" width="150" alt="LGND Squad screenshot 1">
  <img src="docs/screenshots/02.jpg" width="150" alt="LGND Squad screenshot 2">
  <img src="docs/screenshots/03.jpg" width="150" alt="LGND Squad screenshot 3">
</p>
<p align="center">
  <img src="docs/screenshots/04.jpg" width="150" alt="LGND Squad screenshot 4">
  <img src="docs/screenshots/05.jpg" width="150" alt="LGND Squad screenshot 5">
  <img src="docs/screenshots/06.jpg" width="150" alt="LGND Squad screenshot 6">
</p>

---

## Prerequisites (macOS)

### 1. Homebrew

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

### 2. Node.js (via nvm — recommended)

```bash
brew install nvm
# Add to ~/.zshrc:
export NVM_DIR="$HOME/.nvm"
[ -s "$(brew --prefix nvm)/nvm.sh" ] && . "$(brew --prefix nvm)/nvm.sh"

nvm install 20
nvm use 20
```

### 3. Watchman

```bash
brew install watchman
```

### 4. Expo CLI & EAS CLI

```bash
npm install -g expo-cli eas-cli
```

---

## Installation

```bash
cd lgnd-squad-app
npm install
```

### Environment

```bash
cp .env.example .env
```

Edit `.env` and set `EXPO_PUBLIC_API_URL` to point to your running `lgnd-squad` backend:

```env
# Local backend via Docker
EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1

# Or production
# EXPO_PUBLIC_API_URL=https://squad.borri.com.br/api/v1
```

---

## Running in development

### Start the Metro bundler

```bash
npm start
```

Press `a` to open on a connected Android device/emulator, `i` for iOS simulator.

### Android (direct)

```bash
npm run android
```

### iOS (direct)

```bash
npm run ios
```

---

## Building locally — Android

### Requirements

- Java 17+: `brew install openjdk@17`
- Android Studio: download from https://developer.android.com/studio
  - In Android Studio → SDK Manager, install:
    - Android SDK Platform 35
    - Android SDK Build-Tools 35.0.0
    - Android Emulator + platform tools

Set environment variables in `~/.zshrc`:

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
```

Then reload: `source ~/.zshrc`

### Generate native Android project

```bash
npx expo prebuild --platform android --clean
```

### Build debug APK

```bash
cd android
./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

### Build release APK (unsigned)

```bash
cd android
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release-unsigned.apk
```

### Install on connected device

```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Building locally — iOS

### Requirements

- macOS with Xcode 15+: install from the App Store
- Xcode Command Line Tools:

```bash
xcode-select --install
```

- CocoaPods:

```bash
brew install cocoapods
```

### Generate native iOS project

```bash
npx expo prebuild --platform ios --clean
cd ios && pod install && cd ..
```

### Build via Xcode

1. Open `ios/lgnd-squad-app.xcworkspace` in Xcode.
2. Select your target device or simulator.
3. **Product → Run** (`Cmd+R`) for debug, or **Product → Archive** for a distribution build.

### Build from terminal (simulator)

```bash
xcodebuild \
  -workspace ios/lgnd-squad-app.xcworkspace \
  -scheme lgnd-squad-app \
  -configuration Debug \
  -destination 'platform=iOS Simulator,name=iPhone 16' \
  build
```

### Sign for device (requires Apple Developer account)

1. In Xcode, open **Signing & Capabilities** for the target.
2. Select your Team and ensure **Automatically manage signing** is checked.
3. Connect device, trust it, then **Product → Run**.

---

## Cloud builds with EAS (alternative to local builds)

EAS Build handles signing and native dependencies in the cloud.

```bash
# Login once
eas login

# Development build (installs expo-dev-client)
eas build --profile development --platform android
eas build --profile development --platform ios

# Preview APK / internal TestFlight
eas build --profile preview --platform android
eas build --profile preview --platform ios

# Production
eas build --profile production --platform android
eas build --profile production --platform ios
```

Profiles are defined in `eas.json`. The `preview` and `production` profiles target `https://squad.borri.com.br/api/v1`.

---

## Project ID

EAS project: `0385b871-ff4b-4b9b-b5f5-bdc745d75b18`  
Bundle ID (iOS): `com.lgndsquad`  
Package (Android): `com.lgndsquad`
