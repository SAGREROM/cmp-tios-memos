import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { UNIDADES, formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Search, Copy } from 'lucide-react'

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

  // Filter lists
  const [search, setSearch] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  // Calculations
  const parsedRend = parseFloat(rendimiento) || 1
  const costoTotal = items.reduce((sum, item) => {
    const ins = insumos.find(i => i.id === item.insumoId)
    const costo = ins ? ins.costo : 0
    return sum + costo * item.cantidad
  }, 0)
  const costoUnitario = parsedRend > 0 ? costoTotal / parsedRend : 0

  // Filtered insumos in search modal
  const filteredInsumosModal = insumos.filter(ins =>
    ins.nombre.toLowerCase().includes(searchQuery.toLowerCase())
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
    const exists = items.some(item => item.insumoId === ins.id)
    if (exists) {
      showMessage('Este insumo ya está agregado a la sub-receta.')
      setShowSearchModal(false)
      return
    }

    setItems(prev => [...prev, { insumoId: ins.id, cantidad: 1 }])
    setShowSearchModal(false)
    setSearchQuery('')
  }

  function handleRemoveItem(insId) {
    setItems(prev => prev.filter(item => item.insumoId !== insId))
  }

  function handleQtyChange(insId, qtyVal) {
    const qty = parseFloat(qtyVal) || 0
    setItems(prev => prev.map(item =>
      item.insumoId === insId ? { ...item, cantidad: qty } : item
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
                    <th className="px-8 py-4">Insumo</th>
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
                        No hay ingredientes agregados. Utilice "+ Seleccionar Insumo" abajo.
                      </td>
                    </tr>
                  ) : (
                    items.map(item => {
                      const ins = insumos.find(i => i.id === item.insumoId)
                      const name = ins ? ins.nombre : 'Eliminado'
                      const unit = ins ? ins.unidad : ''
                      const costo = ins ? ins.costo : 0
                      const subtotal = costo * item.cantidad

                      return (
                        <tr key={item.insumoId} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-8 py-4 font-bold text-slate-700">{name}</td>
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
                                  onChange={e => handleQtyChange(item.insumoId, e.target.value)}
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
                                onClick={() => handleRemoveItem(item.insumoId)}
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
                    className="text-amber-600 font-bold text-xs uppercase tracking-widest hover:underline cursor-pointer"
                  >
                    + Seleccionar Insumo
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
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
            <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
              <button
                onClick={() => printDataTable('sub-table-panel', 'Sub-Recetas / Mezclas')}
                className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                title="Imprimir Tabla"
              >
                <Printer className="w-4 h-4" />
              </button>
              <button
                onClick={() => exportTableToExcel('sub-table-panel', 'SubRecetas')}
                className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                title="Exportar a Excel"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Buscar mezcla..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 w-full sm:w-auto"
            />
          </div>
        </div>
        <div className="db-scroll">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
              <tr>
                <th className="px-6 py-4 border-b">Nombre Mezcla</th>
                <th className="px-6 py-4 border-b text-center">Rendimiento</th>
                <th className="px-6 py-4 border-b text-right">Costo Total</th>
                <th className="px-6 py-4 border-b text-right">Costo x Unidad</th>
                <th className="px-6 py-4 border-b text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSubRecetas.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">
                    No hay sub-recetas registradas.
                  </td>
                </tr>
              ) : (
                filteredSubRecetas.map(sub => (
                  <tr key={sub.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{sub.nombre}</div>
                      {sub.area && <div className="text-[10px] text-slate-400 font-bold uppercase">{sub.area}</div>}
                    </td>
                    <td className="px-6 py-4 text-center font-bold text-slate-700">
                      {sub.rend} <span className="text-[10px] text-slate-400 uppercase font-normal">{sub.unidad}</span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 font-medium text-right">
                      ${formatCurrency(sub.costoTotal)}
                    </td>
                    <td className="px-6 py-4 font-black text-amber-600 text-right">
                      ${formatCurrency(sub.costoUnitario)} <span className="text-[9px] text-slate-400 font-normal uppercase">/ {sub.unidad}</span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleView(sub)}
                        className="bg-amber-50 text-amber-700 hover:bg-amber-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                      >
                        VER / EDITAR
                      </button>
                      <button
                        onClick={() => handleDuplicate(sub)}
                        className="text-slate-400 hover:text-blue-600 transition-colors ml-2 cursor-pointer inline-flex items-center"
                        title="Duplicar Receta"
                      >
                        <Copy className="w-4 h-4" />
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

      {/* Insumo Search Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center animate-in no-print">
          <div className="bg-white p-8 rounded-3xl w-full max-w-lg shadow-2xl m-4 flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-xl flex items-center gap-2">
                <Search className="w-5 h-5 text-amber-500" /> Buscar Insumo
              </h3>
              <button
                onClick={() => {
                  setShowSearchModal(false)
                  setSearchQuery('')
                }}
                className="text-slate-400 hover:text-slate-600 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="mb-4">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre..."
                className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-amber-200"
                autoFocus
              />
            </div>
            <div className="overflow-y-auto flex-1 pr-2 space-y-2">
              {filteredInsumosModal.length === 0 ? (
                <div className="text-center py-6 text-slate-400 italic">No se encontraron insumos</div>
              ) : (
                filteredInsumosModal.map(ins => (
                  <div
                    key={ins.id}
                    onClick={() => handleAddInsumo(ins)}
                    className="p-3 border border-slate-100 rounded-xl hover:bg-amber-50/50 hover:border-amber-200 cursor-pointer transition-all flex justify-between items-center"
                  >
                    <div>
                      <span className="font-bold text-slate-700">{ins.nombre}</span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase ml-2 bg-slate-100 px-2 py-0.5 rounded">
                        {ins.unidad}
                      </span>
                    </div>
                    <span className="font-bold text-slate-500 text-xs">${formatCurrency(ins.costo)} / {ins.unidad}</span>
                  </div>
                ))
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
    </div>
  )
}
