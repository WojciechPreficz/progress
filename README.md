# Forma RPG

Projekt osobistej aplikacji na Androida do treningów z hantlami i śledzenia nawyków. Aplikacja używa lokalnej bazy SQLite i udostępnia zakładki Dzisiaj, Trening, Postać i Ustawienia. Można edytować plany FBW A i B, zapisywać serie i przeglądać historię ukończonych treningów. [Plan implementacji](docs/plan-implementacji-android.md)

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

Na Windows Gradle zapisuje pliki pośrednie CMake aplikacji w `cxx/` w katalogu użytkownika Gradle, zwykle `~/.gradle/`. Pliki bibliotek trafiają do `.cache/cxx/` w projekcie. Krótsze ścieżki i limit długości nazw plików obiektowych pozwalają Ninja skompilować kod natywny w wariantach debug i release. [Kompilacja Androida na Windows](https://docs.swmansion.com/react-native-reanimated/docs/guides/building-on-windows/) · [Limit ścieżek CMake](https://cmake.org/cmake/help/latest/variable/CMAKE_OBJECT_PATH_MAX.html)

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
| Pierwszy start na świeżej instalacji debug | Otwiera się „Dzisiaj”. W „Ustawieniach” każdy domyślny nawyk pojawia się raz. Polecenie `adb shell run-as pl.wojtek.formarpg.dev ls files/SQLite` pokazuje plik `forma-rpg.db`. | Do potwierdzenia |
| Wymuszone zamknięcie i ponowny start | Po `adb shell am force-stop pl.wojtek.formarpg.dev` otwórz aplikację z ekranu głównego. W „Ustawieniach” nadal są te same nawyki, po jednym wpisie każdego. | Do potwierdzenia |
| Nawigacja i orientacja | Sprawdź cztery polskie zakładki. Po obróceniu telefonu aplikacja pozostaje w pionie. | Do potwierdzenia |
| Błąd otwarcia bazy | W instalacji debug z osobną bazą testową ustaw `PRAGMA user_version = 999` i uruchom aplikację. Pojawia się ekran błędu z przyciskiem „Spróbuj ponownie”, a aplikacja zachowuje plik bazy. | Do potwierdzenia |

## Etap 2. Plany FBW

Migracja bazy do wersji 2 dodaje „Trening A” z sześcioma ćwiczeniami oraz „Trening B” z siedmioma. Początkowo każde ćwiczenie ma dwie serie zgodnie z pierwszym tygodniem programu. Zakresy powtórzeń pochodzą z planu, a cel deski to 20–45 sekund. Zdjęcia są lokalnymi zasobami pakietu JavaScript. Powiązanie wykorzystuje identyfikator ćwiczenia, więc zdjęcie zostaje z ćwiczeniem po zmianie kolejności albo dodaniu go do kolejnego szablonu. [Pliki zdjęć](docs/plan-treningowy/zdjecia)

W zakładce **Dzisiaj** lub **Trening** otwórz plan, żeby zobaczyć ćwiczenia, cele i demonstracje ruchu. W **Ustawieniach → Plany treningowe** możesz utworzyć, edytować lub zarchiwizować szablon. Edytor pozwala dodawać własne ćwiczenia i korzystać z istniejących, zmieniać kolejność przyciskami góra/dół oraz ustawiać liczbę serii i zakres celu. Zmiany zapisują się w SQLite i pozostają po ponownym uruchomieniu. Do zmiany liczby serii w kolejnych tygodniach użyj edytora.

W podglądzie planu i przy zapisie serii przycisk **Odtwórz** uruchamia czterosekundową demonstrację. Filmy MP4 są dołączone do aplikacji i odtwarzają się w pętli bez dźwięku. W podglądzie planu można odtwarzać jedno ćwiczenie naraz. Kolor czerwony wskazuje główne obszary pracujących mięśni. [Pliki animacji](assets/exercises)

Model bazowy, szkielet, wagi i modyfikatory sylwetki pochodzą z MakeHuman na licencji CC0. Ruch, wygląd i ujęcia przygotowano dla tej aplikacji. [Model bazowy](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj) · [Licencja](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md)

### Weryfikacja etapu 2

| Polecenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npm.cmd test` | 9/9. Testy obejmują migrację z wersji 1, dane obu planów, walidację, kolejność i ponowny odczyt, współdzielone ćwiczenie, wycofanie nieudanego zapisu oraz archiwizację. |
| `npx.cmd expo export --platform android --output-dir .cache/etap-2-export` | Pakiet Hermes dla Androida i komplet 13 zdjęć. |
| `.\android\gradlew.bat -p android :app:assembleDebug --offline --console=plain` | `BUILD SUCCESSFUL`. |
| `adb devices -l` | Lista urządzeń była pusta. |

### Testy etapu 2 na telefonie do potwierdzenia

| Test | Oczekiwany wynik |
| --- | --- |
| Pierwszy start i podgląd | Ekran „Dzisiaj” pozwala wybrać A lub B. W planach jest odpowiednio 6 i 7 ćwiczeń ze zdjęciami, a deska ma zakres 20–45 sekund. W kompilacji z dołączonym pakietem JavaScript zdjęcia wyświetlają się też w trybie samolotowym. |
| Zapis, walidacja i ponowne otwarcie | W edytorze zmień nazwę, kolejność i liczbę serii. Spróbuj zapisać z zerem lub odwróconym zakresem. Po poprawnym zapisie wymuś zamknięcie i otwórz aplikację. Zmiany oraz zdjęcia są widoczne w podglądzie. |
| Własny szablon i archiwizacja | Utwórz plan z nowym i istniejącym ćwiczeniem. Istniejące ćwiczenie zachowuje zdjęcie. Zarchiwizuj pozostałe plany i sprawdź, że ostatni aktywny można otworzyć jednym dotknięciem. Po zarchiwizowaniu wszystkich „Dzisiaj” prowadzi do dodawania planu. |

## Etap 3. Sesja, serie i historia

W **Dzisiaj** lub **Treningu** wybierz plan i naciśnij **Rozpocznij trening**. **Zapisz serię** zapisuje ciężar i wynik w SQLite od razu. Możesz poprawić zapisane serie i przyjąć podpowiedź z wcześniejszego treningu przyciskiem **Użyj poprzedniego wyniku**, a potem zapisać serię. Ciężar możesz wpisać z przecinkiem lub kropką, z dokładnością do grama. Wynik wpisujesz w powtórzeniach albo w sekundach, zależnie od ćwiczenia.

Po ponownym uruchomieniu **Wznów trening** otwiera pierwszą niewykonaną serię. Ukończ wszystkie serie albo wybierz **Zakończ jako trening skrócony**, jeśli zapisana jest przynajmniej jedna. W **Trening → Historia treningów** zobaczysz ukończone sesje i licznik bieżącego tygodnia. Po usunięciu wpisu licznik uwzględni zmianę. Migracja 3 zachowuje plany i historię oraz zapisuje jednostkę celu w sesji.

### Weryfikacja etapu 3

| Polecenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npm.cmd test` | 12/12. Testy obejmują migrację, wznowienie sesji po ponownym otwarciu bazy, ochronę przed duplikatami, podpowiedzi i korekty historii. |
| `npx.cmd expo export --platform android --output-dir .cache/etap-3-export` | Pakiet Hermes dla Androida i komplet 13 zdjęć. |
| `.\android\gradlew.bat -p android :app:assembleDebug --offline --console=plain` | `BUILD SUCCESSFUL`. |
| `adb devices -l` | Lista urządzeń była pusta. |

### Testy etapu 3 na telefonie do potwierdzenia

| Test | Oczekiwany wynik |
| --- | --- |
| Zapis i wznowienie | Rozpocznij trening, zapisz serię, wykonaj `adb shell am force-stop pl.wojtek.formarpg.dev` i otwórz aplikację. Wznów z ekranu „Dzisiaj”. Zapisana seria pozostaje widoczna, a formularz pokazuje pierwszą niewykonaną serię. |
| Szybkie stuknięcia i podpowiedź | Stuknij szybko dwa razy w przyciski rozpoczęcia oraz zapisu serii. Powstaje jedna sesja i jeden zapis serii. Po ukończeniu sprawdź podpowiedź dla tego samego ćwiczenia i numeru serii. |
| Historia i korekty | Zakończ trening jako skrócony, edytuj plan i sprawdź pierwotne dane w historii. Usuń wpis po potwierdzeniu i sprawdź zmniejszenie licznika tygodnia. Odrzucona sesja nie pojawia się w historii. |

## Etap 4. Nawyki i ekran Dzisiaj

Na ekranie **Dzisiaj** można niezależnie odhaczyć „Białko”, „Kreatynę” i „Witaminę D”. Aby poprawić wcześniejszy wpis, rozwiń odpowiednią datę w sekcji **Poprzednie 6 dni**. W **Ustawieniach** można zmienić nazwę nawyku i przełączyć jego widoczność. Po ponownym włączeniu historia jest nadal dostępna. Migracja 4 dodaje aktywną „Witaminę D” (`vitamin-d`) i zachowuje dotychczasowe wpisy oraz ustawienia nawyków.

Licznik na ekranie **Dzisiaj** obejmuje ukończone sesje z bieżącego tygodnia, od poniedziałku do niedzieli według daty lokalnej. Druga sesja oznacza osiągnięcie celu tygodnia. Przycisk otwiera edytor planu, rozpoczyna trening, prowadzi do wyboru planu albo wznawia sesję, zależnie od bieżącego stanu.

### Weryfikacja etapu 4

Przed poleceniami Expo w środowisku testowym ustawiono `$env:EXPO_NO_TELEMETRY = '1'`. Do kompilacji użyto lokalnego JDK i Android SDK z sekcji „Uruchomienie na telefonie przez USB”.

| Polecenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npm.cmd test` | 18/18. Testy obejmują aktualizację bazy z wersji 3, niezależny zapis trzech nawyków, cofnięcie odhaczenia, zachowanie historii po restarcie, granicę tygodnia i zmianę czasu. |
| `npx.cmd expo export --platform android --output-dir .cache/witamina-d-export` | Pakiet Hermes dla Androida i komplet 13 zdjęć. |
| `.\android\gradlew.bat -p android :app:assembleDebug --offline --console=plain` | `BUILD SUCCESSFUL`. |
| `adb devices -l` | Lista urządzeń była pusta. |

### Testy etapu 4 na telefonie do potwierdzenia

| Test | Oczekiwany wynik |
| --- | --- |
| Zapis, restart i korekta | Odhacz wszystkie trzy nawyki, zamknij i ponownie uruchom aplikację. Wszystkie są odhaczone. Cofnij jeden z nich i popraw wpis z wcześniejszego dnia. Pozostałe wartości się nie zmieniają. |
| Aktualizacja aplikacji | Przed aktualizacją zapisz odhaczenie, zmień nazwę jednego nawyku lub go ukryj. Po aktualizacji sprawdź, czy zachowały się dane i czy pojawiła się „Witamina D”. |
| Ustawienia nawyku | Zmień nazwę odhaczonego nawyku, ukryj go i ponownie włącz. Po powrocie do „Dzisiaj” widnieje nowa nazwa i dotychczasowe wpisy. |
| Północ i granica tygodnia | Na urządzeniu testowym ustaw niedzielę tuż przed północą i pozostaw otwarte „Dzisiaj”. Po północy ekran pokazuje poniedziałek, nowy licznik tygodnia i poniedziałkowe odhaczenia. Niedzielny wpis nadal można poprawić. |
| Akcja i licznik treningu | Sprawdź akcję bez aktywnych planów, z jednym planem, z kilkoma planami oraz z sesją w toku. Ukończ lub usuń sesję i wróć do „Dzisiaj”. Licznik uwzględnia zmianę. |

## Etap 5. XP i postać

**Dzisiaj** pokazuje licznik treningów i postęp poziomu. W zakładce **Postać** widać łączny XP, poziom, lokalny wariant awatara, cel bieżącego tygodnia i historię tygodni z aktywnością. Awatar ma formę startową na poziomie 1, a kolejne formy odblokowują się na poziomach 2, 4, 6, 8 i 10.

Awans na poziom 2 kosztuje 100 XP. Koszt każdego kolejnego awansu rośnie o 25% przed zaokrągleniem do pełnego XP. Poziom 3 wymaga 225 XP łącznie, a poziom 10 wymaga 2 579 XP.

XP wynika z istniejących zapisów SQLite. Ukończony trening, także skrócony, daje 40 XP, a drugi w tygodniu dodatkowe 20 XP. Każde odhaczenie nawyku, w tym Witaminy D, daje 2 XP. Dwa treningi i 21 odhaczeń w jednym tygodniu dają 142 XP. Cofnięcie odhaczenia lub usunięcie treningu przelicza postęp, w tym premię, poziom i awatar. Ukrycie nawyku zachowuje XP za zapisane odhaczenia.

### Weryfikacja etapu 5

| Polecenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npm.cmd test` | 21/21. Testy obejmują premię w kilku tygodniach, zmianę tygodnia, korekty w SQLite, przypadki 128 i 142 XP oraz progi poziomu i awatara. |
| `npx.cmd expo export --platform android --output-dir .cache/etap-5-export` | Pakiet Hermes dla Androida zawiera cztery warianty awatara. |
| `.\android\gradlew.bat -p android :app:assembleDebug --offline --console=plain` | `BUILD SUCCESSFUL`. |
| `adb devices -l` | Lista urządzeń była pusta. |

### Testy etapu 5 na telefonie do potwierdzenia

| Test | Oczekiwany wynik |
| --- | --- |
| XP za aktywność | W świeżej instalacji debug bez wpisów ukończ trening i odhacz trzy nawyki. „Dzisiaj” i „Postać” pokazują 46 XP. Cofnij jedno odhaczenie i sprawdź 44 XP. |
| Cel, poziom i korekta | Ukończ drugi trening w tym samym tygodniu. Licznik pokazuje 2/2, cel jest osiągnięty, a postać ma 104 XP, poziom 2 i nowy awatar. Usuń drugi trening i sprawdź powrót do 44 XP, poziomu 1 i pierwotnego awatara. |
| Przejście na nowy tydzień | Na urządzeniu testowym przejdź z niedzieli na poniedziałek. Licznik i XP bieżącego tygodnia zaczynają się od zera, a poprzedni tydzień oraz łączny XP są widoczne w zakładce „Postać”. |

## Etap 6. Pomiary i progres ćwiczeń

W **Postać → Pomiary masy ciała** można dodać, poprawić lub usunąć pomiar. Formularz przyjmuje kilogramy z przecinkiem lub kropką, domyślnie ustawia dzisiejszą datę i pozwala uzupełnić wcześniejsze dni. Każda data ma jeden wpis. Od dwóch pomiarów ekran pokazuje wykres punktowy z rzeczywistymi odstępami między datami. Masa jest zapisywana w całych gramach i daje 0 XP.

W **Trening → Progres ćwiczeń** można wybrać ćwiczenie i zobaczyć jego serie z ukończonych treningów, również skróconych. Wyniki z różnych planów są łączone po identyfikatorze ćwiczenia. Historia korzysta z nazw i jednostek zapisanych w sesji. Obie funkcje korzystają z istniejącego schematu SQLite.

### Weryfikacja etapu 6

| Polecenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npm.cmd test` | 24/24. Nowe testy obejmują walidację, konflikt daty, korektę i ponowne otwarcie bazy, brak XP za pomiary oraz historię ćwiczenia z wielu planów. |
| `npx.cmd expo export --platform android --output-dir .cache/etap-6-export` | Metro wygenerowało pakiet Hermes dla Androida. |
| `.\android\gradlew.bat -p android :app:assembleDebug --offline --console=plain` | `BUILD SUCCESSFUL`. |
| `adb devices -l` | Lista urządzeń była pusta. |

### Testy etapu 6 na telefonie do potwierdzenia

| Test | Oczekiwany wynik |
| --- | --- |
| Pomiary i wykres | Zapisz dwa pomiary, popraw masę i datę jednego z nich, a potem uruchom aplikację ponownie. Ostatni pomiar, lista i wykres pokazują zapisane wartości. Zajęta data prowadzi do edycji istniejącego wpisu. Po usunięciu jednego z dwóch pomiarów wykres znika. |
| Progres ćwiczenia | Zapisz to samo ćwiczenie w dwóch planach, ukończ oba treningi i zarchiwizuj jeden z planów. Historia pokazuje obie sesje w kolejności od najnowszej wraz z ich seriami. Zapis deski pokazuje sekundy, a usunięty trening znika z historii. |

## Etap 7. Lokalne przypomnienia

W **Ustawienia → Przypomnienia** wybierz dni i jedną godzinę treningu lub ustaw jedną codzienną godzinę nawyków. Włącz wybrane przypomnienia i zapisz zmiany. Dotknięcie przypomnienia treningowego otwiera **Trening**, a przypomnienia o nawykach otwiera **Dzisiaj**. Przypomnienia działają offline, a godzina dostarczenia jest orientacyjna.

Przy braku zgody użyj przycisku **Otwórz ustawienia Androida** i zezwól na powiadomienia dla Forma RPG. Po powrocie aplikacja zastosuje zapisane preferencje. Wyłączenie przypomnienia usuwa jego harmonogram z Androida i zachowuje wybrane dni oraz godzinę w SQLite. [Expo Notifications dla SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)

### Weryfikacja etapu 7

| Polecenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck` | OK |
| `npm.cmd run lint` | OK |
| `npm.cmd test` | 27/27. Nowe testy obejmują zapis, walidację i odczyt preferencji po restarcie, mapowanie dni oraz uzgodnienie harmonogramu po zmianie, wyłączeniu i częściowym błędzie. |
| `npx.cmd expo install --check` | Z lokalną mapą Expo SDK 58 sprawdzono zgodność zależności, w tym `expo-notifications` 58.1.12. |
| `npx.cmd expo export --platform android --output-dir .cache/etap-7-export` | Metro wygenerowało pakiet Hermes dla Androida. |
| `.\android\gradlew.bat -p android :app:assembleDebug --console=plain` | `BUILD SUCCESSFUL`. W APK potwierdzono poprawny podpis, uprawnienie do powiadomień i odbiornik startu systemu Expo Notifications. |
| `adb devices -l` | Lista urządzeń była pusta. |

### Testy etapu 7 na telefonie do potwierdzenia

| Test | Oczekiwany wynik |
| --- | --- |
| Zgoda na Androidzie 13 lub nowszym | Przy świeżej instalacji prośba pojawia się po włączeniu i zapisaniu pierwszego przypomnienia. Po odmowie ustawienia pozostają zapisane i widać przycisk do ustawień Androida. Po przyznaniu zgody i powrocie harmonogram działa. |
| Zmiana i wyłączenie harmonogramu | Zmień dzień lub godzinę treningu i zapisz te same ustawienia ponownie. Pozostają pojedyncze wpisy dla aktualnych dni oraz godzin. Po wyłączeniu treningu codzienny harmonogram nawyków nadal działa. Po wyłączeniu nawyków ich harmonogram również znika. |
| Dostarczenie i nawigacja | Sprawdź dostarczenie przy zablokowanym ekranie, w trybie samolotowym i po ponownym uruchomieniu telefonu. Dotknij obu rodzajów przypomnień przy uruchomionej aplikacji i po jej zamknięciu z listy ostatnich aplikacji. Każde otwiera właściwy ekran. |

## Etap 9. Podpisane APK i test aktualizacji

Wersja release ma identyfikator `pl.wojtek.formarpg`. Skopiuj oba pliki APK z `build/etap-9/` na telefon. Zainstaluj `Forma-RPG-1.0.0.apk`, zapisz trening i otwórz historię. Potem otwórz `Forma-RPG-1.0.1.apk` i potwierdź aktualizację istniejącej aplikacji. Sprawdź zapis w historii. W trybie samolotowym rozpocznij trening, zapisz serię, zakończ trening i otwórz historię z nowym wpisem.

Jeśli używasz USB, po ustawieniu środowiska Androida i zaakceptowaniu debugowania wykonaj kolejno poniższe polecenia. Zapisz przykładowy trening między instalacjami. [Dokumentacja ADB](https://developer.android.com/tools/adb)

```powershell
adb install .\build\etap-9\Forma-RPG-1.0.0.apk
adb install -r .\build\etap-9\Forma-RPG-1.0.1.apk
```

### Budowanie kolejnego wydania

W prywatnym pliku `~/.gradle/gradle.properties` są potrzebne cztery właściwości.

| Właściwość | Wartość |
| --- | --- |
| `FORMA_RPG_RELEASE_STORE_FILE` | Bezwzględna ścieżka do magazynu klucza wydania. W ścieżce Windows stosuj ukośniki `/`. |
| `FORMA_RPG_RELEASE_STORE_PASSWORD` | Hasło magazynu klucza. |
| `FORMA_RPG_RELEASE_KEY_ALIAS` | Alias klucza `forma-rpg-release`. |
| `FORMA_RPG_RELEASE_KEY_PASSWORD` | Hasło klucza. W użytym magazynie PKCS12 jest takie samo jak hasło magazynu. |

Magazyn klucza na tym komputerze jest w `%LOCALAPPDATA%\FormaRPG\signing\forma-rpg-release.p12`, a jego lokalna kopia w `%USERPROFILE%\FormaRPG-key-backup\forma-rpg-release.p12`. Trzymaj klucz i hasła poza repozytorium. Dla każdej kolejnej wersji zwiększ `versionCode` w `android/app/build.gradle` i dopasuj wartości w `app.json`. Do aktualizacji istniejącej aplikacji używaj tego samego identyfikatora pakietu i klucza. [Konfiguracja podpisu Expo](https://docs.expo.dev/guides/local-app-production/) · [Podpisywanie aplikacji Android](https://developer.android.com/studio/publish/app-signing)

Z katalogu repozytorium zbuduj APK po ustawieniu `JAVA_HOME` i `ANDROID_HOME` zgodnie z sekcją uruchamiania przez USB. Wynik znajdziesz w `android/app/build/outputs/apk/release/app-release.apk`. [Budowanie APK z wiersza poleceń](https://developer.android.com/build/building-cmdline) · [Weryfikacja podpisu przez apksigner](https://developer.android.com/tools/apksigner)

```powershell
.\android\gradlew.bat -p android :app:assembleRelease --console=plain
& "$env:ANDROID_HOME\build-tools\37.0.0\apksigner.bat" verify --print-certs .\android\app\build\outputs\apk\release\app-release.apk
```

### Weryfikacja etapu 9

| Sprawdzenie | Wynik |
| --- | --- |
| `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test` | Sprawdzenie typów i lint przeszły. Wszystkie 27 testów przeszło, w tym testy zachowania danych podczas migracji baz w wersjach 1 i 3. |
| `:app:assembleRelease` | Obie kompilacje zakończone powodzeniem. APK 1.0.0 ma `versionCode` 1, a APK 1.0.1 ma `versionCode` 2. |
| `apksigner verify --verbose --print-certs` i zawartość APK | Oba pliki mają identyfikator `pl.wojtek.formarpg`, ten sam certyfikat i osadzony pakiet Hermes. Oba obsługują `arm64-v8a`, `armeabi-v7a`, `x86` i `x86_64`. |
| `adb devices -l` | Lista urządzeń była pusta. Uruchomienie na telefonie, zachowanie historii po aktualizacji i trening w trybie samolotowym czekają na sprawdzenie na urządzeniu. |
