/**
 * 抖动修正 - 优化版 (Retroactive Smoothing + Catmull-Rom)
 * 反编译来源: TouchModule.Oooo0 + Oooo00o
 *
 * 优化点:
 *   1. EWMA + 滑动窗口平均 (源码算法)
 *   2. Catmull-Rom 样条插值 (生成更密集的平滑点, 模拟高采样率)
 *   3. 最后一点 = 实际光标 (跟手)
 *   4. 事后修正: 每次移动重绘整条线
 */

export class StrokeStabilizer {
  constructor(strength = 0) {
    this.setStrength(strength)
    this.reset()
  }

  setStrength(strength) {
    this.strength = Math.max(0, Math.min(1, strength))
    // alpha 适配: 手机 240Hz 用 0.8, web 60Hz 用 0.5 保持相同延迟
    // 这样正常速度画折线不受影响, 只有快速画才被平滑
    this.alpha = this.strength * 0.5
    this.beta = 1 - this.alpha
    this.windowSize = Math.max(2, Math.round(Math.pow(this.strength, 2) * 5) + 2)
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

    // 4. Catmull-Rom 样条插值 (生成更密集的平滑点)
    return this._interpolateCatmullRom(smoothed, keepLastRaw)
  }

  /**
   * Catmull-Rom 样条插值
   * 在每两个点之间插入插值点, 使曲线更平滑
   * 模拟高采样率的效果
   */
  _interpolateCatmullRom(points, keepLastRaw) {
    const n = points.length
    if (n <= 2) return points.slice()

    const result = [points[0]]
    // 每段插入的插值点数 (strength 越大插值越多)
    const segments = 4

    for (let i = 0; i < n - 1; i++) {
      const p0 = points[i - 1] || points[i]
      const p1 = points[i]
      const p2 = points[i + 1]
      const p3 = points[i + 2] || points[i + 1]

      for (let t = 1; t <= segments; t++) {
        const s = t / segments
        const s2 = s * s, s3 = s2 * s
        result.push({
          x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * s + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * s2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * s3),
          y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * s + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * s2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * s3)
        })
      }
    }

    // 如果 keepLastRaw, 确保最后一个点是实际光标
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
