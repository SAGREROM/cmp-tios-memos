import { useEffect, useState } from 'react'
import { useApp } from '../../../context/AppContext'
import { formatCurrency } from '../../../utils/formatters'
import { printDataTable } from '../../../utils/printUtils'
import { ClipboardList, Trash2, Printer, Save, AlertCircle, ChefHat } from 'lucide-react'

export default function RequisicionesTab() {
  const {
    requisiciones, areas, fetchRequisiciones, updateRequisicion, deleteItem, showMessage
  } = useApp()

  const [selectedReqId, setSelectedReqId] = useState(null)
  const [editingItems, setEditingItems] = useState([])
  const [hasChanges, setHasChanges] = useState(false)

  useEffect(() => {
    fetchRequisiciones()
  }, [fetchRequisiciones])

  const reqList = requisiciones
    .filter(r => r.origen === 'marketplace')
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))

  const selectedReq = reqList.find(r => r.id === selectedReqId)

  // Initialize local editing state when selected requisition changes
  useEffect(() => {
    if (selectedReq) {
      setEditingItems(selectedReq.items || [])
      setHasChanges(false)
    } else {
      setEditingItems([])
      setHasChanges(false)
    }
  }, [selectedReqId, selectedReq])

  const handleQtyChange = (index, value) => {
    const nextQty = parseFloat(value) || 0
    setEditingItems(prev => {
      const next = [...prev]
      next[index] = { ...next[index], qty: nextQty }
      return next
    })
    setHasChanges(true)
  }

  const handleRemoveItem = (index) => {
    setEditingItems(prev => prev.filter((_, i) => i !== index))
    setHasChanges(true)
  }

  const handleSaveChanges = async () => {
    if (!selectedReq) return
    const updatedTotal = editingItems.reduce((sum, it) => sum + (it.precio || 0) * (it.qty || 0), 0)
    const updated = {
      ...selectedReq,
      items: editingItems,
      total: updatedTotal
    }
    await updateRequisicion(selectedReq.id, updated)
    setHasChanges(false)
    showMessage('Requisición actualizada con éxito.')
  }

  const handleDeleteReq = (id) => {
    if (window.confirm('¿Estás seguro de eliminar esta requisición?')) {
      deleteItem('requisicion', id)
      if (selectedReqId === id) {
        setSelectedReqId(null)
      }
      showMessage('Requisición eliminada.')
    }
  }

  const handlePrint = () => {
    const printContainer = document.getElementById('print-container')
    if (!printContainer) return

    const container = document.getElementById('requisicion-print-wrapper')
    if (!container) return
    const table = container.querySelector('table')
    if (!table) return

    let recipesHtml = ''
    if (selectedReq.recetas && selectedReq.recetas.length > 0) {
      recipesHtml = `
        <div style="margin-bottom: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; border-radius: 12px;">
          <h3 style="font-size: 10px; margin-top: 0; margin-bottom: 10px; font-weight: bold; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.05em; font-family: Arial, sans-serif;">Platillos y Sub-Recetas Base</h3>
          <div style="display: flex; flex-wrap: wrap; gap: 8px; font-family: Arial, sans-serif;">
            ${selectedReq.recetas.map(r => `
              <div style="display: flex; align-items: center; background-color: #ffffff; padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 11px; color: #334155;">
                <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: ${r.type === 'prod' ? '#f59e0b' : '#3b82f6'}; margin-right: 6px;"></span>
                <span style="font-weight: 600; color: #334155; margin-right: 4px;">${r.nombre}</span>
                <span style="font-weight: 900; color: #64748b; background-color: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 10px; margin-right: 4px;">
                  ${r.qty} ${r.unit || (r.type === 'prod' ? 'unids' : 'gr')}
                </span>
                <span style="font-size: 9px; font-weight: 800; color: #94a3b8; text-transform: uppercase;">
                  (${r.type === 'prod' ? 'Platillo' : 'Sub-Receta'})
                </span>
              </div>
            `).join('')}
          </div>
        </div>
      `
    }

    printContainer.innerHTML = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 15px; margin-bottom: 20px;">
          <div>
            <h1 style="font-size: 20px; font-weight: 900; color: #1e293b; margin: 0; font-family: Arial, sans-serif;">Requisición de Compra</h1>
            <p style="font-size: 12px; color: #64748b; margin: 4px 0 0 0; font-family: Arial, sans-serif;">Folio: ${selectedReqId}</p>
          </div>
          <div style="text-align: right; font-family: Arial, sans-serif;">
            <p style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin: 0;">Fecha de Emisión</p>
            <p style="font-size: 13px; font-weight: 700; color: #1e293b; margin: 2px 0 0 0;">${selectedReq.fecha}</p>
          </div>
        </div>
        ${recipesHtml}
        ${table.outerHTML}
      </div>`
    
    printContainer.style.display = 'block'
    setTimeout(() => {
      window.print()
      printContainer.style.display = 'none'
    }, 300)
  }


  const totalCalculado = editingItems.reduce((sum, it) => sum + (it.precio || 0) * (it.qty || 0), 0)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* ── LIST PANEL (LEFT) ── */}
      <div className="lg:col-span-1 space-y-4">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1">Historial de Requisiciones</h3>
        
        {reqList.length === 0 ? (
          <div className="text-center py-10 bg-white border border-dashed border-slate-200 rounded-3xl text-slate-400">
            <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-40" />
            No hay requisiciones generadas.
          </div>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {reqList.map(req => {
              const active = req.id === selectedReqId
              const itemQuantity = (req.items || []).length
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedReqId(req.id)}
                  className={`w-full text-left p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    active 
                      ? 'bg-blue-50/50 border-blue-500 shadow-md shadow-blue-50' 
                      : 'bg-white border-slate-100 hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-start w-full">
                    <div>
                      <p className="font-black text-slate-800 text-sm">{req.id}</p>
                      <div className="flex gap-1.5 items-center mt-1">
                        <p className="text-[10px] text-slate-400 font-bold uppercase">{req.fecha}</p>
                        <span className="px-1.5 py-0.2 rounded text-[8px] font-black uppercase bg-indigo-50 text-indigo-600 tracking-wider">
                          {req.area || 'Cocina'}
                        </span>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold uppercase bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md">
                      {itemQuantity} {itemQuantity === 1 ? 'artículo' : 'artículos'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center mt-4 pt-3 border-t border-slate-100/60 w-full">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Total</span>
                    <span className="font-black text-slate-800 text-sm">${formatCurrency(req.total || 0)}</span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* ── DETAIL PANEL (RIGHT) ── */}
      <div className="lg:col-span-2">
        {!selectedReq ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center text-slate-400 shadow-sm flex flex-col items-center justify-center min-h-[300px]">
            <ClipboardList className="w-12 h-12 text-slate-300 mb-3" />
            <h4 className="font-bold text-slate-700 text-sm">Detalle de Requisición</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">Selecciona una requisición de la lista de la izquierda para revisar, editar o imprimir.</p>
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-6 shadow-lg border border-slate-100 space-y-6">
            {/* Header Controls */}
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h4 className="font-black text-slate-800 text-lg flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-blue-600" /> Detalle: {selectedReq.id}
                </h4>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  <p className="text-xs text-slate-500 font-bold uppercase">Fecha: {selectedReq.fecha}</p>
                  <span className="text-slate-350">|</span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-bold text-slate-400 uppercase">Área:</span>
                    <select
                      value={selectedReq.area || 'Cocina'}
                      onChange={async (e) => {
                        const updated = { ...selectedReq, area: e.target.value }
                        await updateRequisicion(selectedReq.id, updated)
                        showMessage('Área de la requisición actualizada.')
                      }}
                      className="font-bold bg-transparent text-indigo-650 outline-none cursor-pointer p-0 font-sans focus:ring-0 border-none uppercase tracking-wider text-xs"
                    >
                      {areas.map(a => (
                        <option key={a.id} value={a.nombre}>{a.nombre}</option>
                      ))}
                      {areas.length === 0 && (
                        <>
                          <option value="Cocina">Cocina</option>
                          <option value="Barra">Barra</option>
                          <option value="Cafetería">Cafetería</option>
                          <option value="Repostería">Repostería</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  title="Imprimir Requisición"
                >
                  <Printer className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteReq(selectedReq.id)}
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                  title="Eliminar Requisición"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Print Friendly Style */}
            <style>{`
              @media print {
                .print-only { display: inline-block !important; }
                .print-hide { display: none !important; }
                table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #f2f2f2; }
              }
            `}</style>

            {/* Platos y Sub-recetas seleccionados */}
            {selectedReq.recetas && selectedReq.recetas.length > 0 && (
              <div className="bg-slate-50/70 border border-slate-100 rounded-2xl p-4 space-y-3">
                <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <ChefHat className="w-3.5 h-3.5 text-amber-500" /> Platillos y Sub-Recetas Base
                </h5>
                <div className="flex flex-wrap gap-2">
                  {selectedReq.recetas.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-150 shadow-sm text-xs">
                      <span className={`w-2 h-2 rounded-full ${r.type === 'prod' ? 'bg-amber-400' : 'bg-blue-400'}`} />
                      <span className="font-semibold text-slate-700">{r.nombre}</span>
                      <span className="font-black text-slate-550 bg-slate-100/80 px-1.5 py-0.5 rounded text-[10px]">
                        {r.qty} {r.unit || (r.type === 'prod' ? 'unids' : 'gr')}
                      </span>
                      <span className="text-[9px] font-extrabold uppercase text-slate-400">
                        {r.type === 'prod' ? 'Platillo' : 'Sub-Receta'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Requisition Table Area */}
            <div id="requisicion-print-wrapper" className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                    <th className="px-4 py-3">Proveedor</th>
                    <th className="px-4 py-3">Artículo</th>
                    <th className="px-4 py-3 text-center">Cantidad</th>
                    <th className="px-4 py-3">Unidad</th>
                    <th className="px-4 py-3 text-right">Precio Unit.</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-center print-hide"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {editingItems.map((it, idx) => {
                    const lineTotal = (it.precio || 0) * (it.qty || 0)
                    return (
                      <tr key={idx} className="hover:bg-slate-50/30">
                        <td className="px-4 py-3 font-semibold text-slate-500">{it.proveedor || 'Sin Proveedor'}</td>
                        <td className="px-4 py-3 font-bold text-slate-800">{it.name}</td>
                        <td className="px-4 py-3 text-center">
                          <span className="print-only hidden">{it.qty}</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={it.qty}
                            onChange={e => handleQtyChange(idx, e.target.value)}
                            className="print-hide w-16 text-center border border-slate-200 rounded-lg px-1.5 py-1 bg-white outline-none focus:border-blue-400"
                          />
                        </td>
                        <td className="px-4 py-3 text-slate-500">{it.unit}</td>
                        <td className="px-4 py-3 text-right text-slate-500">${formatCurrency(it.precio || 0)}</td>
                        <td className="px-4 py-3 text-right font-black text-slate-800">${formatCurrency(lineTotal)}</td>
                        <td className="px-4 py-3 text-center print-hide">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="text-slate-300 hover:text-red-500 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom summary and action */}
            <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-1.5 text-[11px] text-amber-600 bg-amber-50 px-3 py-2 rounded-xl border border-amber-100">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Las requisiciones son únicamente documentales y no modifican existencias del Almacén.</span>
              </div>
              <div className="flex items-center gap-4 self-end">
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Estimado</p>
                  <p className="font-black text-xl text-blue-700">${formatCurrency(totalCalculado)}</p>
                </div>
                {hasChanges && (
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md shadow-blue-100 transition-all flex items-center gap-1.5 cursor-pointer uppercase tracking-wider animate-in fade-in zoom-in-95 duration-200"
                  >
                    <Save className="w-4 h-4" /> Guardar Cambios
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
