import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import {
  Printer, FileSpreadsheet, Trash2, Pencil, Plus, Tags,
  ToggleLeft, ToggleRight, BarChart3, Percent, DollarSign,
  Gift, MessageSquareWarning, UserCheck, PartyPopper, Star, Heart, HelpCircle
} from 'lucide-react'

// ── Motivos de descuento ────────────────────────────────────
const MOTIVOS_DESCUENTO = [
  { value: 'cortesia', label: 'Cortesía', icon: Gift, color: 'bg-purple-100 text-purple-700' },
  { value: 'queja', label: 'Queja / Inconformidad', icon: MessageSquareWarning, color: 'bg-red-100 text-red-700' },
  { value: 'empleado', label: 'Empleado / Staff', icon: UserCheck, color: 'bg-blue-100 text-blue-700' },
  { value: 'promocion', label: 'Promoción', icon: Star, color: 'bg-amber-100 text-amber-700' },
  { value: 'cumpleanos', label: 'Cumpleaños', icon: PartyPopper, color: 'bg-pink-100 text-pink-700' },
  { value: 'lealtad', label: 'Cliente Frecuente', icon: Heart, color: 'bg-emerald-100 text-emerald-700' },
  { value: 'otro', label: 'Otro', icon: HelpCircle, color: 'bg-slate-100 text-slate-700' },
]

function getMotivo(value) {
  return MOTIVOS_DESCUENTO.find(m => m.value === value) || MOTIVOS_DESCUENTO[6]
}

export default function DescuentosSection() {
  const {
    descuentos, descuentosAplicados, ventasLog,
    addDescuento, updateDescuento,
    addDescuentoAplicado, updateDescuentoAplicado,
    deleteItem, showMessage,
    fetchDescuentosAplicados, fetchVentasLog,
  } = useApp()

  // Load on-demand data on mount
  useEffect(() => {
    fetchDescuentosAplicados()
    fetchVentasLog()
  }, [fetchDescuentosAplicados, fetchVentasLog])

  // ── Tabs ───────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('catalogo') // 'catalogo' | 'aplicados' | 'analisis'

  // ── Catálogo form ──────────────────────────────────────────
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [nombre, setNombre] = useState('')
  const [motivo, setMotivo] = useState('cortesia')
  const [tipoDescuento, setTipoDescuento] = useState('porcentaje') // 'porcentaje' | 'fijo'
  const [valor, setValor] = useState('')
  const [activo, setActivo] = useState(true)
  const [notasDesc, setNotasDesc] = useState('')

  // ── Aplicado form ──────────────────────────────────────────
  const [showAplicadoForm, setShowAplicadoForm] = useState(false)
  const [editingAplicadoId, setEditingAplicadoId] = useState(null)
  const [apFecha, setApFecha] = useState(new Date().toISOString().split('T')[0])
  const [apDescuentoId, setApDescuentoId] = useState('')
  const [apMontoOriginal, setApMontoOriginal] = useState('')
  const [apCliente, setApCliente] = useState('')
  const [apNotas, setApNotas] = useState('')

  // ── Filters ────────────────────────────────────────────────
  const [dateFilter, setDateFilter] = useState(null)
  const [filterMotivo, setFilterMotivo] = useState('')
  const [searchAplicados, setSearchAplicados] = useState('')

  // ── Delete modal ───────────────────────────────────────────
  const [deleteModal, setDeleteModal] = useState({ open: false, type: '', id: null })

  // ══════════════════════════════════════════════════════════
  //  COMPUTED
  // ══════════════════════════════════════════════════════════

  // Selected descuento for aplicado form
  const selectedDescuento = descuentos.find(d => d.id === apDescuentoId)
  const montoOriginal = parseFloat(apMontoOriginal) || 0
  const montoDescuento = useMemo(() => {
    if (!selectedDescuento) return 0
    if (selectedDescuento.tipoDescuento === 'porcentaje') {
      return montoOriginal * (selectedDescuento.valor / 100)
    }
    return Math.min(selectedDescuento.valor, montoOriginal)
  }, [selectedDescuento, montoOriginal])
  const montoFinal = montoOriginal - montoDescuento

  // Filtered aplicados
  const filteredAplicados = useMemo(() => {
    let list = filterByDate(descuentosAplicados, 'fecha', dateFilter)
    if (filterMotivo) {
      const descIdsForMotivo = descuentos.filter(d => d.motivo === filterMotivo).map(d => d.id)
      list = list.filter(a => descIdsForMotivo.includes(a.descuentoId))
    }
    if (searchAplicados.trim()) {
      const q = searchAplicados.toLowerCase()
      list = list.filter(a =>
        (a.descuentoNombre || '').toLowerCase().includes(q) ||
        (a.cliente || '').toLowerCase().includes(q) ||
        (a.notas || '').toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  }, [descuentosAplicados, dateFilter, filterMotivo, searchAplicados, descuentos])

  // Stats
  const stats = useMemo(() => {
    const filtered = filterByDate(descuentosAplicados, 'fecha', dateFilter)
    const totalDescontado = filtered.reduce((s, a) => s + (a.montoDescuento || 0), 0)
    const totalOriginal = filtered.reduce((s, a) => s + (a.montoOriginal || 0), 0)
    const totalVentasPeriodo = filterByDate(ventasLog, 'fecha', dateFilter).reduce((s, v) => s + (v.total || v.monto || 0), 0)
    const pctImpacto = totalVentasPeriodo > 0 ? (totalDescontado / totalVentasPeriodo * 100) : 0

    return {
      catalogoActivos: descuentos.filter(d => d.activo !== false).length,
      catalogoTotal: descuentos.length,
      aplicadosCount: filtered.length,
      totalDescontado,
      totalOriginal,
      pctImpacto
    }
  }, [descuentos, descuentosAplicados, ventasLog, dateFilter])

  // Análisis por motivo
  const analisisPorMotivo = useMemo(() => {
    const filtered = filterByDate(descuentosAplicados, 'fecha', dateFilter)
    const map = {}
    MOTIVOS_DESCUENTO.forEach(m => { map[m.value] = { count: 0, totalDescontado: 0 } })

    filtered.forEach(a => {
      const desc = descuentos.find(d => d.id === a.descuentoId)
      const mot = desc?.motivo || 'otro'
      if (!map[mot]) map[mot] = { count: 0, totalDescontado: 0 }
      map[mot].count++
      map[mot].totalDescontado += a.montoDescuento || 0
    })

    return Object.entries(map)
      .filter(([, v]) => v.count > 0)
      .sort((a, b) => b[1].totalDescontado - a[1].totalDescontado)
  }, [descuentosAplicados, descuentos, dateFilter])

  // Top descuentos más usados
  const topDescuentos = useMemo(() => {
    const filtered = filterByDate(descuentosAplicados, 'fecha', dateFilter)
    const map = {}
    filtered.forEach(a => {
      if (!map[a.descuentoId]) {
        map[a.descuentoId] = { id: a.descuentoId, nombre: a.descuentoNombre, count: 0, total: 0 }
      }
      map[a.descuentoId].count++
      map[a.descuentoId].total += a.montoDescuento || 0
    })
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 8)
  }, [descuentosAplicados, dateFilter])

  // ══════════════════════════════════════════════════════════
  //  HANDLERS — Catálogo
  // ══════════════════════════════════════════════════════════
  function handleNew() {
    setEditingId(null)
    setNombre('')
    setMotivo('cortesia')
    setTipoDescuento('porcentaje')
    setValor('')
    setActivo(true)
    setNotasDesc('')
    setShowForm(true)
  }

  function handleEdit(desc) {
    setEditingId(desc.id)
    setNombre(desc.nombre || '')
    setMotivo(desc.motivo || 'cortesia')
    setTipoDescuento(desc.tipoDescuento || 'porcentaje')
    setValor(desc.valor || '')
    setActivo(desc.activo !== false)
    setNotasDesc(desc.notas || '')
    setShowForm(true)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) { showMessage('Ingrese un nombre para el descuento.'); return }
    const parsedValor = parseFloat(valor) || 0
    if (parsedValor <= 0) { showMessage('El valor debe ser mayor a cero.'); return }
    if (tipoDescuento === 'porcentaje' && parsedValor > 100) { showMessage('El porcentaje no puede ser mayor a 100%.'); return }

    const data = {
      nombre: nombre.trim(),
      motivo,
      tipoDescuento,
      valor: parsedValor,
      activo,
      notas: notasDesc
    }

    if (editingId) updateDescuento(editingId, data)
    else addDescuento(data)

    setShowForm(false)
    setEditingId(null)
  }

  function handleToggleActivo(desc) {
    updateDescuento(desc.id, { ...desc, activo: !desc.activo })
  }

  // ══════════════════════════════════════════════════════════
  //  HANDLERS — Aplicados
  // ══════════════════════════════════════════════════════════
  function handleNewAplicado() {
    setEditingAplicadoId(null)
    setApFecha(new Date().toISOString().split('T')[0])
    setApDescuentoId('')
    setApMontoOriginal('')
    setApCliente('')
    setApNotas('')
    setShowAplicadoForm(true)
  }

  function handleEditAplicado(ap) {
    setEditingAplicadoId(ap.id)
    setApFecha(ap.fecha)
    setApDescuentoId(ap.descuentoId || '')
    setApMontoOriginal(ap.montoOriginal || '')
    setApCliente(ap.cliente || '')
    setApNotas(ap.notas || '')
    setShowAplicadoForm(true)
  }

  function handleSubmitAplicado(e) {
    e.preventDefault()
    if (!apDescuentoId) { showMessage('Seleccione un descuento del catálogo.'); return }
    if (montoOriginal <= 0) { showMessage('El monto original debe ser mayor a cero.'); return }

    const desc = descuentos.find(d => d.id === apDescuentoId)
    const data = {
      fecha: apFecha,
      descuentoId: apDescuentoId,
      descuentoNombre: desc?.nombre || '',
      motivo: desc?.motivo || '',
      tipoDescuento: desc?.tipoDescuento || 'porcentaje',
      valorDescuento: desc?.valor || 0,
      montoOriginal,
      montoDescuento: Math.round(montoDescuento * 100) / 100,
      montoFinal: Math.round(montoFinal * 100) / 100,
      cliente: apCliente,
      notas: apNotas,
      creadoEn: editingAplicadoId ? undefined : new Date().toISOString()
    }
    Object.keys(data).forEach(k => data[k] === undefined && delete data[k])

    if (editingAplicadoId) updateDescuentoAplicado(editingAplicadoId, data)
    else addDescuentoAplicado(data)

    setShowAplicadoForm(false)
    setEditingAplicadoId(null)
  }

  // ══════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Descuentos</h2>
          <p className="text-slate-500">Gestión centralizada de descuentos por motivo, porcentaje o monto fijo.</p>
        </div>
        <div className="flex gap-3">
          {activeTab === 'aplicados' && (
            <button
              onClick={handleNewAplicado}
              className="bg-violet-600 text-white font-bold px-5 py-3 rounded-xl hover:bg-violet-700 transition-all shadow-lg shadow-violet-200 flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" /> APLICAR DESCUENTO
            </button>
          )}
          {activeTab === 'catalogo' && (
            <button
              onClick={handleNew}
              className="bg-violet-600 text-white font-bold px-5 py-3 rounded-xl hover:bg-violet-700 transition-all shadow-lg shadow-violet-200 flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" /> NUEVO DESCUENTO
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Catálogo</div>
          <div className="text-2xl font-black text-slate-800">{stats.catalogoActivos} <span className="text-sm font-normal text-slate-400">/ {stats.catalogoTotal}</span></div>
          <div className="text-[10px] text-slate-400 mt-1">activos</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Aplicados</div>
          <div className="text-2xl font-black text-slate-800">{stats.aplicadosCount}</div>
          <div className="text-[10px] text-slate-400 mt-1">en el periodo</div>
        </div>
        <div className={`glass-card rounded-2xl p-5 ${stats.totalDescontado > 0 ? 'border-l-4 border-violet-500' : ''}`}>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total Descontado</div>
          <div className="text-xl font-black text-violet-600">${formatCurrency(stats.totalDescontado)}</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Impacto en Ventas</div>
          <div className={`text-2xl font-black ${stats.pctImpacto > 10 ? 'text-amber-600' : 'text-slate-700'}`}>
            {stats.pctImpacto.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-400 mt-1">del ingreso total</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {[
          { key: 'catalogo', label: 'Catálogo', icon: Tags },
          { key: 'aplicados', label: 'Aplicados', icon: DollarSign },
          { key: 'analisis', label: 'Análisis', icon: BarChart3 }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
              activeTab === tab.key
                ? 'bg-white text-violet-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: CATÁLOGO                                         */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'catalogo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {showForm && (
            <div className="lg:col-span-4 animate-in">
              <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-violet-600 shadow-xl">
                <h4 className="font-bold text-lg text-slate-800 mb-6">
                  {editingId ? 'Editar Descuento' : 'Nuevo Descuento'}
                </h4>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre</label>
                    <input
                      type="text"
                      value={nombre}
                      onChange={e => setNombre(e.target.value)}
                      placeholder="Ej. Cortesía del Chef"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Motivo</label>
                    <select
                      value={motivo}
                      onChange={e => setMotivo(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200"
                    >
                      {MOTIVOS_DESCUENTO.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Tipo de Descuento</label>
                    <div className="flex gap-3">
                      <label className={`flex-1 flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        tipoDescuento === 'porcentaje' ? 'border-violet-500 bg-violet-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}>
                        <input
                          type="radio"
                          name="tipo"
                          value="porcentaje"
                          checked={tipoDescuento === 'porcentaje'}
                          onChange={e => setTipoDescuento(e.target.value)}
                          className="accent-violet-600"
                        />
                        <div>
                          <Percent className="w-5 h-5 text-violet-600" />
                          <div className="text-xs font-bold text-slate-700 mt-1">Porcentaje</div>
                        </div>
                      </label>
                      <label className={`flex-1 flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        tipoDescuento === 'fijo' ? 'border-violet-500 bg-violet-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}>
                        <input
                          type="radio"
                          name="tipo"
                          value="fijo"
                          checked={tipoDescuento === 'fijo'}
                          onChange={e => setTipoDescuento(e.target.value)}
                          className="accent-violet-600"
                        />
                        <div>
                          <DollarSign className="w-5 h-5 text-violet-600" />
                          <div className="text-xs font-bold text-slate-700 mt-1">Monto Fijo</div>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                      Valor ({tipoDescuento === 'porcentaje' ? '%' : '$'})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={tipoDescuento === 'porcentaje' ? 100 : undefined}
                      value={valor}
                      onChange={e => setValor(e.target.value)}
                      placeholder={tipoDescuento === 'porcentaje' ? 'Ej. 10' : 'Ej. 50.00'}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200 font-bold text-lg"
                      required
                    />
                  </div>

                  <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                    <span className="text-sm font-bold text-slate-600">Estado</span>
                    <button
                      type="button"
                      onClick={() => setActivo(!activo)}
                      className="cursor-pointer flex items-center gap-2"
                    >
                      {activo ? (
                        <>
                          <ToggleRight className="w-8 h-8 text-emerald-500" />
                          <span className="text-xs font-bold text-emerald-600">Activo</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="w-8 h-8 text-slate-400" />
                          <span className="text-xs font-bold text-slate-400">Inactivo</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas (Opcional)</label>
                    <textarea
                      value={notasDesc}
                      onChange={e => setNotasDesc(e.target.value)}
                      rows="2"
                      placeholder="Condiciones o reglas del descuento..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200 resize-none"
                    />
                  </div>

                  <div className="flex gap-2 mt-4">
                    <button
                      type="button"
                      onClick={() => { setShowForm(false); setEditingId(null) }}
                      className="w-1/3 bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all cursor-pointer"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      className="w-2/3 bg-violet-600 text-white font-bold py-4 rounded-xl hover:bg-violet-700 transition-all shadow-lg cursor-pointer"
                    >
                      GUARDAR
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className={showForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
            {descuentos.length === 0 ? (
              <div className="glass-card rounded-3xl p-10 text-center">
                <Tags className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-slate-600 mb-2">Sin descuentos configurados</h3>
                <p className="text-slate-400 mb-6">Cree su primer descuento para comenzar a aplicarlos en las ventas.</p>
                <button onClick={handleNew} className="bg-violet-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-violet-700 transition-all shadow-lg cursor-pointer">
                  <Plus className="w-5 h-5 inline mr-2" /> CREAR DESCUENTO
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {descuentos.map(desc => {
                  const mot = getMotivo(desc.motivo)
                  const IconMot = mot.icon
                  const usageCount = descuentosAplicados.filter(a => a.descuentoId === desc.id).length
                  return (
                    <div key={desc.id} className={`glass-card rounded-2xl p-5 border-l-4 transition-all ${
                      desc.activo !== false ? 'border-violet-500' : 'border-slate-300 opacity-60'
                    }`}>
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${mot.color}`}>
                            <IconMot className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-800 text-sm">{desc.nombre}</div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${mot.color}`}>
                              {mot.label}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => handleToggleActivo(desc)}
                          className="cursor-pointer"
                          title={desc.activo !== false ? 'Desactivar' : 'Activar'}
                        >
                          {desc.activo !== false
                            ? <ToggleRight className="w-7 h-7 text-emerald-500" />
                            : <ToggleLeft className="w-7 h-7 text-slate-400" />
                          }
                        </button>
                      </div>

                      <div className="flex items-baseline gap-1 mb-2">
                        <span className="text-3xl font-black text-violet-700">
                          {desc.tipoDescuento === 'porcentaje' ? `${desc.valor}%` : `$${formatCurrency(desc.valor)}`}
                        </span>
                        <span className="text-xs text-slate-400">
                          {desc.tipoDescuento === 'porcentaje' ? 'de descuento' : 'fijo'}
                        </span>
                      </div>

                      {desc.notas && (
                        <p className="text-[10px] text-slate-400 italic mb-3">{desc.notas}</p>
                      )}

                      <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                        <span className="text-[10px] text-slate-400 font-bold">{usageCount} veces usado</span>
                        <div className="flex gap-2">
                          <button onClick={() => handleEdit(desc)} className="text-slate-400 hover:text-violet-600 transition-colors cursor-pointer" title="Editar">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => setDeleteModal({ open: true, type: 'descuento', id: desc.id })} className="text-slate-400 hover:text-red-500 transition-colors cursor-pointer" title="Eliminar">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB: APLICADOS                                        */}
      {/* ════════════════════════════════════════════════════════ */}
      {activeTab === 'aplicados' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {showAplicadoForm && (
            <div className="lg:col-span-4 animate-in">
              <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-violet-600 shadow-xl">
                <h4 className="font-bold text-lg text-slate-800 mb-6">
                  {editingAplicadoId ? 'Editar Aplicación' : 'Aplicar Descuento'}
                </h4>
                <form onSubmit={handleSubmitAplicado} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha</label>
                    <input
                      type="date"
                      value={apFecha}
                      onChange={e => setApFecha(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Descuento a Aplicar</label>
                    <select
                      value={apDescuentoId}
                      onChange={e => setApDescuentoId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200"
                      required
                    >
                      <option value="">Seleccionar descuento...</option>
                      {descuentos.filter(d => d.activo !== false).map(d => (
                        <option key={d.id} value={d.id}>
                          {d.nombre} — {d.tipoDescuento === 'porcentaje' ? `${d.valor}%` : `$${formatCurrency(d.valor)}`}
                        </option>
                      ))}
                    </select>
                    {selectedDescuento && (
                      <div className={`mt-2 text-[10px] font-bold px-2 py-1 rounded-full w-fit ${getMotivo(selectedDescuento.motivo).color}`}>
                        {getMotivo(selectedDescuento.motivo).label}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Monto Original de la Cuenta ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={apMontoOriginal}
                      onChange={e => setApMontoOriginal(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200 font-bold"
                      required
                    />
                  </div>
                  {selectedDescuento && montoOriginal > 0 && (
                    <div className="bg-violet-50 border border-violet-200 rounded-xl p-4 space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Original:</span>
                        <span className="font-bold text-slate-700">${formatCurrency(montoOriginal)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-violet-600 font-bold">Descuento ({selectedDescuento.tipoDescuento === 'porcentaje' ? `${selectedDescuento.valor}%` : 'fijo'}):</span>
                        <span className="font-black text-violet-700">-${formatCurrency(montoDescuento)}</span>
                      </div>
                      <div className="border-t border-violet-200 pt-2 flex justify-between text-sm">
                        <span className="font-bold text-slate-700">Total a Cobrar:</span>
                        <span className="font-black text-emerald-600 text-lg">${formatCurrency(montoFinal)}</span>
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Cliente (Opcional)</label>
                    <input
                      type="text"
                      value={apCliente}
                      onChange={e => setApCliente(e.target.value)}
                      placeholder="Nombre del cliente..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas (Opcional)</label>
                    <textarea
                      value={apNotas}
                      onChange={e => setApNotas(e.target.value)}
                      rows="2"
                      placeholder="Razón específica..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-violet-200 resize-none"
                    />
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button type="button" onClick={() => { setShowAplicadoForm(false); setEditingAplicadoId(null) }}
                      className="w-1/3 bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all cursor-pointer">
                      CANCELAR
                    </button>
                    <button type="submit"
                      className="w-2/3 bg-violet-600 text-white font-bold py-4 rounded-xl hover:bg-violet-700 transition-all shadow-lg cursor-pointer">
                      GUARDAR
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className={showAplicadoForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <div id="descuentos-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
                  Descuentos Aplicados
                </h4>
                <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                  <input type="text" value={searchAplicados} onChange={e => setSearchAplicados(e.target.value)}
                    placeholder="Buscar..." className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-violet-200 w-full sm:w-36" />
                  <select value={filterMotivo} onChange={e => setFilterMotivo(e.target.value)}
                    className="bg-white border border-slate-200 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-violet-200">
                    <option value="">Todos los motivos</option>
                    {MOTIVOS_DESCUENTO.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                  <DateFilter onChange={setDateFilter} colorClass="focus:ring-violet-200" />
                  <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
                    <button onClick={() => printDataTable('descuentos-table-panel', 'Descuentos Aplicados')}
                      className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer" title="Imprimir">
                      <Printer className="w-4 h-4" />
                    </button>
                    <button onClick={() => exportTableToExcel('descuentos-table-panel', 'Descuentos')}
                      className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer" title="Excel">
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
                      <th className="px-6 py-4 border-b">Descuento</th>
                      <th className="px-6 py-4 border-b">Cliente</th>
                      <th className="px-6 py-4 border-b text-right">Original</th>
                      <th className="px-6 py-4 border-b text-right">Descuento</th>
                      <th className="px-6 py-4 border-b text-right">Cobrado</th>
                      <th className="px-6 py-4 border-b text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAplicados.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-8 text-center text-slate-400 italic">
                          No hay descuentos aplicados para este filtro.
                        </td>
                      </tr>
                    ) : (
                      filteredAplicados.map(ap => {
                        const mot = getMotivo(ap.motivo)
                        return (
                          <tr key={ap.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4 text-slate-500 font-bold">{formatDateES(ap.fecha)}</td>
                            <td className="px-6 py-4">
                              <div className="font-semibold text-slate-700">{ap.descuentoNombre}</div>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${mot.color}`}>{mot.label}</span>
                              {ap.notas && <div className="text-[10px] text-slate-400 italic mt-1">{ap.notas}</div>}
                            </td>
                            <td className="px-6 py-4 text-slate-500 text-xs">{ap.cliente || '—'}</td>
                            <td className="px-6 py-4 text-right text-slate-500 font-medium">${formatCurrency(ap.montoOriginal)}</td>
                            <td className="px-6 py-4 text-right font-bold text-violet-600">-${formatCurrency(ap.montoDescuento)}</td>
                            <td className="px-6 py-4 text-right font-black text-emerald-600">${formatCurrency(ap.montoFinal)}</td>
                            <td className="px-6 py-4 text-right space-x-2">
                              <button onClick={() => handleEditAplicado(ap)} className="text-slate-400 hover:text-violet-500 transition-colors cursor-pointer inline-flex items-center" title="Editar">
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button onClick={() => setDeleteModal({ open: true, type: 'descuentoAplicado', id: ap.id })} className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer inline-flex items-center" title="Eliminar">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                  {filteredAplicados.length > 0 && (
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                      <tr>
                        <td colSpan="3" className="px-6 py-4 text-right text-xs font-bold text-slate-500 uppercase">Totales:</td>
                        <td className="px-6 py-4 text-right font-bold text-slate-600">${formatCurrency(filteredAplicados.reduce((s, a) => s + (a.montoOriginal || 0), 0))}</td>
                        <td className="px-6 py-4 text-right font-black text-violet-700">-${formatCurrency(filteredAplicados.reduce((s, a) => s + (a.montoDescuento || 0), 0))}</td>
                        <td className="px-6 py-4 text-right font-black text-emerald-700">${formatCurrency(filteredAplicados.reduce((s, a) => s + (a.montoFinal || 0), 0))}</td>
                        <td></td>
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
          {/* Por motivo */}
          <div className="glass-card rounded-3xl p-6 sm:p-8">
            <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest mb-6">Desglose por Motivo</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {analisisPorMotivo.map(([key, data]) => {
                const mot = getMotivo(key)
                const IconMot = mot.icon
                const pct = stats.totalDescontado > 0 ? (data.totalDescontado / stats.totalDescontado * 100) : 0
                return (
                  <div key={key} className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
                    <div className="flex items-center gap-2 mb-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${mot.color}`}>
                        <IconMot className="w-4 h-4" />
                      </div>
                      <span className="font-bold text-sm text-slate-700">{mot.label}</span>
                    </div>
                    <div className="text-xl font-black text-slate-800">${formatCurrency(data.totalDescontado)}</div>
                    <div className="text-xs text-slate-400 mt-1">{data.count} aplicaciones · {pct.toFixed(1)}%</div>
                    <div className="mt-3 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                )
              })}
              {analisisPorMotivo.length === 0 && (
                <div className="col-span-full text-center text-slate-400 italic py-8">Sin datos en el periodo seleccionado.</div>
              )}
            </div>
          </div>

          {/* Top descuentos */}
          <div className="glass-card rounded-3xl overflow-hidden shadow-sm">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">Descuentos Más Utilizados</h4>
            </div>
            <div className="db-scroll">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-3 border-b w-8">#</th>
                    <th className="px-6 py-3 border-b">Descuento</th>
                    <th className="px-6 py-3 border-b text-center">Veces Usado</th>
                    <th className="px-6 py-3 border-b text-right">Total Descontado</th>
                    <th className="px-6 py-3 border-b">% del Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topDescuentos.length === 0 ? (
                    <tr><td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">Sin datos.</td></tr>
                  ) : (
                    topDescuentos.map((item, idx) => {
                      const pct = stats.totalDescontado > 0 ? (item.total / stats.totalDescontado * 100) : 0
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-3 text-slate-400 font-bold">{idx + 1}</td>
                          <td className="px-6 py-3 font-semibold text-slate-700">{item.nombre}</td>
                          <td className="px-6 py-3 text-center font-bold text-slate-600">{item.count}</td>
                          <td className="px-6 py-3 text-right font-black text-violet-600">${formatCurrency(item.total)}</td>
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden max-w-24">
                                <div className="h-full bg-violet-500 rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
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
        </div>
      )}

      {/* Delete Modal */}
      <DeleteModal
        open={deleteModal.open}
        text={deleteModal.type === 'descuento'
          ? '¿Desea eliminar este descuento del catálogo? Los registros aplicados existentes se mantendrán.'
          : '¿Desea eliminar este registro de descuento aplicado?'}
        onConfirm={() => {
          deleteItem(deleteModal.type, deleteModal.id)
          setDeleteModal({ open: false, type: '', id: null })
        }}
        onCancel={() => setDeleteModal({ open: false, type: '', id: null })}
      />
    </div>
  )
}
