const COLORS = [
  '#1a1a2e', '#e94560', '#0f3460', '#16c79a',
  '#f6b93b', '#786fa6', '#fc5185', '#2c3e50',
]

export default function Toolbar({
  strength, setStrength,
  brushSize, setBrushSize,
  brushColor, setBrushColor,
  showRawTrace, setShowRawTrace,
  onClear
}) {
  return (
    <div className="toolbar">
      <div className="tool-section">
        <label className="tool-label">
          抖动修正
          <span className="value-badge">{(strength * 100).toFixed(0)}%</span>
        </label>
        <input
          type="range"
          min="0"
          max="100"
          value={strength * 100}
          onChange={e => setStrength(e.target.value / 100)}
          className="slider"
        />
        <span className="mode-desc">EWMA+滑动窗口平均, 100%=最强平滑(消除直角), 跟手</span>
      </div>

      <div className="tool-section">
        <label className="tool-label">
          画笔大小
          <span className="value-badge">{brushSize}px</span>
        </label>
        <input
          type="range"
          min="1"
          max="60"
          value={brushSize}
          onChange={e => setBrushSize(Number(e.target.value))}
          className="slider"
        />
      </div>

      <div className="tool-section">
        <label className="tool-label">画笔颜色</label>
        <div className="color-palette">
          {COLORS.map(c => (
            <button
              key={c}
              className={`color-swatch ${brushColor === c ? 'active' : ''}`}
              style={{ background: c }}
              onClick={() => setBrushColor(c)}
            />
          ))}
          <input
            type="color"
            value={brushColor}
            onChange={e => setBrushColor(e.target.value)}
            className="color-picker"
          />
        </div>
      </div>

      <div className="tool-section">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={showRawTrace}
            onChange={e => setShowRawTrace(e.target.checked)}
          />
          显示原始轨迹
        </label>
      </div>

      <div className="tool-section">
        <button className="clear-btn" onClick={onClear}>
          清除画布
        </button>
      </div>
    </div>
  )
}
