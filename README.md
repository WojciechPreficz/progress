# Forma RPG

Projekt osobistej aplikacji na Androida do treningów z hantlami i śledzenia nawyków. Po etapie 1 aplikacja otwiera lokalną bazę SQLite i udostępnia zakładki Dzisiaj, Trening, Postać i Ustawienia. [Plan implementacji](docs/plan-implementacji-android.md)

## Środowisko

| Narzędzie | Wersja |
| --- | --- |
| Node.js i npm | 24.15.0 i 11.12.1 |
| Expo SDK i pakiet `expo` | 58 i 58.1.3 |
| React Native, React i TypeScript | 0.88.2, 19.3.0 i 6.0.3 |
| ESLint i `eslint-config-expo` | 9.39.5 i 58.0.4 |
| Microsoft OpenJDK | 17.0.21.1 |
| Gradle Wrapper i Android Gradle Plugin | 9.4.1 i 9.2.1 |
| Wtyczka Kotlin Gradle | 2.2.10 |
| Android SDK | Platform 37.0, Build-Tools 37.0.0 i 36.0.0, Platform-Tools 37.0.3 |
| Android SDK Command-line Tools | 24.0 |
| Android NDK i CMake | 27.1.12297006 i 3.22.1 |

- Identyfikator wydania (`applicationId`) to `pl.wojtek.formarpg`.
- Identyfikator debug to `pl.wojtek.formarpg.dev`. Końcówkę ustawia Gradle w `android/app/build.gradle`.
- Gradle kompiluje z API 37. Minimalne API to 24, a docelowe to 36.
- Instalację zależności odtwarza `package-lock.json`. Kolejne moduły Expo dodawaj poleceniem `npx.cmd expo install <pakiet>`.

Szkielet utworzono w katalogu tymczasowym poleceniem `npx.cmd --yes create-expo-app@5.0.0 forma-rpg --template blank-typescript@sdk-58 --no-install --no-agents-md`. Pliki aplikacji przeniesiono do istniejącego repozytorium i uruchomiono w nim `npm.cmd install`, `npx.cmd expo install eslint eslint-config-expo --dev` i `npx.cmd expo prebuild --platform android --no-install`. [Licencja szablonu Expo](docs/licencja-szablonu-expo.txt)

Do zwykłych kompilacji używaj zapisanego katalogu `android/`. Przy aktualizacji Expo przejrzyj różnice w plikach natywnych przed przyjęciem zmian. [Lokalne kompilacje Expo](https://docs.expo.dev/guides/local-app-development/)

## Uruchomienie na telefonie przez USB

W PowerShell, w katalogu repozytorium, ustaw ścieżki dla bieżącej sesji. Poniższe wartości odpowiadają lokalnej instalacji narzędzi z etapu 0.

```powershell
$env:JAVA_HOME = Join-Path $env:LOCALAPPDATA 'FormaRPG\jdk\jdk-17.0.21.1+2'
$env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
npm.cmd ci
```

Włącz debugowanie USB w opcjach programistycznych Androida, podłącz odblokowany telefon kablem do transmisji danych i zaakceptuj komunikat autoryzacji na telefonie. `adb devices` powinno pokazać urządzenie ze stanem `device`. [Podłączenie telefonu z Androidem](https://developer.android.com/studio/run/device)

```powershell
adb devices
npx.cmd expo run:android --device --app-id pl.wojtek.formarpg.dev
```

Po instalacji sprawdź, czy otwiera się ekran „Dzisiaj”. Przy kolejnych zmianach w TypeScript wystarczy `npm.cmd start`, aby uruchomić Metro dla zainstalowanej wersji debug.

## Kompilacja debug bez telefonu

Po ustawieniu `JAVA_HOME` i `ANDROID_HOME` uruchom w katalogu repozytorium.

```powershell
.\android\gradlew.bat -p android :app:assembleDebug
```

Wynikowy plik to `android/app/build/outputs/apk/debug/app-debug.apk`.

Na Windows Gradle zapisuje pliki pośrednie CMake w krótkich ścieżkach `build/` dla aplikacji i `.cache/cxx/` dla bibliotek. Ustawia też limit długości ścieżek do plików obiektowych. Rozwiązuje to problemy Ninja z długimi ścieżkami podczas kompilacji zależności i kodu generowanego w etapie 1. [Kompilacja Androida na Windows](https://docs.swmansion.com/react-native-reanimated/docs/guides/building-on-windows/) · [Limit ścieżek CMake](https://cmake.org/cmake/help/latest/variable/CMAKE_OBJECT_PATH_MAX.html)

Gradle podpisuje APK debug lokalnym kluczem z `~/.android/debug.keystore`. Jeśli istnieje `android/app/debug.keystore` z wcześniejszej konfiguracji, Gradle używa go, aby zachować podpis już zbudowanych APK debug. [Podpisywanie wersji debug](https://developer.android.com/studio/publish/app-signing#debug-mode)

## Weryfikacja etapu 0

Wyniki z 15 grudnia 2026 r.

| Sprawdzenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npx.cmd expo install --check` | Zależności zgodne z Expo SDK 58. |
| `npx.cmd expo config --type public --json` | Potwierdzono nazwę „Forma RPG”, platformę Android i identyfikator `pl.wojtek.formarpg`. |
| `npm.cmd ci --dry-run --ignore-scripts --no-audit --no-fund` | Sprawdzono zgodność instalacji z plikiem blokady. |
| `npx.cmd expo export --platform android --output-dir <katalog-tymczasowy>` | Metro wygenerowało pakiet Hermes dla Androida. |
| `.\android\gradlew.bat -p android :app:assembleDebug --console=plain` | `BUILD SUCCESSFUL`. Pierwsza kompilacja trwała 17 min 49 s. |
| `aapt2 dump badging <apk>` | APK jest debuggowalny. Ma nazwę „Forma RPG”, identyfikator `pl.wojtek.formarpg.dev` oraz biblioteki dla `arm64-v8a`, `armeabi-v7a`, `x86` i `x86_64`. |
| `apksigner verify --print-certs <apk>` | Podpis debug zweryfikowany poprawnie. |
| `adb devices -l` | ADB działa. Lista urządzeń była pusta. |
| Instalacja i uruchomienie przez USB | Do potwierdzenia po podłączeniu i autoryzacji telefonu. |

Podczas kompilacji Gradle zgłosił ostrzeżenia o przestarzałych ustawieniach i API używanych przez szablon i zależności Expo. Audyt npm zgłosił trzy pozycje o umiarkowanej wadze w łańcuchu Expo, `@expo/fingerprint` i `minimatch`. Jako automatyczną naprawę wskazał zmianę wersji Expo na 52.

## Weryfikacja etapu 1

Wersja aplikacji to `1.0.0` (`versionCode 1`), a orientacja jest pionowa. Aplikacja używa Expo Router `58.1.0` i Expo SQLite `58.0.19`. Migracja `1` tworzy schemat w pliku `forma-rpg.db` i zapisuje „Białko” oraz „Kreatynę” z identyfikatorami `protein` i `creatine`. Ustawienia wyświetlają odczyt tych rekordów. [Instalacja Expo Router](https://docs.expo.dev/router/installation/) · [Expo SQLite dla SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)

Z katalogu repozytorium uruchom poniższe polecenia. Do kompilacji i ADB użyj ścieżek do JDK i Android SDK z sekcji „Uruchomienie na telefonie przez USB”.

| Polecenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npm.cmd test` | 7/7. Testy obejmują granice tygodnia, przełom roku, zmianę czasu, ponowne otwarcie pliku bazy, WAL, klucze obce, kolejkę operacji oraz rollback zapisu i migracji. |
| `npx.cmd expo install --check` | Zależności zgodne z Expo SDK 58. |
| `npm.cmd ci --dry-run --ignore-scripts --no-audit --no-fund --offline` | Plik blokady zgodny z deklaracjami w `package.json`. |
| `npx.cmd expo config --type public --json` | Potwierdzono konfigurację Androida, wersję, orientację oraz wtyczki Expo Router i SQLite. |
| `npx.cmd expo export --platform android --output-dir .cache/etap-1-export` | Metro wygenerowało pakiet Hermes dla Androida. |
| `.\android\gradlew.bat -p android :app:assembleDebug --console=plain` | `BUILD SUCCESSFUL` 16 grudnia 2026 r. Wznowiona kompilacja trwała 6 min 58 s i utworzyła `android/app/build/outputs/apk/debug/app-debug.apk`. |
| `aapt2 dump badging <apk>` | APK debug ma identyfikator `pl.wojtek.formarpg.dev`, wersję `1.0.0` i obsługuje `arm64-v8a`, `armeabi-v7a`, `x86` i `x86_64`. |
| `apksigner verify <apk>` | Podpis APK zweryfikowany poprawnie. |
| `jar tf <apk>` | APK zawiera natywną bibliotekę `libexpo-sqlite.so` dla wszystkich czterech architektur. |
| `adb devices -l` | ADB działa. Lista urządzeń 15 grudnia była pusta. |

Testy SQLite używają `node:sqlite` z Node.js 24 i tymczasowych plików bazy. Korzystają z migracji i kolejki aplikacji przez adapter połączenia testowego.

### Testy na telefonie do potwierdzenia

Po podłączeniu i autoryzacji telefonu uruchom `npx.cmd expo run:android --device --app-id pl.wojtek.formarpg.dev`.

| Test | Oczekiwany wynik | Status |
| --- | --- | --- |
| Pierwszy start na świeżej instalacji debug | Otwiera się „Dzisiaj”. W „Ustawieniach” są dokładnie dwa nawyki, „Białko” i „Kreatyna”. Polecenie `adb shell run-as pl.wojtek.formarpg.dev ls files/SQLite` pokazuje plik `forma-rpg.db`. | Do potwierdzenia |
| Wymuszone zamknięcie i ponowny start | Po `adb shell am force-stop pl.wojtek.formarpg.dev` otwórz aplikację z ekranu głównego. W „Ustawieniach” nadal są te same dwa nawyki, po jednym wpisie każdego. | Do potwierdzenia |
| Nawigacja, orientacja i pola treningowe | Sprawdź cztery polskie zakładki. Po obróceniu telefonu aplikacja pozostaje w pionie. Pola „kg na hantel” i „Powtórzenia” otwierają odpowiednio klawiaturę dziesiętną i całkowitą. | Do potwierdzenia |
| Błąd otwarcia bazy | W instalacji debug z osobną bazą testową ustaw `PRAGMA user_version = 2` i uruchom aplikację. Pojawia się ekran błędu z przyciskiem „Spróbuj ponownie”, a aplikacja zachowuje plik bazy. | Do potwierdzenia |
