import { useState, useEffect } from 'react'
import { useApp } from '../../../context/AppContext'
import { formatCurrency } from '../../../utils/formatters'
import { Plus, X, CheckCircle2, ClipboardList, ChefHat } from 'lucide-react'

const AREAS = ['Cocina Caliente', 'Cocina Fría', 'Barra', 'Repostería', 'General']

// Tab Solicitudes — requisiciones de cocina/barra. Al aprobar una requisición se
// genera una Orden de Compra (ordenesCompra) que llega al WMS para su recepción.
export default function SolicitudesTab() {
  const {
    insumos, requisiciones,
    fetchRequisiciones, addRequisicion, updateRequisicion, addOrdenCompra,
    deleteItem, showMessage,
  } = useApp()

  useEffect(() => { fetchRequisiciones() }, [fetchRequisiciones])

  const [showForm, setShowForm] = useState(false)
  const [chef, setChef] = useState('')
  const [area, setArea] = useState(AREAS[0])
  const [lineas, setLineas] = useState([{ insumoId: '', qty: '' }])

  const costo = (id) => {
    const i = insumos.find(x => x.id === id)
    return i ? (i.costo || i.costoBase || 0) : 0
  }

  function addLinea() { setLineas(prev => [...prev, { insumoId: '', qty: '' }]) }
  function updateLinea(idx, field, value) {
    setLineas(prev => prev.map((l, i) => i === idx ? { ...l, [field]: value } : l))
  }

  async function guardar() {
    if (!chef.trim()) { showMessage('Indica quién solicita.'); return }
    const items = lineas
      .filter(l => l.insumoId && parseFloat(l.qty) > 0)
      .map(l => {
        const ins = insumos.find(x => x.id === l.insumoId)
        return { insumoId: l.insumoId, name: ins?.nombre || '', unit: ins?.unidad || '', qty: parseFloat(l.qty), estPrice: costo(l.insumoId) }
      })
    if (items.length === 0) { showMessage('Agrega al menos un insumo.'); return }
    await addRequisicion({ chef, area, status: 'Pendiente', fecha: new Date().toISOString().split('T')[0], items })
    setShowForm(false); setChef(''); setArea(AREAS[0]); setLineas([{ insumoId: '', qty: '' }])
  }

  async function aprobar(req) {
    await addOrdenCompra({
      prov: 'Por asignar', status: 'En Tránsito', origen: req.id,
      fecha: new Date().toISOString().split('T')[0],
      total: (req.items || []).reduce((s, it) => s + (it.estPrice || 0) * it.qty, 0),
      items: (req.items || []).map(it => ({ insumoId: it.insumoId, name: it.name, qty: it.qty, unit: it.unit, precio: it.estPrice })),
    })
    await updateRequisicion(req.id, { ...req, status: 'Aprobada' })
    showMessage('✅ Requisición aprobada y convertida en OC.')
  }

  const pendientes = requisiciones.filter(r => r.status !== 'Aprobada')
  const aprobadas = requisiciones.filter(r => r.status === 'Aprobada')

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button onClick={() => setShowForm(true)} className="bg-blue-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 flex items-center gap-2 cursor-pointer">
          <Plus className="w-4 h-4" /> Nueva requisición
        </button>
      </div>

      {pendientes.length === 0 ? (
        <div className="text-center py-12 bg-white border border-dashed border-slate-200 rounded-3xl text-slate-400">
          <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-40" />
          No hay requisiciones pendientes.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {pendientes.map(req => (
            <div key={req.id} className="glass-card rounded-3xl p-6 border-t-4 border-amber-500 shadow-lg flex flex-col">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h4 className="font-black text-slate-800 flex items-center gap-2"><ChefHat className="w-4 h-4 text-amber-600" /> {req.chef}</h4>
                  <p className="text-[10px] uppercase font-bold text-slate-400 mt-0.5">{req.area} · {req.fecha}</p>
                </div>
                <span className="text-[9px] font-bold uppercase bg-amber-100 text-amber-700 px-2 py-1 rounded">{req.status}</span>
              </div>
              <div className="flex-1 space-y-1.5 mb-4">
                {(req.items || []).map((it, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-slate-600">{it.name}</span>
                    <span className="font-bold text-slate-700">{it.qty} {it.unit}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 mb-3">
                <span className="text-[10px] uppercase font-bold text-slate-400">Estimado</span>
                <span className="font-black text-slate-800">${formatCurrency((req.items || []).reduce((s, it) => s + (it.estPrice || 0) * it.qty, 0))}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => deleteItem('requisicion', req.id)} className="px-4 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 text-sm cursor-pointer">Descartar</button>
                <button onClick={() => aprobar(req)} className="flex-1 bg-emerald-600 text-white font-bold py-2.5 rounded-xl hover:bg-emerald-700 flex items-center justify-center gap-2 text-sm cursor-pointer">
                  <CheckCircle2 className="w-4 h-4" /> Aprobar → OC
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {aprobadas.length > 0 && (
        <div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Aprobadas recientemente</p>
          <div className="flex flex-wrap gap-2">
            {aprobadas.map(r => (
              <span key={r.id} className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-100 px-3 py-1.5 rounded-lg font-bold">{r.chef} · {r.area}</span>
            ))}
          </div>
        </div>
      )}

      {/* Modal nueva requisición */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto db-scroll animate-in">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-black text-xl text-slate-800">Nueva requisición</h3>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Solicita</label>
                  <input value={chef} onChange={e => setChef(e.target.value)} placeholder="Chef / Bartender" className="w-full border border-slate-300 rounded-xl px-4 py-3" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Área</label>
                  <select value={area} onChange={e => setArea(e.target.value)} className="w-full border border-slate-300 rounded-xl px-4 py-3">
                    {AREAS.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Insumos solicitados</label>
                <div className="space-y-2">
                  {lineas.map((l, idx) => (
                    <div key={idx} className="flex gap-2">
                      <select value={l.insumoId} onChange={e => updateLinea(idx, 'insumoId', e.target.value)} className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm">
                        <option value="">Insumo…</option>
                        {insumos.map(i => <option key={i.id} value={i.id}>{i.nombre}</option>)}
                      </select>
                      <input type="number" min="0" step="0.01" placeholder="Cant." value={l.qty} onChange={e => updateLinea(idx, 'qty', e.target.value)} className="w-24 border border-slate-300 rounded-lg px-3 py-2 text-sm text-center" />
                    </div>
                  ))}
                </div>
                <button onClick={addLinea} className="mt-2 text-sm font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"><Plus className="w-4 h-4" /> Agregar insumo</button>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="px-5 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 cursor-pointer">Cancelar</button>
              <button onClick={guardar} className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer">Guardar requisición</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
