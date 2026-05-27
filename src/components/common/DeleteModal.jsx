import { AlertTriangle } from 'lucide-react'

export default function DeleteModal({ open, text, onConfirm, onCancel }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[110] flex items-center justify-center animate-in">
      <div className="bg-white p-8 rounded-3xl w-full max-w-sm shadow-2xl m-4 text-center">
        <div className="text-red-500 flex justify-center mb-4">
          <AlertTriangle className="w-12 h-12 stroke-[1.5]" />
        </div>
        <h3 className="font-bold text-xl mb-2">Peligro Crítico</h3>
        <p className="text-sm text-slate-500 mb-6">{text || 'Esta acción no se puede deshacer.'}</p>
        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl hover:bg-slate-200 transition-all">Cancelar</button>
          <button onClick={onConfirm} className="flex-1 bg-red-500 text-white font-bold py-3 rounded-xl hover:bg-red-600 transition-all shadow-lg shadow-red-200">Eliminar</button>
        </div>
      </div>
    </div>
  )
}

