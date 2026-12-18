/* Obsah: vrstvy duše (balíčky), slovíčka, texty s překladem, zajímavosti. */
window.DATA = {
  layers: [
    { id: 1, name: "Povrch", sub: "Persona", desc: "Základy a pocity. Duše mluví česky a první slova anglicky.", ready: true },
    { id: 2, name: "Vstupní hala", sub: "Terapeutická místnost", desc: "Potkáváš průvodce. Slova ze sezení.", ready: true },
    { id: 3, name: "Labyrint dětství", sub: "Dětství, rodičovství, vývoj", desc: "Vnitřní dítě a rodina.", ready: false },
    { id: 4, name: "Rány", sub: "Trauma", desc: "Citlivá slova o bezpečí a hojení.", ready: false },
    { id: 5, name: "Hlasy mladých", sub: "Slang Teen talk", desc: "Mladé postavy mluví slangem.", ready: false },
    { id: 6, name: "Archiv metod", sub: "Psychodynamika, biosyntéza, daseinsanalýza", desc: "Svitky k přečtení.", ready: false },
    { id: 7, name: "Jádro", sub: "Self", desc: "Duše mluví jen anglicky. Odpovídáš nahlas.", ready: false }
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

    // Vrstva 2: Vstupní hala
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
  { id: "shadow", en: "Shadow", cs: "Stín", spr: "shadow", layer: 1, hp: 1, dmg: 1, tf: 1,
    modes: ["type", "fill", "dict"],
    lore: "A shadow is a word you almost forgot. It is weak, but it always comes back.",
    loreCs: "Stín je slovo, které jsi skoro zapomněl. Je slabý, ale vždycky se vrací.",
    tip: "Napiš slovo anglicky. Stačí jeden zásah.",
    taunts: [["You forgot me.", "Zapomněl jsi na mě."], ["Do you remember me?", "Pamatuješ si mě?"], ["I am a word you know.", "Jsem slovo, které znáš."]] },
  { id: "wisp", en: "Will-o'-wisp", cs: "Bludička", spr: "wisp", layer: 1, hp: 1, dmg: 1, tf: 0.9,
    modes: ["dict"],
    lore: "A small light in the dark. It sings words. If you do not listen, you are lost.",
    loreCs: "Malé světlo ve tmě. Zpívá slova. Když neposloucháš, ztratíš se.",
    tip: "Diktát: poslechni si slovo a napiš ho. 🐢 pustí pomalu.",
    taunts: [["Listen... can you hear me?", "Poslouchej... slyšíš mě?"], ["Follow my voice.", "Jdi za mým hlasem."]] },
  { id: "imp", en: "Imp", cs: "Skřítek", spr: "imp", layer: 1, hp: 1, dmg: 1, tf: 1,
    modes: ["anagram"],
    lore: "A little red trickster. It breaks words into letters and laughs.",
    loreCs: "Malý rudý šprýmař. Rozbíjí slova na písmena a směje se.",
    tip: "Slož písmena ve správném pořadí.",
    taunts: [["Ha! I mix your letters!", "Cha! Zpřeházím ti písmena!"], ["Your word is in pieces!", "Tvoje slovo je na kousky!"]] },
  { id: "mimic", en: "Mimic", cs: "Mimik", spr: "mimic", layer: 1, hp: 2, dmg: 1, tf: 1,
    modes: ["build"],
    lore: "It looks like a normal box. It is not. It eats sentences and spits out the pieces.",
    loreCs: "Vypadá jako obyčejná truhla. Není. Požírá věty a plive kousky.",
    tip: "Slož větu ze zpřeházených kousků. Má 2 životy.",
    taunts: [["Surprise! I am not a box!", "Překvapení! Nejsem truhla!"], ["Put the sentence together!", "Slož tu větu!"]] },
  { id: "specter", en: "Specter", cs: "Přízrak", spr: "shadow", tint: "rgba(120,200,255,0.55)", layer: 2, hp: 2, dmg: 1, tf: 0.75,
    modes: ["type", "dict", "fill"],
    lore: "A cold memory that moves very fast. When it is near, time is short.",
    loreCs: "Studená vzpomínka, která se pohybuje velmi rychle. Když je blízko, času je málo.",
    tip: "Má méně času a 2 životy. Piš rychle.",
    taunts: [["I am cold and fast.", "Jsem studený a rychlý."], ["Your time is running out.", "Dochází ti čas."]] },
  { id: "doppel", en: "Doppelganger", cs: "Dvojník", spr: "player", tint: "rgba(40,20,80,0.6)", layer: 2, hp: 1, dmg: 1, tf: 1,
    modes: ["fix"],
    lore: "It looks like you and talks like you. But it always makes one mistake.",
    loreCs: "Vypadá jako ty a mluví jako ty. Ale vždycky udělá jednu chybu.",
    tip: "Najdi chybné slovo ve větě a napiš ho správně.",
    taunts: [["I talk like you. Almost.", "Mluvím jako ty. Skoro."], ["Can you find my mistake?", "Najdeš moji chybu?"]] },
  { id: "banshee", en: "Banshee", cs: "Banší", spr: "mentor", tint: "rgba(220,235,255,0.6)", layer: 2, hp: 1, dmg: 1, tdmg: 2, tf: 1,
    modes: ["dict", "build"],
    lore: "A crying spirit from an old story. If you are too slow, her cry hurts twice.",
    loreCs: "Plačící duch ze starého příběhu. Když jsi pomalý, její pláč bolí dvakrát.",
    tip: "Když nestihneš čas, ubere 2 srdce.",
    taunts: [["Hear my cry!", "Slyš můj pláč!"], ["Too slow, and I hurt you twice.", "Když jsi pomalý, zraním tě dvakrát."]] },
  { id: "wraith", en: "Threshold Guardian", cs: "Strážce prahu", spr: "wraith", layer: 1, hp: 4, dmg: 1, tf: 0.9, boss: true,
    modes: ["type", "dict", "build", "fill", "anagram", "fix"],
    lore: "It stands at every door between the layers. It asks one thing: do you really know the words of this room?",
    loreCs: "Stojí u každých dveří mezi vrstvami. Ptá se jen na jedno: opravdu znáš slova této místnosti?",
    tip: "Boss. 4 životy, po každém zásahu změní podobu a slovo.",
    taunts: [["Show me your words.", "Ukaž mi svá slova."], ["Not yet. Show me more.", "Ještě ne. Ukaž mi víc."]] }
];
