import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { GRUPOS, UNIDADES, formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import PriceHistoryModal from '../common/PriceHistoryModal'
import { Printer, FileSpreadsheet, Eye, Trash2, Pencil, Wheat, Package, Search, Plus, BarChart2, AlertTriangle, Sparkles, CheckCircle2 } from 'lucide-react'

export default function InsumosSection() {
  const {
    insumos,
    presentaciones,
    proveedores,
    areas,
    addInsumo,
    updateInsumo,
    addPresentacion,
    updatePresentacion,
    deleteItem,
    showMessage
  } = useApp()

  // Global tab control
  const [activeTab, setActiveTab] = useState('insumos') // 'insumos' | 'presentaciones'

  // INSUMOS FORM STATES
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)

  const [nombre, setNombre] = useState('')
  const [grupo, setGrupo] = useState('Proteinas')
  const [unidad, setUnidad] = useState('kg')
  const [costoBase, setCostoBase] = useState('')
  const [merma, setMerma] = useState(0)
  const [iva, setIva] = useState(16)
  const [costoPromedio, setCostoPromedio] = useState(0)
  const [stockMinimo, setStockMinimo] = useState('')
  const [stockMaximo, setStockMaximo] = useState('')

  // INSUMOS FILTERS
  const [search, setSearch] = useState('')
  const [filterGrupo, setFilterGrupo] = useState('')

  // PRESENTACIONES FORM STATES
  const [showPresForm, setShowPresForm] = useState(false)
  const [editingPresId, setEditingPresId] = useState(null)
  const [presViewOnly, setPresViewOnly] = useState(false)

  const [presNombre, setPresNombre] = useState('')
  const [presProvHabitual, setPresProvHabitual] = useState('')
  const [presInsumoId, setPresInsumoId] = useState('')
  const [presInsumoSearch, setPresInsumoSearch] = useState('')
  const [showInsumoDropdown, setShowInsumoDropdown] = useState(false)
  const [presGrupoVal, setPresGrupoVal] = useState('Proteinas')
  const [presUnidadVal, setPresUnidadVal] = useState('kg')
  const [presRendimiento, setPresRendimiento] = useState('')
  const [presCostoCompra, setPresCostoCompra] = useState('')
  const [presIvaVal, setPresIvaVal] = useState(16)

  // PRESENTACIONES FILTERS
  const [presSearch, setPresSearch] = useState('')
  const [presFilterProv, setPresFilterProv] = useState('')
  const [presFilterGrupo, setPresFilterGrupo] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, type: 'insumo', name: '' })

  // Price history chart modal state
  const [priceChartModal, setPriceChartModal] = useState({ open: false, insumo: null })
  const [filterPendingQuick, setFilterPendingQuick] = useState(false)

  // Pending quick registration counts
  const pendingQuickInsumos = insumos.filter(i => i.esRegistroRapido && !i.completado)
  const pendingQuickPresentaciones = presentaciones.filter(p => p.esRegistroRapido && !p.completado)
  const totalPendingQuick = pendingQuickInsumos.length + pendingQuickPresentaciones.length

  // Cost calculations for Insumos
  const parsedCostoBase = parseFloat(costoBase) || 0
  const parsedMerma = parseFloat(merma) || 0
  const parsedIva = parseFloat(iva) || 0

  const mermaFactor = parsedMerma >= 100 ? 0.99 : parsedMerma / 100
  const costoNeto = parsedCostoBase / (1 - mermaFactor)
  const costoTotal = costoNeto * (1 + parsedIva / 100)

  const isLinked = editingId ? presentaciones.some(p => p.insumoId === editingId) : false

  // Cost calculations for Presentaciones
  const parsedPresCostoCompra = parseFloat(presCostoCompra) || 0
  const parsedPresIva = parseFloat(presIvaVal) || 0
  const presTotalConIva = parsedPresCostoCompra * (1 + parsedPresIva / 100)
  const parsedPresRend = parseFloat(presRendimiento) || 1
  const presCostoUnitEquiv = parsedPresRend > 0 ? (parsedPresCostoCompra / parsedPresRend) : 0

  // Presentacion fields safely mapping helpers
  const getPresNombre = (p) => p?.nombre || p?.nombrePresentacion || ''
  const getPresProv = (p) => p?.prov || p?.proveedorId || ''
  const getPresGrupo = (p) => {
    const ins = (insumos || []).find(i => i.id === p?.insumoId)
    if (ins && ins.grupo && ins.grupo !== 'Por Clasificar') {
      return ins.grupo
    }
    return p?.grupo || 'Por Clasificar'
  }
  const getPresCosto = (p) => p?.costo ?? p?.precioCompra ?? 0
  const getPresRend = (p) => p?.rend ?? p?.rendimiento ?? 1
  const getPresIva = (p) => p?.iva ?? 0
  const getPresTotal = (p) => p?.total ?? p?.costoUnitario ?? (getPresCosto(p) * (1 + getPresIva(p) / 100))

  useEffect(() => {
    if (editingId) {
      const ins = insumos.find(i => i.id === editingId)
      if (ins) {
        setCostoPromedio(ins.costoPromedio || ins.costoBase || 0)
      }
    }
  }, [editingId, insumos])

  // AUTOCOMPLETE DROPDOWN FOR INSUMO IN PRESENTATION FORM
  const filteredInsumosDropdown = insumos.filter(ins =>
    (ins.nombre || '').toLowerCase().includes(presInsumoSearch.toLowerCase())
  )

  // ==========================================
  // INSUMOS HANDLERS
  // ==========================================
  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setGrupo('Proteinas')
    setUnidad('kg')
    setCostoBase('')
    setMerma(0)
    setIva(16)
    setCostoPromedio(0)
    setStockMinimo('')
    setStockMaximo('')
    setShowForm(true)
    setShowPresForm(false)
  }

  function handleView(ins) {
    setEditingId(ins.id)
    setViewOnly(true)
    setNombre(ins.nombre || '')
    setGrupo(ins.grupo || ins.categoria || 'Proteinas')
    setUnidad(ins.unidad || ins.unidadBase || 'kg')
    setCostoBase(ins.costoBase !== undefined ? ins.costoBase : ins.costo)
    setMerma(ins.merma || 0)
    setIva(ins.iva !== undefined ? ins.iva : 16)
    setCostoPromedio(ins.costoPromedio || ins.costoBase || 0)
    setStockMinimo(ins.stockMinimo !== undefined ? ins.stockMinimo : '')
    setStockMaximo(ins.stockMaximo !== undefined ? ins.stockMaximo : '')
    setShowForm(true)
    setShowPresForm(false)
  }

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setViewOnly(false)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Complete el nombre del insumo.')
      return
    }

    const data = {
      nombre,
      grupo,
      unidad,
      costoBase: parsedCostoBase,
      costoPromedio: editingId ? (costoPromedio || parsedCostoBase || costoNeto) : (parsedCostoBase || costoNeto),
      costoUltimo: costoTotal || costoNeto || parsedCostoBase,
      merma: parsedMerma,
      iva: parsedIva,
      costo: costoNeto || parsedCostoBase,
      total: costoTotal,
      stockMinimo: parseFloat(stockMinimo) || 0,
      stockMaximo: parseFloat(stockMaximo) || 0,
      completado: true
    }

    if (editingId) {
      updateInsumo(editingId, data)
    } else {
      addInsumo(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteInsumo(ins) {
    setDeleteModal({ open: true, id: ins.id, type: 'insumo', name: ins.nombre || '' })
  }

  // ==========================================
  // PRESENTACIONES HANDLERS
  // ==========================================
  function handlePresNew(forcedInsumoId = '') {
    setEditingPresId(null)
    setPresViewOnly(false)
    setPresNombre('')
    setPresProvHabitual('')
    setPresInsumoId(forcedInsumoId)
    const ins = forcedInsumoId ? insumos.find(i => i.id === forcedInsumoId) : null
    setPresInsumoSearch(ins ? ins.nombre : '')
    setPresGrupoVal(ins?.grupo || 'Abarrotes')
    setPresUnidadVal(ins?.unidad || ins?.unidadBase || 'kg')
    setPresRendimiento('')
    setPresCostoCompra('')
    setPresIvaVal(16)
    setShowPresForm(true)
    setActiveTab('presentaciones')
  }

  function handlePresView(pres) {
    setEditingPresId(pres.id)
    setPresViewOnly(true)
    setPresNombre(getPresNombre(pres))
    
    const provVal = getPresProv(pres)
    const provObj = proveedores.find(p => p.id === provVal)
    setPresProvHabitual(provObj ? provObj.nombre : provVal)
    
    setPresInsumoId(pres.insumoId || '')
    const ins = insumos.find(i => i.id === pres.insumoId)
    setPresInsumoSearch(ins ? ins.nombre : '')
    
    setPresGrupoVal(ins?.grupo || getPresGrupo(pres) || 'Abarrotes')
    setPresUnidadVal(ins?.unidad || ins?.unidadBase || pres.unidad || 'kg')
    setPresRendimiento(getPresRend(pres) || '')
    setPresCostoCompra(getPresCosto(pres) || '')
    setPresIvaVal(getPresIva(pres))
    setShowPresForm(true)
    setActiveTab('presentaciones')
  }

  function handlePresEdit() {
    setPresViewOnly(false)
  }

  function handlePresCancel() {
    setShowPresForm(false)
    setEditingPresId(null)
    setPresViewOnly(false)
    if (editingId) {
      setActiveTab('insumos')
    }
  }

  const currentSelectedInsumo = insumos.find(i => i.id === presInsumoId)
  const activePresUnidad = currentSelectedInsumo ? (currentSelectedInsumo.unidad || currentSelectedInsumo.unidadBase || 'kg') : (presUnidadVal || 'kg')

  function handlePresSubmit(e) {
    e.preventDefault()
    if (!presNombre.trim()) {
      showMessage('Complete el nombre de la presentación.')
      return
    }
    if (!presInsumoId) {
      showMessage('Seleccione un insumo base asociado.')
      return
    }
    if (parsedPresRend <= 0) {
      showMessage('El rendimiento debe ser mayor a cero.')
      return
    }

    const data = {
      nombre: presNombre,
      prov: presProvHabitual,
      insumoId: presInsumoId,
      grupo: presGrupoVal,
      unidad: activePresUnidad,
      rend: parsedPresRend,
      costo: parsedPresCostoCompra,
      iva: parsedPresIva,
      total: presTotalConIva,
      completado: true
    }

    if (editingPresId) {
      updatePresentacion(editingPresId, data)
    } else {
      addPresentacion(data)
    }

    setShowPresForm(false)
    setEditingPresId(null)
    if (editingId) {
      setActiveTab('insumos')
    }
  }

  function handleQuickCompleteInsumo(ins) {
    updateInsumo(ins.id, { completado: true })
    showMessage(`Insumo "${ins.nombre}" verificado y completado.`, 'success')
  }

  function handleQuickCompletePres(pres) {
    updatePresentacion(pres.id, { completado: true })
    showMessage(`Presentación "${getPresNombre(pres)}" verificada y completada.`, 'success')
  }

  function confirmDeletePres(pres) {
    setDeleteModal({ open: true, id: pres.id, type: 'presentacion', name: getPresNombre(pres) })
  }

  // ==========================================
  // CONFIRM ACTION HANDLERS
  // ==========================================
  function handleDeleteConfirm() {
    deleteItem(deleteModal.type, deleteModal.id)
    setDeleteModal({ open: false, id: null, type: 'insumo', name: '' })
    if (deleteModal.type === 'insumo' && editingId === deleteModal.id) {
      handleCancel()
    } else if (deleteModal.type === 'presentacion' && editingPresId === deleteModal.id) {
      handlePresCancel()
    }
  }
  // Filter insumos list
  const filteredInsumos = insumos.filter(ins => {
    const matchesSearch = (ins.nombre || '').toLowerCase().includes(search.toLowerCase())
    const matchesGrupo = !filterGrupo || ins.grupo === filterGrupo || ins.categoria === filterGrupo
    const matchesPending = !filterPendingQuick || (ins.esRegistroRapido && !ins.completado)
    return matchesSearch && matchesGrupo && matchesPending
  })

  // Filter presentaciones list
  const filteredPresentaciones = presentaciones.filter(pres => {
    const pName = getPresNombre(pres)
    const pProv = getPresProv(pres)
    const pGroup = getPresGrupo(pres)
    const ins = insumos.find(i => i.id === pres.insumoId)
    const insName = ins ? ins.nombre : ''

    const matchesSearch = pName.toLowerCase().includes(presSearch.toLowerCase()) || 
                          insName.toLowerCase().includes(presSearch.toLowerCase())
    
    const provObj = proveedores.find(p => p.id === pProv)
    const provName = provObj ? provObj.nombre : pProv

    const matchesProv = !presFilterProv || provName === presFilterProv
    const matchesGrupo = !presFilterGrupo || pGroup === presFilterGrupo
    const matchesPending = !filterPendingQuick || (pres.esRegistroRapido && !pres.completado)

    return matchesSearch && matchesProv && matchesGrupo && matchesPending
  })

  return (
    <div className="space-y-6 animate-in">
      {/* Top section with navigation tabs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-3xl font-black text-slate-800">
            {activeTab === 'insumos' ? 'Catálogo de Insumos Base' : 'Presentaciones de Compra'}
          </h2>
          <p className="text-slate-500">
            {activeTab === 'insumos' 
              ? 'Defina las unidades mínimas, mermas y visualice el costo promedio de sus insumos.' 
              : 'Gestione las distintas formas de adquirir sus insumos con proveedores y sus rendimientos.'
            }
          </p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <button
            onClick={() => {
              setActiveTab('insumos')
              handleCancel()
              handlePresCancel()
            }}
            className={`flex-1 md:flex-none px-6 py-3 rounded-xl font-bold text-xs uppercase transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'insumos' ? 'bg-amber-500 text-white shadow' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Wheat className="w-4 h-4" /> Insumos Base
          </button>
          <button
            onClick={() => {
              setActiveTab('presentaciones')
              handleCancel()
              handlePresCancel()
            }}
            className={`flex-1 md:flex-none px-6 py-3 rounded-xl font-bold text-xs uppercase transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'presentaciones' ? 'bg-amber-500 text-white shadow' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Package className="w-4 h-4" /> Presentaciones
          </button>
        </div>
      </div>

      {/* RENDER INSUMOS TAB */}
      {activeTab === 'insumos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Insumo Form Panel */}
          {showForm && (
            <div className="lg:col-span-5">
              <div className="glass-card p-8 rounded-3xl sticky top-10 shadow-lg border-t-4 border-amber-500">
                <div className="flex justify-between items-center mb-6">
                  <h4 className="font-bold text-lg flex items-center gap-2 text-slate-800">
                    <Wheat className="w-5 h-5 text-amber-500" />
                    <span>{editingId ? (viewOnly ? 'Ficha Técnica' : 'Editar Insumo') : 'Nuevo Insumo'}</span>
                  </h4>
                  {viewOnly && (
                    <button
                      onClick={handleEdit}
                      className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-slate-800 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" /> EDITAR
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre</label>
                    <input
                      type="text"
                      value={nombre}
                      onChange={e => setNombre(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      placeholder="Ej. Tomate Bola"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Grupo</label>
                      <select
                        value={grupo}
                        onChange={e => setGrupo(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      >
                        {GRUPOS.map(g => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Unidad Mínima</label>
                      <select
                        value={unidad}
                        onChange={e => setUnidad(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      >
                        {UNIDADES.map(u => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                        {isLinked ? 'Costo Base Máx (Auto)' : 'Costo Base'}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={costoBase}
                        onChange={e => setCostoBase(e.target.value)}
                        disabled={viewOnly || isLinked}
                        className={`w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none ${
                          isLinked ? 'bg-slate-100 text-slate-500 cursor-not-allowed font-bold' : ''
                        }`}
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Merma (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={merma}
                        onChange={e => setMerma(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">IVA (%)</label>
                      <input
                        type="number"
                        step="1"
                        value={iva}
                        onChange={e => setIva(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none"
                        placeholder="16"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase italic mb-1 block">Promedio Ref.</label>
                      <input
                        type="text"
                        readOnly
                        value={`$ ${formatCurrency(editingId ? costoPromedio : parsedCostoBase)}`}
                        className="w-full bg-slate-100 border border-slate-200 text-slate-600 font-bold px-2 py-3 rounded-lg outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-emerald-600 uppercase italic mb-1 block">Neto Máx</label>
                      <input
                        type="text"
                        readOnly
                        value={`$ ${formatCurrency(costoNeto)}`}
                        className="w-full bg-emerald-50 border border-emerald-100 text-emerald-700 font-bold px-2 py-3 rounded-lg outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-amber-600 uppercase italic mb-1 block">Final Máx</label>
                      <input
                        type="text"
                        readOnly
                        value={`$ ${formatCurrency(costoTotal)}`}
                        className="w-full bg-amber-50 border border-amber-100 text-amber-700 font-bold px-2 py-3 rounded-lg outline-none text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-[10px] font-extrabold text-rose-600 uppercase block mb-1">
                        🔻 Stock Mínimo ({unidad})
                      </label>
                      <input
                        type="number"
                        step="any"
                        disabled={viewOnly}
                        value={stockMinimo}
                        onChange={e => setStockMinimo(e.target.value)}
                        placeholder="Ej. 10"
                        className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-bold px-3 py-2 rounded-lg text-xs outline-none focus:ring-2 focus:ring-rose-200"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-extrabold text-amber-600 uppercase block mb-1">
                        🔺 Stock Máximo ({unidad})
                      </label>
                      <input
                        type="number"
                        step="any"
                        disabled={viewOnly}
                        value={stockMaximo}
                        onChange={e => setStockMaximo(e.target.value)}
                        placeholder="Ej. 50"
                        className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-bold px-3 py-2 rounded-lg text-xs outline-none focus:ring-2 focus:ring-amber-200"
                      />
                    </div>
                  </div>

                  {!viewOnly && (
                    <div className="flex gap-4 pt-2">
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="w-1/3 bg-slate-200 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-300 transition-all cursor-pointer text-xs uppercase"
                      >
                        CANCELAR
                      </button>
                      <button
                        type="submit"
                        className="w-2/3 bg-slate-900 text-white font-bold py-4 rounded-xl hover:bg-slate-800 transition-all shadow-lg cursor-pointer text-xs uppercase"
                      >
                        GUARDAR
                      </button>
                    </div>
                  )}
                  {viewOnly && (
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="w-full bg-slate-200 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-300 transition-all cursor-pointer text-xs uppercase"
                    >
                      CERRAR DETALLE
                    </button>
                  )}
                </form>

                {/* NESTED PRESENTATIONS SUB-TABLE */}
                {editingId && (
                  <div className="mt-8 border-t border-slate-100 pt-6">
                    <div className="flex justify-between items-center mb-4">
                      <h5 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                        <Package className="w-4 h-4 text-slate-400" /> Presentaciones Asociadas
                      </h5>
                      {!viewOnly && (
                        <button
                          type="button"
                          onClick={() => handlePresNew(editingId)}
                          className="text-[10px] bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1 rounded font-bold cursor-pointer transition-all"
                        >
                          + ASOCIAR
                        </button>
                      )}
                    </div>
                    <div className="overflow-x-auto border border-slate-100 rounded-xl bg-slate-50/50">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-slate-100/70 text-[9px] font-bold text-slate-400 uppercase">
                            <th className="px-3 py-2">Nombre</th>
                            <th className="px-3 py-2 text-center">Rend.</th>
                            <th className="px-3 py-2 text-right">Compra</th>
                            <th className="px-3 py-2 text-right">Equiv.</th>
                            <th className="px-3 py-2 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {presentaciones.filter(p => p.insumoId === editingId).length === 0 ? (
                            <tr>
                              <td colSpan="5" className="px-3 py-4 text-center text-slate-400 italic">
                                Sin presentaciones asociadas.
                              </td>
                            </tr>
                          ) : (
                            presentaciones
                              .filter(p => p.insumoId === editingId)
                              .map(p => {
                                const rend = getPresRend(p)
                                const costo = getPresCosto(p)
                                const unitCost = rend > 0 ? costo / rend : 0
                                return (
                                  <tr key={p.id} className="hover:bg-white transition-colors">
                                    <td className="px-3 py-2 font-bold text-slate-700">{getPresNombre(p)}</td>
                                    <td className="px-3 py-2 text-center text-slate-500">{rend} {unidad}</td>
                                    <td className="px-3 py-2 text-right font-medium text-slate-600">${formatCurrency(costo)}</td>
                                    <td className="px-3 py-2 text-right font-bold text-amber-600">${formatCurrency(unitCost)}</td>
                                    <td className="px-3 py-2 text-right space-x-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handlePresView(p)}
                                        className="text-slate-400 hover:text-slate-800 transition-all cursor-pointer font-bold"
                                        title="Ver Presentación"
                                      >
                                        ✎
                                      </button>
                                      {!viewOnly && (
                                        <button
                                          type="button"
                                          onClick={() => confirmDeletePres(p)}
                                          className="text-slate-400 hover:text-red-500 transition-all cursor-pointer font-bold"
                                          title="Desvincular"
                                        >
                                          ✕
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                )
                              })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className={showForm ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <div id="ins-table-panel" className="glass-card rounded-3xl overflow-hidden shadow">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <h4 className="font-black text-sm text-slate-700 uppercase tracking-widest shrink-0">
                    Catálogo de Insumos
                  </h4>
                  {!showForm && (
                    <button
                      onClick={handleNew}
                      className="bg-amber-500 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl hover:bg-amber-600 flex items-center gap-1 cursor-pointer transition-colors shadow-2xs shrink-0"
                    >
                      <Plus className="w-4 h-4" /> Nuevo Insumo
                    </button>
                  )}
                  {totalPendingQuick > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilterPendingQuick(!filterPendingQuick)}
                      className={`text-xs px-3 py-1.5 rounded-xl font-black transition-all cursor-pointer flex items-center gap-1 border whitespace-nowrap shrink-0 ${
                        filterPendingQuick
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      <span>⚠️ Pendientes ({totalPendingQuick})</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
                    <button
                      onClick={() => printDataTable('ins-table-panel', 'Insumos Base')}
                      className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                      title="Imprimir Tabla"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => exportTableToExcel('ins-table-panel', 'Insumos')}
                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                      title="Exportar a Excel"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                    </button>
                  </div>
                  <select
                    value={filterGrupo}
                    onChange={e => setFilterGrupo(e.target.value)}
                    className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white text-slate-700"
                  >
                    <option value="">Todos los grupos</option>
                    {GRUPOS.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Buscar insumo..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white text-slate-800 w-full sm:w-36"
                  />
                </div>
              </div>
              <div className="db-scroll">
                <table className="w-full text-left border-collapse min-w-[700px] text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                    <tr>
                      <th className="px-6 py-4 border-b">Insumo</th>
                      <th className="px-6 py-4 border-b">Grupo / Unidad</th>
                      <th className="px-6 py-4 border-b">Promedio (Ref)</th>
                      <th className="px-6 py-4 border-b">Máximo Neto</th>
                      <th className="px-6 py-4 border-b text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInsumos.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">
                          No hay insumos registrados.
                        </td>
                      </tr>
                    ) : (
                      filteredInsumos.map(ins => {
                        const grp = ins.grupo || ins.categoria || ''
                        const unit = ins.unidad || ins.unidadBase || ''
                        let badgeColor = 'bg-slate-100 text-slate-700'
                        if (grp === 'Proteinas') badgeColor = 'bg-red-100 text-red-700'
                        else if (grp === 'Mariscos') badgeColor = 'bg-cyan-100 text-cyan-700'
                        else if (grp === 'Abarrotes') badgeColor = 'bg-amber-100 text-amber-700'
                        else if (grp === 'Lacteos') badgeColor = 'bg-blue-100 text-blue-700'
                        else if (grp === 'Vegetales' || grp === 'Frutas y Verduras' || grp === 'Especialidades') badgeColor = 'bg-emerald-100 text-emerald-700'
                        else if (grp === 'Bebidas') badgeColor = 'bg-purple-100 text-purple-700'

                        return (
                          <tr key={ins.id} className="hover:bg-slate-50/50 transition-colors">
                             <td className="px-6 py-4">
                               <div className="font-bold text-slate-800 flex items-center gap-2">
                                 <span>{ins.nombre || ''}</span>
                                 {ins.esRegistroRapido && !ins.completado && (
                                   <span className="px-2 py-0.5 rounded text-[8px] font-extrabold uppercase bg-amber-100 text-amber-800 border border-amber-300 tracking-wider">
                                     ⚠️ Registro Rápido
                                   </span>
                                 )}
                               </div>
                               <div className="mt-0.5">
                                 <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-indigo-50 text-indigo-600 tracking-wider">
                                   {ins.area || 'Cocina'}
                                 </span>
                               </div>
                             </td>
                             <td className="px-6 py-4 text-xs font-semibold">
                              <span className={`px-2 py-1 rounded-md text-[10px] font-bold mr-2 ${badgeColor}`}>
                                {grp || 'S/G'}
                              </span>
                              <span className="text-slate-400 font-bold text-[10px] uppercase">
                                {unit}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-blue-700 font-bold">
                              ${formatCurrency(ins.costoPromedio || ins.costoBase || ins.costo)}
                            </td>
                            <td className="px-6 py-4 text-emerald-600 font-bold">
                              ${formatCurrency(ins.costoUltimo || ins.costo)}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap min-w-[200px]">
                                {ins.esRegistroRapido && !ins.completado && (
                                  <button
                                    onClick={() => handleQuickCompleteInsumo(ins)}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1 shadow-sm"
                                    title="Marcar información como verificada y completada"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Completado
                                  </button>
                                )}
                                <button
                                  onClick={() => setPriceChartModal({ open: true, insumo: ins })}
                                  className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1"
                                  title="Ver Gráfica de Variación de Precio"
                                >
                                  <BarChart2 className="w-3.5 h-3.5" /> Historial
                                </button>
                                <button
                                  onClick={() => handleView(ins)}
                                  className="bg-amber-50 text-amber-700 hover:bg-amber-100 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                >
                                  FICHA / EDITAR
                                </button>
                                <button
                                  onClick={() => confirmDeleteInsumo(ins)}
                                  className="text-slate-400 hover:text-red-500 transition-colors p-1.5 cursor-pointer inline-flex items-center"
                                  title="Eliminar"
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
          </div>
        </div>
      )}

      {/* RENDER PRESENTACIONES TAB */}
      {activeTab === 'presentaciones' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in">
          {/* Presentacion Form Panel */}
          {showPresForm && (
            <div className="lg:col-span-5">
              <div className="glass-card p-8 rounded-3xl sticky top-10 shadow-lg border-t-4 border-amber-500">
                <div className="flex justify-between items-center mb-6">
                  <h4 className="font-bold text-lg flex items-center gap-2 text-slate-800">
                    <Package className="w-5 h-5 text-amber-500" />
                    <span>{editingPresId ? (presViewOnly ? 'Detalle Presentación' : 'Editar Presentación') : 'Nueva Presentación'}</span>
                  </h4>
                  {presViewOnly && (
                    <button
                      onClick={handlePresEdit}
                      className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-slate-800 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" /> EDITAR
                    </button>
                  )}
                </div>

                <form onSubmit={handlePresSubmit} className="space-y-4 text-xs">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre Presentación de Compra</label>
                    <input
                      type="text"
                      value={presNombre}
                      onChange={e => setPresNombre(e.target.value)}
                      disabled={presViewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                      placeholder="Ej. Bulto 50kg, Caja 24 Latas"
                      required
                    />
                  </div>

                  {/* Searchable Insumo selection */}
                  <div className="relative">
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Insumo Base Asociado</label>
                    <input
                      type="text"
                      value={presInsumoSearch}
                      onChange={e => {
                        setPresInsumoSearch(e.target.value)
                        setPresInsumoId('')
                        setShowInsumoDropdown(true)
                      }}
                      onFocus={() => setShowInsumoDropdown(true)}
                      onBlur={() => setTimeout(() => setShowInsumoDropdown(false), 200)}
                      disabled={presViewOnly || editingId} // If forced from Insumo view, disable selection
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                      placeholder="Buscar insumo base..."
                      required
                    />
                    {showInsumoDropdown && !presViewOnly && !editingId && (
                      <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {filteredInsumosDropdown.length === 0 ? (
                          <div className="px-4 py-3 text-xs text-slate-500 italic">No se encontraron insumos</div>
                        ) : (
                          filteredInsumosDropdown.map(ins => (
                            <div
                              key={ins.id}
                              onMouseDown={() => {
                                setPresInsumoId(ins.id)
                                setPresInsumoSearch(ins.nombre || '')
                                setPresUnidadVal(ins.unidad || 'kg')
                                setPresGrupoVal(ins.grupo || 'Proteinas')
                                setShowInsumoDropdown(false)
                              }}
                              className="px-4 py-2 hover:bg-amber-50 cursor-pointer text-slate-700 border-b border-slate-50 font-semibold flex justify-between"
                            >
                              <span>{ins.nombre}</span>
                              <span className="text-[10px] text-slate-400 font-bold uppercase">{ins.unidad}</span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Proveedor Habitual</label>
                      <select
                        value={presProvHabitual}
                        onChange={e => setPresProvHabitual(e.target.value)}
                        disabled={presViewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                      >
                        <option value="">Ninguno / Genérico</option>
                        {proveedores.map(p => (
                          <option key={p.id} value={p.nombre}>{p.nombre}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Grupo / Categoría</label>
                      <select
                        value={presGrupoVal}
                        onChange={e => setPresGrupoVal(e.target.value)}
                        disabled={presViewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                      >
                        {GRUPOS.map(g => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Rendimiento</label>
                      <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl pr-3">
                        <input
                          type="number"
                          step="0.01"
                          value={presRendimiento}
                          onChange={e => setPresRendimiento(e.target.value)}
                          disabled={presViewOnly}
                          className="w-full bg-transparent border-none px-3 py-3 outline-none font-bold"
                          placeholder="1.00"
                          required
                        />
                        <span className="text-slate-400 font-bold text-[10px] uppercase">{activePresUnidad}</span>
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Costo Compra</label>
                      <input
                        type="number"
                        step="0.01"
                        value={presCostoCompra}
                        onChange={e => setPresCostoCompra(e.target.value)}
                        disabled={presViewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none font-bold"
                        placeholder="0.00"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">IVA (%)</label>
                      <input
                        type="number"
                        step="1"
                        value={presIvaVal}
                        onChange={e => setPresIvaVal(e.target.value)}
                        disabled={presViewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none"
                        placeholder="16"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase italic mb-1 block">Equivalente Ref.</label>
                      <input
                        type="text"
                        readOnly
                        value={`$ ${formatCurrency(presCostoUnitEquiv)} / ${activePresUnidad}`}
                        className="w-full bg-slate-100 border border-slate-200 text-slate-600 font-bold px-2 py-3 rounded-lg outline-none text-[10px]"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-amber-600 uppercase block mb-1">Total con IVA</label>
                      <input
                        type="text"
                        readOnly
                        value={`$ ${formatCurrency(presTotalConIva)}`}
                        className="w-full bg-amber-50 border border-amber-100 text-amber-700 font-bold px-2 py-3 rounded-lg outline-none text-[10px]"
                      />
                    </div>
                  </div>

                  {!presViewOnly && (
                    <div className="flex gap-4 pt-2">
                      <button
                        type="button"
                        onClick={handlePresCancel}
                        className="w-1/3 bg-slate-200 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-300 transition-all cursor-pointer text-xs uppercase"
                      >
                        CANCELAR
                      </button>
                      <button
                        type="submit"
                        className="w-2/3 bg-slate-900 text-white font-bold py-4 rounded-xl hover:bg-slate-800 transition-all shadow-lg cursor-pointer text-xs uppercase"
                      >
                        GUARDAR
                      </button>
                    </div>
                  )}
                  {presViewOnly && (
                    <button
                      type="button"
                      onClick={handlePresCancel}
                      className="w-full bg-slate-200 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-300 transition-all cursor-pointer text-xs uppercase"
                    >
                      CERRAR DETALLE
                    </button>
                  )}
                </form>
              </div>
            </div>
          )}

          {/* Presentaciones Table Panel */}
          <div className={showPresForm ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <div id="pres-table-panel" className="glass-card rounded-3xl overflow-hidden shadow">
              <div className="bg-slate-50 p-4 border-b border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-xs sm:text-sm text-slate-700 uppercase tracking-widest shrink-0">
                      Historial de Presentaciones
                    </h4>
                    <span className="bg-amber-100 text-amber-800 font-extrabold text-[10px] px-2 py-0.5 rounded-full">
                      {filteredPresentaciones.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {!showPresForm && (
                      <button
                        type="button"
                        onClick={() => handlePresNew()}
                        className="bg-amber-500 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl hover:bg-amber-600 flex items-center gap-1 cursor-pointer transition-colors shadow-2xs shrink-0"
                      >
                        <Plus className="w-4 h-4" /> Nueva Presentación
                      </button>
                    )}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => printDataTable('pres-table-panel', 'Presentaciones de Insumos')}
                        className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                        title="Imprimir Tabla"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => exportTableToExcel('pres-table-panel', 'Presentaciones')}
                        className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                        title="Exportar a Excel"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Filters Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Buscar presentación..."
                      value={presSearch}
                      onChange={e => setPresSearch(e.target.value)}
                      className="text-xs font-semibold pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white text-slate-800 w-full"
                    />
                  </div>

                  <select
                    value={presFilterProv}
                    onChange={e => setPresFilterProv(e.target.value)}
                    className="text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white text-slate-700 w-full truncate"
                  >
                    <option value="">Todos los proveedores</option>
                    {proveedores.map(p => (
                      <option key={p.id} value={p.nombre}>{p.nombre}</option>
                    ))}
                  </select>

                  <select
                    value={presFilterGrupo}
                    onChange={e => setPresFilterGrupo(e.target.value)}
                    className="text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white text-slate-700 w-full truncate"
                  >
                    <option value="">Todos los grupos</option>
                    {GRUPOS.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="db-scroll">
                <table className="w-full text-left border-collapse min-w-[700px] text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 border-b">Presentación</th>
                      <th className="px-4 py-3 border-b">Insumo Base</th>
                      <th className="px-4 py-3 border-b">Proveedor Habitual</th>
                      <th className="px-4 py-3 border-b text-center">Rend.</th>
                      <th className="px-4 py-3 border-b text-right">Compra</th>
                      <th className="px-4 py-3 border-b text-right">Costo Unit. Equiv</th>
                      <th className="px-4 py-3 border-b text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPresentaciones.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-8 text-center text-slate-400 italic">
                          No hay presentaciones registradas.
                        </td>
                      </tr>
                    ) : (
                      filteredPresentaciones.map(pres => {
                        const ins = insumos.find(i => i.id === pres.insumoId)
                        const pName = getPresNombre(pres)
                        const pProv = getPresProv(pres)
                        const pGroup = getPresGrupo(pres)
                        const pCosto = getPresCosto(pres)
                        const pRend = getPresRend(pres)
                        const pUnitCost = pRend > 0 ? pCosto / pRend : 0
                        const baseUnit = ins ? (ins.unidad || ins.unidadBase || '') : (pres.unidad || 'kg')

                        let badgeColor = 'bg-slate-100 text-slate-700'
                        if (pGroup === 'Proteinas') badgeColor = 'bg-red-100 text-red-700'
                        else if (pGroup === 'Mariscos') badgeColor = 'bg-cyan-100 text-cyan-700'
                        else if (pGroup === 'Abarrotes') badgeColor = 'bg-amber-100 text-amber-700'
                        else if (pGroup === 'Lacteos') badgeColor = 'bg-blue-100 text-blue-700'
                        else if (pGroup === 'Vegetales') badgeColor = 'bg-emerald-100 text-emerald-700'
                        else if (pGroup === 'Bebidas') badgeColor = 'bg-purple-100 text-purple-700'

                        return (
                          <tr key={pres.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-4 py-3 font-bold text-slate-800">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span>{pName}</span>
                                {pGroup && (
                                  <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${badgeColor}`}>
                                    {pGroup}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-600">
                              {ins ? ins.nombre : 'Insumo Eliminado'}
                            </td>
                            <td className="px-4 py-3 font-medium text-slate-500">
                              {pProv || 'N/A'}
                            </td>
                            <td className="px-4 py-3 text-center font-semibold text-slate-600 whitespace-nowrap">
                              {pRend} <span className="text-[10px] text-slate-400 font-normal uppercase">{baseUnit}</span>
                            </td>
                            <td className="px-4 py-3 text-right font-medium text-slate-600 whitespace-nowrap">
                              ${formatCurrency(pCosto)}
                            </td>
                            <td className="px-4 py-3 text-right font-black text-amber-600 whitespace-nowrap">
                              ${formatCurrency(pUnitCost)} <span className="text-[9px] text-slate-400 font-normal uppercase">/ {baseUnit}</span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handlePresView(pres)}
                                  className="bg-amber-50 text-amber-700 hover:bg-amber-100 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer"
                                >
                                  FICHA / EDITAR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => confirmDeletePres(pres)}
                                  className="text-slate-400 hover:text-red-500 transition-colors p-1 cursor-pointer inline-flex items-center"
                                  title="Eliminar"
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
          </div>
        </div>
      )}

      {/* Confirmation modal */}
      <DeleteModal
        open={deleteModal.open}
        text={
          deleteModal.type === 'insumo'
            ? `Eliminar el insumo "${deleteModal.name}" afectará a todas las presentaciones, sub-recetas y platos del menú asociados. ¿Desea continuar?`
            : `¿Desea eliminar la presentación "${deleteModal.name}"? Se recalcularán los costos del insumo base asociado. Esta acción no se puede deshacer.`
        }
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, type: 'insumo', name: '' })}
      />

      {/* Price History Chart Modal */}
      <PriceHistoryModal
        open={priceChartModal.open}
        onClose={() => setPriceChartModal({ open: false, insumo: null })}
        title={`Historial y Variación: ${priceChartModal.insumo?.nombre || ''}`}
        subtitle={`Evolución del precio de compra por ${priceChartModal.insumo?.unidad || 'unidad'}`}
        historyData={priceChartModal.insumo?.historialPrecios || []}
        unit={priceChartModal.insumo?.unidad || 'pz'}
        currentPrice={parseFloat(priceChartModal.insumo?.costoUltimo ?? priceChartModal.insumo?.costo ?? 0)}
        avgPrice={parseFloat(priceChartModal.insumo?.costoPromedio ?? priceChartModal.insumo?.costo ?? 0)}
      />
    </div>
  )
}
