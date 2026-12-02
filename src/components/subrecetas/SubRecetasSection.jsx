import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../context/AppContext'
import { UNIDADES, formatCurrency, safeParseFloat } from '../../utils/formatters'
import { printDataTable, exportTableToExcel, printRecetarioSubRecetas } from '../../utils/printUtils'
import { canUserViewCosts } from '../../utils/permissions'
import DeleteModal from '../common/DeleteModal'
import PriceHistoryModal from '../common/PriceHistoryModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Search, Copy, Eye, BarChart2, BookOpen, DollarSign, ChefHat, X, FileText, Layers } from 'lucide-react'

export default function SubRecetasSection({ actionsPortalTarget } = {}) {
  const {
    subRecetas,
    insumos,
    areas,
    addSubReceta,
    updateSubReceta,
    deleteItem,
    showMessage,
    perfilNegocio,
    usuarioLogueado,
    canViewCosts: appCanViewCosts
  } = useApp()

  const canViewCosts = appCanViewCosts ?? canUserViewCosts(usuarioLogueado)

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)
  const [showPrintRecetarioModal, setShowPrintRecetarioModal] = useState(false)
  const [printCostMode, setPrintCostMode] = useState(canViewCosts) // true: Con costos, false: Sin costos
  const [printOnePerPage, setPrintOnePerPage] = useState(false) // false: Ahorro continuo, true: 1 por pagina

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
  const isItemSubReceta = (item) => item.tipo === 'subreceta' || item.tipo === 'sub' || Boolean(item.subRecetaId)

  const findSubInsumo = (item) => {
    if (!item || !insumos) return null
    const targetId = getItemId(item)
    let ins = insumos.find(i => i.id === targetId)
    if (!ins && (item.nombre || item.name)) {
      const targetName = (item.nombre || item.name || '').trim().toLowerCase()
      ins = insumos.find(i => (i.nombre || '').trim().toLowerCase() === targetName)
    }
    if (!ins && targetId && typeof targetId === 'string') {
      const targetIdLower = targetId.trim().toLowerCase()
      ins = insumos.find(i => (i.nombre || '').trim().toLowerCase() === targetIdLower)
    }
    return ins || null
  }

  const findSubSubReceta = (item) => {
    if (!item || !subRecetas) return null
    const targetId = getItemId(item)
    let sub = subRecetas.find(s => s.id === targetId)
    if (!sub && (item.nombre || item.name)) {
      const targetName = (item.nombre || item.name || '').trim().toLowerCase()
      sub = subRecetas.find(s => (s.nombre || '').trim().toLowerCase() === targetName)
    }
    if (!sub && targetId && typeof targetId === 'string') {
      const targetIdLower = targetId.trim().toLowerCase()
      sub = subRecetas.find(s => (s.nombre || '').trim().toLowerCase() === targetIdLower)
    }
    return sub || null
  }

  // Calculations
  const parsedRend = safeParseFloat(rendimiento) || 1
  const getSanitizedSubInsumoCosts = (ins) => {
    if (!ins) return { costUlt: 0, costProm: 0 }
    const baseCost = safeParseFloat(ins.costoBase)
    const mermaF = safeParseFloat(ins.merma) >= 100 ? 0.99 : (safeParseFloat(ins.merma) / 100)
    let costUlt = safeParseFloat(ins.costoUltimo ?? ins.costo)
    let costProm = safeParseFloat(ins.costoPromedio ?? ins.costo ?? costUlt)

    if (baseCost > 0) {
      if (costUlt > baseCost * 2.5) costUlt = baseCost / (1 - mermaF)
      if (costProm > baseCost * 2.5) costProm = baseCost / (1 - mermaF)
    }
    return { costUlt, costProm }
  }

  const costoTotal = items.reduce((sum, item) => {
    const cant = safeParseFloat(item.cantidad)
    if (isItemSubReceta(item)) {
      const sub = findSubSubReceta(item)
      const costo = sub ? parseFloat(sub.costoUnitario || 0) : 0
      return sum + costo * cant
    } else {
      const ins = findSubInsumo(item)
      const { costUlt } = getSanitizedSubInsumoCosts(ins)
      return sum + costUlt * cant
    }
  }, 0)

  const costoTotalPromedio = items.reduce((sum, item) => {
    const cant = safeParseFloat(item.cantidad)
    if (isItemSubReceta(item)) {
      const sub = findSubSubReceta(item)
      const costo = sub ? parseFloat(sub.costoUnitarioPromedio || sub.costoUnitario || 0) : 0
      return sum + costo * cant
    } else {
      const ins = findSubInsumo(item)
      const { costProm } = getSanitizedSubInsumoCosts(ins)
      return sum + costProm * cant
    }
  }, 0)

  const costoUnitario = parsedRend > 0 ? costoTotal / parsedRend : 0
  const costoUnitarioPromedio = parsedRend > 0 ? costoTotalPromedio / parsedRend : 0

  // Filtered insumos and sub-recipes in search modal
  const filteredInsumosModal = insumos.filter(ins =>
    (ins.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
  )

  const filteredSubRecetasModal = subRecetas.filter(sub =>
    sub.id !== editingId && (sub.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Handlers
  function resetForm() {
    setNombre('')
    setRendimiento('1')
    setUnidad('kg')
    setArea('Cocina')
    setProcedimiento('')
    setItems([])
  }

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    resetForm()
    setShowForm(true)
  }

  function handleEdit(sub) {
    const targetSub = (sub && sub.id) ? sub : subRecetas.find(s => s.id === editingId)
    if (targetSub) {
      setEditingId(targetSub.id)
      setNombre(targetSub.nombre || '')
      setRendimiento(targetSub.rend || '1')
      setUnidad(targetSub.unidad || 'kg')
      setArea(targetSub.area || 'Cocina')
      setProcedimiento(targetSub.procedimiento || '')
      setItems(Array.isArray(targetSub.items) ? targetSub.items : [])
      setShowForm(true)
    }
    setViewOnly(false)
  }

  function handleView(sub) {
    handleEdit(sub)
    setViewOnly(true)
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

  function handleAddItem(id, tipo = 'insumo') {
    const isSub = tipo === 'subreceta'
    const exists = items.some(item => getItemId(item) === id && isItemSubReceta(item) === isSub)
    if (exists) {
      showMessage('Este elemento ya fue añadido.')
      return
    }
    const newItem = isSub ? { subRecetaId: id, cantidad: 1, tipo: 'subreceta' } : { insumoId: id, cantidad: 1, tipo: 'insumo' }
    setItems(prev => [...prev, newItem])
  }

  function handleRemoveItem(targetId) {
    setItems(prev => prev.filter(item => getItemId(item) !== targetId))
  }

  function handleQtyChange(targetId, qtyVal) {
    setItems(prev => prev.map(item =>
      getItemId(item) === targetId ? { ...item, cantidad: qtyVal } : item
    ))
  }

  function handleSubmit(e) {
    if (e && e.preventDefault) e.preventDefault()

    const cleanNombre = (nombre || '').trim()
    if (!cleanNombre) {
      showMessage('Complete el nombre de la sub-receta.')
      return
    }
    if (!items || items.length === 0) {
      showMessage('Debe agregar al menos un insumo a la mezcla.')
      return
    }
    if (parsedRend <= 0) {
      showMessage('El rendimiento debe ser mayor a cero.')
      return
    }

    const cleanItems = items.map(it => {
      const isSub = it.tipo === 'subreceta' || Boolean(it.subRecetaId)
      const targetId = getItemId(it) || ''
      const cleanIt = {
        tipo: isSub ? 'subreceta' : 'insumo',
        id: targetId,
        cantidad: safeParseFloat(it.cantidad)
      }
      if (isSub) {
        cleanIt.subRecetaId = targetId
      } else {
        cleanIt.insumoId = targetId
      }
      return cleanIt
    })

    const safeCostoTotal = safeParseFloat(costoTotal)
    const safeCostoUnitario = safeParseFloat(costoUnitario)
    const safeCostoTotalProm = safeParseFloat(costoTotalPromedio)
    const safeCostoUnitarioProm = safeParseFloat(costoUnitarioPromedio)

    const data = {
      nombre: cleanNombre,
      rend: parsedRend > 0 ? parsedRend : 1,
      unidad: unidad || 'pz',
      area: area || 'Cocina',
      procedimiento: procedimiento || '',
      items: cleanItems,
      costoTotal: safeCostoTotal,
      costoUnitario: safeCostoUnitario,
      costoTotalPromedio: safeCostoTotalProm,
      costoUnitarioPromedio: safeCostoUnitarioProm,
      completado: true
    }

    try {
      if (editingId) {
        updateSubReceta(editingId, data)
      } else {
        addSubReceta(data)
      }
      setShowForm(false)
      setEditingId(null)
    } catch (err) {
      console.error("Error al guardar sub-receta:", err)
      showMessage("Error al guardar la mezcla. Intente nuevamente.")
    }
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
        ${canViewCosts ? `<td style="padding:10px; border-bottom:1px solid #ddd; text-align:right;">$${formatCurrency(insCosto)}</td>` : ''}
        ${canViewCosts ? `<td style="padding:10px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold;">$${formatCurrency(subtotal)}</td>` : ''}
      </tr>`
    }).join('')

    printContainer.innerHTML = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; padding: 15px;">
        <h1 style="font-size: 20px; font-weight: bold; text-transform: uppercase; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 5px;">Receta de Mezcla (Sub-Receta)</h1>
        <h2 style="font-size: 24px; font-weight: bold; color: #d97706; margin-bottom: 20px;">${nombre}</h2>
        
        <table style="width: 100%; margin-bottom: 30px; font-size: 13px; border-collapse: collapse;">
          <tr>
            <td style="width: ${canViewCosts ? '50%' : '100%'}; vertical-align: top; padding-right: 15px;">
              <div style="border: 1px solid #ccc; padding: 15px; height: 100%;">
                <p><strong>Rendimiento:</strong> ${rendimiento} ${unidad}</p>
                <p><strong>Área productiva:</strong> ${area}</p>
              </div>
            </td>
            ${canViewCosts ? `
            <td style="width: 50%; vertical-align: top; padding-left: 15px;">
              <div style="border: 1px solid #ccc; padding: 15px; height: 100%; text-align: center; background: #fffbeb;">
                <p style="margin: 0; font-size: 11px; text-transform: uppercase; color: #b45309; font-weight: bold;">Costo Unitario Mezcla</p>
                <p style="margin: 5px 0 0 0; font-size: 28px; font-weight: 900; color: #b45309;">$${formatCurrency(costoUnitario)}</p>
              </div>
            </td>
            ` : ''}
          </tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 13px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: left; font-weight: bold; text-transform: uppercase;">Insumo</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: center; font-weight: bold; text-transform: uppercase; width: 15%;">Cantidad</th>
              ${canViewCosts ? `<th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Costo Unit.</th>` : ''}
              ${canViewCosts ? `<th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Subtotal</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          ${canViewCosts ? `
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 14px; border-top: 2px solid #000;">COSTO TOTAL MEZCLA:</td>
              <td style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 16px; border-top: 2px solid #000; color: #b45309;">$${formatCurrency(costoTotal)}</td>
            </tr>
          </tfoot>
          ` : ''}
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

  const actionButtons = (
    <>
      <button
        onClick={() => {
          if (!canViewCosts) setPrintCostMode(false)
          setShowPrintRecetarioModal(true)
        }}
        className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold px-4 py-2.5 rounded-xl transition-all shadow-md shadow-amber-100 flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
        title="Imprimir Recetario Completo de Sub-Recetas"
      >
        <Printer className="w-4 h-4" /> IMPRIMIR RECETARIO
      </button>
      {canViewCosts && (
        <button
          onClick={handleNew}
          className="bg-amber-500 text-white font-bold px-5 py-2.5 rounded-xl hover:bg-amber-600 transition-all shadow-lg flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
        >
          <span>+</span> NUEVA SUB-RECETA
        </button>
      )}
    </>
  )

  return (
    <div className="space-y-6">
      {actionsPortalTarget
        ? createPortal(actionButtons, actionsPortalTarget)
        : <div className="flex justify-end gap-3 flex-wrap">{actionButtons}</div>
      }

      {/* Form Panel */}
      {showForm && (
        <div className="animate-in">
          <form onSubmit={handleSubmit} className="glass-card rounded-3xl overflow-hidden border-t-4 border-amber-500 shadow-xl">
            <div className="p-6 sm:p-8 border-b border-slate-100 bg-amber-50/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div className="flex-1 w-full space-y-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shadow-xs">
                      <ChefHat className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-xl text-slate-800 tracking-tight">
                        {editingId ? (viewOnly ? 'Ficha Técnica de Mezcla' : 'Editar Mezcla') : 'Nueva Mezcla'}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        {viewOnly ? 'Consulta y parámetros de sub-receta' : 'Configura rendimiento, insumos y procedimiento'}
                      </p>
                    </div>
                  </div>

                  {viewOnly && (
                    <div className="flex items-center gap-2 bg-white/80 p-1.5 rounded-2xl border border-amber-200/80 shadow-xs">
                      {canViewCosts && (
                        <button
                          type="button"
                          onClick={() => {
                            const currentSub = subRecetas.find(s => s.id === editingId)
                            if (currentSub) setPriceChartModal({ open: true, subReceta: currentSub })
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="Ver Gráfica de Variación de Costo"
                        >
                          <BarChart2 className="w-3.5 h-3.5 text-emerald-600" /> Historial
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handlePrintSub}
                        className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                        title="Imprimir Ficha de Mezcla"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-300" /> Imprimir Receta
                      </button>

                      {canViewCosts && (
                        <button
                          type="button"
                          onClick={handleEdit}
                          className="px-3.5 py-1.5 rounded-xl bg-white text-amber-700 hover:bg-amber-50 border border-amber-200/80 text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                          title="Habilitar Modo Edición"
                        >
                          <Pencil className="w-3.5 h-3.5 text-amber-600" /> Editar
                        </button>
                      )}
                    </div>
                  )}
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
                      step="any"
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

              {canViewCosts && (
                <div className="bg-white border border-amber-200 p-6 rounded-2xl text-center min-w-[200px] shadow-sm">
                  <p className="text-[10px] text-amber-600 font-bold uppercase mb-1 tracking-widest">
                    Costo Unitario
                  </p>
                  <p className="text-3xl font-black text-amber-600">
                    ${formatCurrency(costoUnitario)}
                  </p>
                </div>
              )}
            </div>

            {/* Ingredients builder */}
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left min-w-[600px]">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-8 py-4">Ingrediente / Mezcla</th>
                    <th className="px-8 py-4 text-center">Cantidad</th>
                    {canViewCosts && <th className="px-8 py-4 text-right">Costo Unit.</th>}
                    {canViewCosts && <th className="px-8 py-4 text-right">Subtotal</th>}
                    {!viewOnly && <th className="px-8 py-4 text-right">Acción</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={viewOnly ? (canViewCosts ? 4 : 2) : (canViewCosts ? 5 : 3)} className="px-8 py-10 text-center text-slate-400 italic">
                        No hay ingredientes agregados. Utilice "+ Seleccionar Insumo o Sub-Receta" abajo.
                      </td>
                    </tr>
                  ) : (
                    items.map(item => {
                      const itemId = getItemId(item)
                      const isSub = isItemSubReceta(item)
                      const ins = !isSub ? findSubInsumo(item) : null
                      const sub = isSub ? findSubSubReceta(item) : null

                      const name = isSub ? (sub ? sub.nombre : (item.nombre || 'Sub-Receta Eliminada')) : (ins ? ins.nombre : (item.nombre || 'Insumo Eliminado'))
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
                                  step="any"
                                  value={item.cantidad}
                                  onChange={e => handleQtyChange(itemId, e.target.value)}
                                  className="w-20 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg text-center outline-none focus:border-amber-400 font-bold"
                                  min="0"
                                  required
                                />
                                <span className="text-slate-400 font-semibold text-xs uppercase">{unit}</span>
                              </div>
                            )}
                          </td>
                          {canViewCosts && (
                            <td className="px-8 py-4 text-slate-500 font-medium text-right">
                              ${formatCurrency(costo)}
                            </td>
                          )}
                          {canViewCosts && (
                            <td className="px-8 py-4 font-bold text-slate-800 text-right">
                              ${formatCurrency(subtotal)}
                            </td>
                          )}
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
                    type="submit"
                    className="flex-1 md:flex-none bg-slate-900 text-white px-8 py-3 rounded-xl text-xs font-bold hover:bg-slate-800 transition-all shadow-lg cursor-pointer"
                  >
                    GUARDAR
                  </button>
                )}
              </div>
            </div>
          </form>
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
                {canViewCosts && <th className="px-6 py-4 border-b text-right">Costo Total</th>}
                {canViewCosts && <th className="px-6 py-4 border-b text-right">Costo Unit. (Ref)</th>}
                <th className="px-6 py-4 border-b text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredSubRecetas.length === 0 ? (
                <tr>
                  <td colSpan={canViewCosts ? 6 : 4} className="px-6 py-8 text-center text-slate-400 italic">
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
                    {canViewCosts && <td className="px-6 py-4 text-right font-medium text-slate-600">${formatCurrency(sub.costoTotal)}</td>}
                    {canViewCosts && (
                      <td className="px-6 py-4 text-right font-black text-amber-600">
                        ${formatCurrency(sub.costoUnitario)} <span className="text-[9px] text-slate-400 font-normal uppercase">/ {sub.unidad || 'gr'}</span>
                      </td>
                    )}
                    <td className="px-4 py-3 text-center no-print align-middle">
                      <div className="flex flex-col items-center gap-1 w-[120px] mx-auto">
                        {canViewCosts && (
                          <button
                            onClick={() => setPriceChartModal({ open: true, subReceta: sub })}
                            className="w-full h-7 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                            title="Ver Historial de Costos"
                          >
                            <BarChart2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Historial
                          </button>
                        )}
                        <div className="w-full h-7 grid grid-cols-3 gap-0.5 bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/80">
                          <button
                            onClick={() => handleView(sub)}
                            className="h-full w-full flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg transition-all cursor-pointer"
                            title="Visualizar Ficha Técnica"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleCopy(sub)}
                            className="h-full w-full flex items-center justify-center text-slate-500 hover:text-emerald-600 hover:bg-white rounded-lg transition-all cursor-pointer"
                            title="Copiar / Duplicar"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => confirmDeleteSub(sub)}
                            className="h-full w-full flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg transition-all cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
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
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[120] flex items-center justify-center animate-in no-print p-4">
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

      {/* Modal Modalidad Impresión de Recetario de Sub-Recetas */}
      {showPrintRecetarioModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200 no-print">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-lg">Imprimir Recetario de Sub-Recetas</h3>
                  <p className="text-xs text-slate-500 font-medium">Configura los parámetros para ({subRecetas.length} sub-recetas)</p>
                </div>
              </div>
              <button
                onClick={() => setShowPrintRecetarioModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              {/* Option 1: Información de Costos */}
              {canViewCosts && (
                <div>
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                    1. Información Monetaria y Costos
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPrintCostMode(true)}
                      className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                        printCostMode
                          ? 'border-amber-500 bg-amber-50/60 text-amber-900 shadow-xs'
                          : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-amber-600" /> Con Costos
                        </span>
                        {printCostMode && <span className="w-2.5 h-2.5 bg-amber-500 rounded-full"></span>}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-tight">Rendimientos, costos totales de batch e insumos con montos.</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintCostMode(false)}
                      className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                        !printCostMode
                          ? 'border-blue-500 bg-blue-50/60 text-blue-900 shadow-xs'
                          : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                          <ChefHat className="w-4 h-4 text-blue-600" /> Sin Costos
                        </span>
                        {!printCostMode && <span className="w-2.5 h-2.5 bg-blue-500 rounded-full"></span>}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-tight">Ficha de producción: Solo cantidades, unidades y procedimientos.</p>
                    </button>
                  </div>
                </div>
              )}

              {/* Option 2: Distribución de Páginas */}
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  2. Formato y Distribución de Páginas
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPrintOnePerPage(false)}
                    className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                      !printOnePerPage
                        ? 'border-amber-500 bg-amber-50/60 text-amber-900 shadow-xs'
                        : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-amber-600" /> Ahorro Papel
                      </span>
                      {!printOnePerPage && <span className="w-2.5 h-2.5 bg-amber-500 rounded-full"></span>}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-tight">Continuo: acomoda varias mezclas de forma fluida.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintOnePerPage(true)}
                    className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                      printOnePerPage
                        ? 'border-purple-500 bg-purple-50/60 text-purple-900 shadow-xs'
                        : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-purple-600" /> 1 por Página
                      </span>
                      {printOnePerPage && <span className="w-2.5 h-2.5 bg-purple-500 rounded-full"></span>}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-tight">Fuerza salto de página por cada sub-receta individual.</p>
                  </button>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPrintRecetarioModal(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPrintRecetarioModal(false)
                  printRecetarioSubRecetas(subRecetas, insumos, printCostMode, printOnePerPage, perfilNegocio)
                }}
                className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md shadow-amber-100 transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
              >
                <Printer className="w-4 h-4" /> Generar e Imprimir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
