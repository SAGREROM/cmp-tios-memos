import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import { canUserViewCosts } from '../../utils/permissions'
import DeleteModal from '../common/DeleteModal'
import {
  Printer, FileSpreadsheet, Trash2, Plus, AlertCircle, Eye,
  User, CheckCircle2, XCircle, AlertTriangle, Clock, Layers, Edit3, Check
} from 'lucide-react'

const generateTempId = () => Date.now() + Math.random().toString(36).substr(2, 9)

export default function ProduccionesSection() {
  const {
    subRecetas,
    producciones,
    addProduccion,
    updateProduccion,
    deleteItem,
    showMessage,
    fetchProducciones,
    insumos,
    empleados = [],
    usuarioLogueado,
    canViewCosts: appCanViewCosts
  } = useApp()

  const canViewCosts = appCanViewCosts ?? canUserViewCosts(usuarioLogueado)

  useEffect(() => {
    fetchProducciones()
  }, [fetchProducciones])

  // Active user default for "preparadoPor"
  const activeUserName = usuarioLogueado?.nombre || usuarioLogueado?.name || (empleados.length > 0 ? (empleados[0].nombre || empleados[0].name) : '')

  // Form states
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [preparadoPor, setPreparadoPor] = useState(activeUserName)
  const [subRecetaId, setSubRecetaId] = useState('')
  const [recipeSearch, setRecipeSearch] = useState('')
  const [showRecipeDropdown, setShowRecipeDropdown] = useState(false)
  const [cantidad, setCantidad] = useState('')
  const [notas, setNotas] = useState('')
  const [tempBatchList, setTempBatchList] = useState([])

  // Keep preparadoPor synced if user context loads later
  useEffect(() => {
    if (!preparadoPor && activeUserName) {
      setPreparadoPor(activeUserName)
    }
  }, [activeUserName, preparadoPor])

  // Modals state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })
  const [showViewingModal, setShowViewingModal] = useState(false)
  const [viewingProd, setViewingProd] = useState(null)

  // Status Confirmation Modal state (per-item status details)
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    prod: null,
    itemsData: [] // Array of { subRecetaId, subRecetaNombre, unidad, cantidadPlanificada, cantidadReal, preparadoPor, estado, motivo }
  })

  const selectedSub = subRecetas.find(s => s.id === subRecetaId)
  const parsedCantidad = parseFloat(cantidad) || 0

  const activeProducciones = useMemo(() => {
    return (producciones || []).filter(p => !p.eliminado && !p.eliminada && p.estado !== 'eliminado')
  }, [producciones])

  const filteredSubRecetas = useMemo(() => {
    return subRecetas.filter(sub =>
      (sub.nombre || '').toLowerCase().includes(recipeSearch.toLowerCase())
    )
  }, [subRecetas, recipeSearch])

  // Helper to calculate status color code automatically based on typed quantity
  const getAutoStatus = (valReal, valPlan) => {
    const numReal = parseFloat(valReal)
    const numPlan = parseFloat(valPlan) || 0
    if (isNaN(numReal) || numReal <= 0) return 'No Realizada'
    if (Math.abs(numReal - numPlan) < 0.0001) return 'Completada'
    if (numReal < numPlan) return 'Incompleta'
    return 'Excedente'
  }

  function handleAddTempItem(e) {
    e.preventDefault()
    if (!subRecetaId) {
      showMessage('Selecciona una sub-receta de la lista.')
      return
    }
    if (parsedCantidad <= 0) {
      showMessage('La cantidad producida debe ser mayor a cero.')
      return
    }

    const newItem = {
      idTemp: generateTempId(),
      fecha,
      preparadoPor: preparadoPor.trim() || activeUserName || 'Usuario Activo',
      subRecetaId,
      subRecetaNombre: selectedSub.nombre,
      cantidad: cantidad, // Raw string value for input editing
      unidad: selectedSub.unidad || 'L',
      costoUnitario: selectedSub.costoUnitario || 0,
      notas
    }

    setTempBatchList(prev => [...prev, newItem])
    
    // Reset form fields but keep active user as default for next addition
    setSubRecetaId('')
    setRecipeSearch('')
    setCantidad('')
    setNotas('')
    setPreparadoPor(activeUserName)
    showMessage(`Lote de "${selectedSub.nombre}" asignado a ${newItem.preparadoPor} y agregado a la lista.`)
  }

  function handleRemoveTempItem(idTemp) {
    setTempBatchList(prev => prev.filter(x => x.idTemp !== idTemp))
  }

  function handleUpdateTempQty(idTemp, newQtyVal) {
    setTempBatchList(prev => prev.map(item =>
      item.idTemp === idTemp
        ? { ...item, cantidad: newQtyVal }
        : item
    ))
  }

  function handleUpdateTempPrep(idTemp, newPrepVal) {
    setTempBatchList(prev => prev.map(item =>
      item.idTemp === idTemp
        ? { ...item, preparadoPor: newPrepVal }
        : item
    ))
  }

  const handleRegisterAll = async () => {
    if (tempBatchList.length === 0) return

    const items = tempBatchList.map(item => {
      const parsedQty = parseFloat(item.cantidad) || 0
      return {
        subRecetaId: item.subRecetaId,
        subRecetaNombre: item.subRecetaNombre,
        cantidad: parsedQty,
        cantidadReal: parsedQty,
        preparadoPor: item.preparadoPor || activeUserName || 'Usuario Activo', // Preserve distinct preparador for this sub-recipe
        estado: 'Pendiente',
        unidad: item.unidad,
        costoUnitario: item.costoUnitario,
        totalCosto: (item.costoUnitario || 0) * parsedQty,
        notas: item.notas,
        motivo: ''
      }
    }).filter(item => item.cantidad > 0)

    if (items.length === 0) {
      showMessage('Ingrese una cantidad válida para registrar las producciones.')
      return
    }

    // Get list of distinct preparadores for sheet level summary display
    const prepList = Array.from(new Set(items.map(i => i.preparadoPor).filter(Boolean)))

    const data = {
      fecha: tempBatchList[0].fecha,
      preparadoPor: prepList.join(', ') || activeUserName || 'Usuario Activo',
      estado: 'Pendiente',
      confirmada: false,
      items,
      creadoEn: new Date().toISOString()
    }

    await addProduccion(data)
    setTempBatchList([])
    showMessage('Hoja de producción registrada con preparadores individuales por sub-receta. Confirma resultados en el historial.')
  }

  function handleDeleteConfirm() {
    deleteItem('produccion', deleteModal.id)
    setDeleteModal({ open: false, id: null })
  }

  // Open Status Confirmation Modal for itemized editing
  const openStatusModal = (prod) => {
    const items = prod.items || [{
      subRecetaId: prod.subRecetaId,
      subRecetaNombre: prod.subRecetaNombre,
      cantidad: prod.cantidad || 0,
      cantidadReal: prod.cantidadReal,
      preparadoPor: prod.preparadoPor,
      estado: prod.estado,
      unidad: prod.unidad || 'L',
      costoUnitario: prod.costoUnitario || 0,
      notas: prod.notas,
      motivo: prod.motivo
    }]

    const itemsData = items.map(item => {
      const cantPlan = item.cantidad || 0
      const cantReal = item.cantidadReal !== undefined && item.cantidadReal !== null ? item.cantidadReal : cantPlan
      const initialStatus = item.estado || (prod.estado && prod.estado !== 'Pendiente' ? prod.estado : getAutoStatus(cantReal, cantPlan))
      const prepUser = item.preparadoPor || prod.preparadoPor || activeUserName || 'Usuario'

      return {
        subRecetaId: item.subRecetaId,
        subRecetaNombre: item.subRecetaNombre,
        unidad: item.unidad || 'L',
        cantidadPlanificada: cantPlan,
        cantidadReal: cantReal,
        preparadoPor: prepUser,
        estado: initialStatus,
        motivo: item.motivo || prod.motivo || ''
      }
    })

    setConfirmModal({
      open: true,
      prod,
      itemsData
    })
  }

  // Handle Save Status per Item
  const handleSaveStatus = async () => {
    if (!confirmModal.prod) return

    const { prod, itemsData } = confirmModal

    const updatedItems = (prod.items || [{
      subRecetaId: prod.subRecetaId,
      subRecetaNombre: prod.subRecetaNombre,
      cantidad: prod.cantidad || 0,
      unidad: prod.unidad || 'L',
      costoUnitario: prod.costoUnitario || 0
    }]).map((item, idx) => {
      const confirmItem = itemsData[idx] || {}
      let finalQtyReal = parseFloat(confirmItem.cantidadReal)

      if (isNaN(finalQtyReal)) {
        finalQtyReal = item.cantidad || 0
      }

      const itemStatus = confirmItem.estado || getAutoStatus(finalQtyReal, item.cantidad || 0)

      if (itemStatus === 'Completada') {
        finalQtyReal = item.cantidad || 0
      } else if (itemStatus === 'No Realizada') {
        finalQtyReal = 0
      }

      return {
        ...item,
        preparadoPor: confirmItem.preparadoPor || item.preparadoPor || prod.preparadoPor || activeUserName,
        estado: itemStatus,
        cantidadReal: finalQtyReal,
        motivo: confirmItem.motivo || ''
      }
    })

    const allCompleted = updatedItems.every(i => i.estado === 'Completada')
    const allCanceled = updatedItems.every(i => i.estado === 'No Realizada')
    const hasPending = updatedItems.some(i => i.estado === 'Pendiente')
    
    let overallEstado = 'Completada'
    if (allCanceled) overallEstado = 'No Realizada'
    else if (hasPending) overallEstado = 'Pendiente'
    else if (!allCompleted) overallEstado = 'Con Variaciones'

    const isConfirmed = overallEstado !== 'No Realizada' && overallEstado !== 'Pendiente'
    const prepList = Array.from(new Set(updatedItems.map(i => i.preparadoPor).filter(Boolean)))

    const updatedData = {
      ...prod,
      preparadoPor: prepList.join(', ') || prod.preparadoPor || activeUserName,
      estado: overallEstado,
      confirmada: isConfirmed,
      fechaConfirmacion: new Date().toISOString(),
      items: updatedItems
    }

    await updateProduccion(prod.id, updatedData)
    setConfirmModal({ open: false, prod: null, itemsData: [] })
    showMessage('Resultados de producción e inventarios en almacén actualizados por sub-receta.')
  }

  // Render Status Badge helper
  const renderStatusBadge = (estado = 'Pendiente') => {
    switch (estado) {
      case 'Completada':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Completada (100%)
          </span>
        )
      case 'No Realizada':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-red-100 text-red-800 border border-red-300 shrink-0">
            <XCircle className="w-3 h-3 text-red-600" /> No Realizada
          </span>
        )
      case 'Incompleta':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
            <AlertTriangle className="w-3 h-3 text-amber-600" /> Incompleta
          </span>
        )
      case 'Excedente':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-purple-100 text-purple-900 border border-purple-300 shrink-0">
            <Plus className="w-3 h-3 text-purple-600" /> Excedente / De Más
          </span>
        )
      case 'Con Variaciones':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-100 text-blue-900 border border-blue-300 shrink-0">
            <AlertCircle className="w-3 h-3 text-blue-600" /> Con Variaciones
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-slate-100 text-slate-700 border border-slate-300 shrink-0">
            <Clock className="w-3 h-3 text-amber-500" /> Pendiente
          </span>
        )
    }
  }

  return (
    <div className="space-y-6 animate-in pb-10">
      {/* ── TOP SECTION: FORM (LEFT) & PENDING BATCHES LIST (RIGHT) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form panel */}
        <div className="lg:col-span-5">
          <div className="glass-card p-6 rounded-3xl border-t-4 border-blue-600 bg-white shadow-lg space-y-5">
            <h3 className="font-black text-slate-800 text-base">Registrar Nuevo Batch</h3>
            
            <form onSubmit={handleAddTempItem} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fecha de Preparación</label>
                <input
                  type="date"
                  value={fecha}
                  onChange={e => setFecha(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm font-semibold text-slate-700"
                  required
                />
              </div>

              {/* Persona que Prepara (User Selector) */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Persona que Prepara esta Sub-receta</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={preparadoPor}
                    onChange={e => setPreparadoPor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm font-semibold text-slate-700"
                    required
                  >
                    <option value="">-- Seleccionar Usuario / Cocinero --</option>
                    {usuarioLogueado && (
                      <option value={usuarioLogueado.nombre || usuarioLogueado.name}>
                        {usuarioLogueado.nombre || usuarioLogueado.name} (Usuario Activo)
                      </option>
                    )}
                    {empleados.map(emp => {
                      const empName = emp.nombre || emp.name
                      if (usuarioLogueado && empName === (usuarioLogueado.nombre || usuarioLogueado.name)) return null
                      return (
                        <option key={emp.id || empName} value={empName}>
                          {empName} {emp.rol ? `(${emp.rol})` : ''}
                        </option>
                      )
                    })}
                  </select>
                </div>
              </div>

              {/* Sub-receta selector */}
              <div className="relative">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Sub-receta a Preparar</label>
                <input
                  type="text"
                  value={recipeSearch}
                  onChange={e => {
                    setRecipeSearch(e.target.value)
                    setSubRecetaId('')
                    setShowRecipeDropdown(true)
                  }}
                  onFocus={() => setShowRecipeDropdown(true)}
                  onBlur={() => setTimeout(() => setShowRecipeDropdown(false), 200)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm font-semibold text-slate-700"
                  placeholder="Buscar sub-receta..."
                  required
                />
                {showRecipeDropdown && (
                  <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                    {filteredSubRecetas.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-500 italic">No se encontraron sub-recetas</div>
                    ) : (
                      filteredSubRecetas.map(sub => (
                        <div
                          key={sub.id}
                          onMouseDown={() => {
                            setSubRecetaId(sub.id)
                            setRecipeSearch(sub.nombre || '')
                            setShowRecipeDropdown(false)
                          }}
                          className="px-4 py-2 hover:bg-blue-50 cursor-pointer text-slate-700 border-b border-slate-50 font-semibold flex justify-between text-xs"
                        >
                          <span>{sub.nombre}</span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase">{sub.unidad || 'L'}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Cantidad Producida (Planificada)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="0.00"
                    value={cantidad}
                    onChange={e => setCantidad(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm font-bold text-slate-800"
                    required
                  />
                  {selectedSub && (
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs uppercase">
                      {selectedSub.unidad || 'L'}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Notas / Bitácora</label>
                <textarea
                  placeholder="Ej. Lote de la mañana, temperatura controlada..."
                  value={notas}
                  onChange={e => setNotas(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm h-20 resize-none"
                />
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex gap-2 text-[10px] text-blue-700 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 text-blue-500" />
                <span>La hoja se registrará inicialmente como <strong>Pendiente</strong>. Los insumos y sub-recetas se afectarán en almacén cuando confirmes el resultado en el historial.</span>
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-md shadow-blue-100 flex items-center justify-center gap-2 cursor-pointer text-sm uppercase tracking-wide"
              >
                <Plus className="w-5 h-5" /> Agregar a la Lista
              </button>
            </form>
          </div>
        </div>

        {/* Pending batches preview list panel */}
        <div className="lg:col-span-7">
          <div className="glass-card p-6 rounded-3xl shadow-sm border border-slate-100 bg-white space-y-4 min-h-[420px] flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h4 className="font-bold text-xs text-slate-400 uppercase tracking-widest">Lotes por Registrar (Cola de Producción)</h4>
                {tempBatchList.length > 0 && (
                  <button
                    onClick={handleRegisterAll}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] px-3.5 py-2 rounded-lg shadow-sm transition-all cursor-pointer uppercase tracking-wider flex items-center gap-1 animate-in fade-in"
                  >
                    Registrar {tempBatchList.length} Lotes
                  </button>
                )}
              </div>
              
              {tempBatchList.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-16 text-center">No hay producciones agregadas a la lista.</p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto pr-1">
                  {tempBatchList.map((item, idx) => (
                    <div key={item.idTemp || idx} className="flex justify-between items-center py-3">
                      <div className="space-y-1">
                        <p className="font-bold text-slate-800 text-sm">{item.subRecetaNombre}</p>
                        <div className="flex flex-wrap gap-2 text-[9px] font-extrabold uppercase items-center">
                          <span className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded">
                            {formatDateES(item.fecha)}
                          </span>
                          
                          {/* Editable Preparador selector directly in the Queue row */}
                          <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg text-emerald-800">
                            <User className="w-3 h-3 text-emerald-600 shrink-0" />
                            <select
                              value={item.preparadoPor}
                              onChange={e => handleUpdateTempPrep(item.idTemp, e.target.value)}
                              className="bg-transparent text-emerald-950 font-black text-[10px] outline-none cursor-pointer"
                            >
                              {usuarioLogueado && (
                                <option value={usuarioLogueado.nombre || usuarioLogueado.name}>
                                  {usuarioLogueado.nombre || usuarioLogueado.name}
                                </option>
                              )}
                              {empleados.map(emp => {
                                const empName = emp.nombre || emp.name
                                if (usuarioLogueado && empName === (usuarioLogueado.nombre || usuarioLogueado.name)) return null
                                return (
                                  <option key={emp.id || empName} value={empName}>
                                    {empName}
                                  </option>
                                )
                              })}
                            </select>
                          </div>

                          {item.notas && (
                            <span className="bg-slate-50 text-slate-500 px-1.5 py-0.5 rounded normal-case font-semibold italic text-[10px]">
                              {item.notas}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl pr-3 max-w-[120px]">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.cantidad}
                            onChange={e => handleUpdateTempQty(item.idTemp, e.target.value)}
                            className="w-full bg-transparent border-none px-3 py-1.5 outline-none text-xs font-bold text-slate-700 focus:ring-0 text-right focus:outline-none"
                          />
                          <span className="text-slate-400 font-bold text-[9px] uppercase tracking-wider select-none">
                            {item.unidad}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveTempItem(item.idTemp)}
                          className="text-slate-300 hover:text-red-500 p-1 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── BOTTOM SECTION: SLEEK & COMPACT HISTORY TABLE ── */}
      <div id="produccion-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-md bg-white border border-slate-100">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h3 className="font-black text-sm text-slate-700 uppercase tracking-widest">Historial de Hojas de Producción</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Especifica y confirma el resultado individual de cada sub-receta para actualizar el almacén.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => printDataTable('produccion-table-panel', 'Historial de Producción')}
              className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
              title="Imprimir tabla"
            >
              <Printer className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={() => exportTableToExcel('produccion-table-panel', 'Producciones')}
              className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all cursor-pointer"
              title="Exportar a Excel"
            >
              <FileSpreadsheet className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto db-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Fecha / Preparadores</th>
                <th className="px-5 py-3">Detalle de Producciones por Sub-receta (con Preparador)</th>
                <th className="px-5 py-3 text-center">Estado General</th>
                {canViewCosts && <th className="px-5 py-3 text-right">Costo Estimado</th>}
                <th className="px-5 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {activeProducciones.length === 0 ? (
                <tr>
                  <td colSpan={canViewCosts ? 5 : 4} className="px-6 py-12 text-center text-slate-400 italic">
                    No hay hojas de producción registradas en este periodo.
                  </td>
                </tr>
              ) : (
                activeProducciones.map(prod => {
                  const items = prod.items || [{
                    subRecetaId: prod.subRecetaId,
                    subRecetaNombre: prod.subRecetaNombre,
                    cantidad: prod.cantidad || 0,
                    cantidadReal: prod.cantidadReal,
                    preparadoPor: prod.preparadoPor,
                    estado: prod.estado,
                    unidad: prod.unidad || 'L',
                    costoUnitario: prod.costoUnitario || 0,
                    totalCosto: (prod.costoUnitario || 0) * (prod.cantidad || 0),
                    notas: prod.notas,
                    motivo: prod.motivo
                  }]
                  
                  const totalCostoEstimado = items.reduce((sum, item) => sum + (item.totalCosto || 0), 0)
                  
                  // Extract all distinct preparadores involved in this production sheet
                  const prepList = Array.from(new Set(items.map(i => i.preparadoPor || prod.preparadoPor).filter(Boolean)))
                  const displayPrepStr = prepList.length > 0 ? prepList.join(', ') : (prod.preparadoPor || 'No especificado')

                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Fecha / Preparadores */}
                      <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                        <div className="space-y-1">
                          <p className="font-extrabold text-slate-700 text-xs">{formatDateES(prod.fecha)}</p>
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 max-w-[160px] truncate" title={displayPrepStr}>
                            <User className="w-3 h-3 text-emerald-600 shrink-0" /> <span className="truncate">{displayPrepStr}</span>
                          </div>
                        </div>
                      </td>

                      {/* Sub-recipes compact inline rows with explicit Preparador per sub-recipe */}
                      <td className="px-5 py-3.5 align-middle">
                        <div className="space-y-2 divide-y divide-slate-100">
                          {items.map((item, idx) => {
                            const cantPlan = parseFloat(item.cantidad || 0)
                            const cantReal = item.cantidadReal !== undefined && item.cantidadReal !== null ? parseFloat(item.cantidadReal) : cantPlan
                            const itemStatus = item.estado || prod.estado || 'Pendiente'
                            const itemPrep = item.preparadoPor || prod.preparadoPor || 'Usuario'

                            return (
                              <div key={idx} className={`${idx > 0 ? 'pt-2' : ''} flex flex-wrap items-center gap-x-3 gap-y-1.5`}>
                                <div className="flex items-center gap-1.5 min-w-[160px]">
                                  <span className="font-extrabold text-slate-800 text-xs">{item.subRecetaNombre}</span>
                                  <span className="inline-flex items-center gap-1 text-[9px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100" title={`Preparado por: ${itemPrep}`}>
                                    <User className="w-2.5 h-2.5 text-emerald-600" /> {itemPrep}
                                  </span>
                                </div>
                                
                                <div className="flex items-center gap-1">
                                  <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-bold text-[10px] uppercase border border-blue-100">
                                    Plan: {cantPlan.toFixed(2)} {item.unidad}
                                  </span>
                                  {itemStatus !== 'Pendiente' && itemStatus !== 'Completada' && itemStatus !== 'No Realizada' && (
                                    <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded font-bold text-[10px] uppercase border border-amber-200">
                                      Real: {cantReal.toFixed(2)} {item.unidad}
                                    </span>
                                  )}
                                </div>

                                {renderStatusBadge(itemStatus)}

                                {item.motivo && (
                                  <span className="text-[10px] text-amber-800 italic bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-medium">
                                    Motivo: {item.motivo}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </td>

                      {/* Estado General & Confirm Button */}
                      <td className="px-5 py-3.5 text-center align-middle whitespace-nowrap">
                        <div className="flex flex-col items-center gap-1">
                          {renderStatusBadge(prod.estado)}
                          <button
                            onClick={() => openStatusModal(prod)}
                            className="text-[10px] font-extrabold text-blue-600 hover:text-blue-800 transition-all cursor-pointer inline-flex items-center gap-1 mt-0.5 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200"
                            title="Editar resultado e individualizar preparadores por sub-receta"
                          >
                            <Edit3 className="w-3 h-3" />
                            {prod.estado && prod.estado !== 'Pendiente' ? 'Editar Resultados' : 'Confirmar Producción'}
                          </button>
                        </div>
                      </td>

                      {/* Costo Estimado */}
                      {canViewCosts && (
                        <td className="px-5 py-3.5 text-right font-extrabold text-slate-800 align-middle whitespace-nowrap text-xs">
                          ${formatCurrency(totalCostoEstimado)}
                        </td>
                      )}

                      {/* Acciones */}
                      <td className="px-5 py-3.5 text-right align-middle whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              setViewingProd(prod)
                              setShowViewingModal(true)
                            }}
                            className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50 transition-all cursor-pointer inline-flex items-center"
                            title="Visualizar Receta e Ingredientes (Modal Grande)"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteModal({ open: true, id: prod.id })}
                            className="text-slate-300 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-all cursor-pointer inline-flex items-center"
                            title="Anular Hoja de Producción"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DE CONFIRMACIÓN DE ESTADO Y PREPARADOR POR SUB-RECETA */}
      {confirmModal.open && confirmModal.prod && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[110] flex items-center justify-center animate-in fade-in duration-200 p-4">
          <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-blue-400" />
                <div>
                  <h3 className="font-bold text-base">Resultado de Producción y Asignación de Preparadores</h3>
                  <p className="text-[11px] text-slate-400">Asigna o ajusta la persona que preparó cada sub-receta y especifica sus cantidades reales.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal({ open: false, prod: null, itemsData: [] })}
                className="text-slate-400 hover:text-white transition-colors text-xl font-bold"
              >
                &times;
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto db-scroll">
              <div className="flex justify-between items-center bg-blue-50 border border-blue-100 p-3 rounded-2xl">
                <span className="text-xs font-bold text-blue-900">¿Todas las producciones se hicieron al 100%?</span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmModal(prev => ({
                      ...prev,
                      itemsData: prev.itemsData.map(it => ({ ...it, estado: 'Completada', cantidadReal: it.cantidadPlanificada }))
                    }))
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] uppercase px-3 py-1.5 rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  🟢 Restablecer Todas a 100% (Completadas)
                </button>
              </div>

              <div className="space-y-4">
                {confirmModal.itemsData.map((item, idx) => (
                  <div key={idx} className="bg-slate-50/90 p-4.5 rounded-2xl border border-slate-200 space-y-3.5 shadow-sm">
                    {/* Header with Title, Preparador Selector, and Automatic Color Code Badge */}
                    <div className="flex flex-wrap justify-between items-center border-b border-slate-200 pb-2.5 gap-2">
                      <div>
                        <h4 className="font-extrabold text-slate-800 text-sm">{item.subRecetaNombre}</h4>
                        <span className="text-[10px] font-bold text-slate-500">
                          Cantidad Planificada: <strong className="text-slate-700">{item.cantidadPlanificada} {item.unidad}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {/* Selector for Preparador per sub-recipe item */}
                        <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl">
                          <User className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <select
                            value={item.preparadoPor}
                            onChange={e => {
                              const val = e.target.value
                              setConfirmModal(prev => {
                                const next = [...prev.itemsData]
                                next[idx] = { ...next[idx], preparadoPor: val }
                                return { ...prev, itemsData: next }
                              })
                            }}
                            className="bg-transparent text-emerald-950 font-extrabold text-xs outline-none cursor-pointer"
                          >
                            {usuarioLogueado && (
                              <option value={usuarioLogueado.nombre || usuarioLogueado.name}>
                                {usuarioLogueado.nombre || usuarioLogueado.name}
                              </option>
                            )}
                            {empleados.map(emp => {
                              const empName = emp.nombre || emp.name
                              if (usuarioLogueado && empName === (usuarioLogueado.nombre || usuarioLogueado.name)) return null
                              return (
                                <option key={emp.id || empName} value={empName}>
                                  {empName}
                                </option>
                              )
                            })}
                          </select>
                        </div>

                        {renderStatusBadge(item.estado)}
                      </div>
                    </div>

                    {/* Quantity Input & Motive Input */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div>
                        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-widest block mb-1">
                          Cantidad Real Producida (Escribe el número):
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.cantidadReal}
                            onChange={e => {
                              const val = e.target.value
                              const autoStatus = getAutoStatus(val, item.cantidadPlanificada)
                              setConfirmModal(prev => {
                                const next = [...prev.itemsData]
                                next[idx] = {
                                  ...next[idx],
                                  cantidadReal: val,
                                  estado: autoStatus
                                }
                                return { ...prev, itemsData: next }
                              })
                            }}
                            className={`w-full border px-3.5 py-2 rounded-xl text-sm font-bold outline-none transition-all ${
                              item.estado === 'Completada' ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950 focus:ring-2 focus:ring-emerald-400' :
                              item.estado === 'Incompleta' ? 'bg-amber-50/80 border-amber-300 text-amber-950 focus:ring-2 focus:ring-amber-400' :
                              item.estado === 'Excedente' ? 'bg-purple-50/80 border-purple-300 text-purple-950 focus:ring-2 focus:ring-purple-400' :
                              'bg-red-50/80 border-red-300 text-red-950 focus:ring-2 focus:ring-red-400'
                            }`}
                            placeholder="0.00"
                          />
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400 uppercase">
                            {item.unidad}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-widest block mb-1">
                          Motivo / Justificación {item.estado !== 'Completada' && <span className="text-amber-600 font-bold">*</span>}:
                        </label>
                        <input
                          type="text"
                          value={item.motivo}
                          onChange={e => {
                            const val = e.target.value
                            setConfirmModal(prev => {
                              const next = [...prev.itemsData]
                              next[idx] = { ...next[idx], motivo: val }
                              return { ...prev, itemsData: next }
                            })
                          }}
                          className="w-full bg-white border border-slate-200 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                          placeholder={item.estado === 'Completada' ? 'Opcional' : 'Ej. Derramado, merma, insumos insuficientes...'}
                        />
                      </div>
                    </div>

                    {/* Quick status selector buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[9px] font-bold text-slate-400 uppercase mr-1">Forzar Estado:</span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmModal(prev => {
                            const next = [...prev.itemsData]
                            next[idx] = { ...next[idx], estado: 'Completada', cantidadReal: item.cantidadPlanificada }
                            return { ...prev, itemsData: next }
                          })
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all cursor-pointer ${
                          item.estado === 'Completada' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        🟢 Completada
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmModal(prev => {
                            const next = [...prev.itemsData]
                            next[idx] = { ...next[idx], estado: 'Incompleta' }
                            return { ...prev, itemsData: next }
                          })
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all cursor-pointer ${
                          item.estado === 'Incompleta' ? 'bg-amber-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        🟡 Incompleta
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmModal(prev => {
                            const next = [...prev.itemsData]
                            next[idx] = { ...next[idx], estado: 'Excedente' }
                            return { ...prev, itemsData: next }
                          })
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all cursor-pointer ${
                          item.estado === 'Excedente' ? 'bg-purple-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        🟣 Excedente
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmModal(prev => {
                            const next = [...prev.itemsData]
                            next[idx] = { ...next[idx], estado: 'No Realizada', cantidadReal: 0 }
                            return { ...prev, itemsData: next }
                          })
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all cursor-pointer ${
                          item.estado === 'No Realizada' ? 'bg-red-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        🔴 No Realizada
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800 leading-relaxed">
                <strong>Afectación en Almacén:</strong> Al guardar, se sumará al almacén el número exacto producido y se descontará la proporción de insumos requerida según el código de color asignado.
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-6 py-4 flex justify-between items-center border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmModal({ open: false, prod: null, itemsData: [] })}
                className="bg-slate-100 text-slate-600 font-bold text-xs px-5 py-2.5 rounded-xl hover:bg-slate-200 cursor-pointer"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={handleSaveStatus}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-md shadow-emerald-100 cursor-pointer flex items-center gap-1.5 uppercase tracking-wider"
              >
                <Check className="w-4 h-4" /> GUARDAR Y AFECTAR ALMACÉN
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteModal
        open={deleteModal.open}
        text="¿Desea anular esta hoja de producción? Se removerá del sistema y no afectará existencias teóricas."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />

      {/* MODAL EJECUTIVO AMPLIADO (MAX-W-6XL) DE VISUALIZACIÓN E IMPRESIÓN DE HOJA DE INGREDIENTES */}
      {showViewingModal && viewingProd && (() => {
        const items = viewingProd.items || [{
          subRecetaId: viewingProd.subRecetaId,
          subRecetaNombre: viewingProd.subRecetaNombre,
          cantidad: viewingProd.cantidad || 0,
          cantidadReal: viewingProd.cantidadReal,
          preparadoPor: viewingProd.preparadoPor,
          estado: viewingProd.estado,
          unidad: viewingProd.unidad || 'L',
          costoUnitario: viewingProd.costoUnitario || 0,
          totalCosto: (viewingProd.costoUnitario || 0) * (viewingProd.cantidad || 0),
          notas: viewingProd.notas,
          motivo: viewingProd.motivo
        }]

        const prepList = Array.from(new Set(items.map(i => i.preparadoPor || viewingProd.preparadoPor).filter(Boolean)))
        const displayPrep = prepList.length > 0 ? prepList.join(', ') : (viewingProd.preparadoPor || 'No especificado')

        const handlePrintRecipeSheet = () => {
          const printContainer = document.getElementById('print-container')
          if (!printContainer) return
          
          const content = document.getElementById('print-recipe-modal-content').innerHTML
          printContainer.innerHTML = content
          printContainer.style.display = 'block'
          
          setTimeout(() => {
            window.print()
            printContainer.style.display = 'none'
          }, 300)
        }

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center animate-in no-print p-4 sm:p-6">
            <div className="bg-white rounded-3xl w-full max-w-6xl shadow-2xl flex flex-col max-h-[90vh] border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden">
              {/* Modal Header */}
              <div className="bg-slate-900 text-white px-8 py-5 flex justify-between items-center border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <Eye className="w-6 h-6 text-blue-400" />
                  <div>
                    <h3 className="font-extrabold text-lg text-white">Detalle de Recetas de Producción</h3>
                    <p className="text-xs text-slate-400">Inspección ampliada de la hoja de preparación, ingredientes y procedimiento.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingModal(false)
                    setViewingProd(null)
                  }}
                  className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-bold font-mono"
                >
                  &times;
                </button>
              </div>

              {/* Modal Content / Printed Content */}
              <div id="print-recipe-modal-content" className="flex-1 overflow-y-auto p-8 space-y-6 db-scroll bg-slate-50/50">
                <style>{`
                  @media print {
                    .recipe-print-page {
                      page-break-after: always !important;
                      break-after: page !important;
                      margin-bottom: 0 !important;
                      padding: 20px !important;
                      border: none !important;
                      box-shadow: none !important;
                    }
                    .recipe-print-page:last-child {
                      page-break-after: avoid !important;
                      break-after: avoid !important;
                    }
                  }
                `}</style>
                <div style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
                  {/* Recetas details (Each recipe is its own printed page) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    {items.map((item, itemIdx) => {
                      const sub = subRecetas.find(s => s.id === item.subRecetaId)
                      const cantPlan = parseFloat(item.cantidad) || 0
                      const cantReal = item.cantidadReal !== undefined && item.cantidadReal !== null ? parseFloat(item.cantidadReal) : cantPlan
                      const itemStatus = item.estado || viewingProd.estado || 'Pendiente'
                      const itemPrep = item.preparadoPor || viewingProd.preparadoPor || 'Usuario'
                      const yieldVal = sub ? (parseFloat(sub.rend) || 1) : 1
                      const ratio = cantReal / yieldVal
                      const procText = sub?.procedimiento || sub?.instrucciones || item.procedimiento || ''

                      // Calculate ingredients needed
                      const neededIngredients = sub && sub.items ? sub.items.map(ing => {
                        const ingId = ing.id || ing.insumoId
                        const insName = ing.nombre || (insumos.find(i => i.id === ingId)?.nombre) || 'Insumo'
                        const ingUnit = ing.unidad || (insumos.find(i => i.id === ingId)?.unidad) || 'kg'
                        return {
                          nombre: insName,
                          cantidad: (parseFloat(ing.cantidad) || 0) * ratio,
                          unidad: ingUnit
                        }
                      }) : []

                      return (
                        <div
                          key={itemIdx}
                          className="recipe-print-page"
                          style={{
                            backgroundColor: '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '20px',
                            padding: '24px',
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.03)',
                            pageBreakAfter: itemIdx < items.length - 1 ? 'always' : 'auto',
                            breakAfter: itemIdx < items.length - 1 ? 'page' : 'auto'
                          }}
                        >
                          {/* Standalone Page Header */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '3px solid #2563eb', paddingBottom: '14px', marginBottom: '18px' }}>
                            <div>
                              <h2 style={{ fontSize: '20px', fontWeight: '900', margin: '0', color: '#0f172a', letterSpacing: '-0.02em' }}>HOJA DE PRODUCCIÓN DE RECETA</h2>
                              <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 0 0', fontWeight: '500' }}>
                                Receta {itemIdx + 1} de {items.length} • Detalle de insumos requeridos
                              </p>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <p style={{ fontSize: '10px', color: '#64748b', margin: '0', fontWeight: '800', textTransform: 'uppercase' }}>FECHA DE PRODUCCIÓN</p>
                              <p style={{ fontSize: '13px', color: '#1e293b', margin: '2px 0 4px 0', fontWeight: '900' }}>{formatDateES(viewingProd.fecha)}</p>
                              <div style={{ display: 'inline-block', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800' }}>
                                👤 Preparado Por: {itemPrep}
                              </div>
                            </div>
                          </div>

                          {/* Sub-recipe Title and Target Quantity */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '14px 18px', borderRadius: '12px', marginBottom: '18px' }}>
                            <div>
                              <h3 style={{ fontSize: '18px', fontWeight: '900', margin: '0', color: '#0f172a' }}>{item.subRecetaNombre}</h3>
                              {sub?.area && (
                                <span style={{ fontSize: '11px', color: '#475569', fontWeight: '600' }}>Área: {sub.area}</span>
                              )}
                            </div>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <span style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', padding: '6px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: '900', textTransform: 'uppercase' }}>
                                CANTIDAD OBJETIVO: {cantPlan} {item.unidad}
                              </span>
                              {itemStatus !== 'Pendiente' && itemStatus !== 'Completada' && itemStatus !== 'No Realizada' && (
                                <span style={{ backgroundColor: '#fef3c7', border: '1px solid #fde68a', color: '#92400e', padding: '6px 14px', borderRadius: '10px', fontSize: '12px', fontWeight: '900', textTransform: 'uppercase' }}>
                                  Real: {cantReal} {item.unidad}
                                </span>
                              )}
                            </div>
                          </div>

                          {item.notas && (
                            <div style={{ fontSize: '11px', color: '#334155', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontStyle: 'italic' }}>
                              <strong>Notas / Instrucciones:</strong> {item.notas}
                            </div>
                          )}

                          {item.motivo && (
                            <div style={{ fontSize: '11px', color: '#92400e', backgroundColor: '#fffbeb', border: '1px solid #fef3c7', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontWeight: '600' }}>
                              <strong>Motivo de Variación:</strong> {item.motivo}
                            </div>
                          )}

                          {/* Ingredients Table */}
                          <div style={{ marginBottom: '20px' }}>
                            <h5 style={{ fontSize: '11px', fontWeight: '900', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 10px 0' }}>Ingredientes e Insumos Requeridos</h5>
                            {neededIngredients.length === 0 ? (
                              <p style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic', margin: '0' }}>Sin ingredientes definidos para esta sub-receta.</p>
                            ) : (
                              <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#fff' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                  <thead>
                                    <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                                      <th style={{ padding: '8px 14px', color: '#334155', fontWeight: '900', fontSize: '10px', textTransform: 'uppercase' }}>Ingrediente / Insumo</th>
                                      <th style={{ padding: '8px 14px', color: '#334155', fontWeight: '900', fontSize: '10px', textTransform: 'uppercase', textAlign: 'right' }}>Cantidad Requerida</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {neededIngredients.map((ing, ingIdx) => (
                                      <tr key={ingIdx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: ingIdx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                                        <td style={{ padding: '8px 14px', color: '#1e293b', fontWeight: '700' }}>{ing.nombre}</td>
                                        <td style={{ padding: '8px 14px', color: '#0f172a', fontWeight: '900', textAlign: 'right' }}>
                                          {ing.cantidad.toFixed(3)} <span style={{ color: '#64748b', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}>{ing.unidad}</span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>

                          {/* 📖 Procedimiento / Pasos de Preparación (Si cuenta con él) */}
                          {procText && procText.trim().length > 0 && (
                            <div style={{ marginBottom: '20px', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '16px' }}>
                              <h5 style={{ fontSize: '11px', fontWeight: '900', color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px 0' }}>
                                📖 PROCEDIMIENTO Y PASOS DE PREPARACIÓN
                              </h5>
                              <div style={{ fontSize: '12px', color: '#334155', lineHeight: '1.6', whiteSpace: 'pre-line', fontWeight: '500' }}>
                                {procText}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="bg-slate-50 px-8 py-5 flex justify-between items-center rounded-b-3xl border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingModal(false)
                    setViewingProd(null)
                  }}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs px-6 py-3 rounded-xl transition-all cursor-pointer uppercase tracking-wider"
                >
                  CERRAR
                </button>
                <button
                  type="button"
                  onClick={handlePrintRecipeSheet}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-black text-xs px-7 py-3 rounded-xl shadow-md shadow-blue-100 transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
                >
                  <Printer className="w-4.5 h-4.5" /> IMPRIMIR
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
