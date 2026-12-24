import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react'
import type { Mission } from '../data/levels'
import { IgnitionPhysicsEngine, type ThermoState } from '../engine/physics'

export interface GameCanvasHandle {
  clearChain: () => void
}

interface GameCanvasProps {
  mission: Mission | null
  combo: number
  paused: boolean
  onChainChange: (capturedTokens: string[], thermo: ThermoState) => void
  onShortCircuit: () => void
  onMissionComplete: (mission: Mission, pointsAwarded: number, timeBonusSec: number) => void
}

export const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(function GameCanvas(
  { mission, combo, paused, onChainChange, onShortCircuit, onMissionComplete },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const engineRef = useRef<IgnitionPhysicsEngine | null>(null)

  const callbacksRef = useRef({ onChainChange, onShortCircuit, onMissionComplete })
  useEffect(() => {
    callbacksRef.current = { onChainChange, onShortCircuit, onMissionComplete }
  }, [onChainChange, onShortCircuit, onMissionComplete])

  useImperativeHandle(ref, () => ({
    clearChain: () => {
      engineRef.current?.clearChain()
    },
  }))

  // Inicializace 60fps fyzikálního enginu a animační smyčky
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const engine = new IgnitionPhysicsEngine({
      onChainChange: (tokens, thermo) => callbacksRef.current.onChainChange(tokens, thermo),
      onShortCircuit: () => callbacksRef.current.onShortCircuit(),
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

  // Načtení nové mise do fyziky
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
      id="ignition-canvas"
      ref={canvasRef}
      className="fixed inset-0 block h-dvh w-full touch-none select-none"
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
})
