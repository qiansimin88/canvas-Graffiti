import { useState, useCallback } from 'react'
import DoodleCanvas from './components/DoodleCanvas.jsx'
import Toolbar from './components/Toolbar.jsx'
import { LineType, BrushTexture, BlendMode } from './lib/strokeSmoother.js'

export default function App() {
  const [strength, setStrength] = useState(0.5)
  const [brushSize, setBrushSize] = useState(4)
  const [brushColor, setBrushColor] = useState('#1a1a2e')
  const [showRawTrace, setShowRawTrace] = useState(false)
  const [isEraser, setIsEraser] = useState(false)
  const [opacity, setOpacity] = useState(1)
  const [taperHead, setTaperHead] = useState(0)
  const [taperTail, setTaperTail] = useState(0)
  const [lineType, setLineType] = useState(LineType.NORMAL)
  const [brushTexture, setBrushTexture] = useState(BrushTexture.SOLID)
  const [blendMode, setBlendMode] = useState(BlendMode.NORMAL)
  const [isHollow, setIsHollow] = useState(false)
  const [isDashed, setIsDashed] = useState(false)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  const handleClear = () => { if (window.__clearCanvas) window.__clearCanvas() }
  const handleUndo = () => { if (window.__undo) window.__undo() }
  const handleRedo = () => { if (window.__redo) window.__redo() }

  return (
    <div className="app">
      <header className="app-header">
        <h1>涂鸦 <span className="header-sub">抖动修正</span></h1>
        <p className="header-info">反编译自画世界 Pro · EWMA平滑 + 纹理 + 混合 + 锥化 + 橡皮擦</p>
      </header>
      <div className="main-content">
        <Toolbar
          strength={strength} setStrength={setStrength}
          brushSize={brushSize} setBrushSize={setBrushSize}
          brushColor={brushColor} setBrushColor={setBrushColor}
          showRawTrace={showRawTrace} setShowRawTrace={setShowRawTrace}
          onClear={handleClear}
          isEraser={isEraser} setIsEraser={setIsEraser}
          opacity={opacity} setOpacity={setOpacity}
          taperHead={taperHead} setTaperHead={setTaperHead}
          taperTail={taperTail} setTaperTail={setTaperTail}
          lineType={lineType} setLineType={setLineType}
          brushTexture={brushTexture} setBrushTexture={setBrushTexture}
          blendMode={blendMode} setBlendMode={setBlendMode}
          isHollow={isHollow} setIsHollow={setIsHollow}
          isDashed={isDashed} setIsDashed={setIsDashed}
          canUndo={canUndo} canRedo={canRedo}
          onUndo={handleUndo} onRedo={handleRedo}
        />
        <DoodleCanvas
          strength={strength} brushSize={brushSize} brushColor={brushColor}
          showRawTrace={showRawTrace}
          isEraser={isEraser} opacity={opacity}
          taperHead={taperHead} taperTail={taperTail}
          lineType={lineType}
          brushTexture={brushTexture} blendMode={blendMode}
          isHollow={isHollow} isDashed={isDashed}
          onUndoStateChange={setCanUndo} onRedoStateChange={setCanRedo}
        />
      </div>
    </div>
  )
}
