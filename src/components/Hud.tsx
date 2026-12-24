import { Flame, Home, RotateCcw, Snowflake, Volume2, VolumeX } from 'lucide-react'
import type { Mission } from '../data/levels'
import type { ThermoState } from '../engine/physics'

interface HudProps {
  mission: Mission | null
  capturedTokens: string[]
  thermo: ThermoState
  score: number
  combo: number
  timeLeft: number
  maxTime: number
  slowMoSec?: number
  muted: boolean
  onToggleMute: () => void
  onClearChain: () => void
  onExit: () => void
}

export function Hud({
  mission,
  capturedTokens,
  thermo,
  score,
  combo,
  timeLeft,
  maxTime,
  slowMoSec = 0,
  muted,
  onToggleMute,
  onClearChain,
  onExit,
}: HudProps) {
  const timePct = Math.max(0, Math.min(100, (timeLeft / maxTime) * 100))
  const timerColor =
    slowMoSec > 0
      ? 'from-sky-300 to-cyan-400'
      : timePct > 45
        ? 'from-sky-400 to-emerald-400'
        : timePct > 22
          ? 'from-amber-400 to-orange-500'
          : 'from-rose-500 to-red-600'

  const isNinja = mission?.mode === 'ninja'
  const missionHeading = mission
    ? mission.mode === 'sentences'
      ? `„${mission.promptCs}“`
      : isNinja
        ? `Rozsekni „${mission.promptCs}“`
        : `Slož „${mission.promptCs}“`
    : 'Připravuji misi…'

  const slotActiveClass =
    thermo === 'ignited'
      ? 'bg-emerald-400/25 text-emerald-200 ring-emerald-400/70'
      : thermo === 'hot'
        ? 'bg-orange-500/25 text-orange-200 ring-orange-400/80'
        : 'bg-amber-400/20 text-amber-200 ring-amber-300/70'

  return (
    <header
      id="game-hud"
      className="pointer-events-none fixed inset-x-0 top-0 z-20 mx-auto flex w-full max-w-lg flex-col gap-2 px-3 pt-3 sm:pt-4"
    >
      {/* Horní stavová lišta: domů, skóre, combo, zvuk */}
      <div className="flex items-center justify-between gap-2">
        <button
          id="hud-home-btn"
          type="button"
          onClick={onExit}
          aria-label="Zpět do menu"
          className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/80 text-slate-200 ring-1 ring-slate-700/80 backdrop-blur transition active:scale-95 hover:bg-slate-800"
        >
          <Home className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          {/* Skóre */}
          <div className="flex items-baseline gap-1 rounded-xl bg-slate-900/80 px-3 py-1.5 ring-1 ring-slate-700/80 backdrop-blur">
            <span id="hud-score" className="font-display text-lg font-bold tabular-nums text-white">
              {score}
            </span>
            <span className="text-[11px] font-bold tracking-wider text-slate-400">PTS</span>
          </div>

          {/* Combo badge s ikonou ohně */}
          <div
            id="hud-combo"
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-extrabold tracking-wide ring-1 backdrop-blur transition-all ${
              combo >= 2
                ? 'animate-pulse-hot bg-orange-500/25 text-amber-200 ring-orange-400/70 shadow-[0_0_16px_rgba(249,115,22,0.35)]'
                : 'bg-slate-900/75 text-slate-400 ring-slate-700/70'
            }`}
          >
            <Flame className={`h-3.5 w-3.5 ${combo >= 2 ? 'fill-orange-400 text-amber-300' : 'text-slate-500'}`} />
            <span>x{combo} COMBO</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!isNinja && capturedTokens.length > 0 && (
            <button
              id="hud-clear-chain-btn"
              type="button"
              onClick={onClearChain}
              aria-label="Zrušit rozpojený řetězec"
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/80 text-amber-300 ring-1 ring-amber-400/40 backdrop-blur transition active:scale-95 hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            id="hud-mute-btn"
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Zapnout zvuk' : 'Vypnout zvuk'}
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/80 text-slate-200 ring-1 ring-slate-700/80 backdrop-blur transition active:scale-95 hover:bg-slate-800"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
          </button>
        </div>
      </div>

      {/* Plynulý časovač (progress bar) */}
      <div className="flex items-center gap-2">
        <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-slate-900/85 ring-1 ring-slate-700/70">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${timerColor} transition-[width] duration-100 ease-linear ${
              timeLeft <= 10 ? 'animate-pulse' : ''
            }`}
            style={{ width: `${timePct}%` }}
          />
        </div>
        <span
          id="hud-timer"
          className={`font-display w-9 text-right text-xs font-bold tabular-nums ${
            timeLeft <= 10 ? 'text-rose-400' : 'text-slate-300'
          }`}
        >
          {Math.ceil(timeLeft)}s
        </span>
      </div>

      {/* Box s aktuální misí */}
      <div
        id="hud-mission-box"
        className={`glass-panel rounded-2xl px-3.5 py-2.5 transition-all ${
          slowMoSec > 0
            ? 'ring-1 ring-sky-300/70 shadow-[0_0_24px_rgba(56,189,248,0.28)]'
            : thermo === 'hot'
              ? 'ring-1 ring-orange-400/60 shadow-[0_0_24px_rgba(249,115,22,0.22)]'
              : thermo === 'ignited'
                ? 'ring-1 ring-emerald-400/70 shadow-[0_0_28px_rgba(52,211,153,0.28)]'
                : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-2xl leading-none" aria-hidden="true">
              {mission?.emoji ?? '🔥'}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300/90">
                <span>{isNinja ? 'Ninja Mise ⚔️' : 'Mise'}</span>
                {mission?.grammarTag && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="truncate font-semibold normal-case text-slate-400">
                      {mission.grammarTag}
                    </span>
                  </>
                )}
              </div>
              <p className="font-display truncate text-base font-bold text-white sm:text-lg">
                {missionHeading}
              </p>
            </div>
          </div>

          {slowMoSec > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-400/25 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-sky-200 ring-1 ring-sky-300/60">
              <Snowflake className="h-3 w-3" />
              SLOW-MO {slowMoSec}s
            </span>
          ) : thermo === 'hot' ? (
            <span className="shrink-0 rounded-full bg-orange-500/90 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-orange-50 shadow-[0_0_12px_rgba(249,115,22,0.65)]">
              PŘIHOŘÍVÁ! 🔥
            </span>
          ) : thermo === 'ignited' ? (
            <span className="shrink-0 rounded-full bg-emerald-500/90 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-emerald-950">
              HOŘÍ! ✨
            </span>
          ) : null}
        </div>

        {/* Živé sloty aktuálně pospojovaného / rozsekaného slova */}
        {mission && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {mission.tokens.map((_, idx) => {
              const value = capturedTokens[idx]
              return (
                <span
                  key={idx}
                  className={`inline-flex min-w-[26px] items-center justify-center rounded-lg px-2 py-0.5 text-xs font-extrabold tracking-wide ring-1 transition-all ${
                    value
                      ? slotActiveClass
                      : 'bg-slate-950/60 text-slate-600 ring-slate-700/60'
                  }`}
                >
                  {value ?? (mission.mode === 'sentences' ? '___' : '•')}
                </span>
              )
            })}
          </div>
        )}
      </div>
    </header>
  )
}
