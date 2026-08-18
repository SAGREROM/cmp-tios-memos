import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Users, DollarSign, Utensils, Check, CreditCard, ArrowRight } from 'lucide-react'
import { formatCurrency } from '../../utils/formatters'

export default function SplitBillModal({
  open,
  onClose,
  cartItems = [],
  totalBill = 0,
  onPaySplit
}) {
  const [splitMode, setSplitMode] = useState('iguales') // 'iguales' | 'articulos' | 'monto'
  
  // Partes iguales state
  const [numPeople, setNumPeople] = useState(2)

  // Monto libre state
  const [customAmount, setCustomAmount] = useState('')

  if (!open) return null

  const amountPerPerson = numPeople > 0 ? (totalBill / numPeople) : totalBill
  const parsedCustom = parseFloat(customAmount) || 0

  return createPortal(
    <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-xl w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <span className="text-[10px] font-black tracking-widest text-indigo-600 uppercase block mb-0.5 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> División de Cuenta & Split POS
            </span>
            <h3 className="text-xl font-black text-slate-800">Dividir Cuenta de Mesa</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh] db-scroll">
          {/* Mode Selector */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => setSplitMode('iguales')}
              className={`py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                splitMode === 'iguales' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              👥 Partes Iguales
            </button>
            <button
              type="button"
              onClick={() => setSplitMode('monto')}
              className={`py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                splitMode === 'monto' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              💵 Monto Libre / Parcial
            </button>
          </div>

          {/* Mode 1: Partes Iguales */}
          {splitMode === 'iguales' && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Total de la Cuenta</span>
                <span className="text-3xl font-black text-slate-800">${formatCurrency(totalBill)}</span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-2 text-center">¿Entre cuántos comensales se dividirá la cuenta?</label>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setNumPeople(prev => Math.max(2, prev - 1))}
                    className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xl flex items-center justify-center cursor-pointer transition-colors"
                  >
                    -
                  </button>
                  <span className="text-3xl font-black text-slate-800 w-16 text-center">{numPeople}</span>
                  <button
                    type="button"
                    onClick={() => setNumPeople(prev => Math.min(20, prev + 1))}
                    className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xl flex items-center justify-center cursor-pointer transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center">
                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest block mb-1">Cada comensal paga:</span>
                <span className="text-3xl font-black text-emerald-700">${formatCurrency(amountPerPerson)}</span>
                <span className="text-[10px] font-bold text-emerald-600 block mt-1">({numPeople} pagos individuales de ${formatCurrency(amountPerPerson)})</span>
              </div>
            </div>
          )}

          {/* Mode 2: Monto Libre */}
          {splitMode === 'monto' && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Total Restante por Cobrar</span>
                <span className="text-3xl font-black text-slate-800">${formatCurrency(totalBill)}</span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Ingrese el monto a cobrar en este pago ($):</label>
                <input
                  type="number"
                  step="0.01"
                  value={customAmount}
                  onChange={e => setCustomAmount(e.target.value)}
                  placeholder={`$ ${formatCurrency(totalBill)}`}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-300 focus:bg-white text-slate-800 font-black text-2xl px-4 py-3 rounded-2xl outline-none text-right"
                />
              </div>

              {parsedCustom > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex justify-between items-center text-xs">
                  <span className="font-bold text-blue-900">Restante después de este pago:</span>
                  <span className="font-black text-blue-700 text-sm">${formatCurrency(Math.max(0, totalBill - parsedCustom))}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-all cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={splitMode === 'monto' && (parsedCustom <= 0 || parsedCustom > totalBill)}
            onClick={() => {
              const amountToPay = splitMode === 'iguales' ? amountPerPerson : (parsedCustom || totalBill)
              if (amountToPay <= 0 || amountToPay > totalBill + 0.01) return
              onPaySplit(amountToPay)
            }}
            className={`px-6 py-3 rounded-xl text-xs font-black text-white transition-all shadow-md flex items-center gap-2 ${
              splitMode === 'monto' && (parsedCustom <= 0 || parsedCustom > totalBill)
                ? 'bg-slate-300 opacity-60 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-700 cursor-pointer'
            }`}
          >
            <span>Proceder al Cobro (${formatCurrency(splitMode === 'iguales' ? amountPerPerson : (parsedCustom || totalBill))})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
