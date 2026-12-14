# Zugzwang für Android

Eine schlanke Hülle (WebView) um die Live-Website https://elryder987.github.io/zugzwang/.
Inhalte und Funktionen kommen immer frisch von der Website; eine neue APK braucht es nur, wenn sich
an der Hülle selbst etwas ändert.

- Bauen: GitHub Actions (`.github/workflows/android.yml`) baut bei Änderungen in `android/` eine APK
  und veröffentlicht sie als Release. Download: https://github.com/ElrYder987/zugzwang/releases/latest/download/zugzwang.apk
- Signieren: mit den Repo-Secrets `ANDROID_KEYSTORE_B64` (PKCS12, Alias `zugzwang`) und `ANDROID_KEYSTORE_PASSWORD`,
  falls vorhanden; sonst mit einem Debug-Schlüssel aus dem Actions-Cache.
- Lokal: `gradle -p android assembleRelease` (Android SDK nötig).
- Brücke zur Website: `window.ZugzwangAndroid` (`openExternal`, `saveFile`, `version`), siehe `src/lib/platform.ts`.
  Die App sendet beim Pausieren/Fortsetzen `zugzwang-pause`/`zugzwang-resume`, damit der Geräte-Sync sofort abgleicht.
