# Forma RPG — plan implementacji aplikacji na Androida

Osobista aplikacja do regularnego wykonywania domowych treningów z hantlami i odhaczania trzech nawyków. Wykorzystuje istniejący plan treningowy użytkownika. Postać zdobywa XP za zapisane działania. Aplikacja działa offline na jednym telefonie, a aktualizacje są instalowane przez USB jako podpisany APK.

## Jak rozpocząć pracę z Codexem

Otwórz Codexa w katalogu, w którym chcesz prowadzić projekt. Udostępnij mu ten plik jako kontekst. Jeśli masz swój plan treningowy w pliku, możesz go również podpiąć. Jeśli go nie podasz, pierwsze uruchomienie prowadzi do edytora planu, a dane przykładowe służą wyłącznie do testów.

Na początek wklej poniższe polecenie.

> Przeczytaj plik plan-implementacji-android.md i instrukcje repozytorium. Zrealizuj etap 0. Zacznij od sprawdzenia istniejących plików i narzędzi. Wybierz stabilny Expo SDK zgodny z moim środowiskiem i udokumentuj faktycznie użyte wersje oraz polecenia. Wykonaj dostępne weryfikacje i podaj ich wyniki. Jeżeli fizyczny telefon jest niedostępny, odnotuj test do wykonania na urządzeniu i wykonaj wszystkie pozostałe sprawdzenia. Pracuj w granicach wskazanego etapu.

W kolejnych sesjach podaj numer etapu w poleceniu. „Zrealizuj etap N z planu. Sprawdź bieżący stan repozytorium, spełnij kryteria odbioru i zapisz w README polecenia, wyniki oraz testy telefonowe do potwierdzenia”. Przy już działającym kodzie zacznij od pierwszego niezrealizowanego kryterium. Każdy etap powinien pozostawić uruchamialną aplikację.

## Decyzje dla wersji 1

| Obszar | Reguła |
| --- | --- |
| Tydzień | Od poniedziałku do niedzieli według daty lokalnej telefonu. Dwa zapisane ukończenia zaliczają tydzień. Trzeci trening jest opcjonalny. |
| Trening | Ukończona sesja daje 40 XP. Druga w tym samym tygodniu daje dodatkowe 20 XP. Premia tygodniowa przysługuje raz. Ukończenie rozlicz według lokalnej daty końca sesji. |
| Nawyki | „Białko”, „Kreatyna” i „Witamina D” mają osobne przełączniki. Każde odhaczenie to 2 XP, maksymalnie raz na dany nawyk i datę. Cofnięcie odhaczenia odejmuje jego 2 XP. |
| Poziomy | Poziom 1 od 0 XP, następny co 100 XP. Odblokuj warianty awatara na poziomach 2, 4 i 7. Historia wyznacza stan postaci, więc korekta wpisu przelicza także poziom i wariant. |
| Krótka sesja | Można ukończyć sesję z co najmniej jedną zapisaną serią. Jeżeli brakuje zaplanowanych serii, użytkownik wybiera jawnie „Zakończ jako trening skrócony”. Taka sesja daje zwykłe 40 XP i wchodzi do celu tygodnia. |
| Masa ciała | Dobrowolny pomiar bez XP. Jeden wpis na datę z możliwością poprawy i usunięcia. Brak pomiaru to luka w danych. |

Dwa treningi i wszystkie trzy nawyki odhaczone przez siedem dni dają **142 XP** oraz etykietę tygodnia „Cel osiągnięty”. Trzeci trening podnosi wynik do **182 XP**. Przejście na kolejny tydzień zeruje licznik bieżącego tygodnia, a łączny XP wynika dalej z całej historii. Obliczaj liczbę sesji z unikalnych rekordów ukończeń. Powtórzenie przycisku „Zakończ” dla tej samej sesji nie tworzy drugiego rekordu.

Zakres wersji 1 obejmuje nawigację, edytor planu, zapis i historię treningów, odhaczanie nawyków, XP i awatar, pomiary, przypomnienia, kopię danych i aktualizacje przez USB. Integracje z Health Connect, liczenie kalorii, synchronizacja, animacje postaci i timer odpoczynku mogą poczekać na używanie wersji 1.

## Architektura

| Miejsce | Odpowiedzialność |
| --- | --- |
| `src/app/` | Trasy Expo Router i cztery zakładki Dzisiaj, Trening, Postać i Ustawienia. Historia sesji pod Treningiem, pomiary pod Postacią, edycja planu i kopie pod Ustawieniami. |
| `src/features/` | Ekrany, formularze i odświeżanie danych po zapisie oraz po powrocie do aplikacji. Lokalny stan formularzy w React. |
| `src/domain/` | Czyste funkcje TypeScript dla dat, XP, poziomu i walidacji danych. Obliczenia przyjmują dane i datę wejściową, więc można je testować bez telefonu. |
| `src/db/` | Otwarcie SQLite, migracje i zapytania według obszaru. SQLite przechowuje zapisy, z których interfejs wylicza licznik tygodnia i XP. |
| `src/platform/` | Obsługa powiadomień i plików Androida. Implementuj wraz z odpowiednimi etapami. |
| `android/` | Natywny projekt wygenerowany raz przez Expo i wersjonowany w Git. Konfiguracja wariantów i podpisu znajduje się w Gradle. |

UI wywołuje operacje takie jak `startSession`, `saveSet`, `finishSession`, `setHabitDone` i odczytuje dane po zatwierdzeniu zapisu. Użyj jawnego ustawiania wartości nawyku na wykonany lub niewykonany. Po nieudanym zapisie pokaż błąd i umożliw ponowienie. Przy jednej bazie i jednym użytkowniku wystarczy odświeżenie odpowiednich odczytów po zmianie, przy wejściu na ekran i po powrocie aplikacji na pierwszy plan.

### Model danych SQLite

W tabeli pominięto standardowe klucze główne `id`. Użyj trwałych identyfikatorów potrzebnych do importu. Wartości historyczne przechowuj razem z trwałymi identyfikatorami, aby zmiana nazwy lub planu nie zmieniła dawnej sesji.

| Tabela | Pola i ograniczenia istotne dla funkcji |
| --- | --- |
| `workout_templates` | `name`, `archived_at`. Można mieć jeden plan lub kilka wariantów, np. A/B. |
| `exercises` | `name`, `archived_at`. Wspólny identyfikator ćwiczenia pozwala porównać sesje z różnych wariantów. |
| `template_exercises` | FK do planu i ćwiczenia, `position`, `target_sets`, `reps_min`, `reps_max`. Zmiana kolejności i treści planu to jedna transakcja. |
| `workout_sessions` | FK do planu, `template_name_snapshot`, `started_at_utc`, opcjonalne `finished_at_utc` i `completed_local_date`, status `in_progress / completed / discarded`, znacznik skróconej sesji. Częściowy indeks unikalny dopuszcza tylko jedną sesję w toku. |
| `session_exercises` | FK do sesji i ćwiczenia. Kopia nazwy, pozycji, liczby serii, zakresu celu i jednostki (`reps` lub `seconds`) w chwili startu. |
| `workout_sets` | FK do ćwiczenia w sesji, `set_no`, `weight_g` i `result` w powtórzeniach lub sekundach według jednostki ćwiczenia. Unikalność `(session_exercise_id, set_no)`. Zapis serii aktualizuje jej rekord. |
| `habits` i `habit_logs` | Stałe identyfikatory nawyków (`protein`, `creatine`, `vitamin-d`), etykiety i znacznik aktywności. Log zawiera FK i datę lokalną z unikalnością `(habit_id, local_date)`. Istnienie wpisu oznacza wykonanie. |
| `body_measurements` | `local_date` z unikalnością oraz `weight_g`. |
| `settings` | Jeden rekord z wybranymi dniami i lokalną godziną treningu, godziną nawyków oraz przełącznikami obu przypomnień. Identyfikatory systemowych powiadomień nie wchodzą do kopii. |

Daty dzienne zapisuj jako `YYYY-MM-DD` obliczone z lokalnych składowych daty. Granice tygodnia wyznaczaj przez operacje kalendarzowe, bez dodawania stałej liczby milisekund na dobę. Zmiana strefy urządzenia wpływa na nowe wpisy, a istniejące zachowują datę zapisu. Przy powrocie na pierwszy plan i po północy, gdy aplikacja pozostaje otwarta, odśwież stan „Dzisiaj”. Daty czasu w UTC służą do wyświetlania czasu i sortowania sesji.

## Etapy implementacji

### 0. Środowisko, repozytorium i połączenie z telefonem

- Sprawdź istniejący katalog projektu. Jeżeli zaczynasz od zera, utwórz nowy katalog poleceniem `npx create-expo-app@latest forma-rpg` z jego katalogu nadrzędnego. Przenieś ten plan do nowego projektu po utworzeniu szkieletu.
- Przygotuj Node, JDK i Android SDK zgodne z wybranym Expo SDK. Zapisz wersje, trzymaj plik blokady zależności w Git, a moduły Expo instaluj przez `npx expo install`. Dodaj skrypty `typecheck` i `lint`.
- Ustal roboczą nazwę „Forma RPG” i wybierz unikalny, trwały `applicationId` dla wydania. W Gradle ustaw końcówkę `.dev` dla wariantu debug, aby codzienny APK i wersja programistyczna mogły współistnieć. Wygeneruj natywny projekt Androida i zachowaj go w repozytorium. Po wprowadzeniu własnych zmian do Gradle zwykłe kompilacje wykonuj na zapisanym projekcie natywnym. Aktualizacje SDK sprawdzaj z diffem plików natywnych.
- Włącz debugowanie USB na telefonie, potwierdź komunikat autoryzacji i sprawdź `adb devices`. Uruchom `npx expo run:android --device --app-id twoj.identyfikator.dev`, podstawiając rzeczywisty identyfikator wariantu debug. Zapisz w README procedurę uruchamiania i użyty menedżer pakietów.

**Sprawdź po etapie**

Projekt kompiluje się, debuggowalna aplikacja otwiera się na Androidzie, a docelowy identyfikator wydania jest zapisany w README. [Konfiguracja projektu Expo](https://docs.expo.dev/more/create-expo/) · [Lokalny build Expo](https://docs.expo.dev/guides/local-app-development/) · [Podłączenie telefonu](https://developer.android.com/studio/run/device)

### 1. Fundament aplikacji i bazy

- Dodaj cztery zakładki po polsku, wspólny ekran błędu i stan ładowania podczas otwierania bazy. Ustaw wersję aplikacji, orientację pionową oraz czytelne przyciski i pola liczbowe do używania w trakcie treningu.
- Zainstaluj `expo-sqlite`, otwórz jedną bazę przy starcie i wykonuj migracje rosnąco przez `PRAGMA user_version`. Włącz WAL i egzekwowanie FK na używanym połączeniu. Parametryzuj zapytania z danymi użytkownika.
- Wpuść wszystkie operacje bazodanowe przez jedną współdzieloną kolejkę. Grupuj wieloetapowe zapisy i spójne odczyty do kopii w transakcjach na tym samym połączeniu. Dzięki temu do `withTransactionAsync` nie trafi zapytanie z innej operacji, a FK pozostaną aktywne. Przy błędzie migracji zatrzymaj start funkcji wymagających bazy i pokaż błąd, zachowując istniejący plik.
- Zapisz dwa nawyki z trwałymi ID w migracji, nie przy każdym starcie. Dodaj funkcje daty lokalnej i tygodnia oraz testy niedzieli, poniedziałku, przełomu roku i zmiany czasu.

**Sprawdź po etapie**

Pierwsze uruchomienie tworzy bazę, drugie zachowuje dane i dwa nawyki. Nieudana transakcja zostawia poprzedni stan. [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)

### 2. Wprowadzenie istniejącego planu

- W Ustawieniach dodaj tworzenie i edycję szablonu z nazwą, kolejnością ćwiczeń, liczbą serii i docelowym zakresem powtórzeń. Wybór istniejącego ćwiczenia pozwala prowadzić wspólną historię dla planów A i B.
- Waliduj puste nazwy, co najmniej jedno ćwiczenie, dodatnie wartości całkowite i kolejność granic powtórzeń. Do zmiany kolejności wystarczą przyciski góra/dół.
- Archiwizuj szablony. Przy pierwszym starcie „Dzisiaj” prowadzi do edycji planu. Jeżeli istnieje tylko jeden aktywny szablon, przycisk startu może od razu utworzyć sesję. Przy kilku pokaż listę wyboru.

**Sprawdź po etapie**

Można wprowadzić swój plan z hantlami bez zmiany kodu, zmienić jego kolejność i odzyskać go po ponownym uruchomieniu.

### 3. Sesja, serie i historia

- Start tworzy sesję i kopiuje ćwiczenia z planu w jednej transakcji. Powtórne wywołanie startu zwraca istniejącą sesję w toku. Przycisk zmienia się na „Wznów trening”.
- Przy serii pokaż zapis z ostatniego ukończonego treningu, w którym wystąpiło to samo ćwiczenie, o ile poprzednia sesja miała serię o tym numerze. Traktuj go jako podpowiedź do ręcznego zatwierdzenia. Wprowadzaj kilogramy z przecinkiem lub kropką, zapisuj całe gramy i dodatnią liczbę całkowitą powtórzeń. Dopuszczaj 0 kg przy ćwiczeniach bez dodatkowego obciążenia. Przy hantlach podpisz pole „kg na hantel”.
- Po tapnięciu „Zapisz serię” zachowaj rekord natychmiast. Pozwól edytować zapisane serie w sesji w toku. Po ponownym uruchomieniu pokaż zapisane pozycje i pierwszą niewykonaną serię. Odrzucenie sesji wymaga potwierdzenia i oznacza ją jako `discarded`.
- Zakończenie zmienia stan tylko z `in_progress`, zapisuje oba pola daty ukończenia i rozróżnia pełną i skróconą sesję. Historia pokazuje sesje ukończone, ich ćwiczenia i serie. Dla pomyłek dodaj możliwość usunięcia ukończonego wpisu z potwierdzeniem i przeliczeniem postępu.

**Sprawdź po etapie**

Zapisz serię, wymuś zamknięcie aplikacji, wznów i zakończ. Dwa szybkie tapnięcia nie tworzą dwóch sesji ani dwóch serii. Zmiana szablonu po zakończeniu nie modyfikuje zapisanej historii.

### 4. Nawyki i ekran Dzisiaj

- Pokaż przełącznik dla każdego aktywnego nawyku z datą bieżącą. Migracja 4 dodaje „Witaminę D” z trwałym identyfikatorem `vitamin-d`. Odhaczenie używa zapisu odpornego na duplikaty, cofnięcie usuwa konkretny wpis. Odczyt po zapisie pokazuje stan zatwierdzony w bazie.
- Ustawienia pozwalają zmienić etykietę lub ukryć nawyk. Ponowne włączenie przywraca ten sam identyfikator i historię. Pokaż małą historię ostatnich siedmiu dni z możliwością poprawienia pomyłki.
- „Dzisiaj” pokazuje liczbę ukończonych treningów w bieżącym tygodniu, nawyki i jedną główną akcję zależną od stanu planu i sesji. Pokaż „Ustaw plan”, „Rozpocznij trening” albo „Wznów trening”. Odśwież po zmianie daty i po powrocie z treningu.

**Sprawdź po etapie**

Nawyki są niezależne, stan przeżywa restart, a po północy nowy dzień ma własne wpisy.

### 5. XP, postać i wersja do pierwszego użycia

- Oblicz XP z logów nawyków i ukończonych treningów. Grupuj premię według początku tygodnia. Poziom to `1 + Math.floor(xp / 100)`. Pasek pokazuje `xp % 100` do kolejnego poziomu. Wariant awatara dobieraj z lokalnych grafik według osiągniętego progu. Na początek wystarczy prosta ilustracja z trzema zmianami wyglądu.
- Ekran „Postać” pokazuje poziom, XP do następnego poziomu i historię tygodni. Po powrocie po przerwie zamiast zerwanej serii pokaż aktualny cel i dotychczasowe osiągnięcia.
- Dodaj testy dla 0, 1, 2 i 3 treningów, premii z kilku tygodni, cofnięcia nawyku, usunięcia drugiej sesji oraz progów 99, 100 i 200 XP. Użyj dwóch treningów i 21 odhaczeń nawyków jako przypadku testowego dającego 142 XP.

**Sprawdź po etapie**

Odhaczenie albo zakończenie sesji od razu aktualizuje pasek i licznik. Na tym etapie można wykonać procedurę instalacji z etapu 9 i używać podstawowej wersji. Przed rozpoczęciem zbierania jedynej kopii ważnej historii warto dokończyć etap 8.

### 6. Pomiary i progres ćwiczeń

**Postać → Pomiary masy ciała**

- Dodaj dobrowolny pomiar z lokalną datą, domyślnie dzisiejszą. Przyjmuj dodatnią masę w kilogramach z przecinkiem lub kropką i zapisuj ją w całych gramach w istniejącej tabeli `body_measurements`. Waliduj datę kalendarzową i odrzucaj daty przyszłe.
- Pozwól poprawić masę lub datę istniejącego wpisu i usunąć wpis po potwierdzeniu. Jedna data ma jeden pomiar. Gdy wybrana data jest zajęta, wskaż użytkownikowi istniejący wpis do edycji.
- Pokaż ostatni pomiar według daty i listę od najnowszego wpisu. Przy co najmniej dwóch punktach pokaż wykres z datami na osi poziomej i masą w kg na osi pionowej. Rozmieść punkty według rzeczywistych odstępów między datami. Dni bez pomiaru pozostają lukami w danych. Przy pustej historii pokaż akcję dodania pierwszego pomiaru.

**Trening → Progres ćwiczeń**

- Pozwól wybrać ćwiczenie z zapisanymi wynikami. Po trwałym identyfikatorze ćwiczenia połącz wyniki z różnych planów, w tym A i B, oraz z planów zarchiwizowanych.
- Pokaż ukończone sesje od najnowszej według zapisanej daty ukończenia, w tym treningi skrócone. Dla każdej sesji pokaż datę, nazwę planu z chwili treningu i wszystkie zapisane serie z numerem, ciężarem w kg i wynikiem w powtórzeniach lub sekundach według zapisanej jednostki. Korzystaj z istniejącej historii sesji i serii.

**Sprawdź po etapie**

- Dodanie, korekta daty lub masy i usunięcie od razu aktualizują ostatni pomiar, listę i wykres. Gdy po usunięciu zostaje mniej niż dwa pomiary, wykres znika. Po ponownym uruchomieniu są widoczne zapisane dane. Próba zapisu drugiego wpisu na tę samą datę wskazuje wpis do edycji.
- Historia pokazuje serie tego samego ćwiczenia z planów A i B również po edycji lub archiwizacji planu. Sprawdź trening skrócony, deskę zapisaną w sekundach i usunięcie sesji. Historia uwzględnia wyłącznie zapisane serie z ukończonych sesji.
- Pomiary dają 0 XP. Progres postaci wynika z ukończonych sesji i odhaczeń nawyków, a licznik treningów obejmuje ukończone sesje.

### 7. Lokalne przypomnienia

- W **Ustawienia → Przypomnienia** dodaj dwa niezależne przełączniki, domyślnie wyłączone. Dla treningu użytkownik wybiera co najmniej jeden dzień tygodnia i jedną wspólną godzinę. Dla nawyków wybiera godzinę jednego codziennego przypomnienia obejmującego wszystkie nawyki. Włączenie danego rodzaju wymaga uzupełnienia jego harmonogramu.
- Zapisz preferencje w istniejącym rekordzie `settings` w SQLite. Dni treningu zapisuj w istniejącej masce od poniedziałku do niedzieli, a godziny jako lokalne `HH:mm`. Wyłączenie przypomnienia zachowuje wybrane dni i godzinę.
- Dodaj zgodny z SDK 58 moduł `expo-notifications` i dwa kanały Androida, **Trening** i **Nawyki**. Na Androidzie 13 i nowszym poproś o zgodę po włączeniu pierwszego przypomnienia. Przy braku zgody zachowaj preferencje, pokaż stan blokady i przycisk otwierający ustawienia systemowe aplikacji. Po powrocie sprawdź stan zgody i uzgodnij harmonogram. [Expo Notifications dla SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) · [Zgoda na powiadomienia w Androidzie](https://developer.android.com/develop/ui/views/notifications/notification-permission)
- Ustaw jedno cykliczne powiadomienie tygodniowe na każdy wybrany dzień treningu i jedno cykliczne powiadomienie dzienne dla nawyków. Zmapuj dni jawnie, bo w Expo niedziela ma wartość 1, a poniedziałek 2. Użyj domyślnego trybu dostarczania Androida, w którym godzina jest orientacyjna. Przypomnienia działają offline i mogą się pojawić także po wcześniejszym wykonaniu czynności. [Cykliczne powiadomienia w Expo](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/#weeklytriggerinput)
- Po dotknięciu przypomnienia treningowego otwórz **Trening**, a po dotknięciu przypomnienia o nawykach otwórz **Dzisiaj**. Obsłuż uruchomienie aplikacji z powiadomienia i dotknięcie go, gdy aplikacja już działa.
- Po zapisie ustawień uzgodnij harmonogram Androida z SQLite. Rozpoznawaj własne przypomnienia po kluczu w danych powiadomienia. Zostaw aktualne wpisy, dodaj brakujące i usuń stare lub podwójne. Po błędzie pokaż możliwość ponowienia i ponów uzgodnienie przy następnym uruchomieniu lub powrocie do aplikacji. Tej samej operacji użyje etap 8 po udanym imporcie preferencji.

**Sprawdź po etapie**

- W testach automatycznych sprawdź zapis ustawień i ponowny odczyt, mapowanie niedzieli i poniedziałku oraz uzgodnienie harmonogramu po zmianie dni lub godziny, wyłączeniu i ponowieniu po błędzie. Ponowne uzgodnienie tych samych ustawień daje ten sam zestaw przypomnień. Uruchom `typecheck`, `lint`, testy i kompilację debug Androida.
- Na telefonie sprawdź brak prośby o zgodę przed włączeniem przypomnień, odmowę zgody i późniejsze odblokowanie jej w ustawieniach systemowych. Zmień harmonogram i wyłącz kolejno oba rodzaje. Android ma aktualny harmonogram, a wyłączenie jednego rodzaju usuwa tylko jego wpisy.
- Sprawdź dostarczenie przy zablokowanym ekranie i po restarcie telefonu. Dotknij każdego rodzaju powiadomienia przy zamkniętej i przy działającej aplikacji. Za każdym razem ma otworzyć się właściwy ekran.

### 8. Eksport i przywracanie danych

W **Ustawienia → Kopia danych** dodaj ręczny eksport i przywracanie, dostępne offline. Do zapisu poza katalogiem aplikacji i otwierania kopii użyj systemowego wyboru plików Androida. Ustaw `android:allowBackup="false"` w wersjonowanym manifeście i `android.allowBackup: false` w konfiguracji Expo.

- **Zawartość kopii.** Zapisz JSON w UTF-8 z `formatVersion: 1` i `exportedAt` w UTC. Wersja formatu jest niezależna od wersji schematu SQLite. Odczytaj wszystkie dziesięć tabel z modelu danych w ramach jednej transakcji na istniejącej kolejce bazy. Zachowaj identyfikatory, dane historyczne, daty lokalne i rozpoczętą sesję wraz z zapisanymi seriami. Zapisz preferencje przypomnień. Poziom, XP i awatar odtwórz z historii, a harmonogram systemowy z preferencji.
- **Sprawdzenie pliku.** Przed zapisem do bazy sprawdź wersję formatu, kompletność, typy i zakresy wartości, daty, unikalność rekordów i kluczy złożonych oraz powiązania między tabelami. Sprawdź też, czy kopia ma jeden rekord ustawień i najwyżej jedną sesję w toku. Dla nowszej wersji formatu pokaż komunikat o potrzebie aktualizacji aplikacji. Dla poprawnej kopii pokaż datę eksportu, liczbę planów, ukończonych treningów, odhaczeń i pomiarów oraz informację o sesji w toku, jeśli jest w kopii. Poproś o potwierdzenie zastąpienia bieżących danych.
- **Przywrócenie.** Po potwierdzeniu zastąp dane w jednej transakcji z włączonymi kluczami obcymi. Błąd transakcji pozostawia poprzednie dane. Po zatwierdzeniu odśwież dane na ekranach i użyj uzgadniania przypomnień z etapu 7. Jeśli uzgodnienie się nie powiedzie, zachowaj przywrócone dane i pozwól ponowić uzgodnienie.

**Sprawdź po etapie**

- W testach automatycznych sprawdź zgodność danych po eksporcie i przywróceniu oraz zachowanie poprzedniego stanu po błędzie zapisu w trakcie przywracania. Uwzględnij zepsuty JSON, nieprawidłową datę, duplikat, brak rekordu nadrzędnego i nieobsługiwaną wersję. Uruchom `typecheck`, `lint`, testy i kompilację debug Androida.
- Na Androidzie wyeksportuj dane testowe i przywróć je na świeżej instalacji testowej. Sprawdź plany, historię, pomiary, XP i ustawienia. Wznów rozpoczętą sesję i sprawdź zapisane w niej serie. Sprawdź harmonogram z kopii oraz anulowanie wyboru pliku i potwierdzenia importu. Po anulowaniu bieżące dane mają pozostać bez zmian. Zapisz w README wyniki i status testów na telefonie. [Expo FileSystem](https://docs.expo.dev/versions/latest/sdk/filesystem/) · [Expo DocumentPicker](https://docs.expo.dev/versions/latest/sdk/document-picker/) · [Konfiguracja Androida w Expo](https://docs.expo.dev/versions/latest/config/app/#allowbackup)

### 9. Podpisanie APK i test aktualizacji

- Utwórz prywatny klucz wydania przy pomocy `keytool` lub Android Studio, a jego kopię trzymaj osobno. W Gradle skonfiguruj wariant release ze ścieżką i danymi z prywatnego `~/.gradle/gradle.properties`. Wersjonuj konfigurację odczytu właściwości, a klucz i hasła trzymaj poza repozytorium. Sprawdź certyfikat APK poleceniem `apksigner verify --print-certs`.
- Z katalogu `android/` uruchom `./gradlew :app:assembleRelease` na macOS/Linux albo `.\gradlew.bat :app:assembleRelease` w PowerShell. Z katalogu głównego projektu wgraj plik poleceniem `adb install -r android/app/build/outputs/apk/release/app-release.apk`, dostosowując ścieżkę do faktycznego wyniku Gradle.
- W każdej kolejnej wersji zwiększ `versionCode` i zachowaj `applicationId` oraz klucz. Zostaw w README faktycznie działające polecenia, lokalizację APK i nazwy wymaganych właściwości podpisu.
- Na telefonie zapisz dane w podpisanej wersji, zainstaluj nowszy APK bez odinstalowania aplikacji i sprawdź historię. Jeżeli istnieje starszy schemat, przeprowadź test na bazie z tego schematu. Po odłączeniu kabla i przejściu w tryb samolotowy wykonaj jeden pełny przepływ treningu oraz sprawdź dostęp do historii.

**Sprawdź po etapie**

Wersja release otwiera się bez Metro, aktualizacja zachowuje historię, a kopia działa na świeżej instalacji. [Podpisywanie wydania Expo](https://docs.expo.dev/guides/local-app-production/) · [Budowanie APK](https://developer.android.com/build/building-cmdline) · [Instalacja i aktualizacja przez ADB](https://developer.android.com/tools/adb)

## Końcowy test odbioru wersji 1

1. Na czystej instalacji wprowadź prawdziwy plan A lub A/B. Rozpocznij sesję, zapisz serię, zamknij aplikację i wznów ją z ekranu „Dzisiaj”.
2. Ukończ sesję, odhacz wszystkie trzy nawyki i sprawdź przyrost o 46 XP. Cofnij jeden nawyk i sprawdź zmianę na 44 XP. Drugi trening w tym samym tygodniu dodaje 60 XP, a trzeci 40 XP.
3. Na danych testowych sprawdź granicę niedziela–poniedziałek. Stary tydzień jest widoczny w historii, nowy licznik zaczyna od zera, a suma XP jest zachowana. Potwierdź podpowiedzi poprzednich serii i poprawność pomiarów.
4. Sprawdź przypomnienie przy zamkniętej aplikacji, eksport i import oraz instalację aktualizacji podpisaną tym samym kluczem. W trybie samolotowym powtórz zapis i odczyt treningu.
5. Uruchom skrypty sprawdzania typów, lint i testy funkcji domenowych. Zapisz w README wyniki oraz konkretny status każdego testu, który wymagał fizycznego telefonu.

Po dwóch tygodniach używania sprawdź, czy łatwo było rozpocząć trening i zapisać serię, oraz które przypomnienia rzeczywiście skłoniły Cię do działania. Te obserwacje wyznaczą kolejność dalszych zmian.
