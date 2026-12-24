import { useCallback, useEffect, useRef, useState } from 'react'
import { audioEngine } from './audio/AudioEngine'
import { GameCanvas, type GameCanvasHandle } from './components/GameCanvas'
import { GameOverModal } from './components/GameOverModal'
import { Hud } from './components/Hud'
import { Menu } from './components/Menu'
import { NinjaCanvas } from './components/NinjaCanvas'
import { buildMissionDeck, type GameMode, type Mission } from './data/levels'
import type { ThermoState } from './engine/physics'

type Screen = 'menu' | 'playing' | 'gameover'

const ROUND_SECONDS = 60
const BEST_KEY = 'word-ignition-best-v1'

function loadBestScores(): Record<GameMode, number> {
  try {
    const raw = localStorage.getItem(BEST_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<GameMode, number>>
      return {
        sentences: Number(parsed.sentences) || 0,
        letters: Number(parsed.letters) || 0,
        ninja: Number(parsed.ninja) || 0,
      }
    }
  } catch {
    // ignore storage errors
  }
  return { sentences: 0, letters: 0, ninja: 0 }
}

function saveBestScores(scores: Record<GameMode, number>): void {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(scores))
  } catch {
    // ignore storage errors
  }
}

export function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [mode, setMode] = useState<GameMode>('sentences')
  const [muted, setMuted] = useState(false)
  const [bestScores, setBestScores] = useState<Record<GameMode, number>>(loadBestScores)

  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(1)
  const [maxCombo, setMaxCombo] = useState(1)
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS)
  const [slowMoSec, setSlowMoSec] = useState(0)
  const [isNewRecord, setIsNewRecord] = useState(false)

  const [mission, setMission] = useState<Mission | null>(null)
  const [capturedTokens, setCapturedTokens] = useState<string[]>([])
  const [thermo, setThermo] = useState<ThermoState>('neutral')
  const [completedMissions, setCompletedMissions] = useState<Mission[]>([])

  const deckRef = useRef<Mission[]>([])
  const deckIdxRef = useRef(0)
  const nextTimerRef = useRef<number | null>(null)
  const canvasRef = useRef<GameCanvasHandle | null>(null)
  const scoreRef = useRef(0)

  useEffect(() => {
    scoreRef.current = score
  }, [score])

  const popNextMission = useCallback((gameMode: GameMode): Mission => {
    if (deckIdxRef.current >= deckRef.current.length) {
      deckRef.current = buildMissionDeck(gameMode)
      deckIdxRef.current = 0
    }
    const next = deckRef.current[deckIdxRef.current]
    deckIdxRef.current += 1
    return next
  }, [])

  const startRound = useCallback(
    (gameMode: GameMode) => {
      if (nextTimerRef.current !== null) {
        window.clearTimeout(nextTimerRef.current)
        nextTimerRef.current = null
      }
      audioEngine.unlock()
      deckRef.current = buildMissionDeck(gameMode)
      deckIdxRef.current = 0

      const first = popNextMission(gameMode)
      setScore(0)
      setCombo(1)
      setMaxCombo(1)
      setTimeLeft(ROUND_SECONDS)
      setSlowMoSec(0)
      setIsNewRecord(false)
      setCompletedMissions([])
      setCapturedTokens([])
      setThermo('neutral')
      setMission(first)
      setScreen('playing')
    },
    [popNextMission]
  )

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev
      audioEngine.setMuted(next)
      return next
    })
  }, [])

  const handleChainChange = useCallback((tokens: string[], nextThermo: ThermoState) => {
    setCapturedTokens(tokens)
    setThermo(nextThermo)
  }, [])

  const handleNinjaProgress = useCallback(
    (tokens: string[], nextThermo: ThermoState, nextSlowMo: number) => {
      setCapturedTokens(tokens)
      setThermo(nextThermo)
      setSlowMoSec(nextSlowMo)
    },
    []
  )

  const handleBonusPoints = useCallback((pts: number, timeDeltaSec = 0) => {
    setScore((prev) => prev + pts)
    if (timeDeltaSec !== 0) {
      setTimeLeft((prev) => Math.max(0, Math.min(ROUND_SECONDS, prev + timeDeltaSec)))
    }
  }, [])

  const handleShortCircuit = useCallback((timePenaltySec = 0) => {
    setCombo(1)
    if (timePenaltySec > 0) {
      setTimeLeft((prev) => Math.max(0.2, prev - timePenaltySec))
    }
  }, [])

  const handleMissionComplete = useCallback(
    (doneMission: Mission, pointsAwarded: number, timeBonusSec: number) => {
      setScore((prev) => prev + pointsAwarded)
      setCombo((prev) => {
        const next = prev + 1
        setMaxCombo((m) => Math.max(m, next))
        return next
      })
      setTimeLeft((prev) => Math.min(ROUND_SECONDS, prev + timeBonusSec))
      setCompletedMissions((prev) => [doneMission, ...prev])

      if (nextTimerRef.current !== null) {
        window.clearTimeout(nextTimerRef.current)
      }
      nextTimerRef.current = window.setTimeout(() => {
        nextTimerRef.current = null
        setCapturedTokens([])
        setThermo('neutral')
        setMission(popNextMission(doneMission.mode))
      }, 920)
    },
    [popNextMission]
  )

  // Plynulý časovač během hraní (v režimu Slow-Mo běží čas o trochu milosrdněji)
  useEffect(() => {
    if (screen !== 'playing') return
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, prev - 0.1)
        if (next === 0) {
          window.clearInterval(id)
          if (nextTimerRef.current !== null) {
            window.clearTimeout(nextTimerRef.current)
            nextTimerRef.current = null
          }
          audioEngine.playGameOver()
          const finalScore = scoreRef.current
          setBestScores((curr) => {
            if (finalScore > curr[mode]) {
              const updated = { ...curr, [mode]: finalScore }
              saveBestScores(updated)
              setIsNewRecord(true)
              return updated
            }
            return curr
          })
          setScreen('gameover')
        }
        return next
      })
    }, 100)

    return () => window.clearInterval(id)
  }, [screen, mode])

  useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current)
    }
  }, [])

  if (screen === 'menu') {
    return (
      <Menu
        selectedMode={mode}
        onSelectMode={setMode}
        onStart={() => startRound(mode)}
        bestScores={bestScores}
        muted={muted}
        onToggleMute={handleToggleMute}
      />
    )
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden">
      {mode === 'ninja' ? (
        <NinjaCanvas
          mission={mission}
          combo={combo}
          paused={screen !== 'playing'}
          onProgressChange={handleNinjaProgress}
          onBonusPoints={handleBonusPoints}
          onShortCircuit={handleShortCircuit}
          onMissionComplete={handleMissionComplete}
        />
      ) : (
        <GameCanvas
          ref={canvasRef}
          mission={mission}
          combo={combo}
          paused={screen !== 'playing'}
          onChainChange={handleChainChange}
          onShortCircuit={() => handleShortCircuit(0)}
          onMissionComplete={handleMissionComplete}
        />
      )}

      <Hud
        mission={mission}
        capturedTokens={capturedTokens}
        thermo={thermo}
        score={score}
        combo={combo}
        timeLeft={timeLeft}
        maxTime={ROUND_SECONDS}
        slowMoSec={slowMoSec}
        muted={muted}
        onToggleMute={handleToggleMute}
        onClearChain={() => canvasRef.current?.clearChain()}
        onExit={() => {
          if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current)
          setSlowMoSec(0)
          setScreen('menu')
        }}
      />

      {screen === 'gameover' && (
        <GameOverModal
          score={score}
          bestScore={bestScores[mode]}
          isNewRecord={isNewRecord}
          maxCombo={maxCombo}
          completedMissions={completedMissions}
          onRestart={() => startRound(mode)}
          onMenu={() => setScreen('menu')}
        />
      )}
    </div>
  )
}

export default App
