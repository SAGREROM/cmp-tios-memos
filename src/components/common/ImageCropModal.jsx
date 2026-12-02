import { useState, useRef, useEffect } from 'react'
import { ZoomIn, ZoomOut, RotateCcw, Check, X, Move } from 'lucide-react'

const PREVIEW_SIZE = 280
const EXPORT_SIZE = 512

/**
 * Interactive image crop & position modal (drag to pan + zoom slider) using HTML5 canvas.
 */
export default function ImageCropModal({ imageSrc, onCancel, onConfirm, title = 'Ajustar Logotipo' }) {
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [imgSize, setImgSize] = useState({ width: 0, height: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStartRef = useRef({ x: 0, y: 0, startOffsetX: 0, startOffsetY: 0 })
  const imgRef = useRef(null)

  useEffect(() => {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
  }, [imageSrc])

  if (!imageSrc) return null

  const baseScale = imgSize.width && imgSize.height
    ? Math.max(PREVIEW_SIZE / imgSize.width, PREVIEW_SIZE / imgSize.height)
    : 1
  const effectiveScale = baseScale * zoom

  function handlePointerDown(e) {
    e.preventDefault()
    setDragging(true)
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  function handlePointerMove(e) {
    if (!dragging) return
    const dx = e.clientX - dragStartRef.current.x
    const dy = e.clientY - dragStartRef.current.y
    setOffset({
      x: dragStartRef.current.startOffsetX + dx,
      y: dragStartRef.current.startOffsetY + dy,
    })
  }

  function handlePointerUp(e) {
    if (!dragging) return
    setDragging(false)
    e.currentTarget.releasePointerCapture?.(e.pointerId)
  }

  function handleReset() {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
  }

  function handleApply() {
    const img = imgRef.current
    if (!img || !imgSize.width || !imgSize.height) {
      onConfirm(imageSrc)
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = EXPORT_SIZE
    canvas.height = EXPORT_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      onConfirm(imageSrc)
      return
    }

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE)

    const ratioToExport = EXPORT_SIZE / PREVIEW_SIZE
    const drawWidth = imgSize.width * effectiveScale * ratioToExport
    const drawHeight = imgSize.height * effectiveScale * ratioToExport
    const drawX = (EXPORT_SIZE - drawWidth) / 2 + offset.x * ratioToExport
    const drawY = (EXPORT_SIZE - drawHeight) / 2 + offset.y * ratioToExport

    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight)
    onConfirm(canvas.toDataURL('image/jpeg', 0.9))
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5">
              <Move className="w-3.5 h-3.5" /> Arrastra la imagen y ajusta el zoom
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
            className={`relative overflow-hidden rounded-2xl border-2 border-blue-500/60 bg-slate-100 select-none touch-none ${
              dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Vista previa de recorte"
              draggable={false}
              onLoad={(e) => {
                setImgSize({
                  width: e.currentTarget.naturalWidth,
                  height: e.currentTarget.naturalHeight,
                })
              }}
              style={{
                width: imgSize.width ? `${imgSize.width * effectiveScale}px` : 'auto',
                height: imgSize.height ? `${imgSize.height * effectiveScale}px` : 'auto',
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
              className="absolute left-1/2 top-1/2 pointer-events-none"
            />
            <div className="pointer-events-none absolute inset-0 rounded-full border border-dashed border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.18)]" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZoom(z => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Alejar"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1 accent-blue-600 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setZoom(z => Math.min(3, +(z + 0.15).toFixed(2)))}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Acercar"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Centrar"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-center text-slate-400 font-semibold">
            Zoom: {Math.round(zoom * 100)}%
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-blue-200 cursor-pointer"
          >
            <Check className="w-4 h-4" /> Aplicar Recorte
          </button>
        </div>
      </div>
    </div>
  )
}
