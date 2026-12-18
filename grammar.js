/* Kniha kouzel: gramatika jako myšlenkové mapy. Vlastní výklad, pořadí témat podle Essential Grammar in Use (jen čísla lekcí).
   branch: { label (krátký popisek do mapy), title, items: [[en, cs]], note }
   drills: [věta s ___, správná odpověď, český překlad (nápověda)] */
window.GRAMMAR = [
  {
    id: "be", ep: 1, title: "Sloveso být: am / is / are", lessons: "1–2", center: "BE", centerCs: "být",
    intro: "Nejdůležitější sloveso v angličtině. Česky často říkáš „cítím se“ nebo „mám“, anglicky použiješ BE.",
    branches: [
      { label: "Kladně", title: "Kladná věta", color: "#5fd3a0", items: [["I am tired. (I'm)", "Jsem unavený."], ["You are safe. (you're)", "Jsi v bezpečí."], ["He / She / It is calm. (he's, she's, it's)", "Je klidný / klidná / klidné."], ["We / They are happy. (we're, they're)", "Jsme / Jsou šťastní."]], note: "I = am, he / she / it = is, všichni ostatní = are." },
      { label: "Zápor", title: "Zápor: přidej NOT", color: "#ff8f8f", items: [["I am not angry. (I'm not)", "Nezlobím se."], ["She is not afraid. (isn't)", "Nebojí se."], ["They are not here. (aren't)", "Nejsou tady."]], note: "Zkratky: isn't, aren't. Pozor: „amn't“ neexistuje, říká se I'm not." },
      { label: "Otázka", title: "Otázka: přehoď pořadí", color: "#8fb8ff", items: [["Are you OK?", "Jsi v pořádku?"], ["Is she worried?", "Má starost?"], ["Yes, I am. / No, I'm not.", "Ano. / Ne."], ["How are you? Where is Tom?", "Jak se máš? Kde je Tom?"]], note: "Sloveso jde před osobu: You are → Are you…? Krátká odpověď: Yes, she is. (ne Yes, she's)" },
      { label: "Pocity", title: "Pocity a stavy", color: "#ffd75e", items: [["I am sad.", "Jsem smutný. / Cítím se smutně."], ["He is stressed.", "Je ve stresu."], ["I am hungry. I am cold.", "Mám hlad. Je mi zima."], ["I am 40 (years old).", "Je mi 40."]], note: "Česky „mám hlad“, „je mi zima“, „je mi 40“, anglicky vždy BE: I am hungry, I am cold, I am 40." },
      { label: "Pozor!", title: "Časté chyby Čechů", color: "#c89aff", items: [["✗ I have 40 years. → ✓ I am 40.", ""], ["✗ She tired. → ✓ She is tired.", "Sloveso nesmí chybět."], ["✗ Is cold. → ✓ It is cold.", "Věta potřebuje podmět, třeba it."]], note: "V angličtině musí mít každá věta podmět i sloveso." }
    ],
    drills: [["I ___ tired.", "am", "Jsem unavený."], ["She ___ afraid of the dark.", "is", "Bojí se tmy."], ["They ___ calm today.", "are", "Dnes jsou klidní."], ["___ you OK?", "are", "Jsi v pořádku?"], ["He ___ not angry.", "is", "Nezlobí se."], ["We ___ happy here.", "are", "Jsme tu šťastní."], ["___ she worried?", "is", "Má starost?"], ["I ___ not hungry.", "am", "Nemám hlad."], ["It ___ cold today.", "is", "Dnes je zima."], ["You ___ safe here.", "are", "Tady jsi v bezpečí."], ["My mother ___ always worried.", "is", "Moje máma má pořád starost."], ["___ they stressed?", "are", "Jsou ve stresu?"]]
  },
  {
    id: "poss", ep: 1, title: "Čí? my / your / his / her", lessons: "59–60", center: "MY…", centerCs: "čí?",
    intro: "Přivlastňovací slova stojí před podstatným jménem. Každá osoba má svoje.",
    branches: [
      { label: "Já, ty", title: "I → my, you → your", color: "#5fd3a0", items: [["I love my son.", "Miluju svého syna."], ["Tell me about your day.", "Pověz mi o svém dni."]], note: "Česky často „svůj“. Anglicky vždy podle osoby: I → my, you → your." },
      { label: "On, ona", title: "he → his, she → her", color: "#ff8f8f", items: [["He feels lonely at his school.", "Ve své škole se cítí osaměle."], ["She is worried about her son.", "Má starost o svého syna."]], note: "His patří muži, her ženě. Podle toho, komu věc patří, ne podle věci." },
      { label: "Ono", title: "it → its", color: "#8fb8ff", items: [["The dog is in its bed.", "Pes je ve svém pelechu."], ["its ≠ it's", "its = jeho (věci, zvířete), it's = it is"]], note: "Its bez apostrofu je přivlastňovací. It's s apostrofem znamená it is." },
      { label: "My, oni", title: "we → our, they → their", color: "#ffd75e", items: [["We talk about our feelings.", "Mluvíme o svých pocitech."], ["They are with their children.", "Jsou se svými dětmi."]], note: "Their se vyslovuje stejně jako there." },
      { label: "Přehled", title: "Celá tabulka", color: "#c89aff", items: [["I → my", "já → můj"], ["you → your", "ty → tvůj"], ["he → his · she → her · it → its", "on → jeho · ona → její · ono → jeho"], ["we → our · they → their", "my → náš · oni → jejich"]], note: "" }
    ],
    drills: [["She is worried about ___ son.", "her", "Má starost o svého syna."], ["He feels lonely at ___ school.", "his", "Ve své škole se cítí osaměle."], ["I love ___ mother.", "my", "Miluju svou mámu."], ["We talk about ___ feelings.", "our", "Mluvíme o svých pocitech."], ["They are with ___ children.", "their", "Jsou se svými dětmi."], ["Tell me about ___ day.", "your", "Pověz mi o svém dni."], ["The dog is in ___ bed.", "its", "Pes je ve svém pelechu."], ["Anna is a therapist. ___ client is tired.", "her", "Anna je terapeutka. Její klient je unavený."]]
  },
  {
    id: "art", ep: 1, title: "a / an a množné číslo", lessons: "65–66", center: "A / AN", centerCs: "jeden, nějaký",
    intro: "Před jedním počitatelným podstatným jménem stojí a nebo an. Rozhoduje první ZVUK slova, ne písmeno.",
    branches: [
      { label: "a + souhl.", title: "a + souhláska (zvuk)", color: "#5fd3a0", items: [["a client, a feeling", "klient, pocit"], ["a session, a good day", "sezení, dobrý den"], ["a university (ju-)", "univerzita, začíná zvukem j"]], note: "" },
      { label: "an + samohl.", title: "an + samohláska (zvuk)", color: "#ff8f8f", items: [["an angry man", "rozzlobený muž"], ["an old house, an idea", "starý dům, nápad"], ["an hour (h se nečte)", "hodina"]], note: "Pomáhá to výslovnosti: an apple zní plynuleji než a apple." },
      { label: "Množné", title: "Množné číslo: -s / -es", color: "#8fb8ff", items: [["feeling → feelings", "pocity"], ["client → clients", "klienti"], ["box → boxes, watch → watches", "-es po s, x, ch, sh"]], note: "V množném čísle a / an nedáváš: clients, ne a clients." },
      { label: "Nepravid.", title: "Nepravidelné množné číslo", color: "#ffd75e", items: [["child → children", "dítě → děti"], ["person → people", "člověk → lidé"], ["man → men, woman → women", "muž → muži, žena → ženy"]], note: "Tyhle se musíš naučit nazpaměť. V psychologii je potkáš pořád." },
      { label: "Bez členu", title: "Kdy a / an nedáváš", color: "#c89aff", items: [["I feel sad.", "Přídavné jméno bez členu."], ["She is a therapist.", "Povolání: člen ANO."], ["People are stressed.", "Množné číslo obecně: bez členu."]], note: "Pozor na povolání: česky „je terapeutka“, anglicky she is A therapist." }
    ],
    drills: [["She is ___ therapist.", "a", "Je terapeutka."], ["He is ___ angry boy.", "an", "Je to rozzlobený kluk."], ["I have ___ idea.", "an", "Mám nápad."], ["The session is ___ hour.", "an", "Sezení trvá hodinu."], ["Tom is ___ new client.", "a", "Tom je nový klient."], ["Two ___ are at home. (child)", "children", "Dvě děti jsou doma."], ["Many ___ are stressed. (person)", "people", "Hodně lidí je ve stresu."], ["She has two ___. (session)", "sessions", "Má dvě sezení."], ["It is ___ old story.", "an", "Je to starý příběh."]]
  },
  {
    id: "pres", ep: 2, title: "Přítomný čas: I work / I am working", lessons: "3–8", center: "NOW?", centerCs: "teď, nebo obecně?",
    intro: "Angličtina rozlišuje, jestli se něco děje obecně (prostý čas), nebo právě teď (průběhový čas).",
    branches: [
      { label: "Obecně", title: "Prostý: obecně, pravidelně", color: "#5fd3a0", items: [["I listen to my clients.", "Naslouchám svým klientům."], ["She works every day.", "Pracuje každý den."], ["He sometimes feels sad.", "Někdy se cítí smutně."]], note: "He / she / it: přidej -s (works, feels). Slova always, sometimes, never, every day." },
      { label: "Teď", title: "Průběhový: právě teď", color: "#ff8f8f", items: [["I am listening.", "Právě poslouchám."], ["She is crying.", "Pláče (teď)."], ["What are you doing?", "Co (teď) děláš?"]], note: "am / is / are + sloveso s -ing. Slova now, at the moment, today." },
      { label: "Zápor", title: "Zápor", color: "#8fb8ff", items: [["I don't understand.", "Nerozumím."], ["He doesn't talk about it.", "Nemluví o tom."], ["She isn't listening.", "Neposlouchá (teď)."]], note: "Prostý: don't / doesn't + sloveso (bez -s). Průběhový: isn't / aren't + -ing." },
      { label: "Otázka", title: "Otázka", color: "#ffd75e", items: [["Do you sleep well?", "Spíš dobře?"], ["Does she feel safe?", "Cítí se v bezpečí?"], ["Are you feeling better?", "Cítíš se (teď) líp?"]], note: "Do / does na začátek. Po does sloveso bez -s." },
      { label: "Stavy", title: "Slovesa bez -ing", color: "#c89aff", items: [["I know. I understand.", "Vím. Rozumím."], ["I want, I need, I like", "chci, potřebuju, mám rád"], ["✗ I am knowing → ✓ I know", ""]], note: "Slovesa myšlení a pocitů (know, want, need, like, believe) bývají jen v prostém čase." }
    ],
    drills: [["She ___ every day. (work)", "works", "Pracuje každý den."], ["I ___ listening now.", "am", "Právě poslouchám."], ["He ___ talk about it. (ne)", "doesn't", "Nemluví o tom."], ["___ you sleep well?", "do", "Spíš dobře?"], ["What are you ___? (do)", "doing", "Co děláš?"], ["___ she feel safe?", "does", "Cítí se v bezpečí?"], ["I ___ understand.", "don't", "Nerozumím."], ["The client is ___ now. (cry)", "crying", "Klient teď pláče."]]
  },
  {
    id: "there", ep: 2, title: "there is / there are", lessons: "37", center: "THERE", centerCs: "je tam, jsou tam",
    intro: "Když říkáš, že něco někde je (existuje), začni there is / there are.",
    branches: [
      { label: "Jedno", title: "there is + jedna věc", color: "#5fd3a0", items: [["There is a chair in the room.", "V místnosti je židle."], ["There's a problem.", "Je tu problém."]], note: "" },
      { label: "Více", title: "there are + víc věcí", color: "#ff8f8f", items: [["There are two chairs.", "Jsou tam dvě židle."], ["There are many people.", "Je tam hodně lidí."]], note: "" },
      { label: "Zápor", title: "Zápor", color: "#8fb8ff", items: [["There isn't a lamp.", "Není tam lampa."], ["There aren't any books.", "Nejsou tam žádné knihy."]], note: "" },
      { label: "Otázka", title: "Otázka", color: "#ffd75e", items: [["Is there a toilet here?", "Je tu záchod?"], ["Are there any questions?", "Máte nějaké otázky?"]], note: "" },
      { label: "Pozor!", title: "Česky začínáme místem", color: "#c89aff", items: [["✗ In the room is a chair.", ""], ["✓ There is a chair in the room.", "Místo dej až na konec."]], note: "" }
    ],
    drills: [["There ___ a chair in the room.", "is", "V místnosti je židle."], ["There ___ two clients today.", "are", "Dnes jsou tu dva klienti."], ["___ there a problem?", "is", "Je nějaký problém?"], ["There ___ any books. (ne)", "aren't", "Nejsou tu žádné knihy."], ["Are ___ any questions?", "there", "Jsou nějaké otázky?"]]
  },
  {
    id: "prep", ep: 2, title: "Kde? in / on / under / next to", lessons: "44–45", center: "WHERE?", centerCs: "kde?",
    intro: "Předložky místa říkají, kde něco je. Stačí jich pár.",
    branches: [
      { label: "in", title: "in = v, uvnitř", color: "#5fd3a0", items: [["in the room", "v místnosti"], ["in the box", "v krabici"]], note: "" },
      { label: "on", title: "on = na (povrchu)", color: "#ff8f8f", items: [["on the table", "na stole"], ["on the wall", "na zdi"]], note: "" },
      { label: "under", title: "under = pod", color: "#8fb8ff", items: [["under the bed", "pod postelí"], ["under the rug", "pod kobercem"]], note: "" },
      { label: "next to", title: "next to = vedle", color: "#ffd75e", items: [["next to the lamp", "vedle lampy"], ["She sits next to me.", "Sedí vedle mě."]], note: "" },
      { label: "další", title: "behind, in front of, between", color: "#c89aff", items: [["behind the door", "za dveřmi"], ["in front of the house", "před domem"], ["between the chairs", "mezi židlemi"]], note: "" }
    ],
    drills: [["The book is ___ the table.", "on", "Kniha je na stole."], ["The cat is ___ the bed.", "under", "Kočka je pod postelí."], ["The client is ___ the room.", "in", "Klient je v místnosti."], ["The lamp is ___ to the chair.", "next", "Lampa je vedle křesla."], ["The picture is ___ the wall.", "on", "Obraz je na zdi."]]
  }
];
