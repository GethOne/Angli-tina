import { useEffect, useRef } from 'react'
import type { Mission } from '../data/levels'
import { NinjaPhysicsEngine } from '../engine/ninjaPhysics'
import type { ThermoState } from '../engine/physics'

interface NinjaCanvasProps {
  mission: Mission | null
  combo: number
  paused: boolean
  onProgressChange: (capturedTokens: string[], thermo: ThermoState, slowMoSec: number) => void
  onBonusPoints: (pts: number, timeDeltaSec?: number) => void
  onShortCircuit: (timePenaltySec: number) => void
  onMissionComplete: (mission: Mission, pointsAwarded: number, timeBonusSec: number) => void
}

export function NinjaCanvas({
  mission,
  combo,
  paused,
  onProgressChange,
  onBonusPoints,
  onShortCircuit,
  onMissionComplete,
}: NinjaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const engineRef = useRef<NinjaPhysicsEngine | null>(null)

  const callbacksRef = useRef({
    onProgressChange,
    onBonusPoints,
    onShortCircuit,
    onMissionComplete,
  })
  useEffect(() => {
    callbacksRef.current = {
      onProgressChange,
      onBonusPoints,
      onShortCircuit,
      onMissionComplete,
    }
  }, [onProgressChange, onBonusPoints, onShortCircuit, onMissionComplete])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const engine = new NinjaPhysicsEngine({
      onProgressChange: (tokens, thermo, slowMoSec) =>
        callbacksRef.current.onProgressChange(tokens, thermo, slowMoSec),
      onBonusPoints: (pts, sec) => callbacksRef.current.onBonusPoints(pts, sec),
      onShortCircuit: (penalty) => callbacksRef.current.onShortCircuit(penalty),
      onMissionComplete: (m, pts, sec) => callbacksRef.current.onMissionComplete(m, pts, sec),
    })
    engineRef.current = engine

    const measureAndResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = window.innerWidth
      const height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const hudEl = document.getElementById('game-hud')
      const topInset = hudEl ? hudEl.getBoundingClientRect().bottom + 10 : 182
      engine.setViewport(width, height, topInset)
    }

    measureAndResize()
    window.addEventListener('resize', measureAndResize)

    let rafId = 0
    let lastTime = performance.now()
    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000
      lastTime = now
      engine.update(dt)
      engine.render(ctx)
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', measureAndResize)
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!mission || !engineRef.current) return
    const hudEl = document.getElementById('game-hud')
    const topInset = hudEl ? hudEl.getBoundingClientRect().bottom + 10 : 182
    engineRef.current.setViewport(window.innerWidth, window.innerHeight, topInset)
    engineRef.current.loadMission(mission)
  }, [mission])

  useEffect(() => {
    engineRef.current?.setCombo(combo)
  }, [combo])

  useEffect(() => {
    engineRef.current?.setPaused(paused)
  }, [paused])

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  return (
    <canvas
      id="ninja-canvas"
      ref={canvasRef}
      className="fixed inset-0 block h-dvh w-full touch-none select-none cursor-crosshair"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        const { x, y } = getCoords(e)
        engineRef.current?.handlePointerDown(e.pointerId, x, y)
      }}
      onPointerMove={(e) => {
        const { x, y } = getCoords(e)
        engineRef.current?.handlePointerMove(e.pointerId, x, y)
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId)
        }
        engineRef.current?.handlePointerUp(e.pointerId)
      }}
      onPointerCancel={(e) => {
        engineRef.current?.handlePointerUp(e.pointerId)
      }}
    />
  )
}
