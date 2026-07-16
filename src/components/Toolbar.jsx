import { LineType, BrushTexture, BlendMode } from '../lib/strokeSmoother.js'

const COLORS = ['#1a1a2e', '#e94560', '#0f3460', '#16c79a', '#f6b93b', '#786fa6', '#fc5185', '#2c3e50']
const SHAPES = [
  { value: LineType.NORMAL, label: '画笔', icon: '✏️' },
  { value: LineType.LINE, label: '直线', icon: '╱' },
  { value: LineType.RECTANGLE, label: '矩形', icon: '▭' },
  { value: LineType.ELLIPSE, label: '椭圆', icon: '◯' },
]
const TEXTURES = [
  { value: BrushTexture.SOLID, label: '实心' },
  { value: BrushTexture.PENCIL, label: '铅笔' },
  { value: BrushTexture.CHARCOAL, label: '炭笔' },
  { value: BrushTexture.WATERCOLOR, label: '水彩' },
]
const BLEND_MODES = [
  { value: BlendMode.NORMAL, label: '正常' },
  { value: BlendMode.MULTIPLY, label: '正片叠底' },
  { value: BlendMode.SCREEN, label: '滤色' },
  { value: BlendMode.OVERLAY, label: '叠加' },
  { value: BlendMode.DARKEN, label: '变暗' },
  { value: BlendMode.LIGHTEN, label: '变亮' },
]

export default function Toolbar({
  strength, setStrength, brushSize, setBrushSize, brushColor, setBrushColor,
  showRawTrace, setShowRawTrace, onClear,
  isEraser, setIsEraser, opacity, setOpacity,
  taperHead, setTaperHead, taperTail, setTaperTail,
  lineType, setLineType,
  brushTexture, setBrushTexture, blendMode, setBlendMode,
  isHollow, setIsHollow, isDashed, setIsDashed,
  canUndo, canRedo, onUndo, onRedo
}) {
  return (
    <div className="toolbar">
      {/* 撤销/重做 */}
      <div className="tool-section">
        <div className="undo-redo-row">
          <button className="action-btn" onClick={onUndo} disabled={!canUndo} title="撤销">↶ 撤销</button>
          <button className="action-btn" onClick={onRedo} disabled={!canRedo} title="重做">↷ 重做</button>
        </div>
      </div>

      {/* 工具选择 */}
      <div className="tool-section">
        <label className="tool-label">工具</label>
        <div className="shape-buttons">
          {SHAPES.map(s => (
            <button key={s.value} className={`shape-btn ${lineType === s.value && !isEraser ? 'active' : ''}`}
              onClick={() => { setLineType(s.value); setIsEraser(false) }} title={s.label}>
              <span className="shape-icon">{s.icon}</span>
            </button>
          ))}
          <button className={`shape-btn ${isEraser ? 'active' : ''}`} onClick={() => setIsEraser(!isEraser)} title="橡皮擦">
            <span className="shape-icon">🧹</span>
          </button>
        </div>
      </div>

      {/* 抖动修正 */}
      <div className="tool-section">
        <label className="tool-label">抖动修正<span className="value-badge">{(strength * 100).toFixed(0)}%</span></label>
        <input type="range" min="0" max="100" value={strength * 100}
          onChange={e => setStrength(e.target.value / 100)} className="slider" disabled={isEraser || lineType !== LineType.NORMAL} />
      </div>

      {/* 画笔大小 */}
      <div className="tool-section">
        <label className="tool-label">{isEraser ? '橡皮大小' : '画笔大小'}<span className="value-badge">{brushSize}px</span></label>
        <input type="range" min="1" max="80" value={brushSize} onChange={e => setBrushSize(Number(e.target.value))} className="slider" />
      </div>

      {/* 透明度 */}
      <div className="tool-section">
        <label className="tool-label">透明度<span className="value-badge">{(opacity * 100).toFixed(0)}%</span></label>
        <input type="range" min="1" max="100" value={opacity * 100} onChange={e => setOpacity(e.target.value / 100)} className="slider" />
      </div>

      {/* 笔尖锥化 */}
      <div className="tool-section">
        <label className="tool-label">笔尖锥化(头)<span className="value-badge">{(taperHead * 100).toFixed(0)}%</span></label>
        <input type="range" min="0" max="50" value={taperHead * 100} onChange={e => setTaperHead(e.target.value / 100)} className="slider" />
        <label className="tool-label" style={{ marginTop: '6px' }}>笔尖锥化(尾)<span className="value-badge">{(taperTail * 100).toFixed(0)}%</span></label>
        <input type="range" min="0" max="50" value={taperTail * 100} onChange={e => setTaperTail(e.target.value / 100)} className="slider" />
      </div>

      {/* 笔刷纹理 */}
      <div className="tool-section">
        <label className="tool-label">笔刷纹理</label>
        <div className="mode-buttons">
          {TEXTURES.map(t => (
            <button key={t.value} className={`mode-btn ${brushTexture === t.value ? 'active' : ''}`}
              onClick={() => setBrushTexture(t.value)}>{t.label}</button>
          ))}
        </div>
      </div>

      {/* 颜色混合 */}
      <div className="tool-section">
        <label className="tool-label">颜色混合</label>
        <select className="select-dropdown" value={blendMode} onChange={e => setBlendMode(e.target.value)}>
          {BLEND_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </div>

      {/* 线条样式 */}
      <div className="tool-section">
        <label className="tool-label">线条样式</label>
        <div className="mode-buttons">
          <button className={`mode-btn ${!isHollow && !isDashed ? 'active' : ''}`}
            onClick={() => { setIsHollow(false); setIsDashed(false) }}>实线</button>
          <button className={`mode-btn ${isHollow ? 'active' : ''}`}
            onClick={() => { setIsHollow(true); setIsDashed(false) }}>空心</button>
          <button className={`mode-btn ${isDashed ? 'active' : ''}`}
            onClick={() => { setIsHollow(false); setIsDashed(true) }}>虚线</button>
        </div>
      </div>

      {/* 颜色 */}
      {!isEraser && (
        <div className="tool-section">
          <label className="tool-label">画笔颜色</label>
          <div className="color-palette">
            {COLORS.map(c => (
              <button key={c} className={`color-swatch ${brushColor === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setBrushColor(c)} />
            ))}
            <input type="color" value={brushColor} onChange={e => setBrushColor(e.target.value)} className="color-picker" />
          </div>
        </div>
      )}

      {/* 显示原始轨迹 */}
      <div className="tool-section">
        <label className="checkbox-label">
          <input type="checkbox" checked={showRawTrace} onChange={e => setShowRawTrace(e.target.checked)} />
          显示原始轨迹
        </label>
      </div>

      {/* 清除 */}
      <div className="tool-section">
        <button className="clear-btn" onClick={onClear}>清除画布</button>
      </div>
    </div>
  )
}
