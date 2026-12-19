/* Obsah: vrstvy duše (balíčky), slovíčka, texty s překladem, zajímavosti. */
window.DATA = {
  layers: [
    { id: 1, name: "Hostinec", sub: "Persona · pocity a základy", desc: "Probouzíš se v hostinci v Útočišti. Masky skrývají pocity.", ready: true },
    { id: 2, name: "Radnice", sub: "Průvodkyně · slova ze sezení", desc: "Sem chodí lidé, když je jim těžko. Visí tu vývěska s úkoly.", ready: true },
    { id: 3, name: "Starý dům v lese", sub: "Dětství, rodičovství, vývoj", desc: "V domě je zima. V noci tam pláče dítě. Minulý čas.", ready: false },
    { id: 4, name: "Hluboký důl", sub: "Trauma", desc: "Horníci ztuhli strachy. Citlivá slova o bezpečí a hojení.", ready: false },
    { id: 5, name: "Tábor u řeky", sub: "Slang Teen talk", desc: "Mladí s dospělými nemluví. Mluví po svém.", ready: false },
    { id: 6, name: "Věž ozvěn", sub: "Psychodynamika, biosyntéza, daseinsanalýza", desc: "Staré knihy, které můžou drakovi pomoct.", ready: false },
    { id: 7, name: "Ledový vrch", sub: "Self · drak Mráz", desc: "Drakovo doupě. Tady duše mluví jen anglicky.", ready: false }
  ],


  words: [
    // Vrstva 1: Povrch
    { id: "feel", layer: 1, en: "to feel", cs: "cítit (se)", ex: "I feel sad today.", exCs: "Dnes se cítím smutně." },
    { id: "feeling", layer: 1, en: "feeling", cs: "pocit", ex: "Your feelings are important.", exCs: "Tvoje pocity jsou důležité." },
    { id: "happy", layer: 1, en: "happy", cs: "šťastný, rád", ex: "She is happy with her new job.", exCs: "Je ráda za novou práci." },
    { id: "sad", layer: 1, en: "sad", cs: "smutný", ex: "He looks sad.", exCs: "Vypadá smutně." },
    { id: "angry", layer: 1, en: "angry", cs: "naštvaný, rozzlobený", ex: "I am angry with my father.", exCs: "Zlobím se na otce." },
    { id: "afraid", layer: 1, en: "afraid", cs: "vystrašený, mít strach", ex: "The child is afraid of the dark.", exCs: "Dítě se bojí tmy." },
    { id: "tired", layer: 1, en: "tired", cs: "unavený", ex: "I am tired all the time.", exCs: "Jsem pořád unavený." },
    { id: "worried", layer: 1, en: "worried", cs: "ustaraný, mít obavy", ex: "She is worried about her son.", exCs: "Má starost o syna." },
    { id: "calm", layer: 1, en: "calm", cs: "klidný", ex: "Breathe slowly and stay calm.", exCs: "Dýchej pomalu a zůstaň v klidu." },
    { id: "lonely", layer: 1, en: "lonely", cs: "osamělý", ex: "He feels lonely at school.", exCs: "Ve škole se cítí osaměle." },
    { id: "ashamed", layer: 1, en: "ashamed", cs: "zahanbený, stydět se", ex: "She is ashamed of her body.", exCs: "Stydí se za své tělo." },
    { id: "guilty", layer: 1, en: "guilty", cs: "provinilý, cítit vinu", ex: "I feel guilty when I say no.", exCs: "Když řeknu ne, cítím vinu." },
    { id: "hurt", layer: 1, en: "hurt", cs: "zraněný, ublížený; bolet", ex: "His words hurt me.", exCs: "Jeho slova mi ublížila." },
    { id: "safe", layer: 1, en: "safe", cs: "v bezpečí, bezpečný", ex: "Here you are safe.", exCs: "Tady jsi v bezpečí." },
    { id: "confused", layer: 1, en: "confused", cs: "zmatený", ex: "I am confused, I don't understand.", exCs: "Jsem zmatený, nerozumím." },
    { id: "stressed", layer: 1, en: "stressed", cs: "ve stresu", ex: "Many students are stressed.", exCs: "Hodně studentů je ve stresu." },
    { id: "body", layer: 1, en: "body", cs: "tělo", ex: "Where do you feel it in your body?", exCs: "Kde to cítíš v těle?" },
    { id: "breathe", layer: 1, en: "to breathe", cs: "dýchat", ex: "Let's breathe together.", exCs: "Pojďme dýchat spolu." },
    { id: "sometimes", layer: 1, en: "sometimes", cs: "někdy", ex: "Sometimes I cry at night.", exCs: "Někdy v noci pláču." },
    { id: "always", layer: 1, en: "always", cs: "vždy, pořád", ex: "My mother always worries.", exCs: "Moje máma se pořád strachuje." },
    { id: "never", layer: 1, en: "never", cs: "nikdy", ex: "I never talk about it.", exCs: "Nikdy o tom nemluvím." },
    { id: "why", layer: 1, en: "why", cs: "proč", ex: "Why do you think that?", exCs: "Proč si to myslíš?" },
    { id: "because", layer: 1, en: "because", cs: "protože", ex: "I am sad because I am alone.", exCs: "Jsem smutný, protože jsem sám." },
    { id: "need", layer: 1, en: "to need", cs: "potřebovat", ex: "What do you need right now?", exCs: "Co právě teď potřebuješ?" },
    { id: "want", layer: 1, en: "to want", cs: "chtít", ex: "I want to feel better.", exCs: "Chci se cítit líp." },

    // Vrstva 2: Radnice
    { id: "client", layer: 2, en: "client", cs: "klient", ex: "The client comes every Monday.", exCs: "Klient chodí každé pondělí." },
    { id: "therapist", layer: 2, en: "therapist", cs: "terapeut", ex: "My therapist listens to me.", exCs: "Můj terapeut mě poslouchá." },
    { id: "session", layer: 2, en: "session", cs: "sezení", ex: "The session takes fifty minutes.", exCs: "Sezení trvá padesát minut." },
    { id: "goal", layer: 2, en: "goal", cs: "cíl", ex: "What is your goal for therapy?", exCs: "Jaký je tvůj cíl terapie?" },
    { id: "listen", layer: 2, en: "to listen", cs: "poslouchat, naslouchat", ex: "I am here, I am listening.", exCs: "Jsem tady, poslouchám." },
    { id: "talk", layer: 2, en: "to talk", cs: "mluvit", ex: "Do you want to talk about it?", exCs: "Chceš o tom mluvit?" },
    { id: "question", layer: 2, en: "question", cs: "otázka", ex: "Can I ask you a question?", exCs: "Můžu se tě na něco zeptat?" },
    { id: "problem", layer: 2, en: "problem", cs: "problém, potíž", ex: "Tell me about the problem.", exCs: "Řekni mi o tom problému." },
    { id: "relationship", layer: 2, en: "relationship", cs: "vztah", ex: "The relationship with her mother is difficult.", exCs: "Vztah s matkou je těžký." },
    { id: "trust", layer: 2, en: "trust", cs: "důvěra; důvěřovat", ex: "Trust takes time.", exCs: "Důvěra potřebuje čas." },
    { id: "change", layer: 2, en: "change", cs: "změna; změnit", ex: "Change is possible.", exCs: "Změna je možná." },
    { id: "silence", layer: 2, en: "silence", cs: "ticho, mlčení", ex: "Silence is okay here.", exCs: "Ticho je tady v pořádku." },
    { id: "story", layer: 2, en: "story", cs: "příběh", ex: "Everyone has a story.", exCs: "Každý má svůj příběh." },
    { id: "memory", layer: 2, en: "memory", cs: "vzpomínka; paměť", ex: "It is a painful memory.", exCs: "Je to bolestná vzpomínka." },
    { id: "understand", layer: 2, en: "to understand", cs: "rozumět, chápat", ex: "I understand how you feel.", exCs: "Chápu, jak se cítíš." },
    { id: "remember", layer: 2, en: "to remember", cs: "pamatovat si, vzpomenout si", ex: "Do you remember that day?", exCs: "Pamatuješ si ten den?" },
    { id: "notice", layer: 2, en: "to notice", cs: "všimnout si", ex: "What do you notice now?", exCs: "Čeho si teď všímáš?" },
    { id: "share", layer: 2, en: "to share", cs: "sdílet, svěřit se", ex: "Thank you for sharing this.", exCs: "Děkuju, že ses o to podělil." },
    { id: "support", layer: 2, en: "support", cs: "podpora; podporovat", ex: "Who gives you support?", exCs: "Kdo ti dává podporu?" },
    { id: "boundary", layer: 2, en: "boundary", cs: "hranice (osobní)", ex: "It is healthy to set boundaries.", exCs: "Je zdravé nastavovat hranice." },
    { id: "empathy", layer: 2, en: "empathy", cs: "empatie", ex: "Empathy helps the client feel seen.", exCs: "Empatie pomáhá klientovi cítit se viděný." },
    { id: "appointment", layer: 2, en: "appointment", cs: "schůzka, termín", ex: "Your next appointment is on Friday.", exCs: "Tvůj další termín je v pátek." },
    { id: "tellmore", layer: 2, en: "Tell me more.", cs: "Řekni mi víc.", ex: "That sounds hard. Tell me more.", exCs: "To zní těžce. Řekni mi víc." },
    { id: "howfeel", layer: 2, en: "How does that make you feel?", cs: "Jak se kvůli tomu cítíš?", ex: "Your father left. How does that make you feel?", exCs: "Tvůj otec odešel. Jak se kvůli tomu cítíš?" },
    { id: "progress", layer: 2, en: "progress", cs: "pokrok", ex: "You are making progress.", exCs: "Děláš pokroky." }
  ],

  texts: [
    {
      id: "s1", layer: 1, story: true, title: "Dopis od Mary", titleEn: "Mara's letter",
      sentences: [
        ["Dear traveller,", "Milý pocestný,"],
        ["My name is Mara. This is my inn, the Sleepy Fox.", "Jmenuji se Mara. Tohle je můj hostinec U Ospalé lišky."],
        ["It is summer, but it is cold and it snows.", "Je léto, ale je zima a sněží."],
        ["People in Oakvale are tired and afraid.", "Lidé v Oakvale jsou unavení a mají strach."],
        ["At night, I hear rats in the cellar.", "V noci slyším ve sklepě krysy."],
        ["They are big, and they are not normal rats.", "Jsou velké a nejsou to normální krysy."],
        ["Elin says: the rats eat words.", "Elin říká: ty krysy požírají slova."],
        ["When people forget their words, they cannot talk about their feelings.", "Když lidé zapomenou svá slova, nemůžou mluvit o svých pocitech."],
        ["Please help us.", "Prosím, pomoz nám."],
        ["Mara", "Mara"]
      ],
      glossary: { dear: "milý", traveller: "pocestný", name: "jméno", inn: "hostinec", summer: "léto", but: "ale", cold: "studený, zima", snows: "sněží", people: "lidé", night: "noc", hear: "slyším", rats: "krysy", cellar: "sklep", big: "velký", normal: "normální", says: "říká", eat: "jedí, požírají", forget: "zapomenou", their: "jejich, svoje", words: "slova", cannot: "nemůžou", talk: "mluvit", about: "o", feelings: "pocity", please: "prosím", help: "pomoct", us: "nám" }
    },
    {
      id: "s2", layer: 1, story: true, title: "Legenda o bílém drakovi", titleEn: "The legend of the white dragon",
      sentences: [
        ["Long ago, a white dragon lived in the mountains.", "Kdysi dávno žil v horách bílý drak."],
        ["His name was Frost.", "Jmenoval se Mráz."],
        ["Frost was not evil. He was very sad and very lonely.", "Mráz nebyl zlý. Byl velmi smutný a velmi osamělý."],
        ["Nobody talked to him, because everybody was afraid.", "Nikdo s ním nemluvil, protože se všichni báli."],
        ["His heart became ice, and his breath became snow.", "Jeho srdce se změnilo v led a jeho dech ve sníh."],
        ["Now the snow comes to Oakvale, even in summer.", "Teď sníh přichází do Oakvale, i v létě."],
        ["An old song says: a true word can melt ice.", "Stará píseň říká: pravdivé slovo dokáže rozpustit led."],
        ["Who can find the true words?", "Kdo najde ta pravdivá slova?"]
      ],
      glossary: { long: "dlouho", ago: "před (časem)", "long ago": "kdysi dávno", white: "bílý", dragon: "drak", lived: "žil", mountains: "hory", his: "jeho", was: "byl", evil: "zlý", very: "velmi", nobody: "nikdo", talked: "mluvil", him: "jemu, s ním", everybody: "všichni", heart: "srdce", became: "stal se, změnil se", ice: "led", breath: "dech", snow: "sníh", now: "teď", comes: "přichází", even: "dokonce, i", old: "starý", song: "píseň", true: "pravdivý", word: "slovo", can: "může, dokáže", melt: "roztát, rozpustit", who: "kdo", find: "najít" }
    },
    {
      id: "s3", layer: 2, story: true, title: "Kronika cechu", titleEn: "The Guild of Healers",
      sentences: [
        ["The Guild of Healers is very old.", "Cech léčitelů je velmi starý."],
        ["Here, healers listen to people.", "Tady léčitelé naslouchají lidem."],
        ["They do not use swords. They use words.", "Nepoužívají meče. Používají slova."],
        ["A healer asks: How do you feel? What do you need?", "Léčitel se ptá: Jak se cítíš? Co potřebuješ?"],
        ["A healer does not judge. A healer is patient.", "Léčitel nesoudí. Léčitel je trpělivý."],
        ["Every week, people come here with their stories.", "Každý týden sem lidé přicházejí se svými příběhy."],
        ["Elin is the youngest healer in the guild.", "Elin je nejmladší léčitelka v cechu."],
        ["She believes that the dragon needs a healer, too.", "Věří, že i drak potřebuje léčitele."]
      ],
      glossary: { guild: "cech", healers: "léčitelé", healer: "léčitel", old: "starý", listen: "naslouchat", use: "používat", swords: "meče", asks: "ptá se", judge: "soudit", patient: "trpělivý", every: "každý", week: "týden", come: "přicházejí", stories: "příběhy", youngest: "nejmladší", believes: "věří", too: "také" }
    },
    {
      id: "t1", layer: 1, title: "První sezení", titleEn: "The first session",
      sentences: [
        ["Anna is a therapist.", "Anna je terapeutka."],
        ["Today she meets a new client.", "Dnes potká nového klienta."],
        ["His name is Tom.", "Jmenuje se Tom."],
        ["Tom is tired and worried.", "Tom je unavený a ustaraný."],
        ["Anna listens.", "Anna poslouchá."],
        ["She asks: How do you feel today?", "Zeptá se: Jak se dnes cítíš?"],
        ["Tom says: I feel sad, and I don't know why.", "Tom řekne: Cítím se smutně a nevím proč."]
      ],
      glossary: { meets: "potká", new: "nový", name: "jméno", asks: "ptá se", says: "říká", know: "vědět", today: "dnes", "don't": "ne (zápor)" }
    },
    {
      id: "t2", layer: 2, title: "Bezpečné místo", titleEn: "A safe place",
      sentences: [
        ["The therapy room is quiet.", "Terapeutická místnost je tichá."],
        ["There is a chair, a lamp and a plant.", "Je tam židle, lampa a květina."],
        ["Here the client can feel safe.", "Tady se klient může cítit v bezpečí."],
        ["He can talk, or he can be silent.", "Může mluvit, nebo může mlčet."],
        ["Silence is okay.", "Ticho je v pořádku."],
        ["The therapist is there and listens.", "Terapeut je u toho a poslouchá."]
      ],
      glossary: { room: "místnost", quiet: "tichý", chair: "židle", lamp: "lampa", plant: "rostlina, květina", can: "moci", silent: "tichý, mlčící", there: "tam", here: "tady" }
    },
    {
      id: "t3", layer: 2, title: "Dospívající klientka", titleEn: "A teenage client",
      sentences: [
        ["Mia is fifteen.", "Mie je patnáct."],
        ["She comes with her mother.", "Přichází se svou mámou."],
        ["Mia does not want to talk.", "Mia nechce mluvit."],
        ["She looks at her phone.", "Kouká do telefonu."],
        ["The therapist waits.", "Terapeutka čeká."],
        ["After ten minutes Mia says: Honestly, school is so stressful.", "Po deseti minutách Mia řekne: Upřímně, škola je hrozně stresující."],
        ["The therapist says: Tell me more.", "Terapeutka řekne: Řekni mi víc."]
      ],
      glossary: { fifteen: "patnáct", comes: "přichází", mother: "matka, máma", looks: "dívá se", phone: "telefon", waits: "čeká", after: "po", minutes: "minuty", honestly: "upřímně", school: "škola", stressful: "stresující" }
    }
  ],

  facts: [
    "Řecké slovo psyché znamená duše i dech. Odtud anglické psychology.",
    "Anglické trauma pochází z řeckého slova pro ránu.",
    "Pojem attachment (vazba) zavedl britský psychiatr John Bowlby.",
    "Daseinsanalýzu rozvinul ve Švýcarsku psychiatr Medard Boss, inspirovaný filozofem Heideggerem.",
    "Freud psal německy. Anglické ego a id jsou latinské překlady jeho Ich a Es.",
    "Empathy se do angličtiny dostalo až na začátku 20. století jako překlad německého Einfühlung."
  ]
};

/* Bestiář duše. Typy příšer jsou inspirované SRD 5.1 (Wizards of the Coast, CC BY 4.0);
   texty jsou vlastní. Místo hodů kostkou rozhoduje angličtina. */
window.DATA.bestiary = [
  { id: "rat", en: "Giant Rat", cs: "Obří krysa", fem: true, spr: "rat", ep: 1, hp: 1, dmg: 1, tf: 1, weight: 3,
    modes: ["type"],
    lore: "A big grey rat. It eats words, and then you forget them. Say the word, and it runs away.",
    loreCs: "Velká šedá krysa. Požírá slova a ty je pak zapomínáš. Řekni slovo a uteče.",
    tip: "Napiš slovo anglicky podle českého významu.",
    taunts: [["Squeak! What is the word?", "Píí! Jaké je to slovo?"], ["I ate your word!", "Snědla jsem ti slovo!"]] },
  { id: "wisp", en: "Will-o'-wisp", cs: "Bludička", fem: true, spr: "wisp", ep: 1, hp: 1, dmg: 1, tf: 0.9,
    modes: ["dict"],
    lore: "A small light in the dark. It sings words. If you do not listen, you are lost.",
    loreCs: "Malé světlo ve tmě. Zpívá slova. Když neposloucháš, ztratíš se.",
    tip: "Diktát: poslechni si slovo a napiš ho. 🐢 pustí pomalu.",
    taunts: [["Listen... can you hear me?", "Poslouchej... slyšíš mě?"], ["Follow my voice.", "Jdi za mým hlasem."]] },
  { id: "imp", en: "Imp", cs: "Skřítek", spr: "imp", ep: 1, hp: 1, dmg: 1, tf: 1,
    modes: ["anagram"],
    lore: "A little red trickster. It breaks words into letters and laughs.",
    loreCs: "Malý rudý šprýmař. Rozbíjí slova na písmena a směje se.",
    tip: "Slož písmena ve správném pořadí.",
    taunts: [["Ha! I mix your letters!", "Cha! Zpřeházím ti písmena!"], ["Your word is in pieces!", "Tvoje slovo je na kousky!"]] },
  { id: "goblin", en: "Goblin", cs: "Goblin", spr: "goblin", ep: 1, hp: 1, dmg: 1, tf: 1,
    modes: ["fill", "type"],
    lore: "A small green thief. It steals one word from every sentence.",
    loreCs: "Malý zelený zloděj. Z každé věty ukradne jedno slovo.",
    tip: "Doplň slovo, které goblin ukradl z věty.",
    taunts: [["This word is mine now!", "Tohle slovo je teď moje!"], ["Find it, if you can!", "Najdi ho, jestli to dokážeš!"]] },
  { id: "skeleton", en: "Skeleton", cs: "Kostlivec", spr: "skeleton", ep: 1, hp: 2, dmg: 1, tf: 1,
    modes: ["build"],
    lore: "Old bones that fell apart, like its sentences. Put the pieces in the right order.",
    loreCs: "Staré kosti, které se rozpadly, stejně jako jeho věty. Slož kousky ve správném pořadí.",
    tip: "Slož větu ze zpřeházených kousků. Má 2 životy.",
    taunts: [["My bones, my words... all in pieces.", "Moje kosti, moje slova... všechno na kusy."], ["Put me together!", "Slož mě dohromady!"]] },
  { id: "mimic", en: "Mimic", cs: "Mimik", spr: "mimic", ep: 1, hp: 1, dmg: 1, tf: 1,
    modes: ["fix"],
    lore: "It looks like a normal chest. It copies your sentences, but it always makes one mistake.",
    loreCs: "Vypadá jako obyčejná truhla. Opakuje tvoje věty, ale vždycky udělá jednu chybu.",
    tip: "Najdi chybné slovo ve větě a napiš ho správně.",
    taunts: [["Surprise! I am not a chest!", "Překvapení! Nejsem truhla!"], ["Can you find my mistake?", "Najdeš moji chybu?"]] },
  { id: "wolf", en: "Wolf", cs: "Vlk", spr: "wolf", ep: 2, hp: 2, dmg: 1, tf: 0.75,
    modes: ["type", "dict", "fill"],
    lore: "A hungry wolf from the forest. It is very fast. Answer quickly.",
    loreCs: "Hladový vlk z lesa. Je velmi rychlý. Odpovídej rychle.",
    tip: "Méně času a 2 životy.",
    taunts: [["I am hungry and fast.", "Mám hlad a jsem rychlý."], ["Your time is running out.", "Dochází ti čas."]] },
  { id: "banshee", en: "Banshee", cs: "Banší", fem: true, spr: "banshee", ep: 2, hp: 1, dmg: 1, tdmg: 2, tf: 1,
    modes: ["dict", "build"],
    lore: "A crying spirit from an old story. If you are too slow, her cry hurts twice.",
    loreCs: "Plačící duch ze starého příběhu. Když jsi pomalý, její pláč bolí dvakrát.",
    tip: "Když nestihneš čas, ubere 2 srdce.",
    taunts: [["Hear my cry!", "Slyš můj pláč!"], ["Too slow, and I hurt you twice.", "Když jsi pomalý, zraním tě dvakrát."]] },
  { id: "doppel", en: "Doppelganger", cs: "Dvojník", spr: "doppel", ep: 2, hp: 1, dmg: 1, tf: 1,
    modes: ["fix", "build"],
    lore: "It looks like you and talks like you. But its grammar is never right.",
    loreCs: "Vypadá jako ty a mluví jako ty. Ale jeho gramatika nikdy nesedí.",
    tip: "Oprav chybu nebo slož větu.",
    taunts: [["I talk like you. Almost.", "Mluvím jako ty. Skoro."], ["Who is the real one?", "Kdo je ten pravý?"]] },
  { id: "ratking", en: "Rat King", cs: "Krysí král", spr: "ratking", ep: 1, hp: 1, dmg: 1, boss: true, modes: ["type"],
    lore: "The king of the cellar rats. He wears a gold crown and he laughs at weak words.",
    loreCs: "Král sklepních krys. Nosí zlatou korunu a směje se slabým slovům.",
    tip: "Finální zkouška epizody 1: slova, gramatika, poslech, čtení a mluvení.",
    taunts: [["Squeak! Show me your words!", "Píí! Ukaž mi svá slova!"]] },
  { id: "goblinboss", en: "Goblin Chief", cs: "Goblinní náčelník", spr: "chief", ep: 2, hp: 1, dmg: 1, boss: true, modes: ["type"],
    lore: "The chief of the goblin thieves. He steals stories and books.",
    loreCs: "Náčelník goblinních zlodějů. Krade příběhy a knihy.",
    tip: "Finální zkouška epizody 2.",
    taunts: [["Your words are mine!", "Tvoje slova jsou moje!"]] },
  { id: "clockspider", en: "Clock Spider", cs: "Tikající pavouk", spr: "clockspider", ep: 1, hp: 1, dmg: 1, tf: 0.95, weight: 2,
    modes: ["type", "anagram"],
    lore: "A tiny gear-wheeled spider from the Clock Tower. It winds words backwards and tangles letters.",
    loreCs: "Ozubený pavouček z Hodinové věže. Natáčí slova pozpátku a zamotává písmena.",
    tip: "Napiš slovo nebo slož zpřeházená písmena dřív, než dotiká.",
    taunts: [["Tick, tick! Your letters are tangled!", "Tik, tik! Písmena se ti zamotala!"], ["Wind me up if you dare!", "Natáhni mě, jestli si troufáš!"]] },
  { id: "hourglass", en: "Hourglass Wraith", cs: "Přesýpací duch", spr: "hourglass", ep: 1, hp: 1, dmg: 1, tf: 0.85, weight: 2,
    modes: ["type", "dict"],
    lore: "A quiet spirit of falling sand. Every second counts while its glass is running.",
    loreCs: "Tichý duch sypajícího se písku. Dokud se přesýpá, záleží na každé vteřině.",
    tip: "Kratší časovač – soustřeď se na poslech a rychlé psaní.",
    taunts: [["The sand is falling...", "Písek se sype..."], ["Hurry, before the last grain!", "Pospěš si, než spadne poslední zrnko!"]] },
  { id: "pendulum", en: "Pendulum Golem", cs: "Kyvadlový golem", spr: "pendulum", ep: 1, hp: 2, dmg: 1, tf: 1, weight: 2,
    modes: ["build", "fill"],
    lore: "A heavy stone clock-guardian. Its pendulum swings in strict order, just like English sentences.",
    loreCs: "Těžký kamenný strážce hodin. Jeho kyvadlo drží přísný řád, stejně jako anglický slovosled.",
    tip: "Má 2 životy. Slož větu ve správném pořadí nebo doplň chybějící slovo.",
    taunts: [["Left, right, word by word.", "Vlevo, vpravo, slovo po slově."], ["Keep the rhythm!", "Drž rytmus!"]] },
  { id: "moth", en: "Whisper Moth", cs: "Šeptající můra", fem: true, spr: "moth", ep: 2, hp: 1, dmg: 1, tf: 0.95, weight: 2,
    modes: ["dict"],
    lore: "A night moth with wide eyes on its wings. It whispers soft words in the dark.",
    loreCs: "Noční můra s velkýma očima na křídlech. Ve tmě šeptá tichá slova.",
    tip: "Diktát: pozorně poslouchej, 🐢 pustí slovo pomaleji.",
    taunts: [["Listen to my wings...", "Poslouchej moje křídla..."], ["Did you catch that whisper?", "Zaslechl jsi ten šepot?"]] },
  { id: "inkblot", en: "Ink Word-Eater", cs: "Kaňkový slovožrout", spr: "inkblot", ep: 2, hp: 2, dmg: 1, tf: 1, weight: 2,
    modes: ["fix", "type"],
    lore: "A dripping blot of black ink with five eyes. It spills mistakes over your sentences.",
    loreCs: "Stékající černá kaňka s pěti očima. Rozlévá do vět chyby a polyká písmena.",
    tip: "Má 2 životy. Najdi kaňkovou chybu ve větě a oprav ji.",
    taunts: [["Blot! I ruined your sentence!", "Kaňka! Zkazil jsem ti větu!"], ["Five eyes, and I still misspell!", "Pět očí, a stejně píšu chyby!"]] }
];

/* Vývěska v radnici: hlavní příběh (vlastní příběh, struktura inspirovaná úkoly z vývěsky v klasických dobrodružstvích). */
window.DATA.notices = [
  { id: "n1", tier: 1, layer: 2, title: "Help in the Town Hall", en: "The Guide needs a helper. Learn the words of the Town Hall and answer her questions.", cs: "Průvodkyně potřebuje pomocníka. Nauč se slova radnice a odpověz na její otázky.", reward: "+30 XP, 🍵" },
  { id: "n2", tier: 1, layer: 3, title: "The Old House", en: "Wanted: a brave helper. The old house in the forest is cold. At night, a child cries there.", cs: "Hledáme statečného pomocníka. Ve starém domě v lese je zima. V noci tam pláče dítě.", reward: "+50 XP" },
  { id: "n3", tier: 1, layer: 5, title: "The River Camp", en: "The young people at the river camp do not talk to adults. Can you listen to them?", cs: "Mladí v táboře u řeky nemluví s dospělými. Dokážeš je vyslechnout?", reward: "+50 XP" },
  { id: "n4", tier: 2, layer: 4, title: "The Deep Mine", en: "The miners are frozen with fear. Nobody goes into the mine now. Please help them.", cs: "Horníci ztuhli strachy. Do dolu teď nikdo nechodí. Prosím, pomoz jim.", reward: "+80 XP" },
  { id: "n5", tier: 2, layer: 6, title: "The Tower of Echoes", en: "Old books in the tower can help us with the dragon. Find them and read them.", cs: "Staré knihy ve věži nám můžou s drakem pomoct. Najdi je a přečti.", reward: "+80 XP" },
  { id: "n6", tier: 3, layer: 7, title: "The Dragon", en: "Frost, the white dragon, lives on the Frozen Peak. Who can go there and talk to it?", cs: "Mráz, bílý drak, žije na Ledovém vrchu. Kdo tam dokáže dojít a promluvit si s ním?", reward: "Konec příběhu" }
];
