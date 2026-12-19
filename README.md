# Win11 Emulator

A Windows 11-inspired **desktop simulator** built with React, Vite, and Capacitor. It runs as a web app and can be packaged in an Android WebView. It is not Microsoft Windows, does not emulate Windows hardware/CPU, and does not run Windows `.exe` programs.

## Features

- Touch-friendly responsive desktop, Start menu, taskbar, desktop shortcuts, context menus, and draggable/resizable app windows.
- Sixteen built-in apps: File Explorer, an Edge-style browser, Office Workspace, Offline Arcade, Media Player, Notepad, Calculator, Settings, Device Center, Paint, Terminal, Task Manager, Photos, Calendar, Clock, and Recycle Bin.
- **Office Workspace** combines a rich-text document editor, a formula-enabled spreadsheet with CSV import/export, and an editable slide builder with presentation mode. Drafts and app data stay in local device storage; documents, CSVs, and presentation files can also be saved into the simulator’s virtual Documents folder.
- **Offline Arcade** includes playable Klondike Solitaire, Minesweeper, 2048, and Snake, with touch/keyboard controls and locally saved best scores or times. No sign-in or network is needed.
- **Media Player** opens local audio/video files for browser-supported playback. The playlist exists only for the current window session; selected media is not uploaded or copied into the virtual file system.
- Android Device Center integrations for opt-in camera capture, a one-time approximate location read, device/battery/network status, haptics, orientation, app-window brightness, media volume, system settings shortcuts, local notifications, and native sharing.
- A user-approved Home-app setup through Android’s system role picker, plus an optional Windows-inspired home-screen wallpaper. The app never silently changes the default launcher.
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

The Vitest suite covers the virtual file system, app/window/taskbar interactions, Start menu app launching, local persistence, simulated terminal commands, Settings, Calculator, Office formula/CSV/document-sanitization helpers, offline-game rules, and local-media utilities. Native Android permissions and hardware features need a device or emulator for end-to-end testing.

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

### Android Home app and device permissions

Open **Device Center** from Start in the installed Android app. Choose **Set as Home app** to open Android's Home-role confirmation; select Win11 Emulator there if you want it to handle the Home action. On older Android versions the app opens the Home-app settings page instead. You can switch back at any time in Android Settings. The separate wallpaper button requests Android to apply the current desktop wallpaper to the phone Home screen.

Camera and approximate location are requested only when you choose capture or a one-time location read. Camera photos are kept in the app's local virtual Pictures folder; location is shown in the session and is not saved or transmitted. Notifications request Android's notification permission only when scheduled. Privacy & security in Settings shows native permission state and offers explicit permission requests. No microphone access or background location is used. System-owned Wi-Fi/Bluetooth controls open Android Settings instead of trying to change them silently.

The web preview intentionally cannot take the Android Home role or change phone settings and disables Android-only controls. The native Android implementation has not been manually tested on a physical device in this development environment.

## Simulator limitations

Files created inside the app live in its local virtual file system and browser/device storage; they are not automatically written into Android's shared storage. Office Workspace is a lightweight local editor, not Microsoft Office: it handles HTML documents, CSV spreadsheets, and this simulator’s `.slides.json` format, not DOCX/XLSX/PPTX files. Media playback depends on the codecs supported by the device browser. The browser app is a lightweight WebView-based experience, not a full Edge installation. Terminal output and Task Manager process data are simulated. Reboot/shutdown actions only affect the simulator UI. Windows executables and native Windows APIs are not supported.
