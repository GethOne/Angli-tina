import { Flame, Play, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react'
import { SENTENCE_LEVELS, WORD_LEVELS, type GameMode } from '../data/levels'

interface MenuProps {
  selectedMode: GameMode
  onSelectMode: (mode: GameMode) => void
  onStart: () => void
  bestScores: Record<GameMode, number>
  muted: boolean
  onToggleMute: () => void
}

export function Menu({
  selectedMode,
  onSelectMode,
  onStart,
  bestScores,
  muted,
  onToggleMute,
}: MenuProps) {
  return (
    <main className="relative flex h-dvh w-full flex-col items-center justify-between overflow-y-auto px-4 py-5 sm:py-8">
      {/* Jemná atmosférická záře na pozadí */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-sky-500/12 blur-3xl" />
        <div className="absolute bottom-8 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-orange-500/12 blur-3xl" />
      </div>

      {/* Horní řádek: zvuk */}
      <div className="relative z-10 flex w-full max-w-md items-center justify-between">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/70 px-3 py-1 text-xs font-semibold tracking-wide text-sky-300 ring-1 ring-slate-700/70">
          <span>Angličtina A1</span>
          <span className="text-slate-600">·</span>
          <span>60 fps fyzika</span>
        </div>
        <button
          id="menu-mute-btn"
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Zapnout zvuk' : 'Vypnout zvuk'}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900/75 text-slate-200 ring-1 ring-slate-700/80 transition active:scale-95 hover:bg-slate-800"
        >
          {muted ? <VolumeX className="h-5 w-5 text-slate-400" /> : <Volume2 className="h-5 w-5 text-sky-300" />}
        </button>
      </div>

      {/* Hlavní obsah */}
      <section className="relative z-10 my-auto flex w-full max-w-md flex-col items-center py-4">
        {/* Emblém */}
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 shadow-[0_0_45px_rgba(249,115,22,0.45)] ring-1 ring-amber-200/40">
          <Flame className="h-11 w-11 fill-amber-100 text-amber-50 drop-shadow" />
        </div>

        <h1 className="font-display text-center text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Word Ignition
        </h1>
        <p className="mt-1.5 text-center text-base font-semibold tracking-wide text-amber-300">
          Přihořívá! 🔥 Spoj bubliny a zažehni angličtinu
        </p>

        {/* Výběr herního režimu */}
        <div className="mt-6 grid w-full grid-cols-2 gap-3" role="radiogroup" aria-label="Herní režim">
          <button
            id="mode-sentences-btn"
            type="button"
            role="radio"
            aria-checked={selectedMode === 'sentences'}
            onClick={() => onSelectMode('sentences')}
            className={`group flex flex-col items-start rounded-2xl p-4 text-left transition-all active:scale-[0.98] ${
              selectedMode === 'sentences'
                ? 'bg-gradient-to-b from-sky-500/20 to-slate-900/90 ring-2 ring-sky-400 shadow-[0_0_28px_rgba(56,189,248,0.22)]'
                : 'glass-panel opacity-85 hover:opacity-100'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="text-2xl" aria-hidden="true">💬</span>
              <span className="rounded-full bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                {SENTENCE_LEVELS.length} misí
              </span>
            </div>
            <span className="font-display mt-3 text-lg font-bold text-white">Věty</span>
            <span className="mt-0.5 text-xs leading-snug text-slate-300">
              A1 gramatika · I → LIKE → BIG → DOGS
            </span>
            <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              <span>Rekord: {bestScores.sentences}</span>
            </div>
          </button>

          <button
            id="mode-letters-btn"
            type="button"
            role="radio"
            aria-checked={selectedMode === 'letters'}
            onClick={() => onSelectMode('letters')}
            className={`group flex flex-col items-start rounded-2xl p-4 text-left transition-all active:scale-[0.98] ${
              selectedMode === 'letters'
                ? 'bg-gradient-to-b from-orange-500/20 to-slate-900/90 ring-2 ring-orange-400 shadow-[0_0_28px_rgba(249,115,22,0.24)]'
                : 'glass-panel opacity-85 hover:opacity-100'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="text-2xl" aria-hidden="true">🔤</span>
              <span className="rounded-full bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-orange-300">
                {WORD_LEVELS.length} slov
              </span>
            </div>
            <span className="font-display mt-3 text-lg font-bold text-white">Písmena</span>
            <span className="mt-0.5 text-xs leading-snug text-slate-300">
              Spelling · W → A → T → E → R
            </span>
            <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              <span>Rekord: {bestScores.letters}</span>
            </div>
          </button>
        </div>

        {/* Hlavní CTA tlačítko */}
        <button
          id="start-game-btn"
          type="button"
          onClick={onStart}
          className="font-display mt-5 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-6 py-4 text-lg font-bold text-slate-950 shadow-[0_10px_32px_rgba(249,115,22,0.42)] transition active:scale-[0.98] hover:brightness-105"
        >
          <Play className="h-5 w-5 fill-slate-950" />
          <span>Zažehnout hru</span>
        </button>

        {/* Kompaktní legenda termodynamiky */}
        <div className="glass-panel mt-5 w-full rounded-2xl p-3.5">
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full bg-amber-300 shadow-[0_0_10px_#facc15]" />
              <span className="text-slate-200"><strong className="text-amber-300">Žlutá:</strong> správný začátek</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full bg-orange-500 shadow-[0_0_10px_#f97316]" />
              <span className="text-slate-200"><strong className="text-orange-400">Přihořívá!</strong> už jen 1</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="text-slate-200"><strong className="text-emerald-400">Hoří!</strong> +150 PTS & +2s</span>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span className="text-slate-200"><strong className="text-rose-400">Zkrat:</strong> špatný spoj</span>
            </div>
          </div>
        </div>
      </section>

      {/* Nápověda ovládání jednou rukou */}
      <footer className="relative z-10 w-full max-w-md text-center text-xs text-slate-400">
        Táhni prstem (nebo klikej) mezi bublinami · Švihnutím odhoď nepotřebnou bublinu
      </footer>
    </main>
  )
}
