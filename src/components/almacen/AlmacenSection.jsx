import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency } from '../../utils/formatters'
import DeleteModal from '../common/DeleteModal'
import {
  PackagePlus, Boxes, Truck, ShieldCheck, Thermometer, BarChart3,
  Plus, X, ClipboardCheck, AlertTriangle, MapPin, Trash2, Construction,
} from 'lucide-react'

// Zonas de almacén (luego configurables vía config/almacen)
const ZONAS = [
  { id: 'z1', nombre: 'Cámara Frigorífica 1', tipo: 'Frío', temp: '4°C' },
  { id: 'z2', nombre: 'Congelador Central', tipo: 'Congelado', temp: '-18°C' },
  { id: 'z3', nombre: 'Almacén Seco (Abarrotes)', tipo: 'Seco', temp: 'Ambiente' },
  { id: 'z4', nombre: 'Cuarto de Limpieza', tipo: 'Químicos', temp: 'Ambiente' },
]
const zonaNombre = (id) => ZONAS.find(z => z.id === id)?.nombre || '—'

const TABS = [
  { id: 'recepcion', label: 'Recepción', icon: PackagePlus, desc: 'Audita facturas y da entrada a mercancía al sistema PEPS.' },
  { id: 'lotes', label: 'Mapa de Lotes (PEPS)', icon: Boxes, desc: 'Control global de caducidades y ubicaciones.' },
  { id: 'despacho', label: 'Surtir Restaurante', icon: Truck, desc: 'Extrae insumos para Cocina y Barra.' },
  { id: 'auditoria', label: 'Auditoría Ciega', icon: ShieldCheck, desc: 'Validación anti-fraude: cuenta sin ver el sistema.' },
  { id: 'frio', label: 'Bitácora Frío / IoT', icon: Thermometer, desc: 'Registro sanitario de cámaras frigoríficas.' },
  { id: 'capital', label: 'Flujo de Capital', icon: BarChart3, desc: 'Valor inyectado vs extraído del almacén.' },
]

function diasParaCaducar(expDate) {
  if (!expDate) return null
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0)
  const exp = new Date(expDate); exp.setHours(0, 0, 0, 0)
  return Math.round((exp - hoy) / 86400000)
}

export default function AlmacenSection() {
  const {
    insumos, proveedores,
    ordenesCompra, lotes, recepciones,
    fetchOrdenesCompra, fetchLotes, fetchRecepciones,
    addOrdenCompra, recibirOrdenCompra, deleteItem,
    showMessage,
  } = useApp()

  useEffect(() => {
    fetchOrdenesCompra()
    fetchLotes()
    fetchRecepciones()
  }, [fetchOrdenesCompra, fetchLotes, fetchRecepciones])

  const [tab, setTab] = useState('recepcion')

  // ── Check-in modal ──
  const [checkinOC, setCheckinOC] = useState(null)
  const [checkinLineas, setCheckinLineas] = useState([])

  // ── Nueva OC entrante (quick form) ──
  const [showOCForm, setShowOCForm] = useState(false)
  const [ocProv, setOcProv] = useState('')
  const [ocLineas, setOcLineas] = useState([{ insumoId: '', qty: '', unit: '' }])

  const [deleteModal, setDeleteModal] = useState({ open: false, type: '', id: null })

  // Costo unitario de un lote: insumo del catálogo, o el costo registrado al recibir.
  const costoLote = (l) => {
    const i = insumos.find(x => x.id === l.insumoId)
    return (i && (i.costo || i.costoBase)) || l.costoUnit || 0
  }

  const capitalInventario = useMemo(
    () => lotes.reduce((acc, l) => acc + (l.qty || 0) * costoLote(l), 0),
    [lotes, insumos]
  )

  const ocPendientes = useMemo(
    () => ordenesCompra.filter(o => o.status !== 'Recibida'),
    [ordenesCompra]
  )

  const lotesPEPS = useMemo(
    () => [...lotes].sort((a, b) => (a.expDate || '9999').localeCompare(b.expDate || '9999')),
    [lotes]
  )

  // ── Abrir check-in ──
  function openCheckin(oc) {
    const d = new Date(); d.setDate(d.getDate() + 7)
    const expSug = d.toISOString().split('T')[0]
    setCheckinOC(oc)
    setCheckinLineas((oc.items || []).map(it => ({
      insumoId: it.insumoId, name: it.name, unit: it.unit,
      qty: it.qty, expDate: expSug, zona: ZONAS[0].id,
    })))
  }

  async function confirmCheckin() {
    await recibirOrdenCompra(checkinOC, checkinLineas)
    setCheckinOC(null)
    setCheckinLineas([])
  }

  // ── Crear OC entrante ──
  function addOCLinea() {
    setOcLineas(prev => [...prev, { insumoId: '', qty: '', unit: '' }])
  }
  function updateOCLinea(idx, field, value) {
    setOcLineas(prev => prev.map((l, i) => {
      if (i !== idx) return l
      const next = { ...l, [field]: value }
      if (field === 'insumoId') {
        const ins = insumos.find(x => x.id === value)
        next.unit = ins?.unidad || ''
      }
      return next
    }))
  }
  async function saveOC() {
    if (!ocProv) { showMessage('Selecciona un proveedor.'); return }
    const items = ocLineas
      .filter(l => l.insumoId && parseFloat(l.qty) > 0)
      .map(l => ({
        insumoId: l.insumoId,
        name: insumos.find(x => x.id === l.insumoId)?.nombre || '',
        qty: parseFloat(l.qty), unit: l.unit,
      }))
    if (items.length === 0) { showMessage('Agrega al menos un insumo con cantidad.'); return }
    await addOrdenCompra({
      prov: ocProv, status: 'En Tránsito',
      fecha: new Date().toISOString().split('T')[0], items,
    })
    setShowOCForm(false); setOcProv(''); setOcLineas([{ insumoId: '', qty: '', unit: '' }])
  }

  const tabMeta = TABS.find(t => t.id === tab)

  return (
    <div className="animate-in">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2">
            <Boxes className="w-7 h-7 text-emerald-600" /> Almacén / WMS
          </h2>
          <p className="text-slate-500">{tabMeta?.desc}</p>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 px-5 py-3 rounded-2xl">
          <p className="text-[10px] font-bold text-emerald-700/70 uppercase tracking-widest leading-none mb-1">Capital en Inventario</p>
          <p className="font-black text-emerald-700 text-xl leading-none">${formatCurrency(capitalInventario)}</p>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 db-scroll">
        {TABS.map(t => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                active ? 'bg-slate-900 text-white shadow-md' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* ═══ RECEPCIÓN ═══ */}
      {tab === 'recepcion' && (
        <div className="space-y-8">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-lg text-slate-800">Órdenes en tránsito / andén</h3>
            <button
              onClick={() => setShowOCForm(true)}
              className="bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 flex items-center gap-2 text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Registrar OC entrante
            </button>
          </div>

          {ocPendientes.length === 0 ? (
            <div className="text-center py-12 bg-white border border-dashed border-slate-200 rounded-3xl text-slate-400 font-medium">
              No hay camiones programados. El andén está libre.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {ocPendientes.map(oc => (
                <div key={oc.id} className="glass-card p-6 rounded-3xl shadow-lg flex flex-col justify-between border-t-4 border-emerald-500">
                  <div className="mb-6">
                    <div className="flex justify-between items-start mb-2">
                      <span className="px-2 py-1 rounded text-[9px] font-bold uppercase bg-amber-100 text-amber-700 border border-amber-200">{oc.status}</span>
                      <span className="text-xs font-bold text-slate-400">{oc.id}</span>
                    </div>
                    <h3 className="font-black text-xl text-slate-800 leading-tight">{oc.prov}</h3>
                    <p className="text-[10px] uppercase font-bold text-sky-600 mt-2">🚚 {(oc.items || []).length} insumos</p>
                  </div>
                  <button
                    onClick={() => openCheckin(oc)}
                    className="w-full bg-slate-900 text-white font-bold py-3 rounded-xl hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 text-sm tracking-widest uppercase cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" /> Iniciar Check-in
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Historial de recepciones */}
          <div className="glass-card rounded-3xl overflow-hidden shadow-lg">
            <div className="p-6 border-b border-slate-100 bg-white">
              <h3 className="font-bold text-lg text-slate-800">Historial de Recepciones</h3>
            </div>
            <div className="overflow-x-auto db-scroll">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4">Fecha</th>
                    <th className="px-6 py-4">Proveedor</th>
                    <th className="px-6 py-4">Folio OC</th>
                    <th className="px-6 py-4 text-right">Valor Integrado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {recepciones.length === 0 ? (
                    <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-400 italic">Sin ingresos registrados.</td></tr>
                  ) : recepciones.map(h => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 text-xs font-bold text-slate-500">{h.fecha}</td>
                      <td className="px-6 py-4 font-bold text-slate-700">🏢 {h.prov}</td>
                      <td className="px-6 py-4 font-black text-slate-800">{h.ocId}</td>
                      <td className="px-6 py-4 text-right font-black text-emerald-600 bg-emerald-50/50">+${formatCurrency(h.valor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══ MAPA DE LOTES (PEPS) ═══ */}
      {tab === 'lotes' && (
        <div className="glass-card rounded-3xl overflow-hidden shadow-lg">
          <div className="p-6 border-b border-slate-100 bg-white flex justify-between items-center">
            <h3 className="font-bold text-lg text-slate-800">Lotes físicos · orden PEPS (caduca primero, arriba)</h3>
            <span className="text-xs font-bold text-slate-400">{lotes.length} lotes</span>
          </div>
          <div className="overflow-x-auto db-scroll">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Insumo</th>
                  <th className="px-6 py-4">Lote</th>
                  <th className="px-6 py-4 text-right">Cantidad</th>
                  <th className="px-6 py-4">Ubicación</th>
                  <th className="px-6 py-4">Caducidad</th>
                  <th className="px-6 py-4 text-right">Valor</th>
                  <th className="px-6 py-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {lotesPEPS.length === 0 ? (
                  <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-400 italic">No hay lotes en almacén. Recibe una orden para empezar.</td></tr>
                ) : lotesPEPS.map(l => {
                  const dias = diasParaCaducar(l.expDate)
                  const critico = dias !== null && dias <= 2
                  const alerta = dias !== null && dias > 2 && dias <= 5
                  return (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-bold text-slate-800">{l.insumo}</td>
                      <td className="px-6 py-4 text-xs font-mono text-slate-500">{l.code}</td>
                      <td className="px-6 py-4 text-right font-black text-slate-700">{l.qty} {l.unidad}</td>
                      <td className="px-6 py-4 text-xs"><span className="inline-flex items-center gap-1 text-slate-500"><MapPin className="w-3 h-3" /> {zonaNombre(l.zona)}</span></td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-lg text-[11px] font-bold ${
                          critico ? 'bg-red-100 text-red-700' : alerta ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                        }`}>
                          {l.expDate || '—'}{dias !== null ? ` · ${dias}d` : ''}
                          {critico && <AlertTriangle className="w-3 h-3 inline ml-1" />}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-600">${formatCurrency((l.qty || 0) * costoLote(l))}</td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={() => setDeleteModal({ open: true, type: 'lote', id: l.id })} className="text-slate-400 hover:text-red-500 transition-colors cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══ TABS EN CONSTRUCCIÓN ═══ */}
      {['despacho', 'auditoria', 'frio', 'capital'].includes(tab) && (
        <div className="text-center py-16 bg-white border border-dashed border-slate-200 rounded-3xl">
          <Construction className="w-12 h-12 text-amber-400 mx-auto mb-4" />
          <h3 className="font-black text-lg text-slate-700">{tabMeta?.label}</h3>
          <p className="text-slate-400 max-w-md mx-auto mt-2 text-sm">{tabMeta?.desc} Este módulo está en la siguiente fase del roadmap de integración.</p>
        </div>
      )}

      {/* ── Modal Check-in ── */}
      {checkinOC && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto db-scroll animate-in">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center sticky top-0 bg-white z-10">
              <div>
                <h3 className="font-black text-xl text-slate-800">Check-in · {checkinOC.id}</h3>
                <p className="text-sm text-slate-500">{checkinOC.prov}</p>
              </div>
              <button onClick={() => setCheckinOC(null)} className="p-2 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 overflow-x-auto db-scroll">
              <table className="w-full text-left text-sm">
                <thead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="py-3">Insumo</th>
                    <th className="py-3 text-center">Recibido</th>
                    <th className="py-3 text-center">Caducidad</th>
                    <th className="py-3">Zona</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {checkinLineas.map((ln, idx) => (
                    <tr key={idx}>
                      <td className="py-4">
                        <p className="font-bold text-slate-800">{ln.name}</p>
                        <p className="text-[10px] text-slate-400 uppercase font-bold">Pediste: {ln.qty} {ln.unit}</p>
                      </td>
                      <td className="py-4 text-center">
                        <input type="number" min="0" step="0.01" value={ln.qty}
                          onChange={e => setCheckinLineas(prev => prev.map((l, i) => i === idx ? { ...l, qty: e.target.value } : l))}
                          className="w-20 border border-slate-300 font-black text-center rounded-lg px-2 py-2" />
                        <span className="text-xs text-slate-500 font-bold uppercase ml-1">{ln.unit}</span>
                      </td>
                      <td className="py-4 text-center">
                        <input type="date" value={ln.expDate}
                          onChange={e => setCheckinLineas(prev => prev.map((l, i) => i === idx ? { ...l, expDate: e.target.value } : l))}
                          className="border border-slate-300 font-bold text-xs rounded-lg px-3 py-2" />
                      </td>
                      <td className="py-4">
                        <select value={ln.zona}
                          onChange={e => setCheckinLineas(prev => prev.map((l, i) => i === idx ? { ...l, zona: e.target.value } : l))}
                          className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold">
                          {ZONAS.map(z => <option key={z.id} value={z.id}>{z.nombre}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3 sticky bottom-0 bg-white">
              <button onClick={() => setCheckinOC(null)} className="px-5 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 cursor-pointer">Cancelar</button>
              <button onClick={confirmCheckin} className="px-6 py-3 rounded-xl font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-200 cursor-pointer flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4" /> Confirmar ingreso
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Nueva OC ── */}
      {showOCForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto db-scroll animate-in">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-black text-xl text-slate-800">Registrar OC entrante</h3>
              <button onClick={() => setShowOCForm(false)} className="p-2 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Proveedor</label>
                <select value={ocProv} onChange={e => setOcProv(e.target.value)} className="w-full border border-slate-300 rounded-xl px-4 py-3 font-semibold">
                  <option value="">Seleccionar…</option>
                  {proveedores.map(p => <option key={p.id} value={p.nombre}>{p.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Insumos</label>
                <div className="space-y-2">
                  {ocLineas.map((l, idx) => (
                    <div key={idx} className="flex gap-2">
                      <select value={l.insumoId} onChange={e => updateOCLinea(idx, 'insumoId', e.target.value)} className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm">
                        <option value="">Insumo…</option>
                        {insumos.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}
                      </select>
                      <input type="number" min="0" step="0.01" placeholder="Cant." value={l.qty}
                        onChange={e => updateOCLinea(idx, 'qty', e.target.value)} className="w-24 border border-slate-300 rounded-lg px-3 py-2 text-sm text-center" />
                      <span className="flex items-center text-xs font-bold text-slate-400 w-12">{l.unit}</span>
                    </div>
                  ))}
                </div>
                <button onClick={addOCLinea} className="mt-2 text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer">
                  <Plus className="w-4 h-4" /> Agregar insumo
                </button>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowOCForm(false)} className="px-5 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 cursor-pointer">Cancelar</button>
              <button onClick={saveOC} className="px-6 py-3 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">Guardar OC</button>
            </div>
          </div>
        </div>
      )}

      <DeleteModal
        open={deleteModal.open}
        text="Se eliminará este lote del inventario físico."
        onCancel={() => setDeleteModal({ open: false, type: '', id: null })}
        onConfirm={() => { deleteItem(deleteModal.type, deleteModal.id); setDeleteModal({ open: false, type: '', id: null }) }}
      />
    </div>
  )
}
