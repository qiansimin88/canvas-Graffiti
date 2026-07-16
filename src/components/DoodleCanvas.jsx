import { useRef, useEffect, useCallback } from 'react'
import { StrokeStabilizer, getTaperWidth, UndoRedoManager, LineType, BrushTexture } from '../lib/strokeSmoother.js'

export default function DoodleCanvas({
  strength, brushSize, brushColor, showRawTrace,
  isEraser, opacity, taperHead, taperTail, lineType,
  brushTexture, blendMode, isHollow, isDashed,
  onUndoStateChange, onRedoStateChange
}) {
  const baseRef = useRef(null), liveRef = useRef(null), overlayRef = useRef(null)
  const baseCtxRef = useRef(null), liveCtxRef = useRef(null), overlayCtxRef = useRef(null)
  const stabilizerRef = useRef(null), drawingRef = useRef(false), rawPointsRef = useRef([])
  const undoManagerRef = useRef(new UndoRedoManager(20))
  const shapeStartRef = useRef(null)

  const propsRef = useRef({})
  propsRef.current = {
    strength, brushSize, brushColor, showRawTrace, isEraser, opacity, taperHead, taperTail, lineType,
    brushTexture, blendMode, isHollow, isDashed
  }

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

  const drawStrokeWithTaper = useCallback((pts, ctx, p) => {
    if (!ctx || !pts || pts.length === 0) return
    const { brushColor: color, brushSize: size, opacity: op, taperHead: th, taperTail: tt, isEraser: eraser, brushTexture: tex, blendMode: bm, isHollow: hollow, isDashed: dashed } = p

    ctx.save()
    ctx.globalCompositeOperation = eraser ? 'destination-out' : (bm || 'source-over')
    ctx.globalAlpha = op
    ctx.strokeStyle = color
    ctx.fillStyle = color
    if (dashed) ctx.setLineDash([size * 2, size * 1.5])
    else ctx.setLineDash([])

    if (pts.length === 1) {
      const w = getTaperWidth(0, size, th, tt)
      if (hollow) {
        // 空心: 画外圈再挖内圈
        ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, w / 2, 0, Math.PI * 2); ctx.fill()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, w / 2 - Math.max(1, w * 0.25), 0, Math.PI * 2); ctx.fill()
        ctx.globalCompositeOperation = eraser ? 'destination-out' : (bm || 'source-over')
      } else {
        ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, w / 2, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
      return
    }

    const n = pts.length

    // 虚线: 整条路径一次性绘制 (setLineDash 需要连续路径才有效)
    if (dashed) {
      ctx.lineWidth = size
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < n - 1; i++) {
        const p0 = pts[i - 2] || pts[i - 1], p1 = pts[i - 1], p2 = pts[i], p3 = pts[i + 1] || pts[i]
        const cp1x = p1.x + (p2.x - p0.x) / 6, cp1y = p1.y + (p2.y - p0.y) / 6
        const cp2x = p2.x - (p3.x - p1.x) / 6, cp2y = p2.y - (p3.y - p1.y) / 6
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y)
      }
      ctx.lineTo(pts[n - 1].x, pts[n - 1].y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()
      return
    }

    // 水彩: 先画一层柔和宽底
    if (tex === BrushTexture.WATERCOLOR) {
      ctx.globalAlpha = op * 0.3
      ctx.lineWidth = size * 1.5
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < n - 1; i++) {
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2)
      }
      ctx.lineTo(pts[n - 1].x, pts[n - 1].y); ctx.stroke()
      ctx.globalAlpha = op
    }

    // 逐段绘制 (带锥化)
    for (let i = 1; i < n; i++) {
      const progress = i / (n - 1)
      const w = getTaperWidth(progress, size, th, tt)
      ctx.lineWidth = w

      const p0 = pts[i - 2] || pts[i - 1]
      const p1 = pts[i - 1]
      const p2 = pts[i]
      const p3 = pts[i + 1] || pts[i]
      const cp1x = p1.x + (p2.x - p0.x) / 6, cp1y = p1.y + (p2.y - p0.y) / 6
      const cp2x = p2.x - (p3.x - p1.x) / 6, cp2y = p2.y - (p3.y - p1.y) / 6

      // 铅笔: 主线很淡, 靠颗粒构成笔迹
      if (tex === BrushTexture.PENCIL) {
        ctx.globalAlpha = op * 0.25
      } else if (tex === BrushTexture.CHARCOAL) {
        ctx.globalAlpha = op * 0.35
      }

      ctx.beginPath()
      ctx.moveTo(p1.x, p1.y)
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y)
      ctx.stroke()

      // 铅笔颗粒: 细密小点, 集中在线条上
      if (tex === BrushTexture.PENCIL) {
        ctx.globalAlpha = op * 0.5
        for (let g = 0; g < 8; g++) {
          const t = Math.random()
          const gx = p1.x + (p2.x - p1.x) * t + (Math.random() - 0.5) * w * 0.7
          const gy = p1.y + (p2.y - p1.y) * t + (Math.random() - 0.5) * w * 0.7
          ctx.beginPath(); ctx.arc(gx, gy, w * (0.15 + Math.random() * 0.25), 0, Math.PI * 2); ctx.fill()
        }
      }

      // 炭笔颗粒: 粗大颗粒, 扩散到线条边缘外
      if (tex === BrushTexture.CHARCOAL) {
        ctx.globalAlpha = op * 0.6
        for (let g = 0; g < 12; g++) {
          const t = Math.random()
          const gx = p1.x + (p2.x - p1.x) * t + (Math.random() - 0.5) * w * 1.2
          const gy = p1.y + (p2.y - p1.y) * t + (Math.random() - 0.5) * w * 1.2
          ctx.beginPath(); ctx.arc(gx, gy, w * (0.2 + Math.random() * 0.4), 0, Math.PI * 2); ctx.fill()
        }
      }

      ctx.globalAlpha = op
    }

    // 空心: 逐段绘制完后, 用 destination-out 挖掉中心
    if (hollow && !eraser) {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.globalAlpha = 1
      for (let i = 1; i < n; i++) {
        const progress = i / (n - 1)
        const w = getTaperWidth(progress, size, th, tt)
        const innerW = Math.max(0.5, w - Math.max(2, w * 0.4))
        ctx.lineWidth = innerW
        const p0 = pts[i - 2] || pts[i - 1]
        const p1 = pts[i - 1]
        const p2 = pts[i]
        const p3 = pts[i + 1] || pts[i]
        const cp1x = p1.x + (p2.x - p0.x) / 6, cp1y = p1.y + (p2.y - p0.y) / 6
        const cp2x = p2.x - (p3.x - p1.x) / 6, cp2y = p2.y - (p3.y - p1.y) / 6
        ctx.beginPath()
        ctx.moveTo(p1.x, p1.y)
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y)
        ctx.stroke()
      }
    }
    ctx.setLineDash([])
    ctx.restore()
  }, [])

  const drawShape = useCallback((start, end, ctx, p) => {
    if (!ctx) return
    ctx.save()
    if (p.isEraser) ctx.globalCompositeOperation = 'destination-out'
    else ctx.globalCompositeOperation = p.blendMode || 'source-over'
    ctx.globalAlpha = p.opacity
    ctx.strokeStyle = p.brushColor; ctx.lineWidth = p.brushSize; ctx.fillStyle = p.brushColor
    if (p.isDashed) ctx.setLineDash([p.brushSize * 2, p.brushSize * 1.5])
    ctx.beginPath()
    if (p.lineType === LineType.LINE) { ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y) }
    else if (p.lineType === LineType.RECTANGLE) { ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y) }
    else if (p.lineType === LineType.ELLIPSE) {
      const cx = (start.x + end.x) / 2, cy = (start.y + end.y) / 2
      ctx.ellipse(cx, cy, Math.abs(end.x - start.x) / 2, Math.abs(end.y - start.y) / 2, 0, 0, Math.PI * 2)
    }
    if (p.isHollow) ctx.stroke(); else { ctx.fill(); ctx.stroke() }
    ctx.setLineDash([])
    ctx.restore()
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
    if (!propsRef.current.showRawTrace || rawPointsRef.current.length < 2) return
    ctx.strokeStyle = 'rgba(255,80,80,0.5)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4])
    ctx.beginPath(); ctx.moveTo(rawPointsRef.current[0].x, rawPointsRef.current[0].y)
    for (let i = 1; i < rawPointsRef.current.length; i++) ctx.lineTo(rawPointsRef.current[i].x, rawPointsRef.current[i].y)
    ctx.stroke(); ctx.setLineDash([])
    ctx.fillStyle = 'rgba(255,80,80,0.7)'
    for (const p of rawPointsRef.current) { ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill() }
  }, [])

  const notifyUndoRedo = useCallback(() => {
    onUndoStateChange?.(undoManagerRef.current.canUndo())
    onRedoStateChange?.(undoManagerRef.current.canRedo())
  }, [onUndoStateChange, onRedoStateChange])

  const handleStart = useCallback((e) => {
    e.preventDefault()
    const { x, y } = getPos(e)
    const p = propsRef.current
    drawingRef.current = true
    rawPointsRef.current = [{ x, y }]
    shapeStartRef.current = { x, y }
    if (baseRef.current) { undoManagerRef.current.pushState(baseRef.current); notifyUndoRedo() }
    if (p.lineType !== LineType.NORMAL) { clearLive(); return }
    stabilizerRef.current = new StrokeStabilizer(p.strength)
    stabilizerRef.current.startStroke(x, y)
    clearLive()
    drawStrokeWithTaper([{ x, y }], liveCtxRef.current, p)
    drawRawTrace()
  }, [getPos, drawStrokeWithTaper, clearLive, drawRawTrace, notifyUndoRedo])

  const handleMove = useCallback((e) => {
    if (!drawingRef.current) return
    e.preventDefault()
    const { x, y } = getPos(e)
    const p = propsRef.current
    rawPointsRef.current.push({ x, y })
    if (p.lineType !== LineType.NORMAL) { clearLive(); drawShape(shapeStartRef.current, { x, y }, liveCtxRef.current, p); return }
    const smoothed = stabilizerRef.current.addPoint(x, y)
    clearLive()
    drawStrokeWithTaper(smoothed, liveCtxRef.current, p)
    drawRawTrace()
  }, [getPos, drawStrokeWithTaper, drawShape, clearLive, drawRawTrace])

  const handleEnd = useCallback((e) => {
    if (!drawingRef.current) return
    e?.preventDefault?.(); drawingRef.current = false
    const p = propsRef.current
    const last = rawPointsRef.current[rawPointsRef.current.length - 1]
    if (p.lineType !== LineType.NORMAL) {
      if (shapeStartRef.current && last) drawShape(shapeStartRef.current, last, baseCtxRef.current, p)
    } else if (last && stabilizerRef.current) {
      const smoothed = stabilizerRef.current.endStroke(last.x, last.y)
      clearLive()
      drawStrokeWithTaper(smoothed, baseCtxRef.current, p)
    }
    clearLive()
    const octx = overlayCtxRef.current
    if (octx && !p.showRawTrace) {
      const dpr = window.devicePixelRatio || 1
      octx.clearRect(0, 0, overlayRef.current.width / dpr, overlayRef.current.height / dpr)
    }
  }, [drawStrokeWithTaper, drawShape, clearLive])

  useEffect(() => {
    window.__undo = () => {
      const m = undoManagerRef.current
      if (!m.canUndo()) return
      if (baseRef.current) m.saveForRedo(baseRef.current)
      const snapshot = m.undo()
      if (snapshot) {
        const img = new Image()
        img.onload = () => {
          const ctx = baseCtxRef.current, dpr = window.devicePixelRatio || 1
          const w = baseRef.current.width / dpr, h = baseRef.current.height / dpr
          ctx.clearRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h)
        }
        img.src = snapshot
      }
      notifyUndoRedo()
    }
    window.__redo = () => {
      const m = undoManagerRef.current
      if (!m.canRedo()) return
      if (baseRef.current) m.pushState(baseRef.current)
      const snapshot = m.redo()
      if (snapshot) {
        const img = new Image()
        img.onload = () => {
          const ctx = baseCtxRef.current, dpr = window.devicePixelRatio || 1
          const w = baseRef.current.width / dpr, h = baseRef.current.height / dpr
          ctx.clearRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h)
        }
        img.src = snapshot
      }
      notifyUndoRedo()
    }
    window.__clearCanvas = () => {
      if (baseRef.current) undoManagerRef.current.pushState(baseRef.current)
      for (const ref of [baseCtxRef, liveCtxRef, overlayCtxRef]) { const ctx = ref.current; if (!ctx) continue; ctx.clearRect(0, 0, 9999, 9999) }
      rawPointsRef.current = []
      notifyUndoRedo()
    }
  }, [notifyUndoRedo])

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
