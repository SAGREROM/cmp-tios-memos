import { createPortal } from 'react-dom'
import { AlertTriangle } from 'lucide-react'

export default function DeleteModal({ open, text, onConfirm, onCancel }) {
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 w-screen h-screen bg-slate-950/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-3xl w-full max-w-sm shadow-2xl m-4 text-center animate-in zoom-in-95">
        <div className="text-red-500 flex justify-center mb-4">
          <AlertTriangle className="w-12 h-12 stroke-[1.5]" />
        </div>
        <h3 className="font-bold text-xl mb-2 text-slate-800">Peligro Crítico</h3>
        <p className="text-sm text-slate-500 mb-6 font-medium">{text || 'Esta acción no se puede deshacer.'}</p>
        <div className="flex gap-4">
          <button type="button" onClick={onCancel} className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl hover:bg-slate-200 transition-all cursor-pointer">Cancelar</button>
          <button type="button" onClick={onConfirm} className="flex-1 bg-red-500 text-white font-bold py-3 rounded-xl hover:bg-red-600 transition-all shadow-lg shadow-red-200 cursor-pointer">Eliminar</button>
        </div>
      </div>
    </div>,
    document.body
  )
}

