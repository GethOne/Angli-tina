import { Flame, Home, RotateCcw, Trophy, Volume2 } from 'lucide-react'
import { audioEngine } from '../audio/AudioEngine'
import type { Mission } from '../data/levels'

interface GameOverModalProps {
  score: number
  bestScore: number
  isNewRecord: boolean
  maxCombo: number
  completedMissions: Mission[]
  onRestart: () => void
  onMenu: () => void
}

export function GameOverModal({
  score,
  bestScore,
  isNewRecord,
  maxCombo,
  completedMissions,
  onRestart,
  onMenu,
}: GameOverModalProps) {
  return (
    <div
      id="gameover-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
    >
      <div className="glass-panel animate-pop-in flex max-h-[88dvh] w-full max-w-md flex-col rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col items-center text-center">
          {isNewRecord ? (
            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-300 ring-1 ring-amber-400/50">
              <Trophy className="h-3.5 w-3.5" />
              NOVÝ REKORD!
            </span>
          ) : (
            <span className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">
              Čas vypršel
            </span>
          )}

          <h2 className="font-display text-3xl font-bold text-white">Skvělá jízda! 🔥</h2>

          <div className="mt-4 grid w-full grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-slate-950/65 p-3 ring-1 ring-slate-800">
              <div className="font-display text-2xl font-bold text-white">{score}</div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Skóre</div>
            </div>
            <div className="rounded-2xl bg-slate-950/65 p-3 ring-1 ring-slate-800">
              <div className="font-display flex items-center justify-center gap-1 text-2xl font-bold text-orange-400">
                <Flame className="h-5 w-5 fill-orange-400" />
                x{maxCombo}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Max combo</div>
            </div>
            <div className="rounded-2xl bg-slate-950/65 p-3 ring-1 ring-slate-800">
              <div className="font-display text-2xl font-bold text-emerald-400">
                {completedMissions.length}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Splněno</div>
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-400">Nejlepší výsledek v režimu: {bestScore} PTS</p>
        </div>

        {/* Přehled složených vět/slov s možností si je přehrát */}
        {completedMissions.length > 0 && (
          <div className="mt-4 flex min-h-0 flex-1 flex-col">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-sky-300">
              Dnes zažehnuto (klepni pro výslovnost)
            </div>
            <div className="flex flex-col gap-1.5 overflow-y-auto pr-1">
              {completedMissions.map((m, idx) => (
                <button
                  key={`${m.id}-${idx}`}
                  type="button"
                  onClick={() => audioEngine.speak(m.speakText)}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/60 px-3 py-2 text-left ring-1 ring-slate-800/90 transition hover:bg-slate-900 active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-lg">{m.emoji}</span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">{m.speakText}</div>
                      <div className="truncate text-xs text-slate-400">{m.promptCs}</div>
                    </div>
                  </div>
                  <Volume2 className="h-4 w-4 shrink-0 text-sky-300" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            id="gameover-menu-btn"
            type="button"
            onClick={onMenu}
            className="flex items-center justify-center gap-2 rounded-2xl bg-slate-800/90 px-4 py-3.5 text-sm font-bold text-slate-100 ring-1 ring-slate-700 transition active:scale-[0.98] hover:bg-slate-700"
          >
            <Home className="h-4 w-4" />
            <span>Menu</span>
          </button>
          <button
            id="gameover-restart-btn"
            type="button"
            onClick={onRestart}
            className="font-display flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 py-3.5 text-sm font-bold text-slate-950 shadow-[0_8px_24px_rgba(249,115,22,0.35)] transition active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Hrát znovu</span>
          </button>
        </div>
      </div>
    </div>
  )
}
