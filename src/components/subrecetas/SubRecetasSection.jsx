import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { UNIDADES, formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import PriceHistoryModal from '../common/PriceHistoryModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Search, Copy, BarChart2 } from 'lucide-react'

export default function SubRecetasSection() {
  const {
    subRecetas,
    insumos,
    areas,
    addSubReceta,
    updateSubReceta,
    deleteItem,
    showMessage
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)

  const [nombre, setNombre] = useState('')
  const [rendimiento, setRendimiento] = useState(1000)
  const [unidad, setUnidad] = useState('gr')
  const [area, setArea] = useState('Cocina')
  const [procedimiento, setProcedimiento] = useState('')
  const [items, setItems] = useState([]) // Array of { insumoId, cantidad }

  // Modal search states
  const [showSearchModal, setShowSearchModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [modalTab, setModalTab] = useState('insumos') // 'insumos' | 'subrecetas'

  // Filter lists
  const [search, setSearch] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })
  
  // Price history chart modal state
  const [priceChartModal, setPriceChartModal] = useState({ open: false, subReceta: null })

  // Helpers
  const getItemId = (item) => item.insumoId || item.subRecetaId || item.id
  const isItemSubReceta = (item) => item.tipo === 'subreceta' || Boolean(item.subRecetaId)

  // Calculations
  const parsedRend = parseFloat(rendimiento) || 1
  const costoTotal = items.reduce((sum, item) => {
    if (isItemSubReceta(item)) {
      const subId = getItemId(item)
      const sub = subRecetas.find(s => s.id === subId)
      const costo = sub ? parseFloat(sub.costoUnitario || 0) : 0
      return sum + costo * item.cantidad
    } else {
      const insId = getItemId(item)
      const ins = insumos.find(i => i.id === insId)
      const costo = ins ? parseFloat(ins.costoUltimo ?? ins.costo ?? 0) : 0
      return sum + costo * item.cantidad
    }
  }, 0)

  const costoTotalPromedio = items.reduce((sum, item) => {
    if (isItemSubReceta(item)) {
      const subId = getItemId(item)
      const sub = subRecetas.find(s => s.id === subId)
      const costoProm = sub ? parseFloat(sub.costoUnitarioPromedio || sub.costoUnitario || 0) : 0
      return sum + costoProm * item.cantidad
    } else {
      const insId = getItemId(item)
      const ins = insumos.find(i => i.id === insId)
      const costoProm = ins ? parseFloat(ins.costoPromedio ?? ins.costo ?? 0) : 0
      return sum + costoProm * item.cantidad
    }
  }, 0)

  const costoUnitario = parsedRend > 0 ? costoTotal / parsedRend : 0
  const costoUnitarioPromedio = parsedRend > 0 ? costoTotalPromedio / parsedRend : 0

  // Filtered insumos and sub-recipes in search modal
  const filteredInsumosModal = insumos.filter(ins =>
    (ins.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
  )

  const filteredSubRecetasModal = subRecetas.filter(sub =>
    sub.id !== editingId && // Exclude self to prevent circular dependency
    (sub.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
  )

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setRendimiento(1000)
    setUnidad('gr')
    setArea(areas[0]?.nombre || 'Cocina')
    setProcedimiento('')
    setItems([])
    setShowForm(true)
  }

  function handleView(sub) {
    setEditingId(sub.id)
    setViewOnly(true)
    setNombre(sub.nombre)
    setRendimiento(sub.rend)
    setUnidad(sub.unidad || 'gr')
    setArea(sub.area || 'Cocina')
    setProcedimiento(sub.procedimiento || '')
    setItems(sub.items || [])
    setShowForm(true)
  }

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setViewOnly(false)
  }

  function handleAddInsumo(ins) {
    const exists = items.some(item => !isItemSubReceta(item) && getItemId(item) === ins.id)
    if (exists) {
      showMessage('Este insumo ya está agregado a la mezcla.')
      setShowSearchModal(false)
      return
    }

    setItems(prev => [...prev, { tipo: 'insumo', id: ins.id, insumoId: ins.id, cantidad: 1 }])
    setShowSearchModal(false)
    setSearchQuery('')
  }

  function handleAddSubReceta(sub) {
    const exists = items.some(item => isItemSubReceta(item) && getItemId(item) === sub.id)
    if (exists) {
      showMessage('Esta sub-receta ya está agregada a la mezcla.')
      setShowSearchModal(false)
      return
    }

    setItems(prev => [...prev, { tipo: 'subreceta', id: sub.id, subRecetaId: sub.id, cantidad: 1 }])
    setShowSearchModal(false)
    setSearchQuery('')
  }

  function handleRemoveItem(targetId) {
    setItems(prev => prev.filter(item => getItemId(item) !== targetId))
  }

  function handleQtyChange(targetId, qtyVal) {
    const qty = parseFloat(qtyVal) || 0
    setItems(prev => prev.map(item =>
      getItemId(item) === targetId ? { ...item, cantidad: qty } : item
    ))
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Complete el nombre de la sub-receta.')
      return
    }
    if (items.length === 0) {
      showMessage('Debe agregar al menos un insumo a la mezcla.')
      return
    }
    if (parsedRend <= 0) {
      showMessage('El rendimiento debe ser mayor a cero.')
      return
    }

    const data = {
      nombre,
      rend: parsedRend,
      unidad,
      area,
      procedimiento,
      items,
      costoTotal,
      costoUnitario
    }

    if (editingId) {
      updateSubReceta(editingId, data)
    } else {
      addSubReceta(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function handleDuplicate(sub) {
    const duplicated = {
      ...sub,
      id: undefined,
      nombre: `${sub.nombre} (Copia)`
    }
    addSubReceta(duplicated)
  }

  function confirmDeleteSub(sub) {
    setDeleteModal({ open: true, id: sub.id, name: sub.nombre })
  }

  function handleDeleteConfirm() {
    deleteItem('subreceta', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  function handlePrintSub() {
    const printContainer = document.getElementById('print-container')
    if (!printContainer) return

    const rows = items.map(item => {
      const ins = insumos.find(i => i.id === item.insumoId)
      const insName = ins ? ins.nombre : 'Eliminado'
      const insUnit = ins ? ins.unidad : ''
      const insCosto = ins ? ins.costo : 0
      const subtotal = insCosto * item.cantidad
      return `<tr>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:left;">${insName}</td>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:center;">${item.cantidad.toFixed(2)} ${insUnit}</td>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:right;">$${formatCurrency(insCosto)}</td>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold;">$${formatCurrency(subtotal)}</td>
      </tr>`
    }).join('')

    printContainer.innerHTML = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; padding: 15px;">
        <h1 style="font-size: 20px; font-weight: bold; text-transform: uppercase; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 5px;">Receta de Mezcla (Sub-Receta)</h1>
        <h2 style="font-size: 24px; font-weight: bold; color: #d97706; margin-bottom: 20px;">${nombre}</h2>
        
        <table style="width: 100%; margin-bottom: 30px; font-size: 13px; border-collapse: collapse;">
          <tr>
            <td style="width: 50%; vertical-align: top; padding-right: 15px;">
              <div style="border: 1px solid #ccc; padding: 15px; height: 100%;">
                <p><strong>Rendimiento:</strong> ${rendimiento} ${unidad}</p>
                <p><strong>Área productiva:</strong> ${area}</p>
              </div>
            </td>
            <td style="width: 50%; vertical-align: top; padding-left: 15px;">
              <div style="border: 1px solid #ccc; padding: 15px; height: 100%; text-align: center; background: #fffbeb;">
                <p style="margin: 0; font-size: 11px; text-transform: uppercase; color: #b45309; font-weight: bold;">Costo Unitario Mezcla</p>
                <p style="margin: 5px 0 0 0; font-size: 28px; font-weight: 900; color: #b45309;">$${formatCurrency(costoUnitario)}</p>
              </div>
            </td>
          </tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 13px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: left; font-weight: bold; text-transform: uppercase;">Insumo</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: center; font-weight: bold; text-transform: uppercase; width: 15%;">Cantidad</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Costo Unit.</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 14px; border-top: 2px solid #000;">COSTO TOTAL MEZCLA:</td>
              <td style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 16px; border-top: 2px solid #000; color: #b45309;">$${formatCurrency(costoTotal)}</td>
            </tr>
          </tfoot>
        </table>

        ${procedimiento ? `
        <div style="border: 1px solid #ccc; padding: 15px; margin-top: 20px;">
          <h3 style="margin: 0 0 10px 0; font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #ccc; padding-bottom: 5px; color: #555;">Procedimiento / Instrucciones</h3>
          <p style="margin: 0; white-space: pre-wrap; font-size: 12px; line-height: 1.6; color: #333;">${procedimiento}</p>
        </div>` : ''}

        <div style="margin-top: 60px; padding-top: 15px; border-top: 1px solid #ccc; text-align: center; color: #555; font-size: 11px;">
          <p>CostMaster Pro - Ficha Técnica de Sub-Receta</p>
        </div>
      </div>
    `
    printContainer.style.display = 'block'
    setTimeout(() => {
      window.print()
      printContainer.style.display = 'none'
    }, 500)
  }

  // Filter sub-recipes
  const filteredSubRecetas = subRecetas.filter(sub =>
    sub.nombre.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={handleNew}
          className="bg-amber-500 text-white font-bold px-6 py-3 rounded-xl hover:bg-amber-600 transition-all shadow-lg flex items-center gap-2 cursor-pointer"
        >
          <span>+</span> NUEVA SUB-RECETA
        </button>
      </div>

      {/* Form Panel */}
      {showForm && (
        <div className="animate-in">
          <div className="glass-card rounded-3xl overflow-hidden border-t-4 border-amber-500 shadow-xl">
            <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-amber-50/30">
              <div className="flex-1 w-full space-y-4">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-bold text-lg text-slate-800">
                    {editingId ? (viewOnly ? 'Ficha Técnica de Mezcla' : 'Editar Mezcla') : 'Nueva Mezcla'}
                  </h3>
                  <div className="flex gap-2">
                    {viewOnly && (
                      <>
                        <button
                          onClick={handlePrintSub}
                          className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-slate-800 transition-colors shadow flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> IMPRIMIR
                        </button>
                        <button
                          onClick={handleEdit}
                          className="text-xs bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-bold hover:bg-slate-300 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> EDITAR
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap md:flex-nowrap gap-4">
                  <div className="flex-1 min-w-[200px]">
                    <label className="text-xs font-bold text-slate-400 uppercase">Nombre</label>
                    <input
                      type="text"
                      value={nombre}
                      onChange={e => setNombre(e.target.value)}
                      disabled={viewOnly}
                      className="w-full text-xl font-bold border-b-2 border-slate-200 bg-transparent focus:border-amber-500 outline-none transition-all py-1 disabled:text-slate-500"
                      placeholder="Ej. Salsa Pomodoro"
                      required
                    />
                  </div>
                  <div className="w-full md:w-32">
                    <label className="text-xs font-bold text-slate-400 uppercase">Rendimiento</label>
                    <input
                      type="number"
                      step="0.01"
                      value={rendimiento}
                      onChange={e => setRendimiento(e.target.value)}
                      disabled={viewOnly}
                      className="w-full text-lg font-bold py-1 border-b-2 border-slate-200 bg-transparent focus:border-amber-500 outline-none disabled:text-slate-500"
                      required
                    />
                  </div>
                  <div className="w-full md:w-24">
                    <label className="text-xs font-bold text-slate-400 uppercase">Unidad</label>
                    <select
                      value={unidad}
                      onChange={e => setUnidad(e.target.value)}
                      disabled={viewOnly}
                      className="w-full text-lg font-bold py-1 border-b-2 border-slate-200 bg-transparent focus:border-amber-500 outline-none disabled:text-slate-500"
                    >
                      {UNIDADES.map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-full md:w-32">
                    <label className="text-xs font-bold text-slate-400 uppercase">Área</label>
                    <select
                      value={area}
                      onChange={e => setArea(e.target.value)}
                      disabled={viewOnly}
                      className="w-full text-lg font-bold py-1 border-b-2 border-slate-200 bg-transparent focus:border-amber-500 outline-none disabled:text-slate-500"
                    >
                      {areas.map(a => (
                        <option key={a.id} value={a.nombre}>{a.nombre}</option>
                      ))}
                      {areas.length === 0 && (
                        <>
                          <option value="Cocina">Cocina</option>
                          <option value="Barra">Barra</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-amber-200 p-6 rounded-2xl text-center min-w-[200px] shadow-sm">
                <p className="text-[10px] text-amber-600 font-bold uppercase mb-1 tracking-widest">
                  Costo Unitario
                </p>
                <p className="text-3xl font-black text-amber-600">
                  ${formatCurrency(costoUnitario)}
                </p>
              </div>
            </div>

            {/* Ingredients builder */}
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left min-w-[600px]">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-8 py-4">Ingrediente / Mezcla</th>
                    <th className="px-8 py-4 text-center">Cantidad</th>
                    <th className="px-8 py-4 text-right">Costo Unit.</th>
                    <th className="px-8 py-4 text-right">Subtotal</th>
                    {!viewOnly && <th className="px-8 py-4 text-right">Acción</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={viewOnly ? 4 : 5} className="px-8 py-10 text-center text-slate-400 italic">
                        No hay ingredientes agregados. Utilice "+ Seleccionar Insumo o Sub-Receta" abajo.
                      </td>
                    </tr>
                  ) : (
                    items.map(item => {
                      const itemId = getItemId(item)
                      const isSub = isItemSubReceta(item)
                      const ins = !isSub ? insumos.find(i => i.id === itemId) : null
                      const sub = isSub ? subRecetas.find(s => s.id === itemId) : null

                      const name = isSub ? (sub ? sub.nombre : 'Sub-Receta Eliminada') : (ins ? ins.nombre : 'Insumo Eliminado')
                      const unit = isSub ? (sub ? sub.unidad || 'gr' : '') : (ins ? ins.unidad || '' : '')
                      const costo = isSub ? (sub ? parseFloat(sub.costoUnitario || 0) : 0) : (ins ? parseFloat(ins.costoPromedio || ins.costoBase || ins.costoUltimo || ins.costoNeto || ins.costo || 0) : 0)
                      const subtotal = costo * item.cantidad

                      return (
                        <tr key={itemId} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-8 py-4 font-bold text-slate-700">
                            <div className="flex items-center gap-2">
                              <span>{name}</span>
                              {isSub ? (
                                <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-indigo-100 text-indigo-700 border border-indigo-200">
                                  🍲 Sub-Receta
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-200">
                                  📦 Insumo Base
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-8 py-4 text-center">
                            {viewOnly ? (
                              <span className="font-bold text-slate-800">
                                {item.cantidad} <span className="text-[10px] text-slate-400 uppercase">{unit}</span>
                              </span>
                            ) : (
                              <div className="flex items-center justify-center gap-1">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.cantidad}
                                  onChange={e => handleQtyChange(itemId, e.target.value)}
                                  className="w-20 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg text-center outline-none focus:border-amber-400 font-bold"
                                  min="0.01"
                                  required
                                />
                                <span className="text-slate-400 font-semibold text-xs uppercase">{unit}</span>
                              </div>
                            )}
                          </td>
                          <td className="px-8 py-4 text-slate-500 font-medium text-right">
                            ${formatCurrency(costo)}
                          </td>
                          <td className="px-8 py-4 font-bold text-slate-800 text-right">
                            ${formatCurrency(subtotal)}
                          </td>
                          {!viewOnly && (
                            <td className="px-8 py-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(itemId)}
                                className="text-slate-400 hover:text-red-500 transition-colors font-bold cursor-pointer"
                              >
                                ✕
                              </button>
                            </td>
                          )}
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-6 border-t border-slate-100">
              <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Procedimiento (Opcional)</label>
              <textarea
                value={procedimiento}
                onChange={e => setProcedimiento(e.target.value)}
                disabled={viewOnly}
                rows="4"
                placeholder="Describa el paso a paso de la preparación..."
                className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none resize-none"
              />
            </div>

            <div className="p-6 bg-slate-50/50 flex flex-col md:flex-row justify-between items-center border-t border-slate-100 gap-4">
              <div className="flex-1">
                {!viewOnly && (
                  <button
                    type="button"
                    onClick={() => setShowSearchModal(true)}
                    className="text-amber-600 font-bold text-xs uppercase tracking-widest hover:underline cursor-pointer flex items-center gap-1.5"
                  >
                    <span>+ Seleccionar Insumo o Sub-Receta</span>
                  </button>
                )}
              </div>
              <div className="flex gap-4 w-full md:w-auto">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="flex-1 md:flex-none px-6 bg-slate-200 text-slate-700 py-3 rounded-xl text-xs font-bold hover:bg-slate-300 transition-all"
                >
                  {viewOnly ? 'CERRAR RECETA' : 'CANCELAR'}
                </button>
                {!viewOnly && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="flex-1 md:flex-none bg-slate-900 text-white px-8 py-3 rounded-xl text-xs font-bold hover:bg-slate-800 transition-all shadow-lg"
                  >
                    GUARDAR
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table Panel */}
      <div id="sub-table-panel" className="glass-card rounded-3xl overflow-hidden">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
            Directorio de Sub-Recetas
          </h4>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
              <button
                onClick={() => printDataTable('sub-table-panel', 'Sub-Recetas de Cocina')}
                className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                title="Imprimir Tabla"
              >
                <Printer className="w-4 h-4" />
              </button>
              <button
                onClick={() => exportTableToExcel('sub-table-panel', 'SubRecetas')}
                className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                title="Exportar a Excel"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Buscar sub-receta..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white text-slate-800 w-full sm:w-48"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[700px]">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
              <tr>
                <th className="px-6 py-4 border-b">Sub-Receta</th>
                <th className="px-6 py-4 border-b">Área</th>
                <th className="px-6 py-4 border-b text-center">Rendimiento</th>
                <th className="px-6 py-4 border-b text-right">Costo Total</th>
                <th className="px-6 py-4 border-b text-right">Costo Unit. (Ref)</th>
                <th className="px-6 py-4 border-b text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredSubRecetas.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-400 italic">
                    No hay sub-recetas registradas.
                  </td>
                </tr>
              ) : (
                filteredSubRecetas.map(sub => (
                  <tr key={sub.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-800">{sub.nombre}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700">
                        {sub.area || 'Cocina'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center font-bold text-slate-600">
                      {sub.rend} <span className="text-[10px] text-slate-400 uppercase font-normal">{sub.unidad || 'gr'}</span>
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-slate-600">${formatCurrency(sub.costoTotal)}</td>
                    <td className="px-6 py-4 text-right font-black text-amber-600">
                      ${formatCurrency(sub.costoUnitario)} <span className="text-[9px] text-slate-400 font-normal uppercase">/ {sub.unidad || 'gr'}</span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => setPriceChartModal({ open: true, subReceta: sub })}
                        className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1"
                        title="Ver Historial de Costo"
                      >
                        <BarChart2 className="w-3.5 h-3.5" /> Historial
                      </button>
                      <button
                        onClick={() => handleView(sub)}
                        className="bg-amber-50 text-amber-700 hover:bg-amber-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                      >
                        FICHA / EDITAR
                      </button>
                      <button
                        onClick={() => confirmDeleteSub(sub)}
                        className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer inline-flex items-center"
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ingredient / Sub-Recipe Search Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center animate-in no-print">
          <div className="bg-white p-6 sm:p-8 rounded-3xl w-full max-w-lg shadow-2xl m-4 flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg sm:text-xl flex items-center gap-2 text-slate-800">
                <Search className="w-5 h-5 text-amber-500" /> Agregar Ingrediente a Mezcla
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowSearchModal(false)
                  setSearchQuery('')
                }}
                className="text-slate-400 hover:text-slate-600 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Tabs inside modal */}
            <div className="flex gap-2 mb-4 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setModalTab('insumos')}
                className={`flex-1 py-2 px-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  modalTab === 'insumos'
                    ? 'bg-amber-500 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>📦 Insumos Base</span>
                <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full">
                  {filteredInsumosModal.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab('subrecetas')}
                className={`flex-1 py-2 px-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  modalTab === 'subrecetas'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>🍲 Sub-Recetas</span>
                <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full">
                  {filteredSubRecetasModal.length}
                </span>
              </button>
            </div>

            <div className="mb-4">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={modalTab === 'insumos' ? "Buscar insumo base por nombre..." : "Buscar sub-receta / pre-elaboración..."}
                className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-amber-200 text-xs font-semibold"
                autoFocus
              />
            </div>

            <div className="overflow-y-auto flex-1 pr-2 space-y-2 db-scroll">
              {modalTab === 'insumos' ? (
                filteredInsumosModal.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 italic text-xs">No se encontraron insumos base</div>
                ) : (
                  filteredInsumosModal.map(ins => (
                    <div
                      key={ins.id}
                      onClick={() => handleAddInsumo(ins)}
                      className="p-3 border border-slate-100 rounded-xl hover:bg-amber-50/50 hover:border-amber-200 cursor-pointer transition-all flex justify-between items-center text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-700">{ins.nombre}</span>
                        <span className="text-[9px] text-amber-800 font-extrabold uppercase ml-2 bg-amber-100 px-1.5 py-0.5 rounded">
                          {ins.unidad}
                        </span>
                      </div>
                      <span className="font-bold text-slate-600">${formatCurrency(ins.costoPromedio || ins.costoBase || ins.costoUltimo || ins.costo || 0)} / {ins.unidad}</span>
                    </div>
                  ))
                )
              ) : (
                filteredSubRecetasModal.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 italic text-xs">No se encontraron sub-recetas disponibles</div>
                ) : (
                  filteredSubRecetasModal.map(sub => (
                    <div
                      key={sub.id}
                      onClick={() => handleAddSubReceta(sub)}
                      className="p-3 border border-slate-100 rounded-xl hover:bg-indigo-50/50 hover:border-indigo-200 cursor-pointer transition-all flex justify-between items-center text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">{sub.nombre}</span>
                        <span className="text-[9px] text-indigo-700 font-black uppercase ml-2 bg-indigo-100 px-1.5 py-0.5 rounded">
                          🍲 SUB-RECETA • {sub.unidad || 'gr'}
                        </span>
                      </div>
                      <span className="font-bold text-indigo-700">${formatCurrency(sub.costoUnitario || 0)} / {sub.unidad || 'gr'}</span>
                    </div>
                  ))
                )
              )}
            </div>
          </div>
        </div>
      )}

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar la sub-receta "${deleteModal.name}"? Esto afectará a todos los platos del menú que utilicen esta mezcla. Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />

      {/* Price History Chart Modal for SubRecetas */}
      <PriceHistoryModal
        open={priceChartModal.open}
        onClose={() => setPriceChartModal({ open: false, subReceta: null })}
        title={`Historial de Costo: ${priceChartModal.subReceta?.nombre || ''}`}
        subtitle={`Evolución del costo de preparación por ${priceChartModal.subReceta?.unidad || 'unidad'}`}
        historyData={[]}
        unit={priceChartModal.subReceta?.unidad || 'unidad'}
        currentPrice={parseFloat(priceChartModal.subReceta?.costoUnitario || 0)}
        avgPrice={parseFloat(priceChartModal.subReceta?.costoUnitarioPromedio || priceChartModal.subReceta?.costoUnitario || 0)}
      />
    </div>
  )
}
