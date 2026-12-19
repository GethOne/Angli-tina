# Angličtina – hra (v4)

Angličtina pro psychologii a psychoterapii jako fantasy RPG. Webová aplikace (PWA) pro Android: přidej si ji z Chromu na plochu.

- `index.html` načítá styly a skripty (při vydání zvyš `?v=`)
- `data.js` slovíčka, svitky s překladem, bestiář
- `maps.js` mapy, příběh, epizody, vývěska
- `art.js` základ grafiky (postavy, mapy); `ink.js` barevný tušový vzhled, přepisuje kreslení z `art.js`
- `engine.js` svět: kamera, chůze, předměty, příšery
- `grammar.js` Kniha kouzel (gramatika), `puzzles.js` hádanky, `fsrs.js` rozložené opakování
- `app.js` obrazovky a herní logika
- `style.css`, `v3.css`, `ink.css` vzhled (`ink.css` je poslední vrstva)
- `audio/` předgenerované britské nahrávky (`tools/collect-audio.js`)
- `sw.js` offline režim (při změně souborů zvyš `VERSION`)

Progres se ukládá jen v telefonu (localStorage `duse-v1`), zálohu stáhneš v Nastavení.
