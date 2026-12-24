import { Flame, Play, Sparkles, Swords, Trophy, Volume2, VolumeX, Zap } from 'lucide-react'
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
    <main className="relative flex h-dvh w-full flex-col items-center justify-between overflow-y-auto px-4 py-4 sm:py-7">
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
      <section className="relative z-10 my-auto flex w-full max-w-md flex-col items-center py-3">
        {/* Emblém */}
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 shadow-[0_0_40px_rgba(249,115,22,0.45)] ring-1 ring-amber-200/40 sm:h-20 sm:w-20">
          {selectedMode === 'ninja' ? (
            <Swords className="h-9 w-9 text-amber-50 drop-shadow sm:h-11 sm:w-11" />
          ) : (
            <Flame className="h-9 w-9 fill-amber-100 text-amber-50 drop-shadow sm:h-11 sm:w-11" />
          )}
        </div>

        <h1 className="font-display text-center text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Word Ignition
        </h1>
        <p className="mt-1 text-center text-sm font-semibold tracking-wide text-amber-300 sm:text-base">
          Přihořívá! 🔥 Spojuj nebo sekej angličtinu
        </p>

        {/* Výběr herního režimu */}
        <div className="mt-5 flex w-full flex-col gap-2.5" role="radiogroup" aria-label="Herní režim">
          <div className="grid w-full grid-cols-2 gap-2.5">
            <button
              id="mode-sentences-btn"
              type="button"
              role="radio"
              aria-checked={selectedMode === 'sentences'}
              onClick={() => onSelectMode('sentences')}
              className={`group flex flex-col items-start rounded-2xl p-3.5 text-left transition-all active:scale-[0.98] ${
                selectedMode === 'sentences'
                  ? 'bg-gradient-to-b from-sky-500/20 to-slate-900/90 ring-2 ring-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.22)]'
                  : 'glass-panel opacity-85 hover:opacity-100'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xl" aria-hidden="true">💬</span>
                <span className="rounded-full bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                  {SENTENCE_LEVELS.length} misí
                </span>
              </div>
              <span className="font-display mt-2 text-base font-bold text-white sm:text-lg">Věty</span>
              <span className="mt-0.5 text-[11px] leading-snug text-slate-300">
                A1 gramatika · I → LIKE → DOGS
              </span>
              <div className="mt-2.5 flex items-center gap-1 text-xs font-semibold text-amber-300">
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
              className={`group flex flex-col items-start rounded-2xl p-3.5 text-left transition-all active:scale-[0.98] ${
                selectedMode === 'letters'
                  ? 'bg-gradient-to-b from-orange-500/20 to-slate-900/90 ring-2 ring-orange-400 shadow-[0_0_24px_rgba(249,115,22,0.24)]'
                  : 'glass-panel opacity-85 hover:opacity-100'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xl" aria-hidden="true">🔤</span>
                <span className="rounded-full bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-orange-300">
                  {WORD_LEVELS.length} slov
                </span>
              </div>
              <span className="font-display mt-2 text-base font-bold text-white sm:text-lg">Písmena</span>
              <span className="mt-0.5 text-[11px] leading-snug text-slate-300">
                Plovoucí bubliny · W → A → T → E → R
              </span>
              <div className="mt-2.5 flex items-center gap-1 text-xs font-semibold text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                <span>Rekord: {bestScores.letters}</span>
              </div>
            </button>
          </div>

          {/* Třetí režim: Ninja Písmena (Fruit Ninja styl!) */}
          <button
            id="mode-ninja-btn"
            type="button"
            role="radio"
            aria-checked={selectedMode === 'ninja'}
            onClick={() => onSelectMode('ninja')}
            className={`group flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-all active:scale-[0.98] ${
              selectedMode === 'ninja'
                ? 'bg-gradient-to-r from-emerald-500/20 via-amber-500/15 to-slate-900/90 ring-2 ring-emerald-400 shadow-[0_0_28px_rgba(52,211,153,0.24)]'
                : 'glass-panel opacity-90 hover:opacity-100'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-2xl ring-1 ring-emerald-400/40">
                ⚔️
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold text-white sm:text-lg">
                    Ninja Písmena
                  </span>
                  <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/40">
                    NOVÉ
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-slate-300">
                  Rozsekni letící písmena katanou · ❄️ Slow-Mo · ⭐ Zlatý řez · 💣
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end text-right">
              <span className="rounded-full bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                {WORD_LEVELS.length} slov
              </span>
              <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                {bestScores.ninja}
              </span>
            </div>
          </button>
        </div>

        {/* Hlavní CTA tlačítko */}
        <button
          id="start-game-btn"
          type="button"
          onClick={onStart}
          className="font-display mt-4 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-6 py-3.5 text-lg font-bold text-slate-950 shadow-[0_10px_32px_rgba(249,115,22,0.42)] transition active:scale-[0.98] hover:brightness-105"
        >
          {selectedMode === 'ninja' ? (
            <Swords className="h-5 w-5" />
          ) : (
            <Play className="h-5 w-5 fill-slate-950" />
          )}
          <span>{selectedMode === 'ninja' ? 'Vytasit katanu!' : 'Zažehnout hru'}</span>
        </button>

        {/* Kompaktní legenda */}
        <div className="glass-panel mt-4 w-full rounded-2xl p-3">
          {selectedMode === 'ninja' ? (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span>⚔️</span>
                <span className="text-slate-200"><strong className="text-amber-300">Double Slice:</strong> 2 jedním tahem</span>
              </div>
              <div className="flex items-center gap-2">
                <span>❄️</span>
                <span className="text-slate-200"><strong className="text-sky-300">Mrazák:</strong> zpomalí čas</span>
              </div>
              <div className="flex items-center gap-2">
                <span>⭐</span>
                <span className="text-slate-200"><strong className="text-yellow-300">Zlatý řez:</strong> +1 písmeno</span>
              </div>
              <div className="flex items-center gap-2">
                <span>💣</span>
                <span className="text-slate-200"><strong className="text-rose-400">Bomba:</strong> nesekej (-5s)</span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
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
          )}
        </div>
      </section>

      {/* Nápověda ovládání jednou rukou */}
      <footer className="relative z-10 w-full max-w-md text-center text-xs text-slate-400">
        {selectedMode === 'ninja'
          ? 'Švihni prstem (nebo myší) přes letící písmena ve správném pořadí'
          : 'Táhni prstem (nebo klikej) mezi bublinami · Švihnutím odhoď nepotřebnou bublinu'}
      </footer>
    </main>
  )
}
