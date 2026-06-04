import { useEffect, useState, Fragment } from 'react'
import { useApp } from '../../../context/AppContext'
import { formatCurrency } from '../../../utils/formatters'
import { Truck, PackageCheck, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'

// Tab Órdenes de Compra — lista la colección ordenesCompra. Las "En Tránsito"
// esperan recepción en el WMS; las "Recibidas" fueron ingresadas desde Almacén.
export default function OrdenesTab() {
  const { ordenesCompra, fetchOrdenesCompra, deleteItem } = useApp()
  const [expand, setExpand] = useState(null)

  useEffect(() => { fetchOrdenesCompra() }, [fetchOrdenesCompra])

  const ordenadas = [...ordenesCompra].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
  const enTransito = ordenadas.filter(o => o.status !== 'Recibida').length
  const totalTransito = ordenadas.filter(o => o.status !== 'Recibida').reduce((s, o) => s + (o.total || 0), 0)

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">En tránsito</p>
          <p className="text-2xl font-black text-amber-600">{enTransito}</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Comprometido (tránsito)</p>
          <p className="text-2xl font-black text-slate-800">${formatCurrency(totalTransito)}</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Órdenes totales</p>
          <p className="text-2xl font-black text-slate-800">{ordenadas.length}</p>
        </div>
      </div>

      {ordenadas.length === 0 ? (
        <div className="text-center py-12 bg-white border border-dashed border-slate-200 rounded-3xl text-slate-400">
          <Truck className="w-10 h-10 mx-auto mb-3 opacity-40" />
          Aún no hay órdenes de compra. Genera una desde Marketplace o Solicitudes.
        </div>
      ) : (
        <div className="glass-card rounded-3xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
              <tr>
                <th className="px-6 py-4">Folio</th>
                <th className="px-6 py-4">Proveedor</th>
                <th className="px-6 py-4">Fecha</th>
                <th className="px-6 py-4 text-center">Estatus</th>
                <th className="px-6 py-4 text-right">Total</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ordenadas.map(oc => {
                const recibida = oc.status === 'Recibida'
                const open = expand === oc.id
                return (
                  <Fragment key={oc.id}>
                    <tr className="hover:bg-slate-50/50">
                      <td className="px-6 py-4 font-black text-slate-800">{oc.id}</td>
                      <td className="px-6 py-4 font-semibold text-slate-700">{oc.prov}</td>
                      <td className="px-6 py-4 text-slate-500">{oc.fecha}</td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${recibida ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {recibida ? <PackageCheck className="w-3 h-3" /> : <Truck className="w-3 h-3" />} {oc.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-black text-blue-600">${formatCurrency(oc.total || 0)}</td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <button onClick={() => setExpand(open ? null : oc.id)} className="text-slate-400 hover:text-slate-700 cursor-pointer inline-flex">
                          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                        {!recibida && (
                          <button onClick={() => deleteItem('ordenCompra', oc.id)} className="text-slate-400 hover:text-red-500 ml-3 cursor-pointer inline-flex"><Trash2 className="w-4 h-4" /></button>
                        )}
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-slate-50/50">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="space-y-1.5">
                            {(oc.items || []).map((it, i) => (
                              <div key={i} className="flex justify-between text-xs text-slate-600 max-w-md">
                                <span>{it.name}</span>
                                <span className="font-bold">{it.qty} {it.unit} · ${formatCurrency((it.precio || 0) * it.qty)}</span>
                              </div>
                            ))}
                            {!recibida && <p className="text-[11px] text-amber-600 font-bold mt-2">Pendiente de recepción en Almacén › Recepción.</p>}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
