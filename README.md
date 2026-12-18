# Win11 Emulator

A Windows 11-inspired **desktop simulator** built with React, Vite, and Capacitor. It runs as a web app and can be packaged in an Android WebView. It is not Microsoft Windows, does not emulate Windows hardware/CPU, and does not run Windows `.exe` programs.

## Features

- Touch-friendly responsive desktop, Start menu, taskbar, desktop shortcuts, context menus, and draggable/resizable app windows.
- Twelve simulated apps: File Explorer, Microsoft Edge-style browser, Notepad, Calculator, Settings, Paint, Terminal, Task Manager, Photos, Calendar, Clock, and Recycle Bin.
- Virtual folders and files with create, rename, copy, move-to-bin, restore, and permanent-delete operations.
- Desktop settings and app data stored locally in browser/device storage. The shell and seeded content are available offline after the first load; browsing external websites requires a network connection.
- PWA metadata and a service worker for offline shell caching.

## Run locally

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Vite prints the local URL. To build and serve the production bundle:

```sh
npm run build
npm run preview
```

## Tests

```sh
npm test
```

The Vitest suite covers the virtual file system, app/window/taskbar interactions, Start menu app launching, local persistence, simulated terminal commands, Settings, and Calculator behavior.

## Android packaging

The Android project is scaffolded under `android/` using Capacitor 8. To build a debug APK locally, install Android Studio with Android SDK Platform 36 and Build Tools, plus JDK 21 or newer, then run:

```sh
npm ci
npm run test
npm run cap:build
cd android
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. `npm run cap:build` builds the web assets and syncs them into the native project; it does not itself compile the APK. You can also open the native project in Android Studio with `npm run cap:open` and build/run it from there. The repository's Android workflow runs the same build and uploads the debug APK as an artifact.

## Simulator limitations

Files created inside the app live in its local virtual file system and browser/device storage; they are not automatically written into Android's shared storage. The browser app is a lightweight WebView-based experience, not a full Edge installation. Terminal output and Task Manager process data are simulated. Reboot/shutdown actions only affect the simulator UI. Windows executables and native Windows APIs are not supported.
