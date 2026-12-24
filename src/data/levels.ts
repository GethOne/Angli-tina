export type GameMode = 'sentences' | 'letters' | 'ninja'

export interface SentenceLevel {
  id: string
  promptCs: string
  emoji: string
  tokens: string[]
  distractors: string[]
  speakText: string
  grammarTag: string
}

export interface WordLevel {
  id: string
  promptCs: string
  emoji: string
  word: string
  distractors: string[]
}

export interface Mission {
  id: string
  mode: GameMode
  promptCs: string
  emoji: string
  tokens: string[]
  distractors: string[]
  speakText: string
  grammarTag?: string
}

/**
 * 18 A1 gramatických vět (sloveso to be, have/has, like, členy a/an/the,
 * přídavná jména, množné číslo, 3. osoba -s) + realistické rozptylující bubliny.
 */
export const SENTENCE_LEVELS: SentenceLevel[] = [
  {
    id: 's-like-big-dogs',
    promptCs: 'Mám rád velké psy',
    emoji: '🐕',
    tokens: ['I', 'LIKE', 'BIG', 'DOGS'],
    distractors: ['LIKES', 'IS', 'DOG', 'THE'],
    speakText: 'I like big dogs.',
    grammarTag: 'like + množné číslo',
  },
  {
    id: 's-she-is-happy',
    promptCs: 'Ona je šťastná',
    emoji: '😊',
    tokens: ['SHE', 'IS', 'HAPPY'],
    distractors: ['AM', 'ARE', 'HE', 'SAD'],
    speakText: 'She is happy.',
    grammarTag: 'to be (she is)',
  },
  {
    id: 's-i-am-student',
    promptCs: 'Já jsem student',
    emoji: '🎒',
    tokens: ['I', 'AM', 'A', 'STUDENT'],
    distractors: ['IS', 'ARE', 'AN', 'THE'],
    speakText: 'I am a student.',
    grammarTag: 'to be + neurčitý člen a',
  },
  {
    id: 's-they-are-friends',
    promptCs: 'Oni jsou přátelé',
    emoji: '🤝',
    tokens: ['THEY', 'ARE', 'FRIENDS'],
    distractors: ['IS', 'AM', 'FRIEND', 'WE'],
    speakText: 'They are friends.',
    grammarTag: 'to be (they are)',
  },
  {
    id: 's-have-new-car',
    promptCs: 'Mám nové auto',
    emoji: '🚗',
    tokens: ['I', 'HAVE', 'A', 'NEW', 'CAR'],
    distractors: ['HAS', 'AN', 'OLD', 'IS'],
    speakText: 'I have a new car.',
    grammarTag: 'have + přídavné jméno',
  },
  {
    id: 's-he-has-black-cat',
    promptCs: 'On má černou kočku',
    emoji: '🐈‍⬛',
    tokens: ['HE', 'HAS', 'A', 'BLACK', 'CAT'],
    distractors: ['HAVE', 'AM', 'THE', 'DOG'],
    speakText: 'He has a black cat.',
    grammarTag: 'has (3. osoba)',
  },
  {
    id: 's-dog-runs-fast',
    promptCs: 'Ten pes rychle běží',
    emoji: '🐾',
    tokens: ['THE', 'DOG', 'RUNS', 'FAST'],
    distractors: ['RUN', 'ARE', 'A', 'SLOW'],
    speakText: 'The dog runs fast.',
    grammarTag: 'člen the + koncovka -s',
  },
  {
    id: 's-eat-red-apple',
    promptCs: 'Jím červené jablko',
    emoji: '🍎',
    tokens: ['I', 'EAT', 'A', 'RED', 'APPLE'],
    distractors: ['EATS', 'AN', 'IS', 'GREEN'],
    speakText: 'I eat a red apple.',
    grammarTag: 'přítomný čas + barva',
  },
  {
    id: 's-apple-is-sweet',
    promptCs: 'To jablko je sladké',
    emoji: '🍏',
    tokens: ['THE', 'APPLE', 'IS', 'SWEET'],
    distractors: ['ARE', 'AM', 'A', 'SOUR'],
    speakText: 'The apple is sweet.',
    grammarTag: 'the + is + přídavné jméno',
  },
  {
    id: 's-live-small-house',
    promptCs: 'Bydlíme v malém domě',
    emoji: '🏠',
    tokens: ['WE', 'LIVE', 'IN', 'A', 'SMALL', 'HOUSE'],
    distractors: ['LIVES', 'ON', 'BIG', 'IS'],
    speakText: 'We live in a small house.',
    grammarTag: 'předložka in + a',
  },
  {
    id: 's-drinks-cold-water',
    promptCs: 'Ona pije studenou vodu',
    emoji: '💧',
    tokens: ['SHE', 'DRINKS', 'COLD', 'WATER'],
    distractors: ['DRINK', 'ARE', 'HOT', 'A'],
    speakText: 'She drinks cold water.',
    grammarTag: '3. osoba -s',
  },
  {
    id: 's-it-is-old-book',
    promptCs: 'Je to stará kniha',
    emoji: '📖',
    tokens: ['IT', 'IS', 'AN', 'OLD', 'BOOK'],
    distractors: ['A', 'ARE', 'NEW', 'AM'],
    speakText: 'It is an old book.',
    grammarTag: 'člen an před samohláskou',
  },
  {
    id: 's-two-good-bikes',
    promptCs: 'Máme dvě dobrá kola',
    emoji: '🚲',
    tokens: ['WE', 'HAVE', 'TWO', 'GOOD', 'BIKES'],
    distractors: ['HAS', 'BIKE', 'IS', 'ONE'],
    speakText: 'We have two good bikes.',
    grammarTag: 'have + množné číslo',
  },
  {
    id: 's-you-are-kind',
    promptCs: 'Ty jsi velmi milý',
    emoji: '🌟',
    tokens: ['YOU', 'ARE', 'VERY', 'KIND'],
    distractors: ['IS', 'AM', 'HE', 'NOT'],
    speakText: 'You are very kind.',
    grammarTag: 'to be (you are)',
  },
  {
    id: 's-cat-sleeps-here',
    promptCs: 'Moje kočka spí tady',
    emoji: '😴',
    tokens: ['MY', 'CAT', 'SLEEPS', 'HERE'],
    distractors: ['SLEEP', 'ARE', 'THERE', 'DOG'],
    speakText: 'My cat sleeps here.',
    grammarTag: 'přivlastňovací zájmeno + -s',
  },
  {
    id: 's-reads-long-book',
    promptCs: 'On čte dlouhou knihu',
    emoji: '📚',
    tokens: ['HE', 'READS', 'A', 'LONG', 'BOOK'],
    distractors: ['READ', 'AN', 'SHORT', 'ARE'],
    speakText: 'He reads a long book.',
    grammarTag: '3. osoba -s + člen a',
  },
  {
    id: 's-sun-is-yellow',
    promptCs: 'Slunce je žluté',
    emoji: '☀️',
    tokens: ['THE', 'SUN', 'IS', 'YELLOW'],
    distractors: ['ARE', 'A', 'BLUE', 'AM'],
    speakText: 'The sun is yellow.',
    grammarTag: 'the sun + is',
  },
  {
    id: 's-like-warm-tea',
    promptCs: 'Mám rád teplý čaj',
    emoji: '🍵',
    tokens: ['I', 'LIKE', 'WARM', 'TEA'],
    distractors: ['LIKES', 'COLD', 'IS', 'A'],
    speakText: 'I like warm tea.',
    grammarTag: 'like + nepočitatelné podst. jm.',
  },
]

/**
 * 30 A1 slovíček pro režimy PÍSMENA a NINJA PÍSMENA.
 */
export const WORD_LEVELS: WordLevel[] = [
  { id: 'w-water', promptCs: 'Voda', emoji: '💧', word: 'WATER', distractors: ['O', 'M', 'S', 'D'] },
  { id: 'w-dog', promptCs: 'Pes', emoji: '🐕', word: 'DOG', distractors: ['B', 'K', 'A', 'T'] },
  { id: 'w-cat', promptCs: 'Kočka', emoji: '🐱', word: 'CAT', distractors: ['K', 'O', 'P', 'R'] },
  { id: 'w-house', promptCs: 'Dům', emoji: '🏠', word: 'HOUSE', distractors: ['A', 'M', 'T', 'B'] },
  { id: 'w-apple', promptCs: 'Jablko', emoji: '🍎', word: 'APPLE', distractors: ['O', 'B', 'T', 'R'] },
  { id: 'w-lemon', promptCs: 'Citrón', emoji: '🍋', word: 'LEMON', distractors: ['A', 'T', 'S', 'R'] },
  { id: 'w-melon', promptCs: 'Meloun', emoji: '🍉', word: 'MELON', distractors: ['A', 'R', 'K', 'T'] },
  { id: 'w-orange', promptCs: 'Pomeranč', emoji: '🍊', word: 'ORANGE', distractors: ['I', 'M', 'T', 'K'] },
  { id: 'w-banana', promptCs: 'Banán', emoji: '🍌', word: 'BANANA', distractors: ['M', 'E', 'T', 'O'] },
  { id: 'w-cherry', promptCs: 'Třešeň', emoji: '🍒', word: 'CHERRY', distractors: ['K', 'A', 'I', 'T'] },
  { id: 'w-tiger', promptCs: 'Tygr', emoji: '🐯', word: 'TIGER', distractors: ['A', 'K', 'O', 'M'] },
  { id: 'w-green', promptCs: 'Zelená', emoji: '🌿', word: 'GREEN', distractors: ['A', 'I', 'T', 'K'] },
  { id: 'w-book', promptCs: 'Kniha', emoji: '📖', word: 'BOOK', distractors: ['C', 'P', 'A', 'T'] },
  { id: 'w-time', promptCs: 'Čas', emoji: '⏰', word: 'TIME', distractors: ['Y', 'A', 'N', 'S'] },
  { id: 'w-sun', promptCs: 'Slunce', emoji: '☀️', word: 'SUN', distractors: ['O', 'M', 'Z', 'A'] },
  { id: 'w-milk', promptCs: 'Mléko', emoji: '🥛', word: 'MILK', distractors: ['C', 'E', 'N', 'T'] },
  { id: 'w-bread', promptCs: 'Chléb', emoji: '🍞', word: 'BREAD', distractors: ['P', 'T', 'O', 'K'] },
  { id: 'w-happy', promptCs: 'Šťastný', emoji: '😊', word: 'HAPPY', distractors: ['E', 'I', 'B', 'T'] },
  { id: 'w-tree', promptCs: 'Strom', emoji: '🌳', word: 'TREE', distractors: ['I', 'A', 'D', 'P'] },
  { id: 'w-fish', promptCs: 'Ryba', emoji: '🐟', word: 'FISH', distractors: ['V', 'C', 'E', 'K'] },
  { id: 'w-bird', promptCs: 'Pták', emoji: '🐦', word: 'BIRD', distractors: ['P', 'E', 'T', 'A'] },
  { id: 'w-chair', promptCs: 'Židle', emoji: '🪑', word: 'CHAIR', distractors: ['K', 'E', 'T', 'O'] },
  { id: 'w-table', promptCs: 'Stůl', emoji: '🪵', word: 'TABLE', distractors: ['D', 'I', 'O', 'P'] },
  { id: 'w-smile', promptCs: 'Úsměv', emoji: '😄', word: 'SMILE', distractors: ['Y', 'A', 'N', 'R'] },
  { id: 'w-night', promptCs: 'Noc', emoji: '🌙', word: 'NIGHT', distractors: ['K', 'E', 'M', 'S'] },
  { id: 'w-friend', promptCs: 'Přítel', emoji: '🤝', word: 'FRIEND', distractors: ['A', 'T', 'O', 'S'] },
  { id: 'w-school', promptCs: 'Škola', emoji: '🏫', word: 'SCHOOL', distractors: ['K', 'A', 'U', 'T'] },
  { id: 'w-flower', promptCs: 'Květina', emoji: '🌸', word: 'FLOWER', distractors: ['U', 'A', 'M', 'P'] },
  { id: 'w-river', promptCs: 'Řeka', emoji: '🌊', word: 'RIVER', distractors: ['W', 'A', 'T', 'L'] },
  { id: 'w-music', promptCs: 'Hudba', emoji: '🎵', word: 'MUSIC', distractors: ['K', 'Z', 'A', 'O'] },
]

function shuffle<T>(items: T[]): T[] {
  const arr = items.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function buildMissionDeck(mode: GameMode): Mission[] {
  if (mode === 'sentences') {
    return shuffle(SENTENCE_LEVELS).map((item) => ({
      id: item.id,
      mode: 'sentences',
      promptCs: item.promptCs,
      emoji: item.emoji,
      tokens: item.tokens,
      distractors: item.distractors,
      speakText: item.speakText,
      grammarTag: item.grammarTag,
    }))
  }

  return shuffle(WORD_LEVELS).map((item) => ({
    id: item.id,
    mode,
    promptCs: item.promptCs,
    emoji: item.emoji,
    tokens: item.word.split(''),
    distractors: item.distractors,
    speakText: item.word.toLowerCase(),
  }))
}
