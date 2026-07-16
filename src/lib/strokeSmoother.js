/**
 * 抖动修正 - 事后修正架构 (Retroactive Smoothing)
 * 反编译来源: TouchModule.Oooo0 + Oooo00o
 *
 * 核心机制:
 *   - 笔尖(最后一个点) = 实际光标 (跟手)
 *   - 后面的线条 = EWMA + 滑动窗口平均 (逐步拉直)
 *   - 每次移动重新平滑整个缓冲区并重绘
 *
 * 参数: alpha = strength * 0.8, windowSize = round(strength^2 * 8) + 2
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
    if (this.strength <= 0.001) return this.rawPoints.slice()
    return this._smooth(true)
  }

  _smooth(keepLastRaw) {
    const n = this.rawPoints.length
    if (n <= 1) return this.rawPoints.slice()

    // 1. EWMA
    const ewma = [{ x: this.rawPoints[0].x, y: this.rawPoints[0].y }]
    for (let i = 1; i < n; i++) {
      ewma.push({
        x: this.rawPoints[i].x * this.beta + ewma[i - 1].x * this.alpha,
        y: this.rawPoints[i].y * this.beta + ewma[i - 1].y * this.alpha
      })
    }

    // 2. 滑动窗口平均
    const W = Math.min(this.windowSize, n)
    const smoothed = []
    for (let i = 0; i < n; i++) {
      let sx = 0, sy = 0, c = 0
      for (let j = Math.max(0, i - W + 1); j <= i; j++) { sx += ewma[j].x; sy += ewma[j].y; c++ }
      smoothed.push({ x: sx / c, y: sy / c })
    }

    // 3. 最后一个点 = 实际光标 (跟手)
    if (keepLastRaw) {
      smoothed[n - 1] = { x: this.rawPoints[n - 1].x, y: this.rawPoints[n - 1].y }
    }
    return smoothed
  }

  endStroke(x, y) {
    if (!this.hasStarted) return []
    const n = this.rawPoints.length
    if (n <= 1 || this.strength <= 0.001) {
      this.hasStarted = false
      return this.rawPoints.slice()
    }
    const smoothed = this._smooth(false)
    const last = smoothed[smoothed.length - 1]
    if (last.x !== x || last.y !== y) smoothed.push({ x, y })
    this.hasStarted = false
    return smoothed
  }
}
