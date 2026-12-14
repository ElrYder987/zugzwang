# Zugzwang für Android

Eine schlanke Hülle (WebView) um die Live-Website https://elryder987.github.io/zugzwang/.
Inhalte und Funktionen kommen immer frisch von der Website; eine neue APK braucht es nur, wenn sich
an der Hülle selbst etwas ändert.

- Bauen: GitHub Actions (`.github/workflows/android.yml`) baut bei Änderungen in `android/` eine APK
  und veröffentlicht sie als Release. Download: https://github.com/ElrYder987/zugzwang/releases/latest/download/zugzwang.apk
- Signieren: fester Schlüssel `zugzwang-release.p12` (Alias `zugzwang`), Passwort im Workflow. Bewusst öffentlich: Die App enthält nichts Geheimes; der Schlüssel sorgt nur dafür, dass sich neue APKs über alte installieren lassen.
- Paket-ID: `io.github.elryder987.zugzwang.app`.
- Lokal: `gradle -p android assembleRelease` (Android SDK nötig).
- Brücke zur Website: `window.ZugzwangAndroid` (`openExternal`, `saveFile`, `version`), siehe `src/lib/platform.ts`.
  Die App sendet beim Pausieren/Fortsetzen `zugzwang-pause`/`zugzwang-resume`, damit der Geräte-Sync sofort abgleicht.
