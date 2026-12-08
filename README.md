# ShotFlow universes for MCP

Publiczny eksport materiałów i danych uniwersów MF TV oraz MF Creators dla GitHub Pages i MCP.

Repozytorium zawiera wybrane opisy, indeksy i zoptymalizowane obrazy. Nie zawiera kodu aplikacji ShotFlow, filmów, sekretów ani plików roboczych.

## Budowanie katalogu

Aktualizacja stroju Admina i Andżeli oraz zasad referencji bez eksportowania
projektów testowych ani zmiany timeline'u:

```bash
node scripts/publish-creators-wardrobe.mjs /sciezka/do/ShotFlow
```

Decyzja autora 2026-12-08: Admin nosi białe luźne chinosy, hawajkę
wypuszczoną na spodnie i czarne japonki. Andżela ma dopasowane czarne
spodnie z dwiema oddzielnymi nogawkami. Przy każdej poprawce obrazu
ponownie dołącz aktualne kanoniczne portrety i sylwetki postaci.

Świat jest wymagany przez `--world` albo zmienną `SHOTFLOW_WORLD`. Eksporter sam wybiera bezpieczny katalog wyjściowy: `aimftv` buduje do `site`, a pozostałe światy do `site/<universeId>`. Opcjonalne `--output` służy wyłącznie do świadomego nadpisania tego wyboru; eksport `mf-creators` bezpośrednio do głównego `site` jest blokowany, aby nie usunąć danych MF TV.

Eksporter domyślnie przetwarza tylko nowe lub zmienione obrazy. Istniejące, aktualne pliki wykorzystuje ponownie:

```bash
npm run build -- --world /sciezka/do/swiata --brand-assets /sciezka/do/assetow
```

MF Creators nie wymaga ręcznego wskazywania katalogu wyjściowego:

```bash
npm run build -- --world /sciezka/do/worlds/mf-creators
```

Pełną przebudowę wszystkich obrazów uruchamia się wyłącznie jawnie:

```bash
npm run build -- --world /sciezka/do/swiata --brand-assets /sciezka/do/assetow --full-rebuild
```

Dotychczasowa flaga `--only-new` pozostaje obsługiwana dla zgodności, ale nie jest już potrzebna.

## Wspólne dane systemu MF TV / MF Creators

Zwykły build korzysta z ostatniego `site/system/snapshot.json`: nie uruchamia
Firebase, nie zmienia zawartości pliku ani `generatedAt`. Brak migawki przerywa
build **przed czyszczeniem** katalogów świata. `--full-rebuild` dotyczy obrazów,
nie odświeża danych. `site/system` jest wspólne dla obu światów i nie podlega
czyszczeniu per-world. Także przy niestandardowym `--output` dane pozostają w
głównym `site/system`; do publikacji potrzebne jest całe drzewo `site`.

Jawne odświeżenie podczas budowania (dodaj zwykłe argumenty świata/assetów):

```bash
npm run build -- --world /sciezka/do/swiata --brand-assets /sciezka/do/assetow --live-data --atv-root /home/ojciech/atv --project-id aitv-42f4b --account wojtek.duda@gmail.com
```

Sam eksport bez przebudowy obrazów:

```bash
npm run system-data -- --live-data --atv-root /home/ojciech/atv --project-id aitv-42f4b --account wojtek.duda@gmail.com
```

`npm run system-data` bez flagi wyłącznie sprawdza zachowaną migawkę. Eksport
wywołuje lokalny `panel/functions/scripts/export-mcp-system.mjs` z repo atv.
Wymaga istniejącej sesji wskazanego konta Firebase CLI. Przy HTTP 401 odśwież ją
komendą `npx firebase projects:list --account=wojtek.duda@gmail.com --json`
z `atv/panel/functions`, a następnie ponów eksport. Sekrety nie są publikowane.

Zakres: maks. 10 gotowych stron TOP1000, tagi, dwa parametry ekonomii, trzy
oferty sklepu (A-38, Gwiazda z Odzysku, Paczka dla Mariana), publiczne transmisje z poprzedniego i bieżącego tygodnia
kalendarzowego Europe/Warsaw według daty planowanej, ich ukończone odtworzenia.
Limity: 64 kandydatów na transmisje, 300 ukończeń na transmisję, 2000 łącznie,
84 żądania Firestore. Zapytania pobierają tylko wskazane pola. Przekroczenie
limitu przerywa eksport; nigdy nie publikuje nieoznaczonej częściowej listy.
TOP1000 jest celowo ograniczonym wycinkiem całego rankingu. Brak skanów kolekcji
utworów, kanałów, portfeli i historii głosów. Odczyty nie stanowią jednej
transakcyjnej migawki. Nie ma zapisów do Firebase ani nowego endpointu Firebase.

Dane przechodzą allowlistę pól i walidację; kompletny JSON zastępuje poprzedni
atomowym rename. Błąd pozostawia poprzedni plik. Oba procesy odświeżające należy
uruchamiać kolejno. Plik jest przygotowaniem do publikacji, nie samym deployem.

`site/system/guide.json` to wersjonowana, osobna dokumentacja podstawowych zasad
i adresów stron; `--live-data` jej nie nadpisuje. Nie jest pełną specyfikacją
wszystkich reguł. Narzędzia MCP `get_system_guide` i `get_last_data_snapshot` korzystają
z GitHub Pages i pięciominutowego cache, bez czytania Firestore podczas rozmowy.
Odpowiedzi danych są stronicowane (maks. 50 pozycji) i zawierają datę migawki.
Publikuj pliki systemu przed wdrożeniem nowych narzędzi MCP. Sama zmiana tego
repozytorium nie aktualizuje działających funkcji MCP.

Testy offline: `npm test`. Eksport danych jest niezależny od builda grafik.

## Pipomonstrum i trwałe wyłączenie poprzedniczek — 2026-12-03

W obu światach LAIdy Pipa (wszystkie warianty, także techniczne) i ZDZIROVERSUM
nie żyją i nie mogą wracać ani dostarczać referencji, również dla scen
historycznych. `scripts/generation-policy.mjs` nakłada tę decyzję po każdym
buildzie: wyłącza ich karty, plansze Music Battle i kadry zależne od tych
postaci, usuwa ich publiczne obrazy, czyści powielone miniatury w indeksach
i wyłącza dawne grupowe ilustracje stylu Creators. Tekst stylu pozostaje.
Lokalne archiwa ShotFlow i historia produkcji nie są usuwane.

Aktualizacja samego tego kanonu i zasobów, bez przebudowy innych produkcji:

```bash
node scripts/publish-pipomonstrum.mjs /sciezka/do/ShotFlow
```

Publikowane są portret i sylwetka `character:pipomonstrum`, pełny lore w
`note:pipomonstrum-kanon` oraz opis anatomii i boczny obraz w
`note:pipomonstrum-anatomia`. Każda dłoń ma kciuk i trzy palce; każda stopa
cztery przednie palce i szeroką, obciążaną piętę bez tylnego pazura.
`index.generationPolicy` i `data/generation-policy.json` są maszynową listą
wyłączeń. Instrukcja autorska ma pierwszeństwo przed starym timeline'em.
Serwer MCP w repozytorium atv dodatkowo odrzuca zlecenia dla wyłączonych
kluczy/nazw i automatycznie wymaga obu not Pipomonstrum. Publikacja danych
nie wdraża tej zmiany Functions; oba kroki należy zweryfikować osobno.
# Publikacja 2026-11-13

Eksporter zasobów czyta wyłącznie aktywne sloty
`characters|places|props|notes|looks/<id>/resource.json`. Nie publikuje kopii
z `_system`, katalogów projektu ani manifestów zagnieżdżonych w assetach.
Test regresji: `scripts/resource-manifests.test.mjs`.

Aktualizacja obejmuje XIAID, world walking, DIAXI i ciągłość ZE16–20 oraz
zasady A-38, dogrywek i prognozy dostaw. Opis nowego planera odzwierciedla
kod źródłowy; publikacja katalogu nie wdraża panelu ani Functions.

Próba odświeżenia danych bieżących 2026-11-13 została zatrzymana przez limit
2000 ukończeń eksportera. Zachowano kompletną migawkę z 2026-10-29 wraz z jej
oryginalnym `generatedAt`. Nie traktować jej jako stanu bieżącego sklepu,
rankingu ani programu. Odświeżenie wymaga osobnego dostosowania limitów
adaptera i walidatora; nie wolno po cichu obcinać listy odtworzeń.

## Usunięcie postaci z aktywnych katalogów — 2026-12-04

Maia Melodies, Aleksandra Ross, LAIdy Pipa i ZDZIROVERSUM (wraz z wariantami)
są usunięte z publicznych kart, wyszukiwarki i obrazów. Wyłączone kadry zależne
także nie mają publicznych rekordów. `generation-policy.mjs` wymusza tę decyzję
przy każdym eksporcie, zachowując maszynową listę blokad do odrzucania starych
kluczy. Kanon pochodzenia odrębnego Pipomonstrum pozostaje dostępny.
