import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES, GRUPOS } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import {
  Printer, FileSpreadsheet, Trash2, Pencil, Plus,
  AlertTriangle, Flame, Settings2, BarChart3, TrendingDown,
  ShieldAlert, CheckCircle2, AlertOctagon
} from 'lucide-react'

// ── Tipos de merma ──────────────────────────────────────────
const TIPOS_MERMA = [
  { value: 'operativa', label: 'Merma Operativa', desc: 'Recortes, limpieza, cáscaras, huesos' },
  { value: 'caducidad', label: 'Caducidad / Vencimiento', desc: 'Producto expirado no utilizado' },
  { value: 'error_cocina', label: 'Error en Cocina', desc: 'Platillo mal preparado, quemado' },
  { value: 'error_barra', label: 'Error en Barra', desc: 'Bebida mal preparada, derramada' },
  { value: 'robo', label: 'Robo / Extravío', desc: 'Faltante sin justificación' },
  { value: 'devolucion', label: 'Devolución Cliente', desc: 'Platillo devuelto por queja' },
  { value: 'otro', label: 'Otro', desc: 'Causa no clasificada' },
]

function getTipoLabel(value) {
  return TIPOS_MERMA.find(t => t.value === value)?.label || value
}

function getTipoBadgeClass(tipo) {
  switch (tipo) {
    case 'operativa': return 'bg-amber-100 text-amber-700'
    case 'caducidad': return 'bg-red-100 text-red-700'
    case 'error_cocina': return 'bg-orange-100 text-orange-700'
    case 'error_barra': return 'bg-purple-100 text-purple-700'
    case 'robo': return 'bg-rose-100 text-rose-800'
    case 'devolucion': return 'bg-blue-100 text-blue-700'
    default: return 'bg-slate-100 text-slate-700'
  }
}

export default function MermasSection() {
  const {
    insumos, mermas, configMermas, ventasLog, compras,
    addMerma, updateMerma, setConfigMermas,
    deleteItem, showMessage,
    fetchMermas, fetchVentasLog, fetchCompras,
  } = useApp()

  // Load on-demand data on mount
  useEffect(() => {
    fetchMermas()
    fetchVentasLog()
    fetchCompras()
  }, [fetchMermas, fetchVentasLog, fetchCompras])

  // ── Tab state ──────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('registro') // 'registro' | 'analisis' | 'config'

  // ── Form state ─────────────────────────────────────────────
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [tipo, setTipo] = useState('operativa')
  const [insumoSearch, setInsumoSearch] = useState('')
  const [insumoId, setInsumoId] = useState('')
  const [showInsumoDropdown, setShowInsumoDropdown] = useState(false)
  const [cantidad, setCantidad] = useState('')
  const [unidad, setUnidad] = useState('')
  const [costoUnitario, setCostoUnitario] = useState(0)
  const [responsable, setResponsable] = useState('')
  const [notas, setNotas] = useState('')

  // ── Config state ───────────────────────────────────────────
  const [cfgLimitePct, setCfgLimitePct] = useState(configMermas.limitePorcentaje || 3)
  const [cfgBaseCalculo, setCfgBaseCalculo] = useState(configMermas.baseCalculo || 'ventas')
  const [cfgAlertaEmail, setCfgAlertaEmail] = useState(configMermas.alertaEmail || false)

  // ── Filters ────────────────────────────────────────────────
  const [dateFilter, setDateFilter] = useState(null)
  const [filterTipo, setFilterTipo] = useState('')
  const [searchMerma, setSearchMerma] = useState('')

  // ── Delete modal ───────────────────────────────────────────
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })

  // ══════════════════════════════════════════════════════════
  //  CALCULATIONS
  // ══════════════════════════════════════════════════════════

  // Total ventas del periodo
  const totalVentas = useMemo(() => {
    const filtered = filterByDate(ventasLog, 'fecha', dateFilter)
    return filtered.reduce((sum, v) => sum + (v.total || v.monto || 0), 0)
  }, [ventasLog, dateFilter])

  // Total compras del periodo
  const totalCompras = useMemo(() => {
    const filtered = filterByDate(compras, 'fecha', dateFilter)
    return filtered.reduce((sum, c) => sum + (c.total || 0), 0)
  }, [compras, dateFilter])

  // Mermas filtradas
  const filteredMermas = useMemo(() => {
    let list = filterByDate(mermas, 'fecha', dateFilter)
    if (filterTipo) list = list.filter(m => m.tipo === filterTipo)
    if (searchMerma.trim()) {
      const q = searchMerma.toLowerCase()
      list = list.filter(m =>
        (m.insumoNombre || '').toLowerCase().includes(q) ||
        (m.responsable || '').toLowerCase().includes(q) ||
        (m.notas || '').toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  }, [mermas, dateFilter, filterTipo, searchMerma])

  // Costo total de merma del periodo
  const costoTotalMerma = useMemo(() => {
    const filtered = filterByDate(mermas, 'fecha', dateFilter)
    return filtered.reduce((sum, m) => sum + (m.costoTotal || 0), 0)
  }, [mermas, dateFilter])

  // Porcentaje de merma vs base
  const porcentajeMerma = useMemo(() => {
    const base = (configMermas.baseCalculo || 'ventas') === 'ventas' ? totalVentas : totalCompras
    if (base === 0) return 0
    return (costoTotalMerma / base) * 100
  }, [costoTotalMerma, totalVentas, totalCompras, configMermas])

  // Límite configurado
  const limitePermitido = configMermas.limitePorcentaje || 3
  const excedeLimite = porcentajeMerma > limitePermitido

  // Merma por tipo
  const mermaPorTipo = useMemo(() => {
    const filtered = filterByDate(mermas, 'fecha', dateFilter)
    const result = {}
    TIPOS_MERMA.forEach(t => { result[t.value] = { count: 0, costo: 0 } })
    filtered.forEach(m => {
      if (!result[m.tipo]) result[m.tipo] = { count: 0, costo: 0 }
      result[m.tipo].count++
      result[m.tipo].costo += m.costoTotal || 0
    })
    return result
  }, [mermas, dateFilter])

  // Top insumos con más merma
  const topInsumosMerma = useMemo(() => {
    const filtered = filterByDate(mermas, 'fecha', dateFilter)
    const map = {}
    filtered.forEach(m => {
      if (!map[m.insumoId]) {
        map[m.insumoId] = { insumoId: m.insumoId, nombre: m.insumoNombre, totalCosto: 0, totalCantidad: 0, count: 0, unidad: m.unidad }
      }
      map[m.insumoId].totalCosto += m.costoTotal || 0
      map[m.insumoId].totalCantidad += m.cantidad || 0
      map[m.insumoId].count++
    })
    return Object.values(map).sort((a, b) => b.totalCosto - a.totalCosto).slice(0, 10)
  }, [mermas, dateFilter])

  // Stats
  const stats = useMemo(() => {
    const filtered = filterByDate(mermas, 'fecha', dateFilter)
    return {
      totalRegistros: filtered.length,
      costoTotal: costoTotalMerma,
      porcentaje: porcentajeMerma,
      excede: excedeLimite
    }
  }, [mermas, dateFilter, costoTotalMerma, porcentajeMerma, excedeLimite])

  // ══════════════════════════════════════════════════════════
  //  FORM HANDLERS
  // ══════════════════════════════════════════════════════════
  const filteredInsumoDropdown = insumos.filter(i =>
    (i.nombre || '').toLowerCase().includes(insumoSearch.toLowerCase())
  )

  function handleNew() {
    setEditingId(null)
    setFecha(new Date().toISOString().split('T')[0])
    setTipo('operativa')
    setInsumoSearch('')
    setInsumoId('')
    setCantidad('')
    setUnidad('')
    setCostoUnitario(0)
    setResponsable('')
    setNotas('')
    setShowForm(true)
  }

  function handleEdit(m) {
    setEditingId(m.id)
    setFecha(m.fecha)
    setTipo(m.tipo)
    setInsumoSearch(m.insumoNombre || '')
    setInsumoId(m.insumoId || '')
    setCantidad(m.cantidad || '')
    setUnidad(m.unidad || '')
    setCostoUnitario(m.costoUnitario || 0)
    setResponsable(m.responsable || '')
    setNotas(m.notas || '')
    setShowForm(true)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
  }

  function handleInsumoSelect(ins) {
    setInsumoSearch(ins.nombre)
    setInsumoId(ins.id)
    setUnidad(ins.unidad)
    setCostoUnitario(ins.costoPromedio || ins.costoNeto || 0)
    setShowInsumoDropdown(false)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!insumoId) {
      showMessage('Seleccione un insumo del catálogo.')
      return
    }
    const cantidadNum = parseFloat(cantidad) || 0
    if (cantidadNum <= 0) {
      showMessage('La cantidad debe ser mayor a cero.')
      return
    }

    const costoTotal = cantidadNum * costoUnitario

    const data = {
      fecha,
      tipo,
      insumoId,
      insumoNombre: insumoSearch,
      cantidad: cantidadNum,
      unidad,
      costoUnitario,
      costoTotal: Math.round(costoTotal * 100) / 100,
      responsable,
      notas,
      creadoEn: editingId ? undefined : new Date().toISOString()
    }

    // Remove undefined keys
    Object.keys(data).forEach(k => data[k] === undefined && delete data[k])

    if (editingId) {
      updateMerma(editingId, data)
    } else {
      addMerma(data)
    }

    // Check limit alert
    const newTotal = costoTotalMerma + (editingId ? 0 : costoTotal)
    const base = (configMermas.baseCalculo || 'ventas') === 'ventas' ? totalVentas : totalCompras
    if (base > 0) {
      const newPct = (newTotal / base) * 100
      if (newPct > limitePermitido) {
        showMessage(`🚨 ALERTA CRÍTICA: La merma acumulada (${newPct.toFixed(1)}%) EXCEDE el límite permitido de ${limitePermitido}%. Revise operaciones inmediatamente.`)
      }
    }

    setShowForm(false)
    setEditingId(null)
  }

  // ── Config submit ──────────────────────────────────────────
  function handleSaveConfig(e) {
    e.preventDefault()
    setConfigMermas({
      limitePorcentaje: parseFloat(cfgLimitePct) || 3,
      baseCalculo: cfgBaseCalculo,
      alertaEmail: cfgAlertaEmail
    })
  }

  // ══════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Mermas</h2>
          <p className="text-slate-500">Registro y control de desperdicios, con alertas de límite permitido.</p>
        </div>
        <button
          onClick={handleNew}
          className="bg-rose-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-rose-700 transition-all shadow-lg shadow-rose-200 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-5 h-5" /> REGISTRAR MERMA
        </button>
      </div>

      {/* Critical Alert Banner */}
      {excedeLimite && (
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-5 flex items-start gap-4 animate-pulse">
          <AlertOctagon className="w-8 h-8 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-black text-red-800 text-lg">ALERTA CRÍTICA — Límite de Merma Excedido</h3>
            <p className="text-red-700 text-sm mt-1">
              La merma acumulada representa el <span className="font-black">{porcentajeMerma.toFixed(1)}%</span> de
              las {(configMermas.baseCalculo || 'ventas') === 'ventas' ? 'ventas' : 'compras'},
              superando el límite configurado de <span className="font-black">{limitePermitido}%</span>.
              Diferencia: <span className="font-black">${formatCurrency(costoTotalMerma - (((configMermas.baseCalculo || 'ventas') === 'ventas' ? totalVentas : totalCompras) * limitePermitido / 100))}</span> por encima del permitido.
            </p>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Registros Merma</div>
          <div className="text-2xl font-black text-slate-800">{stats.totalRegistros}</div>
        </div>
        <div className={`glass-card rounded-2xl p-5 ${stats.costoTotal > 0 ? 'border-l-4 border-rose-500' : ''}`}>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Costo Total Merma</div>
          <div className="text-xl font-black text-rose-600">${formatCurrency(stats.costoTotal)}</div>
        </div>
        <div className={`glass-card rounded-2xl p-5 ${excedeLimite ? 'border-l-4 border-red-600 bg-red-50/50' : 'border-l-4 border-emerald-500'}`}>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
            % Merma / {(configMermas.baseCalculo || 'ventas') === 'ventas' ? 'Ventas' : 'Compras'}
          </div>
          <div className={`text-2xl font-black ${excedeLimite ? 'text-red-600' : 'text-emerald-600'}`}>
            {stats.porcentaje.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-400 mt-1">Límite: {limitePermitido}%</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Margen Disponible</div>
          <div className={`text-xl font-black ${excedeLimite ? 'text-red-600' : 'text-emerald-600'}`}>
            ${formatCurrency(Math.max(0, (((configMermas.baseCalculo || 'ventas') === 'ventas' ? totalVentas : totalCompras) * limitePermitido / 100) - costoTotalMerma))}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">antes de alerta</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {[
          { key: 'registro', label: 'Registro', icon: Flame },
          { key: 'analisis', label: 'Análisis', icon: BarChart3 },
          { key: 'config', label: 'Configuración', icon: Settings2 }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              activeTab === tab.key
                ? 'bg-white text-rose-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: REGISTRO                                         */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'registro' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Form Panel */}
          {showForm && (
            <div className="lg:col-span-4 animate-in">
              <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-rose-600 shadow-xl">
                <h4 className="font-bold text-lg text-slate-800 mb-6">
                  {editingId ? 'Editar Merma' : 'Registrar Merma'}
                </h4>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha</label>
                    <input
                      type="date"
                      value={fecha}
                      onChange={e => setFecha(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Tipo de Merma</label>
                    <select
                      value={tipo}
                      onChange={e => setTipo(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200"
                    >
                      {TIPOS_MERMA.map(t => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                    <div className="text-[10px] text-slate-400 mt-1 italic">
                      {TIPOS_MERMA.find(t => t.value === tipo)?.desc}
                    </div>
                  </div>

                  <div className="relative">
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Insumo Afectado</label>
                    <input
                      type="text"
                      value={insumoSearch}
                      onChange={e => {
                        setInsumoSearch(e.target.value)
                        setInsumoId('')
                        setShowInsumoDropdown(true)
                      }}
                      onFocus={() => setShowInsumoDropdown(true)}
                      onBlur={() => setTimeout(() => setShowInsumoDropdown(false), 200)}
                      placeholder="Buscar insumo..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200"
                      required
                    />
                    {showInsumoDropdown && filteredInsumoDropdown.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {filteredInsumoDropdown.map(ins => (
                          <div
                            key={ins.id}
                            onMouseDown={() => handleInsumoSelect(ins)}
                            className="px-4 py-2.5 text-xs hover:bg-rose-50 cursor-pointer font-semibold text-slate-700 flex justify-between"
                          >
                            <span>{ins.nombre}</span>
                            <span className="text-slate-400">{ins.unidad} · ${formatCurrency(ins.costoPromedio || ins.costoNeto || 0)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Cantidad</label>
                      <input
                        type="number"
                        step="0.01"
                        value={cantidad}
                        onChange={e => setCantidad(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 font-bold"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Unidad</label>
                      <input
                        type="text"
                        value={unidad}
                        readOnly
                        className="w-full bg-slate-100 border border-slate-200 px-4 py-3 rounded-xl outline-none text-slate-500 font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Costo Unitario</label>
                      <input
                        type="text"
                        readOnly
                        value={`$${formatCurrency(costoUnitario)}`}
                        className="w-full bg-slate-100 border border-slate-200 px-4 py-3 rounded-xl outline-none text-slate-500 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-rose-600 uppercase italic mb-1 block">Costo Merma</label>
                      <input
                        type="text"
                        readOnly
                        value={`$${formatCurrency((parseFloat(cantidad) || 0) * costoUnitario)}`}
                        className="w-full bg-rose-50 border border-rose-100 text-rose-700 font-bold px-4 py-3 rounded-xl outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Responsable (Opcional)</label>
                    <input
                      type="text"
                      value={responsable}
                      onChange={e => setResponsable(e.target.value)}
                      placeholder="Nombre del responsable..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas (Opcional)</label>
                    <textarea
                      value={notas}
                      onChange={e => setNotas(e.target.value)}
                      rows="2"
                      placeholder="Descripción de la merma..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 resize-none"
                    />
                  </div>

                  <div className="flex gap-2 mt-4">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="w-1/3 bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all cursor-pointer"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      className="w-2/3 bg-rose-600 text-white font-bold py-4 rounded-xl hover:bg-rose-700 transition-all shadow-lg cursor-pointer"
                    >
                      GUARDAR
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Table Panel */}
          <div className={showForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <div id="merma-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
                  Historial de Mermas
                </h4>
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                  <input
                    type="text"
                    value={searchMerma}
                    onChange={e => setSearchMerma(e.target.value)}
                    placeholder="Buscar..."
                    className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-rose-200 w-full sm:w-36"
                  />
                  <select
                    value={filterTipo}
                    onChange={e => setFilterTipo(e.target.value)}
                    className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-rose-200"
                  >
                    <option value="">Todos los tipos</option>
                    {TIPOS_MERMA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                  <DateFilter onChange={setDateFilter} colorClass="focus:ring-rose-200" />
                  <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
                    <button
                      onClick={() => printDataTable('merma-table-panel', 'Historial de Mermas')}
                      className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      title="Imprimir"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => exportTableToExcel('merma-table-panel', 'Mermas')}
                      className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                      title="Exportar Excel"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="db-scroll">
                <table className="w-full text-left border-collapse text-sm min-w-[800px]">
                  <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                    <tr>
                      <th className="px-6 py-4 border-b">Fecha</th>
                      <th className="px-6 py-4 border-b">Tipo</th>
                      <th className="px-6 py-4 border-b">Insumo</th>
                      <th className="px-6 py-4 border-b text-right">Cantidad</th>
                      <th className="px-6 py-4 border-b text-right">Costo Merma</th>
                      <th className="px-6 py-4 border-b">Responsable</th>
                      <th className="px-6 py-4 border-b text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMermas.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-8 text-center text-slate-400 italic">
                          No hay mermas registradas para este filtro.
                        </td>
                      </tr>
                    ) : (
                      filteredMermas.map(m => (
                        <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 text-slate-500 font-bold">{formatDateES(m.fecha)}</td>
                          <td className="px-6 py-4">
                            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${getTipoBadgeClass(m.tipo)}`}>
                              {getTipoLabel(m.tipo)}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-700">{m.insumoNombre}</div>
                            {m.notas && <div className="text-[10px] text-slate-400 italic">{m.notas}</div>}
                          </td>
                          <td className="px-6 py-4 text-right text-slate-600 font-bold">
                            {(m.cantidad || 0).toFixed(2)} <span className="text-slate-400 text-xs">{m.unidad}</span>
                          </td>
                          <td className="px-6 py-4 text-right font-black text-rose-600">
                            ${formatCurrency(m.costoTotal)}
                          </td>
                          <td className="px-6 py-4 text-slate-500 text-xs">{m.responsable || '—'}</td>
                          <td className="px-6 py-4 text-right space-x-2">
                            <button
                              onClick={() => handleEdit(m)}
                              className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer inline-flex items-center"
                              title="Editar"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteModal({ open: true, id: m.id })}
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
                  {filteredMermas.length > 0 && (
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                      <tr>
                        <td colSpan="4" className="px-6 py-4 text-right text-xs font-bold text-slate-500 uppercase">
                          Total Periodo:
                        </td>
                        <td className="px-6 py-4 text-right font-black text-rose-700 text-lg">
                          ${formatCurrency(filteredMermas.reduce((s, m) => s + (m.costoTotal || 0), 0))}
                        </td>
                        <td colSpan="2"></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: ANÁLISIS                                         */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'analisis' && (
        <div className="space-y-6">
          {/* Merma por Tipo */}
          <div className="glass-card rounded-3xl p-6 sm:p-8">
            <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest mb-6">Desglose por Tipo de Merma</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {TIPOS_MERMA.map(t => {
                const data = mermaPorTipo[t.value] || { count: 0, costo: 0 }
                if (data.count === 0) return null
                const pctOfTotal = costoTotalMerma > 0 ? (data.costo / costoTotalMerma * 100) : 0
                return (
                  <div key={t.value} className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${getTipoBadgeClass(t.value)}`}>
                        {t.label}
                      </span>
                    </div>
                    <div className="text-xl font-black text-slate-800">${formatCurrency(data.costo)}</div>
                    <div className="text-xs text-slate-400 mt-1">{data.count} registros · {pctOfTotal.toFixed(1)}% del total</div>
                    {/* Mini bar */}
                    <div className="mt-3 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-500 rounded-full transition-all"
                        style={{ width: `${Math.min(100, pctOfTotal)}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Top Insumos */}
          <div className="glass-card rounded-3xl overflow-hidden shadow-sm">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-rose-500" />
                Top 10 Insumos con Mayor Merma
              </h4>
            </div>
            <div className="db-scroll">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-3 border-b w-8">#</th>
                    <th className="px-6 py-3 border-b">Insumo</th>
                    <th className="px-6 py-3 border-b text-center">Registros</th>
                    <th className="px-6 py-3 border-b text-right">Cantidad Total</th>
                    <th className="px-6 py-3 border-b text-right">Costo Total</th>
                    <th className="px-6 py-3 border-b">% del Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topInsumosMerma.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay datos de merma para analizar.
                      </td>
                    </tr>
                  ) : (
                    topInsumosMerma.map((item, idx) => {
                      const pct = costoTotalMerma > 0 ? (item.totalCosto / costoTotalMerma * 100) : 0
                      return (
                        <tr key={item.insumoId} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-3 text-slate-400 font-bold">{idx + 1}</td>
                          <td className="px-6 py-3 font-semibold text-slate-700">{item.nombre}</td>
                          <td className="px-6 py-3 text-center text-slate-500">{item.count}</td>
                          <td className="px-6 py-3 text-right text-slate-600 font-bold">
                            {item.totalCantidad.toFixed(2)} <span className="text-xs text-slate-400">{item.unidad}</span>
                          </td>
                          <td className="px-6 py-3 text-right font-black text-rose-600">${formatCurrency(item.totalCosto)}</td>
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden max-w-24">
                                <div
                                  className="h-full bg-rose-500 rounded-full"
                                  style={{ width: `${Math.min(100, pct)}%` }}
                                />
                              </div>
                              <span className="text-xs text-slate-500 font-bold w-12 text-right">{pct.toFixed(1)}%</span>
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

          {/* Merma vs Ventas gauge */}
          <div className="glass-card rounded-3xl p-6 sm:p-8">
            <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest mb-4">Indicador Merma vs {(configMermas.baseCalculo || 'ventas') === 'ventas' ? 'Ventas' : 'Compras'}</h4>
            <div className="flex flex-col sm:flex-row items-center gap-8">
              {/* Gauge visual */}
              <div className="relative w-48 h-48">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                  <circle
                    cx="60" cy="60" r="50" fill="none"
                    stroke={excedeLimite ? '#dc2626' : '#16a34a'}
                    strokeWidth="10"
                    strokeDasharray={`${Math.min(100, porcentajeMerma / (limitePermitido * 2) * 100) * 3.14} 314`}
                    strokeLinecap="round"
                  />
                  {/* Limit marker */}
                  <circle
                    cx="60" cy="60" r="50" fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeDasharray={`2 ${(limitePermitido / (limitePermitido * 2) * 100) * 3.14 - 2}`}
                    strokeDashoffset={`-${(limitePermitido / (limitePermitido * 2) * 100) * 3.14 - 1}`}
                    opacity="0.6"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`text-3xl font-black ${excedeLimite ? 'text-red-600' : 'text-emerald-600'}`}>
                    {porcentajeMerma.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">de {limitePermitido}% máx</span>
                </div>
              </div>
              {/* Summary text */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${excedeLimite ? 'bg-red-500' : 'bg-emerald-500'}`} />
                  <span className="text-sm text-slate-600">
                    <span className="font-bold">Merma acumulada:</span> ${formatCurrency(costoTotalMerma)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-amber-500" />
                  <span className="text-sm text-slate-600">
                    <span className="font-bold">Límite permitido ({limitePermitido}%):</span> ${formatCurrency(((configMermas.baseCalculo || 'ventas') === 'ventas' ? totalVentas : totalCompras) * limitePermitido / 100)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-slate-300" />
                  <span className="text-sm text-slate-600">
                    <span className="font-bold">Base ({(configMermas.baseCalculo || 'ventas') === 'ventas' ? 'Ventas' : 'Compras'}):</span> ${formatCurrency((configMermas.baseCalculo || 'ventas') === 'ventas' ? totalVentas : totalCompras)}
                  </span>
                </div>
                {excedeLimite && (
                  <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3 mt-2">
                    <ShieldAlert className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <span className="text-xs text-red-700 font-bold">
                      Se recomienda revisar procesos operativos, verificar almacenamiento y capacitar al personal para reducir desperdicios.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: CONFIGURACIÓN                                    */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'config' && (
        <div className="max-w-xl">
          <div className="glass-card rounded-3xl p-8 border-t-4 border-rose-600 shadow-xl">
            <h4 className="font-bold text-lg text-slate-800 mb-2">Configuración de Límites</h4>
            <p className="text-sm text-slate-400 mb-6">Define el tope máximo de merma aceptable. Cuando se exceda, el sistema disparará una alerta crítica.</p>
            <form onSubmit={handleSaveConfig} className="space-y-5">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Límite Máximo de Merma (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="100"
                  value={cfgLimitePct}
                  onChange={e => setCfgLimitePct(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 font-bold text-lg"
                />
                <div className="text-[10px] text-slate-400 mt-1">
                  Porcentaje máximo de merma permitido respecto a la base seleccionada.
                  Restaurantes típicamente manejan entre 2% y 5%.
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Base de Cálculo</label>
                <div className="flex gap-3">
                  <label className={`flex-1 flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    cfgBaseCalculo === 'ventas' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}>
                    <input
                      type="radio"
                      name="base"
                      value="ventas"
                      checked={cfgBaseCalculo === 'ventas'}
                      onChange={e => setCfgBaseCalculo(e.target.value)}
                      className="accent-rose-600"
                    />
                    <div>
                      <div className="font-bold text-sm text-slate-700">Ventas</div>
                      <div className="text-[10px] text-slate-400">% merma sobre ingreso total</div>
                    </div>
                  </label>
                  <label className={`flex-1 flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    cfgBaseCalculo === 'compras' ? 'border-rose-500 bg-rose-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}>
                    <input
                      type="radio"
                      name="base"
                      value="compras"
                      checked={cfgBaseCalculo === 'compras'}
                      onChange={e => setCfgBaseCalculo(e.target.value)}
                      className="accent-rose-600"
                    />
                    <div>
                      <div className="font-bold text-sm text-slate-700">Compras</div>
                      <div className="text-[10px] text-slate-400">% merma sobre costo total</div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <div className="text-[10px] font-bold text-slate-400 uppercase mb-2">Vista Previa del Límite</div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">
                    Con el límite de <span className="font-black text-rose-600">{cfgLimitePct}%</span> sobre{' '}
                    {cfgBaseCalculo === 'ventas' ? 'ventas' : 'compras'} actuales:
                  </span>
                </div>
                <div className="text-xl font-black text-slate-800 mt-2">
                  Tope: ${formatCurrency((cfgBaseCalculo === 'ventas' ? totalVentas : totalCompras) * (parseFloat(cfgLimitePct) || 3) / 100)}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Actualmente consumido: ${formatCurrency(costoTotalMerma)} ({porcentajeMerma.toFixed(1)}%)
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-rose-600 text-white font-bold py-4 rounded-xl hover:bg-rose-700 transition-all shadow-lg cursor-pointer"
              >
                GUARDAR CONFIGURACIÓN
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      <DeleteModal
        open={deleteModal.open}
        text="¿Desea eliminar este registro de merma? Se actualizarán los totales acumulados."
        onConfirm={() => {
          deleteItem('merma', deleteModal.id)
          setDeleteModal({ open: false, id: null })
        }}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />
    </div>
  )
}
