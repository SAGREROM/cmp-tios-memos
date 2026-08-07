import React, { useState } from 'react'
import { X, Lock, DollarSign, Calculator, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { formatCurrency } from '../../utils/formatters'

export default function CierreCiegoModal({
  open,
  onClose,
  activeShift,
  expectedTotal = 0,
  onConfirmCierre
}) {
  const [counts, setCounts] = useState({
    b1000: 0,
    b500: 0,
    b200: 0,
    b100: 0,
    b50: 0,
    b20: 0,
    m10: 0,
    m5: 0,
    m2: 0,
    m1: 0,
    m05: 0
  })

  const [notas, setNotas] = useState('')
  const [submitted, setSubmitted] = useState(false)

  if (!open) return null

  const handleCountChange = (field, val) => {
    setCounts(prev => ({ ...prev, [field]: Math.max(0, parseInt(val) || 0) }))
  }

  const physicalTotal =
    (counts.b1000 * 1000) +
    (counts.b500 * 500) +
    (counts.b200 * 200) +
    (counts.b100 * 100) +
    (counts.b50 * 50) +
    (counts.b20 * 20) +
    (counts.m10 * 10) +
    (counts.m5 * 5) +
    (counts.m2 * 2) +
    (counts.m1 * 1) +
    (counts.m05 * 0.5)

  const diff = physicalTotal - expectedTotal
  const isExact = Math.abs(diff) < 0.01

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-2xl w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
          <div>
            <span className="text-[10px] font-black tracking-widest text-amber-400 uppercase block mb-0.5 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" /> Control de Bóveda y Seguridad SoftRestaurant
            </span>
            <h3 className="text-xl font-black">Arqueo y Cierre Ciego de Caja</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh] db-scroll">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 font-semibold leading-relaxed">
              <strong>Arqueo Ciego Activo:</strong> Ingrese el conteo físico exacto de billetes y monedas que se encuentran físicamente en el cajón de dinero.
            </p>
          </div>

          {/* Denominations Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Billetes $1,000', field: 'b1000', val: 1000 },
              { label: 'Billetes $500', field: 'b500', val: 500 },
              { label: 'Billetes $200', field: 'b200', val: 200 },
              { label: 'Billetes $100', field: 'b100', val: 100 },
              { label: 'Billetes $50', field: 'b50', val: 50 },
              { label: 'Billetes $20', field: 'b20', val: 20 },
              { label: 'Monedas $10', field: 'm10', val: 10 },
              { label: 'Monedas $5', field: 'm5', val: 5 },
              { label: 'Monedas $2', field: 'm2', val: 2 },
              { label: 'Monedas $1', field: 'm1', val: 1 },
              { label: 'Monedas $0.50', field: 'm05', val: 0.5 },
            ].map(d => (
              <div key={d.field} className="bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase block mb-1">{d.label}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={counts[d.field] || ''}
                    onChange={e => handleCountChange(d.field, e.target.value)}
                    placeholder="0"
                    className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-xl font-black text-sm text-slate-800 outline-none text-right"
                  />
                  <span className="text-[10px] font-bold text-emerald-600 min-w-[50px] text-right">
                    ${formatCurrency((counts[d.field] || 0) * d.val)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Physical Total Card */}
          <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center justify-between shadow-lg">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-0.5">Total Físico Contado</span>
              <span className="text-3xl font-black text-amber-400">${formatCurrency(physicalTotal)}</span>
            </div>
            <Calculator className="w-8 h-8 text-amber-400 opacity-80" />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Observaciones de Cierre (Opcional)</label>
            <textarea
              value={notas}
              onChange={e => setNotas(e.target.value)}
              placeholder="Detalle sobrantes, billetes manchados o notas de turno..."
              className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs h-20 resize-none"
            />
          </div>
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
            onClick={() => onConfirmCierre(physicalTotal, counts, notas)}
            className="px-6 py-3 rounded-xl text-xs font-black text-white bg-slate-900 hover:bg-slate-800 transition-all shadow-md cursor-pointer flex items-center gap-2"
          >
            <Lock className="w-4 h-4 text-amber-400" />
            <span>Finalizar y Arquear Turno</span>
          </button>
        </div>
      </div>
    </div>
  )
}
