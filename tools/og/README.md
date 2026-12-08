# Podglądy linków (Open Graph) dla creatioo.pl

Ten folder generuje obrazki, które pojawiają się przy udostępnianiu linków (Discord, Facebook, X, LinkedIn, WhatsApp, Messenger), oraz pasujące do nich tagi w sekcji head. Wszystkie teksty i ustawienia są w jednym pliku: `config.json`.

## Co powstaje

Każda strona dostaje dwa obrazki 1200×630 w `assets/images/og/`:

- `og-*.jpg`: statyczna grafika (pierwsza klatka animacji). Trafia do `og:image`, więc widzą ją Facebook, LinkedIn, WhatsApp i Messenger. Waży około 60 KB, więc mieści się w limicie WhatsAppa.
- `og-*.gif`: animacja ze zmieniającymi się napisami (strona główna i 404) albo pracami z portfolio (galeria). Trafia do `twitter:image`. Discord odtwarza GIF-y, X pokazuje pierwszą klatkę.

Polityka prywatności ma tylko JPG, bo nic się na niej nie zmienia. Wersje angielskie mają końcówkę `-en`.

Oprócz tego skrypt uzupełnia tagi `og:*` i `twitter:*` w `index.html`, `gallery/index.html`, `privacy-policy/index.html` i `404.html` (między komentarzami `og:start` i `og:end`), razem z `<title>` i `description`, oraz tworzy strony `en/index.html`, `en/gallery/index.html`, `en/privacy-policy/index.html`. To małe strony z angielskim podglądem: odbiorca jest od razu przekierowany na właściwą stronę po angielsku, więc angielski link do udostępniania to `https://creatioo.pl/en/`.

## Uruchomienie

Potrzebny jest Node.js 18 lub nowszy. Fonty (Bricolage Grotesque, Geist, Geist Mono) instalują się z npm, więc po `npm install` budowanie działa bez internetu.

```
cd tools/og
npm install
npx playwright install chromium
npm run build
```

Pozostałe polecenia: `npm run images` (tylko obrazki), `npm run meta` (tylko tagi i strony `en/`).
Opcje: `node build.mjs --page gallery --lang pl`.

Do zmniejszania GIF-ów służy gifsicle (instaluje się razem z `npm install`). Jeśli się nie zainstaluje, skrypt i tak zrobi poprawne GIF-y, tylko większe.

## Jak zmienić tekst lub obrazek

1. Otwórz `config.json` i popraw teksty w sekcji `pl` lub `en`:
   - `headline`: dwie linijki dużego napisu (druga jest fioletowa),
   - `rotate`: hasła, które po kolei pojawiają się w fioletowej linijce. Pierwsze jest tym, co widać na statycznym JPG,
   - `comma`: przecinek po pierwszej linijce, tylko przy pierwszym haśle (po polsku „Tworzymy, by wyróżniać.”),
   - `subtitle`, `footer`, `alt`, `title`, `description`, `ogTitle`.
2. Prace w galerii to lista `projects`: plik z `assets/images/featured/`, nazwa i rodzaj projektu po polsku i angielsku. Pierwsza praca jest na statycznym JPG.
3. Tempo animacji ustawia `animation`: `firstHold` (ile sekund stoi pierwsze hasło), `hold` (pozostałe), `transition` (długość przejścia). Galeria ma własne `animation`.
4. Zwiększ `imageVersion` o jeden, żeby serwisy społecznościowe pobrały nowe obrazki zamiast starych z pamięci podręcznej.
5. Uruchom `npm run build` i wgraj zmienione pliki.

`gifTag` mówi, w którym tagu jest GIF: `twitter` (domyślnie, WhatsApp i Facebook dostają JPG) albo `og` (GIF także w `og:image`, wtedy WhatsApp może nie pokazać obrazka).

Po zmianie odśwież podgląd w Facebook Sharing Debugger i LinkedIn Post Inspector. Na Discordzie wystarczy wkleić link z nowym numerem wersji, np. `https://creatioo.pl/?v=3`.

## Dodanie nowej strony

Dodaj wpis w `pages` w `config.json` (pola `file`, `path`, `layout`: `home`, `gallery`, `document` lub `error`) i uruchom `npm run build`.

Folder `tools` nie jest potrzebny na serwerze. Folder `node_modules` jest w `.gitignore`.
