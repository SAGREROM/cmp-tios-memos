import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES, GRUPOS } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import {
  Printer, FileSpreadsheet, Trash2, Pencil, ClipboardList,
  AlertTriangle, CheckCircle2, Settings2, Plus, ChevronDown,
  ChevronUp, Eye, Package, ArrowDownUp, Filter
} from 'lucide-react'

// ── Location presets for grouping ────────────────────────────
const UBICACIONES_DEFAULT = [
  'Refrigerador Principal', 'Refrigerador Secundario', 'Congelador',
  'Rack Abarrotes', 'Rack Bebidas', 'Barra', 'Almacén Seco', 'Otro'
]

// ── Tolerance threshold for discrepancy alerts ───────────────
const TOLERANCIA_DEFAULT = 10 // percent

export default function InventariosSection() {
  const {
    insumos, presentaciones, compras, ventasLog, productos,
    inventarios, formatosInventario,
    addInventario, updateInventario,
    addFormatoInventario, updateFormatoInventario,
    deleteItem, showMessage,
    fetchInventarios, fetchFormatosInventario, fetchCompras, fetchVentasLog,
  } = useApp()

  // Load on-demand data on mount
  useEffect(() => {
    fetchInventarios()
    fetchFormatosInventario()
    fetchCompras()
    fetchVentasLog()
  }, [fetchInventarios, fetchFormatosInventario, fetchCompras, fetchVentasLog])

  // ── Tab state ──────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('conteo') // 'conteo' | 'formatos' | 'historial'

  // ── Conteo (count) form state ──────────────────────────────
  const [showConteoForm, setShowConteoForm] = useState(false)
  const [editingConteoId, setEditingConteoId] = useState(null)
  const [conteoFecha, setConteoFecha] = useState(new Date().toISOString().split('T')[0])
  const [conteoNombre, setConteoNombre] = useState('')
  const [conteoNotas, setConteoNotas] = useState('')
  const [conteoFormatoId, setConteoFormatoId] = useState('')
  const [conteoLineas, setConteoLineas] = useState([])

  // ── Formato form state ─────────────────────────────────────
  const [showFormatoForm, setShowFormatoForm] = useState(false)
  const [editingFormatoId, setEditingFormatoId] = useState(null)
  const [fmtNombre, setFmtNombre] = useState('')
  const [fmtFiltroGrupo, setFmtFiltroGrupo] = useState('')
  const [fmtFiltroProveedor, setFmtFiltroProveedor] = useState('')
  const [fmtUbicaciones, setFmtUbicaciones] = useState([])
  const [fmtOrdenManual, setFmtOrdenManual] = useState([])

  // ── Filters ────────────────────────────────────────────────
  const [dateFilter, setDateFilter] = useState(null)
  const [searchHistorial, setSearchHistorial] = useState('')
  const [conteoFilterGrupo, setConteoFilterGrupo] = useState('')
  const [conteoFilterUbicacion, setConteoFilterUbicacion] = useState('')
  const [conteoSearchInsumo, setConteoSearchInsumo] = useState('')

  // ── Delete modal ───────────────────────────────────────────
  const [deleteModal, setDeleteModal] = useState({ open: false, type: '', id: null })

  // ── Detail view ────────────────────────────────────────────
  const [viewingConteoId, setViewingConteoId] = useState(null)

  // ══════════════════════════════════════════════════════════
  //  INVENTARIO TEÓRICO — calculate expected stock from purchases minus sales
  // ══════════════════════════════════════════════════════════
  const inventarioTeorico = useMemo(() => {
    const teorico = {}

    // Initialize all insumos
    insumos.forEach(ins => {
      teorico[ins.id] = {
        insumoId: ins.id,
        nombre: ins.nombre,
        grupo: ins.grupo,
        unidad: ins.unidad,
        cantidadTeorica: 0,
        costoUnitario: ins.costoPromedio || ins.costoNeto || 0
      }
    })

    // Sum purchases: each compra can have detail lines with insumo linkage
    // For now we estimate from presentaciones bought
    presentaciones.forEach(pres => {
      if (pres.insumoId && teorico[pres.insumoId]) {
        // Each presentacion purchase adds to stock in base units
        const comprasDeEstaPres = compras.filter(c =>
          c.items && c.items.some(item => item.presentacionId === pres.id)
        )
        comprasDeEstaPres.forEach(c => {
          const item = c.items.find(item => item.presentacionId === pres.id)
          if (item) {
            const cantBase = (item.cantidad || 0) * (pres.contenido || 1)
            teorico[pres.insumoId].cantidadTeorica += cantBase
          }
        })
      }
    })

    // Subtract sales: each product sold reduces ingredient stock
    ventasLog.forEach(venta => {
      const items = venta.items || [{ productoId: venta.productoId, cantidad: venta.cantidad || 1 }]
      items.forEach(ventaItem => {
        const prod = productos.find(p => p.id === ventaItem.productoId)
        if (prod && prod.ingredientes) {
          prod.ingredientes.forEach(ing => {
            if (teorico[ing.insumoId]) {
              teorico[ing.insumoId].cantidadTeorica -= (ing.cantidad || 0) * (ventaItem.cantidad || 1)
            }
          })
        }
      })
    })

    return teorico
  }, [insumos, presentaciones, compras, ventasLog, productos])

  // ══════════════════════════════════════════════════════════
  //  FORMAT HELPERS
  // ══════════════════════════════════════════════════════════
  function getInsumosForFormat(formato) {
    let filtered = [...insumos]
    if (formato?.filtroGrupo) {
      filtered = filtered.filter(i => i.grupo === formato.filtroGrupo)
    }
    if (formato?.filtroProveedor) {
      const presIds = presentaciones
        .filter(p => (p.proveedor || '').toLowerCase().includes(formato.filtroProveedor.toLowerCase()))
        .map(p => p.insumoId)
      filtered = filtered.filter(i => presIds.includes(i.id))
    }
    if (formato?.ordenManual && formato.ordenManual.length > 0) {
      const orderMap = {}
      formato.ordenManual.forEach((id, idx) => { orderMap[id] = idx })
      filtered.sort((a, b) => {
        const oa = orderMap[a.id] !== undefined ? orderMap[a.id] : 9999
        const ob = orderMap[b.id] !== undefined ? orderMap[b.id] : 9999
        return oa - ob
      })
    } else {
      filtered.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
    }
    return filtered
  }

  // ══════════════════════════════════════════════════════════
  //  CONTEO — New / Edit / Submit
  // ══════════════════════════════════════════════════════════
  function handleNewConteo() {
    setEditingConteoId(null)
    setConteoFecha(new Date().toISOString().split('T')[0])
    setConteoNombre('')
    setConteoNotas('')
    setConteoFormatoId('')
    // Initialize lines with all insumos
    setConteoLineas(insumos.map(ins => ({
      insumoId: ins.id,
      nombre: ins.nombre,
      grupo: ins.grupo,
      unidad: ins.unidad,
      ubicacion: '',
      cantidadFisica: '',
      cantidadTeorica: inventarioTeorico[ins.id]?.cantidadTeorica || 0
    })))
    setShowConteoForm(true)
  }

  function handleApplyFormat(formatoId) {
    setConteoFormatoId(formatoId)
    const fmt = formatosInventario.find(f => f.id === formatoId)
    if (!fmt) return
    const filteredInsumos = getInsumosForFormat(fmt)
    setConteoLineas(filteredInsumos.map(ins => ({
      insumoId: ins.id,
      nombre: ins.nombre,
      grupo: ins.grupo,
      unidad: ins.unidad,
      ubicacion: fmt.ubicaciones?.[0] || '',
      cantidadFisica: '',
      cantidadTeorica: inventarioTeorico[ins.id]?.cantidadTeorica || 0
    })))
  }

  function handleEditConteo(inv) {
    setEditingConteoId(inv.id)
    setConteoFecha(inv.fecha)
    setConteoNombre(inv.nombre || '')
    setConteoNotas(inv.notas || '')
    setConteoFormatoId(inv.formatoId || '')
    setConteoLineas(inv.lineas || [])
    setShowConteoForm(true)
  }

  function handleLineChange(idx, field, value) {
    setConteoLineas(prev => {
      const copy = [...prev]
      copy[idx] = { ...copy[idx], [field]: value }
      return copy
    })
  }

  function handleSubmitConteo(e) {
    e.preventDefault()
    if (!conteoNombre.trim()) {
      showMessage('Ingrese un nombre para este conteo.')
      return
    }

    // Calculate discrepancies
    const lineasConDescuadre = conteoLineas.map(l => {
      const fisico = parseFloat(l.cantidadFisica) || 0
      const teorico = l.cantidadTeorica || 0
      const diferencia = fisico - teorico
      const porcentaje = teorico !== 0 ? ((diferencia / Math.abs(teorico)) * 100) : (fisico !== 0 ? 100 : 0)
      return {
        ...l,
        cantidadFisica: fisico,
        diferencia,
        porcentajeDiferencia: Math.round(porcentaje * 100) / 100,
        alerta: Math.abs(porcentaje) > TOLERANCIA_DEFAULT
      }
    })

    const alertasCount = lineasConDescuadre.filter(l => l.alerta).length
    const totalDiferenciaCosto = lineasConDescuadre.reduce((sum, l) => {
      const costo = inventarioTeorico[l.insumoId]?.costoUnitario || 0
      return sum + (l.diferencia * costo)
    }, 0)

    const data = {
      fecha: conteoFecha,
      nombre: conteoNombre,
      notas: conteoNotas,
      formatoId: conteoFormatoId,
      lineas: lineasConDescuadre,
      totalItems: lineasConDescuadre.length,
      alertas: alertasCount,
      diferenciaCostoTotal: Math.round(totalDiferenciaCosto * 100) / 100,
      estado: alertasCount > 0 ? 'Con Descuadres' : 'OK',
      creadoEn: new Date().toISOString()
    }

    if (editingConteoId) {
      updateInventario(editingConteoId, data)
    } else {
      addInventario(data)
    }

    // Show alert if there are discrepancies
    if (alertasCount > 0) {
      showMessage(`⚠️ ALERTA: Se detectaron ${alertasCount} descuadres. Diferencia en costo: $${formatCurrency(Math.abs(totalDiferenciaCosto))}`)
    }

    setShowConteoForm(false)
    setEditingConteoId(null)
  }

  function handleCancelConteo() {
    setShowConteoForm(false)
    setEditingConteoId(null)
  }

  // ══════════════════════════════════════════════════════════
  //  FORMATOS — New / Edit / Submit
  // ══════════════════════════════════════════════════════════
  function handleNewFormato() {
    setEditingFormatoId(null)
    setFmtNombre('')
    setFmtFiltroGrupo('')
    setFmtFiltroProveedor('')
    setFmtUbicaciones([])
    setFmtOrdenManual([])
    setShowFormatoForm(true)
  }

  function handleEditFormato(fmt) {
    setEditingFormatoId(fmt.id)
    setFmtNombre(fmt.nombre || '')
    setFmtFiltroGrupo(fmt.filtroGrupo || '')
    setFmtFiltroProveedor(fmt.filtroProveedor || '')
    setFmtUbicaciones(fmt.ubicaciones || [])
    setFmtOrdenManual(fmt.ordenManual || [])
    setShowFormatoForm(true)
  }

  function handleSubmitFormato(e) {
    e.preventDefault()
    if (!fmtNombre.trim()) {
      showMessage('Ingrese un nombre para el formato.')
      return
    }
    const data = {
      nombre: fmtNombre,
      filtroGrupo: fmtFiltroGrupo,
      filtroProveedor: fmtFiltroProveedor,
      ubicaciones: fmtUbicaciones,
      ordenManual: fmtOrdenManual
    }
    if (editingFormatoId) {
      updateFormatoInventario(editingFormatoId, data)
    } else {
      addFormatoInventario(data)
    }
    setShowFormatoForm(false)
    setEditingFormatoId(null)
  }

  function handleAddUbicacion(ub) {
    if (ub && !fmtUbicaciones.includes(ub)) {
      setFmtUbicaciones(prev => [...prev, ub])
    }
  }

  function handleRemoveUbicacion(ub) {
    setFmtUbicaciones(prev => prev.filter(u => u !== ub))
  }

  // ══════════════════════════════════════════════════════════
  //  HISTORIAL — filtered and sorted
  // ══════════════════════════════════════════════════════════
  const filteredHistorial = useMemo(() => {
    let list = filterByDate(inventarios, 'fecha', dateFilter)
    if (searchHistorial.trim()) {
      const q = searchHistorial.toLowerCase()
      list = list.filter(inv =>
        (inv.nombre || '').toLowerCase().includes(q) ||
        (inv.notas || '').toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  }, [inventarios, dateFilter, searchHistorial])

  // ── Conteo lines filtering ─────────────────────────────────
  const filteredConteoLineas = useMemo(() => {
    let lines = conteoLineas
    if (conteoFilterGrupo) {
      lines = lines.filter(l => l.grupo === conteoFilterGrupo)
    }
    if (conteoFilterUbicacion) {
      lines = lines.filter(l => l.ubicacion === conteoFilterUbicacion)
    }
    if (conteoSearchInsumo.trim()) {
      const q = conteoSearchInsumo.toLowerCase()
      lines = lines.filter(l => (l.nombre || '').toLowerCase().includes(q))
    }
    return lines
  }, [conteoLineas, conteoFilterGrupo, conteoFilterUbicacion, conteoSearchInsumo])

  // ── Summary stats ──────────────────────────────────────────
  const stats = useMemo(() => {
    const totalConteos = inventarios.length
    const ultimoConteo = inventarios.length > 0
      ? [...inventarios].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0]
      : null
    const totalAlertas = inventarios.reduce((s, inv) => s + (inv.alertas || 0), 0)
    const totalDiferencia = inventarios.reduce((s, inv) => s + Math.abs(inv.diferenciaCostoTotal || 0), 0)
    return { totalConteos, ultimoConteo, totalAlertas, totalDiferencia }
  }, [inventarios])

  // ══════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Inventarios</h2>
          <p className="text-slate-500">Control de existencias, conteos físicos y alertas de descuadre.</p>
        </div>
        <button
          onClick={handleNewConteo}
          className="bg-indigo-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-5 h-5" /> NUEVO CONTEO
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total Conteos</div>
          <div className="text-2xl font-black text-slate-800">{stats.totalConteos}</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Último Conteo</div>
          <div className="text-lg font-bold text-slate-700">
            {stats.ultimoConteo ? formatDateES(stats.ultimoConteo.fecha) : '—'}
          </div>
        </div>
        <div className={`glass-card rounded-2xl p-5 ${stats.totalAlertas > 0 ? 'border-l-4 border-amber-500' : ''}`}>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Alertas Acumuladas</div>
          <div className={`text-2xl font-black ${stats.totalAlertas > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {stats.totalAlertas}
          </div>
        </div>
        <div className={`glass-card rounded-2xl p-5 ${stats.totalDiferencia > 0 ? 'border-l-4 border-red-500' : ''}`}>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Diferencia en Costo</div>
          <div className={`text-xl font-black ${stats.totalDiferencia > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
            ${formatCurrency(stats.totalDiferencia)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {[
          { key: 'conteo', label: 'Conteo Activo', icon: ClipboardList },
          { key: 'formatos', label: 'Formatos', icon: Settings2 },
          { key: 'historial', label: 'Historial', icon: ArrowDownUp }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              activeTab === tab.key
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: CONTEO ACTIVO                                    */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'conteo' && (
        <>
          {showConteoForm ? (
            <div className="glass-card rounded-3xl border-t-4 border-indigo-600 shadow-xl overflow-hidden">
              <form onSubmit={handleSubmitConteo}>
                {/* Conteo Header */}
                <div className="p-6 sm:p-8 border-b border-slate-100">
                  <h3 className="font-bold text-lg text-slate-800 mb-4">
                    {editingConteoId ? 'Editar Conteo' : 'Nuevo Conteo de Inventario'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha</label>
                      <input
                        type="date"
                        value={conteoFecha}
                        onChange={e => setConteoFecha(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre del Conteo</label>
                      <input
                        type="text"
                        value={conteoNombre}
                        onChange={e => setConteoNombre(e.target.value)}
                        placeholder="Ej. Conteo semanal Lunes"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Formato</label>
                      <select
                        value={conteoFormatoId}
                        onChange={e => handleApplyFormat(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                      >
                        <option value="">Todos los insumos</option>
                        {formatosInventario.map(f => (
                          <option key={f.id} value={f.id}>{f.nombre}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas</label>
                      <input
                        type="text"
                        value={conteoNotas}
                        onChange={e => setConteoNotas(e.target.value)}
                        placeholder="Observaciones generales..."
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Conteo Filters */}
                <div className="px-6 sm:px-8 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
                  <input
                    type="text"
                    value={conteoSearchInsumo}
                    onChange={e => setConteoSearchInsumo(e.target.value)}
                    placeholder="Buscar insumo..."
                    className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-200 w-full sm:w-48"
                  />
                  <select
                    value={conteoFilterGrupo}
                    onChange={e => setConteoFilterGrupo(e.target.value)}
                    className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                  >
                    <option value="">Todos los grupos</option>
                    {GRUPOS.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                  <select
                    value={conteoFilterUbicacion}
                    onChange={e => setConteoFilterUbicacion(e.target.value)}
                    className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                  >
                    <option value="">Todas ubicaciones</option>
                    {UBICACIONES_DEFAULT.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <div className="text-xs text-slate-400 font-bold ml-auto">
                    {filteredConteoLineas.length} de {conteoLineas.length} items
                  </div>
                </div>

                {/* Conteo Lines Table */}
                <div className="db-scroll">
                  <table className="w-full text-left border-collapse text-sm min-w-[800px]">
                    <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase sticky top-0">
                      <tr>
                        <th className="px-4 py-3 border-b w-8">#</th>
                        <th className="px-4 py-3 border-b">Insumo</th>
                        <th className="px-4 py-3 border-b">Grupo</th>
                        <th className="px-4 py-3 border-b">Ubicación</th>
                        <th className="px-4 py-3 border-b">Unidad</th>
                        <th className="px-4 py-3 border-b text-right">Teórico</th>
                        <th className="px-4 py-3 border-b text-center" style={{ minWidth: 120 }}>Físico (Conteo)</th>
                        <th className="px-4 py-3 border-b text-right">Diferencia</th>
                        <th className="px-4 py-3 border-b text-center">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredConteoLineas.length === 0 ? (
                        <tr>
                          <td colSpan="9" className="px-6 py-8 text-center text-slate-400 italic">
                            No hay insumos para mostrar con los filtros actuales.
                          </td>
                        </tr>
                      ) : (
                        filteredConteoLineas.map((linea, idx) => {
                          const realIdx = conteoLineas.findIndex(l => l.insumoId === linea.insumoId)
                          const fisico = parseFloat(linea.cantidadFisica) || 0
                          const teorico = linea.cantidadTeorica || 0
                          const diff = fisico - teorico
                          const pct = teorico !== 0 ? ((diff / Math.abs(teorico)) * 100) : 0
                          const hasAlert = linea.cantidadFisica !== '' && Math.abs(pct) > TOLERANCIA_DEFAULT

                          return (
                            <tr key={linea.insumoId} className={`transition-colors ${hasAlert ? 'bg-red-50/60' : 'hover:bg-slate-50/50'}`}>
                              <td className="px-4 py-2.5 text-slate-400 text-xs">{idx + 1}</td>
                              <td className="px-4 py-2.5 font-semibold text-slate-700">{linea.nombre}</td>
                              <td className="px-4 py-2.5 text-xs text-slate-500">{linea.grupo}</td>
                              <td className="px-4 py-2.5">
                                <select
                                  value={linea.ubicacion || ''}
                                  onChange={e => handleLineChange(realIdx, 'ubicacion', e.target.value)}
                                  className="bg-slate-50 border border-slate-200 px-2 py-1.5 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-200 w-full"
                                >
                                  <option value="">—</option>
                                  {UBICACIONES_DEFAULT.map(u => <option key={u} value={u}>{u}</option>)}
                                </select>
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-400 font-bold">{linea.unidad}</td>
                              <td className="px-4 py-2.5 text-right text-slate-500 font-medium">
                                {teorico.toFixed(2)}
                              </td>
                              <td className="px-4 py-2.5">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={linea.cantidadFisica}
                                  onChange={e => handleLineChange(realIdx, 'cantidadFisica', e.target.value)}
                                  placeholder="0.00"
                                  className={`w-full text-center font-bold px-3 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-indigo-200 ${
                                    hasAlert
                                      ? 'bg-red-50 border-red-300 text-red-700'
                                      : 'bg-white border-slate-200 text-slate-800'
                                  }`}
                                />
                              </td>
                              <td className={`px-4 py-2.5 text-right font-bold text-sm ${
                                linea.cantidadFisica === '' ? 'text-slate-300' :
                                diff > 0 ? 'text-emerald-600' :
                                diff < 0 ? 'text-red-600' : 'text-slate-500'
                              }`}>
                                {linea.cantidadFisica === '' ? '—' : (
                                  <>
                                    {diff > 0 ? '+' : ''}{diff.toFixed(2)}
                                    <span className="text-[10px] ml-1 font-normal">
                                      ({pct > 0 ? '+' : ''}{pct.toFixed(1)}%)
                                    </span>
                                  </>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-center">
                                {linea.cantidadFisica === '' ? (
                                  <span className="text-slate-300 text-xs">Pendiente</span>
                                ) : hasAlert ? (
                                  <span className="inline-flex items-center gap-1 text-red-600 text-xs font-bold bg-red-100 px-2 py-1 rounded-full">
                                    <AlertTriangle className="w-3 h-3" /> Descuadre
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold bg-emerald-100 px-2 py-1 rounded-full">
                                    <CheckCircle2 className="w-3 h-3" /> OK
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Conteo Actions */}
                <div className="p-6 sm:p-8 border-t border-slate-100 flex flex-col sm:flex-row gap-3 justify-between items-center bg-slate-50">
                  <div className="text-sm text-slate-500">
                    <span className="font-bold">{conteoLineas.filter(l => l.cantidadFisica !== '').length}</span>
                    {' '}de{' '}
                    <span className="font-bold">{conteoLineas.length}</span>
                    {' '}items contados
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={handleCancelConteo}
                      className="bg-slate-100 text-slate-700 font-bold px-6 py-3 rounded-xl hover:bg-slate-200 transition-all cursor-pointer"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      className="bg-indigo-600 text-white font-bold px-8 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg cursor-pointer"
                    >
                      GUARDAR CONTEO
                    </button>
                  </div>
                </div>
              </form>
            </div>
          ) : (
            <div className="glass-card rounded-3xl p-10 text-center">
              <ClipboardList className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-slate-600 mb-2">No hay conteo activo</h3>
              <p className="text-slate-400 mb-6">Haga clic en "Nuevo Conteo" para iniciar un inventario físico o seleccione uno del historial para editarlo.</p>
              <button
                onClick={handleNewConteo}
                className="bg-indigo-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 cursor-pointer"
              >
                <Plus className="w-5 h-5 inline mr-2" /> INICIAR CONTEO
              </button>
            </div>
          )}
        </>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: FORMATOS                                         */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'formatos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Format Form */}
          {showFormatoForm && (
            <div className="lg:col-span-4 animate-in">
              <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-indigo-600 shadow-xl">
                <h4 className="font-bold text-lg text-slate-800 mb-6">
                  {editingFormatoId ? 'Editar Formato' : 'Nuevo Formato de Conteo'}
                </h4>
                <form onSubmit={handleSubmitFormato} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre del Formato</label>
                    <input
                      type="text"
                      value={fmtNombre}
                      onChange={e => setFmtNombre(e.target.value)}
                      placeholder="Ej. Conteo Refrigerador"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Filtrar por Grupo</label>
                    <select
                      value={fmtFiltroGrupo}
                      onChange={e => setFmtFiltroGrupo(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                    >
                      <option value="">Todos los grupos</option>
                      {GRUPOS.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Filtrar por Proveedor</label>
                    <input
                      type="text"
                      value={fmtFiltroProveedor}
                      onChange={e => setFmtFiltroProveedor(e.target.value)}
                      placeholder="Nombre del proveedor..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Ubicaciones / Agrupaciones</label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {fmtUbicaciones.map(ub => (
                        <span key={ub} className="bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                          {ub}
                          <button type="button" onClick={() => handleRemoveUbicacion(ub)} className="hover:text-red-600 cursor-pointer">&times;</button>
                        </span>
                      ))}
                    </div>
                    <select
                      onChange={e => { handleAddUbicacion(e.target.value); e.target.value = '' }}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                      defaultValue=""
                    >
                      <option value="" disabled>Agregar ubicación...</option>
                      {UBICACIONES_DEFAULT.filter(u => !fmtUbicaciones.includes(u)).map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>

                  {/* Preview */}
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-400 uppercase mb-2">Vista Previa — Insumos incluidos</div>
                    <div className="text-sm font-bold text-indigo-700">
                      {getInsumosForFormat({ filtroGrupo: fmtFiltroGrupo, filtroProveedor: fmtFiltroProveedor }).length} insumos
                    </div>
                    <div className="text-xs text-slate-400 mt-1 max-h-24 overflow-y-auto">
                      {getInsumosForFormat({ filtroGrupo: fmtFiltroGrupo, filtroProveedor: fmtFiltroProveedor })
                        .slice(0, 10)
                        .map(i => i.nombre)
                        .join(', ')}
                      {getInsumosForFormat({ filtroGrupo: fmtFiltroGrupo, filtroProveedor: fmtFiltroProveedor }).length > 10 && '...'}
                    </div>
                  </div>

                  <div className="flex gap-2 mt-4">
                    <button
                      type="button"
                      onClick={() => { setShowFormatoForm(false); setEditingFormatoId(null) }}
                      className="w-1/3 bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all cursor-pointer"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      className="w-2/3 bg-indigo-600 text-white font-bold py-4 rounded-xl hover:bg-indigo-700 transition-all shadow-lg cursor-pointer"
                    >
                      GUARDAR
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Formats List */}
          <div className={showFormatoForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <div className="glass-card rounded-3xl overflow-hidden shadow-sm">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
                  Formatos de Conteo Configurados
                </h4>
                <button
                  onClick={handleNewFormato}
                  className="bg-indigo-600 text-white text-xs font-bold px-4 py-2 rounded-lg hover:bg-indigo-700 transition-all cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> NUEVO FORMATO
                </button>
              </div>
              {formatosInventario.length === 0 ? (
                <div className="p-10 text-center text-slate-400 italic">
                  No hay formatos configurados. Cree uno para personalizar el orden de conteo.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {formatosInventario.map(fmt => (
                    <div key={fmt.id} className="px-6 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-slate-50/50 transition-colors">
                      <div>
                        <div className="font-bold text-slate-700">{fmt.nombre}</div>
                        <div className="text-xs text-slate-400 mt-1 flex flex-wrap gap-2">
                          {fmt.filtroGrupo && (
                            <span className="bg-slate-100 px-2 py-0.5 rounded">Grupo: {fmt.filtroGrupo}</span>
                          )}
                          {fmt.filtroProveedor && (
                            <span className="bg-slate-100 px-2 py-0.5 rounded">Prov: {fmt.filtroProveedor}</span>
                          )}
                          {fmt.ubicaciones?.length > 0 && (
                            <span className="bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded">
                              {fmt.ubicaciones.length} ubicación(es)
                            </span>
                          )}
                          <span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded">
                            {getInsumosForFormat(fmt).length} insumos
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEditFormato(fmt)}
                          className="text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
                          title="Editar Formato"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteModal({ open: true, type: 'formatoInventario', id: fmt.id })}
                          className="text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                          title="Eliminar Formato"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: HISTORIAL                                        */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'historial' && (
        <div id="inventario-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
          <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
              Historial de Conteos
            </h4>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
              <input
                type="text"
                value={searchHistorial}
                onChange={e => setSearchHistorial(e.target.value)}
                placeholder="Buscar conteo..."
                className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-200 w-full sm:w-44"
              />
              <DateFilter onChange={setDateFilter} colorClass="focus:ring-indigo-200" />
              <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
                <button
                  onClick={() => printDataTable('inventario-table-panel', 'Historial de Inventarios')}
                  className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  title="Imprimir"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => exportTableToExcel('inventario-table-panel', 'Inventarios')}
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
                  <th className="px-6 py-4 border-b">Nombre</th>
                  <th className="px-6 py-4 border-b text-center">Items</th>
                  <th className="px-6 py-4 border-b text-center">Alertas</th>
                  <th className="px-6 py-4 border-b text-right">Diferencia Costo</th>
                  <th className="px-6 py-4 border-b text-center">Estado</th>
                  <th className="px-6 py-4 border-b text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistorial.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center text-slate-400 italic">
                      No hay conteos registrados.
                    </td>
                  </tr>
                ) : (
                  filteredHistorial.map(inv => (
                    <>
                      <tr key={inv.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 text-slate-500 font-bold">{formatDateES(inv.fecha)}</td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-700">{inv.nombre}</div>
                          {inv.notas && <div className="text-[10px] text-slate-400 italic">{inv.notas}</div>}
                        </td>
                        <td className="px-6 py-4 text-center text-slate-600 font-bold">{inv.totalItems || 0}</td>
                        <td className="px-6 py-4 text-center">
                          {(inv.alertas || 0) > 0 ? (
                            <span className="inline-flex items-center gap-1 text-red-600 text-xs font-bold bg-red-100 px-2.5 py-1 rounded-full">
                              <AlertTriangle className="w-3 h-3" /> {inv.alertas}
                            </span>
                          ) : (
                            <span className="text-emerald-600 text-xs font-bold">0</span>
                          )}
                        </td>
                        <td className={`px-6 py-4 text-right font-bold ${
                          (inv.diferenciaCostoTotal || 0) < 0 ? 'text-red-600' :
                          (inv.diferenciaCostoTotal || 0) > 0 ? 'text-amber-600' : 'text-slate-500'
                        }`}>
                          ${formatCurrency(Math.abs(inv.diferenciaCostoTotal || 0))}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {inv.estado === 'OK' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold bg-emerald-100 px-2.5 py-1 rounded-full">
                              <CheckCircle2 className="w-3 h-3" /> OK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 text-xs font-bold bg-amber-100 px-2.5 py-1 rounded-full">
                              <AlertTriangle className="w-3 h-3" /> Descuadres
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => setViewingConteoId(viewingConteoId === inv.id ? null : inv.id)}
                            className="text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer inline-flex items-center"
                            title="Ver Detalle"
                          >
                            {viewingConteoId === inv.id ? <ChevronUp className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => handleEditConteo(inv)}
                            className="text-slate-400 hover:text-indigo-500 transition-colors cursor-pointer inline-flex items-center"
                            title="Editar"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteModal({ open: true, type: 'inventario', id: inv.id })}
                            className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer inline-flex items-center"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                      {/* Expanded detail */}
                      {viewingConteoId === inv.id && inv.lineas && (
                        <tr key={inv.id + '-detail'}>
                          <td colSpan="7" className="px-6 py-4 bg-slate-50/80">
                            <div className="text-xs font-bold text-slate-500 uppercase mb-3">Detalle del Conteo — {inv.nombre}</div>
                            <div className="overflow-x-auto max-h-80">
                              <table className="w-full text-xs border-collapse">
                                <thead className="text-[9px] font-bold text-slate-400 uppercase bg-white">
                                  <tr>
                                    <th className="px-3 py-2 text-left border-b">Insumo</th>
                                    <th className="px-3 py-2 text-left border-b">Ubicación</th>
                                    <th className="px-3 py-2 text-right border-b">Teórico</th>
                                    <th className="px-3 py-2 text-right border-b">Físico</th>
                                    <th className="px-3 py-2 text-right border-b">Diferencia</th>
                                    <th className="px-3 py-2 text-center border-b">Estado</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {inv.lineas
                                    .filter(l => l.alerta)
                                    .concat(inv.lineas.filter(l => !l.alerta))
                                    .map((l, i) => (
                                      <tr key={i} className={l.alerta ? 'bg-red-50/60' : ''}>
                                        <td className="px-3 py-2 font-semibold text-slate-700">{l.nombre}</td>
                                        <td className="px-3 py-2 text-slate-400">{l.ubicacion || '—'}</td>
                                        <td className="px-3 py-2 text-right text-slate-500">{(l.cantidadTeorica || 0).toFixed(2)} {l.unidad}</td>
                                        <td className="px-3 py-2 text-right font-bold text-slate-700">{(l.cantidadFisica || 0).toFixed(2)} {l.unidad}</td>
                                        <td className={`px-3 py-2 text-right font-bold ${
                                          (l.diferencia || 0) < 0 ? 'text-red-600' :
                                          (l.diferencia || 0) > 0 ? 'text-emerald-600' : 'text-slate-400'
                                        }`}>
                                          {(l.diferencia || 0) > 0 ? '+' : ''}{(l.diferencia || 0).toFixed(2)}
                                          <span className="ml-1 font-normal">({(l.porcentajeDiferencia || 0).toFixed(1)}%)</span>
                                        </td>
                                        <td className="px-3 py-2 text-center">
                                          {l.alerta ? (
                                            <span className="text-red-600 font-bold">Descuadre</span>
                                          ) : (
                                            <span className="text-emerald-600">OK</span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      <DeleteModal
        open={deleteModal.open}
        text={deleteModal.type === 'formatoInventario'
          ? '¿Desea eliminar este formato de conteo?'
          : '¿Desea eliminar este registro de inventario? Se perderá el historial de conteo.'}
        onConfirm={() => {
          deleteItem(deleteModal.type, deleteModal.id)
          setDeleteModal({ open: false, type: '', id: null })
        }}
        onCancel={() => setDeleteModal({ open: false, type: '', id: null })}
      />
    </div>
  )
}
