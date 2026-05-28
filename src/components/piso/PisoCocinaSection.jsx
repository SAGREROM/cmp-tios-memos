import { useState, useMemo, useEffect, useRef } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency } from '../../utils/formatters'
import DeleteModal from '../common/DeleteModal'
import {
  ChefHat,
  GlassWater,
  LayoutGrid,
  Clock,
  Plus,
  Play,
  CheckCircle2,
  Truck,
  AlertTriangle,
  X,
  Timer,
  Users,
  Hash,
  Settings,
  Save,
  Trash2,
  Eye,
  Bell,
  RefreshCw,
  BarChart3
} from 'lucide-react'

const TABS = [
  { id: 'piso', label: 'Piso (Mesas)', icon: LayoutGrid },
  { id: 'cocina', label: 'Cocina', icon: ChefHat },
  { id: 'barra', label: 'Barra', icon: GlassWater },
  { id: 'tiempos', label: 'Tiempos', icon: BarChart3 },
  { id: 'config', label: 'Config', icon: Settings },
]

const ESTADOS_COMANDA = {
  pendiente: { label: 'Pendiente', color: 'bg-amber-100 text-amber-700 border-amber-300', icon: Clock },
  en_preparacion: { label: 'En Preparación', color: 'bg-blue-100 text-blue-700 border-blue-300', icon: Play },
  lista: { label: 'Lista', color: 'bg-emerald-100 text-emerald-700 border-emerald-300', icon: CheckCircle2 },
  entregada: { label: 'Entregada', color: 'bg-slate-100 text-slate-500 border-slate-300', icon: Truck },
  cancelada: { label: 'Cancelada', color: 'bg-red-100 text-red-700 border-red-300', icon: X },
}

const MESAS_DEFAULT = 12
const TIEMPO_ALERTA_MIN = 20

export default function PisoCocinaSection() {
  const {
    comandas, productos, addComanda, updateComanda, deleteItem,
    configPiso, setConfigPiso, showMessage,
    fetchComandas,
  } = useApp()

  // Load comandas on mount (today only)
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    fetchComandas(today, today)
  }, [fetchComandas])

  const [tab, setTab] = useState('piso')
  const [now, setNow] = useState(Date.now())

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [mesa, setMesa] = useState('')
  const [mesero, setMesero] = useState('')
  const [itemsComanda, setItemsComanda] = useState([])
  const [notas, setNotas] = useState('')
  const [editingId, setEditingId] = useState(null)

  // Config
  const [editingConfig, setEditingConfig] = useState(false)
  const [numMesas, setNumMesas] = useState('')
  const [tiempoAlerta, setTiempoAlerta] = useState('')

  // Detail view
  const [viewComanda, setViewComanda] = useState(null)

  // Delete
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })

  // Product search for adding items
  const [searchProd, setSearchProd] = useState('')

  // Live clock every 15 seconds
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(interval)
  }, [])

  const totalMesas = configPiso.numMesas || MESAS_DEFAULT
  const alertaMinutos = configPiso.tiempoAlerta || TIEMPO_ALERTA_MIN

  // ============ DERIVED DATA ============
  const hoy = new Date().toISOString().split('T')[0]

  const comandasHoy = useMemo(() => {
    return comandas.filter(c => c.fecha === hoy).sort((a, b) => (b.creadaEn || 0) - (a.creadaEn || 0))
  }, [comandas, hoy])

  const comandasActivas = useMemo(() => {
    return comandasHoy.filter(c => c.estado !== 'entregada' && c.estado !== 'cancelada')
  }, [comandasHoy])

  // Items pending for kitchen (area Cocina)
  const itemsCocina = useMemo(() => {
    const items = []
    comandasActivas.forEach(c => {
      (c.items || []).forEach((item, idx) => {
        const prod = productos.find(p => p.id === item.prodId)
        const area = prod?.area || 'Cocina'
        if (area === 'Cocina' && item.estado !== 'entregada' && item.estado !== 'cancelada') {
          items.push({ ...item, comandaId: c.id, mesa: c.mesa, mesero: c.mesero, creadaEn: c.creadaEn, itemIdx: idx, folio: c.folio })
        }
      })
    })
    return items
  }, [comandasActivas, productos])

  // Items pending for bar (area Barra)
  const itemsBarra = useMemo(() => {
    const items = []
    comandasActivas.forEach(c => {
      (c.items || []).forEach((item, idx) => {
        const prod = productos.find(p => p.id === item.prodId)
        const area = prod?.area || 'Cocina'
        if (area === 'Barra' && item.estado !== 'entregada' && item.estado !== 'cancelada') {
          items.push({ ...item, comandaId: c.id, mesa: c.mesa, mesero: c.mesero, creadaEn: c.creadaEn, itemIdx: idx, folio: c.folio })
        }
      })
    })
    return items
  }, [comandasActivas, productos])

  // Mesa status map
  const mesasOcupadas = useMemo(() => {
    const map = {}
    comandasActivas.forEach(c => {
      if (c.mesa) map[c.mesa] = c
    })
    return map
  }, [comandasActivas])

  // ============ HELPERS ============
  function getMinutosTranscurridos(creadaEn) {
    if (!creadaEn) return 0
    return Math.floor((now - creadaEn) / 60000)
  }

  function formatTiempo(minutos) {
    if (minutos < 60) return `${minutos}m`
    const h = Math.floor(minutos / 60)
    const m = minutos % 60
    return `${h}h ${m}m`
  }

  function getNextFolio() {
    const max = comandasHoy.reduce((m, c) => Math.max(m, c.folio || 0), 0)
    return max + 1
  }

  // ============ COMANDA HANDLERS ============
  function handleNewComanda(mesaNum) {
    setEditingId(null)
    setMesa(mesaNum ? mesaNum.toString() : '')
    setMesero('')
    setItemsComanda([])
    setNotas('')
    setSearchProd('')
    setShowForm(true)
  }

  function addItemToComanda(prod) {
    const existing = itemsComanda.find(i => i.prodId === prod.id)
    if (existing) {
      setItemsComanda(itemsComanda.map(i => i.prodId === prod.id ? { ...i, cantidad: i.cantidad + 1 } : i))
    } else {
      setItemsComanda([...itemsComanda, {
        prodId: prod.id,
        nombre: prod.nombre,
        precio: prod.precio || 0,
        cantidad: 1,
        area: prod.area || 'Cocina',
        estado: 'pendiente',
        notas: '',
      }])
    }
    setSearchProd('')
  }

  function removeItemFromComanda(idx) {
    setItemsComanda(itemsComanda.filter((_, i) => i !== idx))
  }

  function updateItemQty(idx, delta) {
    setItemsComanda(itemsComanda.map((item, i) => {
      if (i !== idx) return item
      const newQty = Math.max(1, item.cantidad + delta)
      return { ...item, cantidad: newQty }
    }))
  }

  function handleSubmitComanda(e) {
    e.preventDefault()
    if (!mesa) { showMessage('Seleccione una mesa.'); return }
    if (itemsComanda.length === 0) { showMessage('Agregue al menos un producto.'); return }

    const totalComanda = itemsComanda.reduce((s, i) => s + i.precio * i.cantidad, 0)

    if (editingId) {
      const existing = comandas.find(c => c.id === editingId)
      updateComanda(editingId, {
        ...existing,
        mesa: parseInt(mesa),
        mesero,
        items: itemsComanda,
        notas,
        total: totalComanda,
      })
      showMessage('Comanda actualizada.')
    } else {
      addComanda({
        fecha: hoy,
        folio: getNextFolio(),
        mesa: parseInt(mesa),
        mesero,
        items: itemsComanda,
        notas,
        estado: 'pendiente',
        total: totalComanda,
        creadaEn: Date.now(),
      })
    }
    setShowForm(false)
  }

  // Change item status in a comanda (from kitchen/bar screens)
  async function changeItemEstado(comandaId, itemIdx, nuevoEstado) {
    const comanda = comandas.find(c => c.id === comandaId)
    if (!comanda) return
    const newItems = [...comanda.items]
    newItems[itemIdx] = {
      ...newItems[itemIdx],
      estado: nuevoEstado,
      ...(nuevoEstado === 'en_preparacion' ? { inicioPrep: Date.now() } : {}),
      ...(nuevoEstado === 'lista' ? { finPrep: Date.now() } : {}),
      ...(nuevoEstado === 'entregada' ? { entregadoEn: Date.now() } : {}),
    }

    // Auto-update comanda status based on items
    const allEntregadas = newItems.every(i => i.estado === 'entregada' || i.estado === 'cancelada')
    const someInPrep = newItems.some(i => i.estado === 'en_preparacion')
    const someLista = newItems.some(i => i.estado === 'lista')
    let estadoComanda = comanda.estado
    if (allEntregadas) estadoComanda = 'entregada'
    else if (someLista) estadoComanda = 'lista'
    else if (someInPrep) estadoComanda = 'en_preparacion'

    await updateComanda(comandaId, {
      ...comanda,
      items: newItems,
      estado: estadoComanda,
      ...(allEntregadas ? { cerradaEn: Date.now() } : {}),
    })
  }

  // Change whole comanda status
  async function changeComandaEstado(comandaId, nuevoEstado) {
    const comanda = comandas.find(c => c.id === comandaId)
    if (!comanda) return
    const newItems = comanda.items.map(i => ({
      ...i,
      estado: nuevoEstado,
      ...(nuevoEstado === 'cancelada' ? { canceladaEn: Date.now() } : {}),
    }))
    await updateComanda(comandaId, {
      ...comanda,
      items: newItems,
      estado: nuevoEstado,
      ...(nuevoEstado === 'entregada' ? { cerradaEn: Date.now() } : {}),
      ...(nuevoEstado === 'cancelada' ? { canceladaEn: Date.now() } : {}),
    })
    showMessage(nuevoEstado === 'cancelada' ? 'Comanda cancelada.' : 'Comanda actualizada.')
  }

  // ============ CONFIG ============
  function handleEditConfig() {
    setNumMesas((configPiso.numMesas || MESAS_DEFAULT).toString())
    setTiempoAlerta((configPiso.tiempoAlerta || TIEMPO_ALERTA_MIN).toString())
    setEditingConfig(true)
  }

  function handleSaveConfig() {
    const mesas = parseInt(numMesas) || MESAS_DEFAULT
    const alerta = parseInt(tiempoAlerta) || TIEMPO_ALERTA_MIN
    if (mesas < 1 || mesas > 100) { showMessage('El número de mesas debe ser entre 1 y 100.'); return }
    setConfigPiso({ ...configPiso, numMesas: mesas, tiempoAlerta: alerta })
    setEditingConfig(false)
  }

  // ============ TIEMPOS ANALYSIS ============
  const tiemposAnalisis = useMemo(() => {
    const hoyComandas = comandas.filter(c => c.fecha === hoy)
    const completadas = hoyComandas.filter(c => c.cerradaEn && c.creadaEn)

    const tiemposServicio = completadas.map(c => Math.floor((c.cerradaEn - c.creadaEn) / 60000))
    const promedioServicio = tiemposServicio.length > 0 ? tiemposServicio.reduce((s, t) => s + t, 0) / tiemposServicio.length : 0
    const maxServicio = tiemposServicio.length > 0 ? Math.max(...tiemposServicio) : 0
    const minServicio = tiemposServicio.length > 0 ? Math.min(...tiemposServicio) : 0

    // Per-product prep times
    const prodTiempos = {}
    hoyComandas.forEach(c => {
      (c.items || []).forEach(item => {
        if (item.inicioPrep && item.finPrep) {
          const mins = Math.floor((item.finPrep - item.inicioPrep) / 60000)
          if (!prodTiempos[item.prodId]) prodTiempos[item.prodId] = { nombre: item.nombre, tiempos: [], area: item.area }
          prodTiempos[item.prodId].tiempos.push(mins)
        }
      })
    })

    const prodStats = Object.entries(prodTiempos).map(([id, data]) => ({
      id,
      nombre: data.nombre,
      area: data.area,
      promedio: data.tiempos.reduce((s, t) => s + t, 0) / data.tiempos.length,
      max: Math.max(...data.tiempos),
      min: Math.min(...data.tiempos),
      count: data.tiempos.length,
    })).sort((a, b) => b.promedio - a.promedio)

    return {
      totalComandas: hoyComandas.length,
      completadas: completadas.length,
      activas: comandasActivas.length,
      canceladas: hoyComandas.filter(c => c.estado === 'cancelada').length,
      promedioServicio,
      maxServicio,
      minServicio,
      prodStats,
      ventasHoy: hoyComandas.filter(c => c.estado !== 'cancelada').reduce((s, c) => s + (c.total || 0), 0),
    }
  }, [comandas, hoy, comandasActivas])

  // ============ FILTERED PRODUCTS FOR SEARCH ============
  const productosFiltrados = useMemo(() => {
    if (!searchProd.trim()) return productos.slice(0, 20)
    return productos.filter(p => p.nombre.toLowerCase().includes(searchProd.toLowerCase()))
  }, [productos, searchProd])

  // ============ RENDER ============
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ChefHat className="w-7 h-7 text-orange-600" />
            Piso, Cocina & Barra
          </h2>
          <p className="text-slate-500 text-sm mt-1">Gestión de comandas y producción en tiempo real</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs text-slate-500 bg-white border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            En vivo — {new Date(now).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
          </div>
          {tab === 'piso' && (
            <button onClick={() => handleNewComanda()} className="bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-orange-700 transition-colors flex items-center gap-2">
              <Plus className="w-4 h-4" /> Nueva Comanda
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm text-center">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Comandas Hoy</p>
          <p className="text-2xl font-bold text-slate-800">{tiemposAnalisis.totalComandas}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm text-center">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Activas</p>
          <p className="text-2xl font-bold text-blue-600">{tiemposAnalisis.activas}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm text-center">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Completadas</p>
          <p className="text-2xl font-bold text-emerald-600">{tiemposAnalisis.completadas}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm text-center">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Tiempo Prom.</p>
          <p className="text-2xl font-bold text-slate-700">{formatTiempo(Math.round(tiemposAnalisis.promedioServicio))}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm text-center">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Ventas Hoy</p>
          <p className="text-2xl font-bold text-emerald-600">{formatCurrency(tiemposAnalisis.ventasHoy)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 overflow-x-auto">
        {TABS.map(t => {
          const Icon = t.icon
          const badge = t.id === 'cocina' ? itemsCocina.length : t.id === 'barra' ? itemsBarra.length : 0
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap relative ${
                tab === t.id ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}>
              <Icon className="w-4 h-4" /> {t.label}
              {badge > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">{badge}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* ============ TAB: PISO (MESAS) ============ */}
      {tab === 'piso' && (
        <div className="space-y-6">
          {/* Mesas Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {Array.from({ length: totalMesas }, (_, i) => i + 1).map(num => {
              const comanda = mesasOcupadas[num]
              const estado = comanda ? ESTADOS_COMANDA[comanda.estado] : null
              const mins = comanda ? getMinutosTranscurridos(comanda.creadaEn) : 0
              const isAlerta = comanda && mins >= alertaMinutos && comanda.estado !== 'entregada'

              return (
                <button key={num}
                  onClick={() => comanda ? setViewComanda(comanda) : handleNewComanda(num)}
                  className={`relative rounded-2xl border-2 p-4 text-center transition-all hover:shadow-md ${
                    comanda
                      ? `${estado?.color || 'bg-slate-100'} border-current`
                      : 'bg-white border-slate-200 hover:border-slate-400 text-slate-400'
                  } ${isAlerta ? 'animate-pulse ring-2 ring-red-400' : ''}`}
                >
                  {isAlerta && (
                    <AlertTriangle className="w-4 h-4 text-red-500 absolute top-2 right-2" />
                  )}
                  <p className="text-2xl font-bold">{num}</p>
                  <p className="text-[10px] font-semibold uppercase mt-1">
                    {comanda ? estado?.label : 'Libre'}
                  </p>
                  {comanda && (
                    <div className="mt-2 space-y-0.5">
                      <p className="text-[10px] flex items-center justify-center gap-1">
                        <Timer className="w-3 h-3" /> {formatTiempo(mins)}
                      </p>
                      <p className="text-[10px] font-semibold">{formatCurrency(comanda.total || 0)}</p>
                      {comanda.mesero && <p className="text-[10px] opacity-75">{comanda.mesero}</p>}
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          {/* Active comandas list */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-700">Comandas del Día ({comandasHoy.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="px-4 py-3 text-left font-semibold">Folio</th>
                    <th className="px-4 py-3 text-center font-semibold">Mesa</th>
                    <th className="px-4 py-3 text-left font-semibold">Mesero</th>
                    <th className="px-4 py-3 text-center font-semibold">Items</th>
                    <th className="px-4 py-3 text-right font-semibold">Total</th>
                    <th className="px-4 py-3 text-center font-semibold">Tiempo</th>
                    <th className="px-4 py-3 text-center font-semibold">Estado</th>
                    <th className="px-4 py-3 text-center font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {comandasHoy.length === 0 ? (
                    <tr><td colSpan="8" className="text-center py-8 text-slate-400">Sin comandas hoy</td></tr>
                  ) : comandasHoy.map(c => {
                    const est = ESTADOS_COMANDA[c.estado] || ESTADOS_COMANDA.pendiente
                    const EstIcon = est.icon
                    const mins = getMinutosTranscurridos(c.creadaEn)
                    return (
                      <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-700">#{c.folio}</td>
                        <td className="px-4 py-3 text-center font-semibold">{c.mesa}</td>
                        <td className="px-4 py-3 text-slate-600">{c.mesero || '—'}</td>
                        <td className="px-4 py-3 text-center text-slate-600">{(c.items || []).length}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-700">{formatCurrency(c.total || 0)}</td>
                        <td className={`px-4 py-3 text-center text-xs font-semibold ${mins >= alertaMinutos && c.estado !== 'entregada' && c.estado !== 'cancelada' ? 'text-red-600' : 'text-slate-500'}`}>
                          {formatTiempo(mins)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border ${est.color}`}>
                            <EstIcon className="w-3 h-3" /> {est.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => setViewComanda(c)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" title="Ver">
                              <Eye className="w-4 h-4" />
                            </button>
                            {c.estado !== 'entregada' && c.estado !== 'cancelada' && (
                              <button onClick={() => setDeleteModal({ open: true, id: c.id })} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400" title="Eliminar">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: COCINA ============ */}
      {tab === 'cocina' && (
        <div className="space-y-4">
          {itemsCocina.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <ChefHat className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-400 font-semibold">Sin pedidos pendientes en cocina</p>
              <p className="text-slate-400 text-xs mt-1">Los pedidos nuevos aparecerán aquí automáticamente</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {itemsCocina.map((item, i) => {
                const mins = getMinutosTranscurridos(item.creadaEn)
                const isAlerta = mins >= alertaMinutos
                const est = ESTADOS_COMANDA[item.estado] || ESTADOS_COMANDA.pendiente
                const prepMins = item.inicioPrep ? Math.floor((now - item.inicioPrep) / 60000) : 0

                return (
                  <div key={`${item.comandaId}-${item.itemIdx}-${i}`}
                    className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden ${isAlerta ? 'border-red-400 animate-pulse' : 'border-slate-200'}`}>
                    <div className={`px-4 py-2 flex items-center justify-between ${est.color}`}>
                      <span className="text-xs font-bold flex items-center gap-1">
                        <Hash className="w-3 h-3" />{item.folio} — Mesa {item.mesa}
                      </span>
                      <span className="text-xs font-bold flex items-center gap-1">
                        <Timer className="w-3 h-3" />
                        {item.estado === 'en_preparacion' ? formatTiempo(prepMins) : formatTiempo(mins)}
                      </span>
                    </div>
                    <div className="p-4">
                      <p className="font-bold text-slate-800 text-lg">{item.nombre}</p>
                      <p className="text-sm text-slate-500">Cantidad: <span className="font-bold text-slate-700">{item.cantidad}</span></p>
                      {item.notas && <p className="text-xs text-amber-600 mt-1 bg-amber-50 px-2 py-1 rounded">Nota: {item.notas}</p>}
                      {item.mesero && <p className="text-xs text-slate-400 mt-1">Mesero: {item.mesero}</p>}
                    </div>
                    <div className="px-4 pb-4 flex gap-2">
                      {item.estado === 'pendiente' && (
                        <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'en_preparacion')}
                          className="flex-1 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors flex items-center justify-center gap-1">
                          <Play className="w-3 h-3" /> Preparar
                        </button>
                      )}
                      {item.estado === 'en_preparacion' && (
                        <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'lista')}
                          className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Lista
                        </button>
                      )}
                      {item.estado === 'lista' && (
                        <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'entregada')}
                          className="flex-1 py-2 bg-slate-600 text-white rounded-xl text-xs font-bold hover:bg-slate-700 transition-colors flex items-center justify-center gap-1">
                          <Truck className="w-3 h-3" /> Entregada
                        </button>
                      )}
                      <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'cancelada')}
                        className="py-2 px-3 bg-red-100 text-red-600 rounded-xl text-xs font-bold hover:bg-red-200 transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ============ TAB: BARRA ============ */}
      {tab === 'barra' && (
        <div className="space-y-4">
          {itemsBarra.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <GlassWater className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-400 font-semibold">Sin pedidos pendientes en barra</p>
              <p className="text-slate-400 text-xs mt-1">Los pedidos de bebidas aparecerán aquí</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {itemsBarra.map((item, i) => {
                const mins = getMinutosTranscurridos(item.creadaEn)
                const isAlerta = mins >= alertaMinutos
                const est = ESTADOS_COMANDA[item.estado] || ESTADOS_COMANDA.pendiente
                const prepMins = item.inicioPrep ? Math.floor((now - item.inicioPrep) / 60000) : 0

                return (
                  <div key={`${item.comandaId}-${item.itemIdx}-${i}`}
                    className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden ${isAlerta ? 'border-red-400 animate-pulse' : 'border-slate-200'}`}>
                    <div className={`px-4 py-2 flex items-center justify-between ${est.color}`}>
                      <span className="text-xs font-bold flex items-center gap-1">
                        <Hash className="w-3 h-3" />{item.folio} — Mesa {item.mesa}
                      </span>
                      <span className="text-xs font-bold flex items-center gap-1">
                        <Timer className="w-3 h-3" />
                        {item.estado === 'en_preparacion' ? formatTiempo(prepMins) : formatTiempo(mins)}
                      </span>
                    </div>
                    <div className="p-4">
                      <p className="font-bold text-slate-800 text-lg">{item.nombre}</p>
                      <p className="text-sm text-slate-500">Cantidad: <span className="font-bold text-slate-700">{item.cantidad}</span></p>
                      {item.notas && <p className="text-xs text-amber-600 mt-1 bg-amber-50 px-2 py-1 rounded">Nota: {item.notas}</p>}
                    </div>
                    <div className="px-4 pb-4 flex gap-2">
                      {item.estado === 'pendiente' && (
                        <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'en_preparacion')}
                          className="flex-1 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors flex items-center justify-center gap-1">
                          <Play className="w-3 h-3" /> Preparar
                        </button>
                      )}
                      {item.estado === 'en_preparacion' && (
                        <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'lista')}
                          className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Lista
                        </button>
                      )}
                      {item.estado === 'lista' && (
                        <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'entregada')}
                          className="flex-1 py-2 bg-slate-600 text-white rounded-xl text-xs font-bold hover:bg-slate-700 transition-colors flex items-center justify-center gap-1">
                          <Truck className="w-3 h-3" /> Entregada
                        </button>
                      )}
                      <button onClick={() => changeItemEstado(item.comandaId, item.itemIdx, 'cancelada')}
                        className="py-2 px-3 bg-red-100 text-red-600 rounded-xl text-xs font-bold hover:bg-red-200 transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ============ TAB: TIEMPOS ============ */}
      {tab === 'tiempos' && (
        <div className="space-y-6">
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Promedio Servicio</p>
              <p className="text-2xl font-bold text-blue-600">{formatTiempo(Math.round(tiemposAnalisis.promedioServicio))}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Más Rápido</p>
              <p className="text-2xl font-bold text-emerald-600">{formatTiempo(tiemposAnalisis.minServicio)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Más Lento</p>
              <p className="text-2xl font-bold text-red-600">{formatTiempo(tiemposAnalisis.maxServicio)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Canceladas</p>
              <p className="text-2xl font-bold text-red-500">{tiemposAnalisis.canceladas}</p>
            </div>
          </div>

          {/* Product prep times */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-700">Tiempos de Preparación por Producto (Hoy)</h3>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <th className="px-4 py-3 text-left font-semibold">Producto</th>
                  <th className="px-4 py-3 text-center font-semibold">Área</th>
                  <th className="px-4 py-3 text-center font-semibold">Preparaciones</th>
                  <th className="px-4 py-3 text-center font-semibold">Promedio</th>
                  <th className="px-4 py-3 text-center font-semibold">Mín</th>
                  <th className="px-4 py-3 text-center font-semibold">Máx</th>
                  <th className="px-4 py-3 text-left font-semibold">Rendimiento</th>
                </tr>
              </thead>
              <tbody>
                {tiemposAnalisis.prodStats.length === 0 ? (
                  <tr><td colSpan="7" className="text-center py-8 text-slate-400">Sin datos de preparación hoy</td></tr>
                ) : tiemposAnalisis.prodStats.map(p => (
                  <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-700">{p.nombre}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.area === 'Barra' ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'
                      }`}>
                        {p.area === 'Barra' ? <GlassWater className="w-3 h-3" /> : <ChefHat className="w-3 h-3" />}
                        {p.area}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">{p.count}</td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-700">{formatTiempo(Math.round(p.promedio))}</td>
                    <td className="px-4 py-3 text-center text-emerald-600">{formatTiempo(p.min)}</td>
                    <td className="px-4 py-3 text-center text-red-600">{formatTiempo(p.max)}</td>
                    <td className="px-4 py-3">
                      <div className="w-full bg-slate-100 rounded-full h-2">
                        <div className={`h-2 rounded-full ${p.promedio <= 10 ? 'bg-emerald-500' : p.promedio <= 20 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width: `${Math.min((p.promedio / 30) * 100, 100)}%` }}></div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============ TAB: CONFIG ============ */}
      {tab === 'config' && (
        <div className="max-w-xl mx-auto space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-500" />
              Configuración de Piso
            </h3>

            {!editingConfig ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Número de Mesas</p>
                    <p className="text-xs text-slate-500">Mesas disponibles en el establecimiento</p>
                  </div>
                  <span className="text-2xl font-bold text-blue-600">{totalMesas}</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Tiempo de Alerta</p>
                    <p className="text-xs text-slate-500">Minutos para activar alerta visual en comanda</p>
                  </div>
                  <span className="text-2xl font-bold text-amber-600">{alertaMinutos} min</span>
                </div>
                <button onClick={handleEditConfig}
                  className="w-full mt-2 py-3 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">
                  Editar Configuración
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Número de Mesas</label>
                  <input type="number" value={numMesas} onChange={e => setNumMesas(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none"
                    min="1" max="100" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Tiempo de Alerta (minutos)</label>
                  <input type="number" value={tiempoAlerta} onChange={e => setTiempoAlerta(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none"
                    min="5" max="120" />
                  <p className="text-xs text-slate-400 mt-1">Se marcará con alerta visual la comanda que supere este tiempo</p>
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={handleSaveConfig}
                    className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2">
                    <Save className="w-4 h-4" /> Guardar
                  </button>
                  <button onClick={() => setEditingConfig(false)}
                    className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============ MODAL: NUEVA COMANDA ============ */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-8 lg:pt-16 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl mx-4 mb-8 overflow-hidden">
            <div className="bg-orange-600 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Plus className="w-5 h-5" /> {editingId ? 'Editar Comanda' : 'Nueva Comanda'}
              </h3>
              <button onClick={() => setShowForm(false)} className="p-1 rounded-lg hover:bg-orange-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitComanda} className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Mesa *</label>
                  <select value={mesa} onChange={e => setMesa(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-orange-200 focus:border-orange-400 outline-none">
                    <option value="">Seleccionar...</option>
                    {Array.from({ length: totalMesas }, (_, i) => i + 1).map(num => (
                      <option key={num} value={num} disabled={!!mesasOcupadas[num] && !editingId}>
                        Mesa {num} {mesasOcupadas[num] ? '(Ocupada)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Mesero</label>
                  <input type="text" value={mesero} onChange={e => setMesero(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-orange-200 focus:border-orange-400 outline-none"
                    placeholder="Nombre del mesero" />
                </div>
              </div>

              {/* Product search */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Agregar Productos</label>
                <input type="text" value={searchProd} onChange={e => setSearchProd(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-orange-200 focus:border-orange-400 outline-none"
                  placeholder="Buscar producto por nombre..." />
                {searchProd.trim() && productosFiltrados.length > 0 && (
                  <div className="mt-1 border border-slate-200 rounded-xl max-h-40 overflow-y-auto bg-white shadow-lg">
                    {productosFiltrados.map(p => (
                      <button key={p.id} type="button" onClick={() => addItemToComanda(p)}
                        className="w-full flex items-center justify-between px-4 py-2 text-sm hover:bg-orange-50 transition-colors text-left">
                        <span className="font-medium text-slate-700">{p.nombre}</span>
                        <span className="flex items-center gap-2 text-xs text-slate-500">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${p.area === 'Barra' ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'}`}>
                            {p.area || 'Cocina'}
                          </span>
                          {formatCurrency(p.precio)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Items list */}
              {itemsComanda.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-xs text-slate-500 uppercase">
                        <th className="px-4 py-2 text-left">Producto</th>
                        <th className="px-4 py-2 text-center">Área</th>
                        <th className="px-4 py-2 text-center">Cant.</th>
                        <th className="px-4 py-2 text-right">Subtotal</th>
                        <th className="px-4 py-2 w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {itemsComanda.map((item, idx) => (
                        <tr key={idx} className="border-t border-slate-100">
                          <td className="px-4 py-2 font-medium text-slate-700">{item.nombre}</td>
                          <td className="px-4 py-2 text-center">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${item.area === 'Barra' ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'}`}>
                              {item.area}
                            </span>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center justify-center gap-1">
                              <button type="button" onClick={() => updateItemQty(idx, -1)} className="w-6 h-6 rounded bg-slate-100 text-slate-600 text-xs font-bold hover:bg-slate-200">-</button>
                              <span className="w-8 text-center font-bold">{item.cantidad}</span>
                              <button type="button" onClick={() => updateItemQty(idx, 1)} className="w-6 h-6 rounded bg-slate-100 text-slate-600 text-xs font-bold hover:bg-slate-200">+</button>
                            </div>
                          </td>
                          <td className="px-4 py-2 text-right font-semibold text-slate-700">{formatCurrency(item.precio * item.cantidad)}</td>
                          <td className="px-4 py-2">
                            <button type="button" onClick={() => removeItemFromComanda(idx)} className="p-1 rounded hover:bg-red-50 text-red-400">
                              <X className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-200 bg-slate-50">
                        <td className="px-4 py-3 font-bold text-slate-700" colSpan="3">Total</td>
                        <td className="px-4 py-3 text-right font-bold text-lg text-slate-800">
                          {formatCurrency(itemsComanda.reduce((s, i) => s + i.precio * i.cantidad, 0))}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Notas Generales</label>
                <textarea value={notas} onChange={e => setNotas(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-orange-200 focus:border-orange-400 outline-none resize-none"
                  rows="2" placeholder="Alergias, instrucciones especiales..." />
              </div>

              <div className="flex gap-3">
                <button type="submit"
                  className="flex-1 py-3 bg-orange-600 text-white rounded-xl font-semibold text-sm hover:bg-orange-700 transition-colors flex items-center justify-center gap-2">
                  <Bell className="w-4 h-4" /> {editingId ? 'Actualizar' : 'Enviar a Cocina/Barra'}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                  className="py-3 px-6 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============ MODAL: VER COMANDA ============ */}
      {viewComanda && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-8 lg:pt-16 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 mb-8 overflow-hidden">
            <div className="bg-slate-800 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Hash className="w-5 h-5" /> Comanda #{viewComanda.folio} — Mesa {viewComanda.mesa}
              </h3>
              <button onClick={() => setViewComanda(null)} className="p-1 rounded-lg hover:bg-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  {viewComanda.mesero && <p className="text-sm text-slate-500">Mesero: <span className="font-semibold text-slate-700">{viewComanda.mesero}</span></p>}
                  <p className="text-xs text-slate-400 mt-0.5">Tiempo: {formatTiempo(getMinutosTranscurridos(viewComanda.creadaEn))}</p>
                </div>
                <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border ${ESTADOS_COMANDA[viewComanda.estado]?.color}`}>
                  {ESTADOS_COMANDA[viewComanda.estado]?.label}
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                {(viewComanda.items || []).map((item, idx) => {
                  const est = ESTADOS_COMANDA[item.estado] || ESTADOS_COMANDA.pendiente
                  return (
                    <div key={idx} className={`flex items-center justify-between px-4 py-3 ${idx > 0 ? 'border-t border-slate-100' : ''}`}>
                      <div className="flex-1">
                        <p className="font-semibold text-slate-700 text-sm">{item.nombre} x{item.cantidad}</p>
                        <p className="text-xs text-slate-500">{formatCurrency(item.precio * item.cantidad)}</p>
                        {item.notas && <p className="text-xs text-amber-600 mt-0.5">{item.notas}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${est.color}`}>{est.label}</span>
                        {item.estado !== 'entregada' && item.estado !== 'cancelada' && (
                          <div className="flex gap-1">
                            {item.estado === 'pendiente' && (
                              <button onClick={() => { changeItemEstado(viewComanda.id, idx, 'en_preparacion'); setViewComanda(null) }}
                                className="p-1 rounded bg-blue-100 text-blue-600 hover:bg-blue-200" title="Preparar">
                                <Play className="w-3 h-3" />
                              </button>
                            )}
                            {item.estado === 'en_preparacion' && (
                              <button onClick={() => { changeItemEstado(viewComanda.id, idx, 'lista'); setViewComanda(null) }}
                                className="p-1 rounded bg-emerald-100 text-emerald-600 hover:bg-emerald-200" title="Lista">
                                <CheckCircle2 className="w-3 h-3" />
                              </button>
                            )}
                            {item.estado === 'lista' && (
                              <button onClick={() => { changeItemEstado(viewComanda.id, idx, 'entregada'); setViewComanda(null) }}
                                className="p-1 rounded bg-slate-100 text-slate-600 hover:bg-slate-200" title="Entregada">
                                <Truck className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3">
                <span className="font-bold text-slate-700">Total</span>
                <span className="font-bold text-lg text-slate-800">{formatCurrency(viewComanda.total || 0)}</span>
              </div>

              {viewComanda.notas && (
                <div className="bg-amber-50 rounded-xl px-4 py-3 text-sm text-amber-700">
                  <p className="font-semibold text-xs uppercase text-amber-600 mb-1">Notas:</p>
                  {viewComanda.notas}
                </div>
              )}

              {viewComanda.estado !== 'entregada' && viewComanda.estado !== 'cancelada' && (
                <div className="flex gap-3 pt-2">
                  <button onClick={() => { changeComandaEstado(viewComanda.id, 'entregada'); setViewComanda(null) }}
                    className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Marcar Entregada
                  </button>
                  <button onClick={() => { changeComandaEstado(viewComanda.id, 'cancelada'); setViewComanda(null) }}
                    className="py-3 px-4 bg-red-100 text-red-600 rounded-xl font-semibold text-sm hover:bg-red-200 transition-colors">
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete modal */}
      <DeleteModal
        open={deleteModal.open}
        text="¿Eliminar esta comanda? Esta acción no se puede deshacer."
        onConfirm={() => { deleteItem('comanda', deleteModal.id); setDeleteModal({ open: false, id: null }) }}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />
    </div>
  )
}
