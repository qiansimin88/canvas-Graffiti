/**
 * 抖动修正 + 笔刷特效 - 反编译迁移自画世界 Pro
 *
 * 来源:
 *   - TouchModule.Oooo0 + Oooo00o (EWMA 平滑)
 *   - BrushJson (taper/alpha 属性)
 *   - ActionManager (撤销/重做架构)
 *   - PaintView (橡皮擦 destination-out 合成)
 */

export class StrokeStabilizer {
  constructor(strength = 0) {
    this.setStrength(strength)
    this.reset()
  }

  setStrength(strength) {
    this.strength = Math.max(0, Math.min(1, strength))
    this.alpha = this.strength * 0.8
    this.beta = 1 - this.alpha
    this.windowSize = Math.max(2, Math.round(Math.pow(this.strength, 2) * 8) + 2)
  }

  reset() {
    this.rawPoints = []
    this.hasStarted = false
  }

  startStroke(x, y) {
    this.reset()
    this.hasStarted = true
    this.rawPoints = [{ x, y }]
    return [{ x, y }]
  }

  addPoint(x, y) {
    if (!this.hasStarted) return this.startStroke(x, y)
    this.rawPoints.push({ x, y })
    if (this.strength <= 0.001) return this._interpolateCatmullRom(this.rawPoints, false)
    return this._smooth(true)
  }

  _smooth(keepLastRaw) {
    const n = this.rawPoints.length
    if (n <= 1) return this.rawPoints.slice()

    // 1. EWMA (TouchModule.Oooo0)
    const ewma = [{ x: this.rawPoints[0].x, y: this.rawPoints[0].y }]
    for (let i = 1; i < n; i++) {
      ewma.push({
        x: this.rawPoints[i].x * this.beta + ewma[i - 1].x * this.alpha,
        y: this.rawPoints[i].y * this.beta + ewma[i - 1].y * this.alpha
      })
    }

    // 2. 滑动窗口平均 (TouchModule.Oooo0)
    const W = Math.min(this.windowSize, n)
    const smoothed = []
    for (let i = 0; i < n; i++) {
      let sx = 0, sy = 0, c = 0
      for (let j = Math.max(0, i - W + 1); j <= i; j++) { sx += ewma[j].x; sy += ewma[j].y; c++ }
      smoothed.push({ x: sx / c, y: sy / c })
    }

    // 3. 最后一点 = 实际光标 (TouchModule.Oooo00o final segment)
    if (keepLastRaw) {
      smoothed[n - 1] = { x: this.rawPoints[n - 1].x, y: this.rawPoints[n - 1].y }
    }

    // 4. Catmull-Rom 样条插值
    return this._interpolateCatmullRom(smoothed, keepLastRaw)
  }

  _interpolateCatmullRom(points, keepLastRaw) {
    const n = points.length
    if (n <= 2) return points.slice()
    const result = [points[0]]
    const segments = 4
    for (let i = 0; i < n - 1; i++) {
      const p0 = points[i - 1] || points[i]
      const p1 = points[i]
      const p2 = points[i + 1]
      const p3 = points[i + 2] || points[i + 1]
      for (let t = 1; t <= segments; t++) {
        const s = t / segments, s2 = s * s, s3 = s2 * s
        result.push({
          x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * s + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * s2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * s3),
          y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * s + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * s2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * s3)
        })
      }
    }
    if (keepLastRaw && n > 0) {
      result[result.length - 1] = { x: this.rawPoints[this.rawPoints.length - 1].x, y: this.rawPoints[this.rawPoints.length - 1].y }
    }
    return result
  }

  endStroke(x, y) {
    if (!this.hasStarted) return []
    const n = this.rawPoints.length
    if (n <= 1 || this.strength <= 0.001) {
      this.hasStarted = false
      return this._interpolateCatmullRom(this.rawPoints, false)
    }
    const smoothed = this._smooth(false)
    const last = smoothed[smoothed.length - 1]
    if (last.x !== x || last.y !== y) smoothed.push({ x, y })
    this.hasStarted = false
    return smoothed
  }
}

/**
 * 计算笔尖锥化的线宽
 * 迁移自 TouchModule: f21699OooOOO0 = taperHeadLength, f21698OooOOO = taperTailLength
 * OooOOO0(taperLength) 计算锥化点数
 *
 * @param {number} progress - 当前点在笔画中的进度 0~1
 * @param {number} baseWidth - 基础线宽
 * @param {number} taperHead - 头部锥化长度 (0~1, 0=无锥化)
 * @param {number} taperTail - 尾部锥化长度 (0~1, 0=无锥化)
 * @returns {number} 当前点的线宽
 */
export function getTaperWidth(progress, baseWidth, taperHead, taperTail) {
  if (taperHead <= 0 && taperTail <= 0) return baseWidth
  let width = baseWidth
  // 头部锥化: 从 0 渐变到 baseWidth
  if (taperHead > 0 && progress < taperHead) {
    width = baseWidth * (progress / taperHead)
  }
  // 尾部锥化: 从 baseWidth 渐变到 0
  if (taperTail > 0 && progress > 1 - taperTail) {
    width = baseWidth * ((1 - progress) / taperTail)
  }
  return Math.max(0.5, width)
}

// 笔刷纹理类型
export const BrushTexture = {
  SOLID: 'solid',       // 实心 (默认)
  PENCIL: 'pencil',     // 铅笔 (颗粒感)
  CHARCOAL: 'charcoal', // 炭笔 (粗糙)
  WATERCOLOR: 'watercolor', // 水彩 (柔和)
}

// 颜色混合模式 (对应 Canvas globalCompositeOperation)
export const BlendMode = {
  NORMAL: 'source-over',
  MULTIPLY: 'multiply',
  SCREEN: 'screen',
  OVERLAY: 'overlay',
  DARKEN: 'darken',
  LIGHTEN: 'lighten',
}

/**
 * 撤销/重做管理器
 * 迁移自 ActionManager (OooO00o.java)
 * 使用画布快照代替 APP 的区域差异 (web 简化版)
 */
export class UndoRedoManager {
  constructor(maxSteps = 20) {
    this.maxSteps = maxSteps
    this.undoStack = []    // f21144OooO0O0: 可撤销列表
    this.redoStack = []    // f21145OooO0OO: 可重做列表
  }

  // 保存当前画布状态 (笔画开始前调用)
  pushState(canvas) {
    const snapshot = canvas.toDataURL()
    this.undoStack.push(snapshot)
    if (this.undoStack.length > this.maxSteps) this.undoStack.shift()
    this.redoStack = []  // 新操作后清空重做列表
  }

  // 撤销: 返回上一个状态的 dataURL, 或 null
  undo() {
    if (this.undoStack.length === 0) return null
    const current = this.undoStack.pop()
    // 需要把 current 存入 redoStack, 但我们需要"当前状态"
    // 简化: undoStack 存的是"操作前的状态"
    return current
  }

  // 重做: 返回下一个状态的 dataURL, 或 null
  redo() {
    if (this.redoStack.length === 0) return null
    return this.redoStack.pop()
  }

  // 撤销时把当前状态存入重做栈
  saveForRedo(canvas) {
    this.redoStack.push(canvas.toDataURL())
  }

  canUndo() { return this.undoStack.length > 0 }
  canRedo() { return this.redoStack.length > 0 }

  clear() {
    this.undoStack = []
    this.redoStack = []
  }
}

// 形状类型 (迁移自 DrawModel.DrawLine.LineType)
export const LineType = {
  NORMAL: 'normal',      // 自由绘制
  LINE: 'line',          // 直线
  RECTANGLE: 'rect',     // 矩形
  ELLIPSE: 'ellipse',    // 椭圆
}
