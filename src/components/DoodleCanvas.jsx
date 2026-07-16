import { useRef, useEffect, useCallback } from 'react'
import { StrokeStabilizer } from '../lib/strokeSmoother.js'

export default function DoodleCanvas({ strength, brushSize, brushColor, showRawTrace }) {
  const baseRef = useRef(null), liveRef = useRef(null), overlayRef = useRef(null)
  const baseCtxRef = useRef(null), liveCtxRef = useRef(null), overlayCtxRef = useRef(null)
  const stabilizerRef = useRef(null), drawingRef = useRef(false), rawPointsRef = useRef([])
  const strengthRef = useRef(strength), brushSizeRef = useRef(brushSize)
  const brushColorRef = useRef(brushColor), showRawTraceRef = useRef(showRawTrace)

  useEffect(() => { strengthRef.current = strength }, [strength])
  useEffect(() => { brushSizeRef.current = brushSize }, [brushSize])
  useEffect(() => { brushColorRef.current = brushColor }, [brushColor])
  useEffect(() => { showRawTraceRef.current = showRawTrace }, [showRawTrace])

  useEffect(() => {
    const base = baseRef.current, live = liveRef.current, overlay = overlayRef.current
    if (!base || !live || !overlay) return
    const setup = (c) => {
      const dpr = window.devicePixelRatio || 1, p = c.parentElement
      const w = p.clientWidth, h = p.clientHeight
      c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'
      const ctx = c.getContext('2d'); ctx.scale(dpr, dpr); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      return { ctx, dpr }
    }
    const resize = () => {
      const tmp = document.createElement('canvas'); tmp.width = base.width; tmp.height = base.height
      if (base.width > 0) tmp.getContext('2d').drawImage(base, 0, 0)
      const b = setup(base), l = setup(live), o = setup(overlay)
      baseCtxRef.current = b.ctx; liveCtxRef.current = l.ctx; overlayCtxRef.current = o.ctx
      if (tmp.width > 0) b.ctx.drawImage(tmp, 0, 0, tmp.width / b.dpr, tmp.height / b.dpr)
    }
    resize(); window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const getPos = useCallback((e) => {
    const r = baseRef.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }, [])

  const drawStroke = useCallback((pts, ctx, color, size) => {
    if (!ctx || !pts || pts.length === 0) return
    ctx.strokeStyle = color; ctx.lineWidth = size; ctx.fillStyle = color
    if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, size / 2, 0, Math.PI * 2); ctx.fill(); return }
    if (pts.length === 2) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke(); return }

    // Catmull-Rom 转 三次贝塞尔曲线 (比二次贝塞尔更平滑)
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[i + 2] || pts[i + 1]
      // Catmull-Rom -> Cubic Bezier 控制点
      const cp1x = p1.x + (p2.x - p0.x) / 6
      const cp1y = p1.y + (p2.y - p0.y) / 6
      const cp2x = p2.x - (p3.x - p1.x) / 6
      const cp2y = p2.y - (p3.y - p1.y) / 6
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y)
    }
    ctx.stroke()
  }, [])

  const clearLive = useCallback(() => {
    const ctx = liveCtxRef.current; if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    ctx.clearRect(0, 0, liveRef.current.width / dpr, liveRef.current.height / dpr)
  }, [])

  const drawRawTrace = useCallback(() => {
    const ctx = overlayCtxRef.current; if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    ctx.clearRect(0, 0, overlayRef.current.width / dpr, overlayRef.current.height / dpr)
    if (!showRawTraceRef.current || rawPointsRef.current.length < 2) return
    ctx.strokeStyle = 'rgba(255,80,80,0.5)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4])
    ctx.beginPath(); ctx.moveTo(rawPointsRef.current[0].x, rawPointsRef.current[0].y)
    for (let i = 1; i < rawPointsRef.current.length; i++) ctx.lineTo(rawPointsRef.current[i].x, rawPointsRef.current[i].y)
    ctx.stroke(); ctx.setLineDash([])
    ctx.fillStyle = 'rgba(255,80,80,0.7)'
    for (const p of rawPointsRef.current) { ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill() }
  }, [])

  const handleStart = useCallback((e) => {
    e.preventDefault()
    const { x, y } = getPos(e)
    drawingRef.current = true; rawPointsRef.current = [{ x, y }]
    stabilizerRef.current = new StrokeStabilizer(strengthRef.current)
    stabilizerRef.current.startStroke(x, y)
    clearLive()
    drawStroke([{ x, y }], liveCtxRef.current, brushColorRef.current, brushSizeRef.current)
    drawRawTrace()
  }, [getPos, drawStroke, clearLive, drawRawTrace])

  const handleMove = useCallback((e) => {
    if (!drawingRef.current) return
    e.preventDefault()
    const { x, y } = getPos(e)
    rawPointsRef.current.push({ x, y })
    const smoothed = stabilizerRef.current.addPoint(x, y)
    clearLive()
    drawStroke(smoothed, liveCtxRef.current, brushColorRef.current, brushSizeRef.current)
    drawRawTrace()
  }, [getPos, drawStroke, clearLive, drawRawTrace])

  const handleEnd = useCallback((e) => {
    if (!drawingRef.current) return
    e?.preventDefault?.(); drawingRef.current = false
    const last = rawPointsRef.current[rawPointsRef.current.length - 1]
    if (last && stabilizerRef.current) {
      const smoothed = stabilizerRef.current.endStroke(last.x, last.y)
      clearLive()
      drawStroke(smoothed, baseCtxRef.current, brushColorRef.current, brushSizeRef.current)
    }
    clearLive()
    const octx = overlayCtxRef.current
    if (octx && !showRawTraceRef.current) {
      const dpr = window.devicePixelRatio || 1
      octx.clearRect(0, 0, overlayRef.current.width / dpr, overlayRef.current.height / dpr)
    }
  }, [drawStroke, clearLive])

  useEffect(() => {
    window.__clearCanvas = () => {
      const dpr = window.devicePixelRatio || 1
      for (const ref of [baseCtxRef, liveCtxRef, overlayCtxRef]) {
        const ctx = ref.current; if (!ctx) continue
        ctx.clearRect(0, 0, 9999, 9999)
      }
      rawPointsRef.current = []
    }
  }, [])

  return (
    <div className="canvas-wrapper">
      <canvas ref={baseRef} className="draw-canvas" style={{ pointerEvents: 'none' }} />
      <canvas ref={liveRef} className="draw-canvas" style={{ pointerEvents: 'none' }} />
      <canvas ref={overlayRef} className="overlay-canvas" style={{ pointerEvents: 'none' }} />
      <div className="canvas-touch-layer"
        onPointerDown={handleStart} onPointerMove={handleMove}
        onPointerUp={handleEnd} onPointerLeave={handleEnd} onPointerCancel={handleEnd}
      />
    </div>
  )
}
