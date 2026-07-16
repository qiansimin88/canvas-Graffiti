import { useState } from 'react'
import DoodleCanvas from './components/DoodleCanvas.jsx'
import Toolbar from './components/Toolbar.jsx'

export default function App() {
  const [strength, setStrength] = useState(0.5)
  const [brushSize, setBrushSize] = useState(4)
  const [brushColor, setBrushColor] = useState('#1a1a2e')
  const [showRawTrace, setShowRawTrace] = useState(false)

  const handleClear = () => {
    if (window.__clearCanvas) window.__clearCanvas()
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>涂鸦 <span className="header-sub">抖动修正</span></h1>
        <p className="header-info">反编译自画世界 Pro · 忠实复刻 TouchModule Skip 平滑算法</p>
      </header>
      <div className="main-content">
        <Toolbar
          strength={strength}
          setStrength={setStrength}
          brushSize={brushSize}
          setBrushSize={setBrushSize}
          brushColor={brushColor}
          setBrushColor={setBrushColor}
          showRawTrace={showRawTrace}
          setShowRawTrace={setShowRawTrace}
          onClear={handleClear}
        />
        <DoodleCanvas
          strength={strength}
          brushSize={brushSize}
          brushColor={brushColor}
          showRawTrace={showRawTrace}
        />
      </div>
    </div>
  )
}
