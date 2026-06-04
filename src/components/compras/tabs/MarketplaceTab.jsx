import { useState, useMemo } from 'react'
import { useApp } from '../../../context/AppContext'
import { formatCurrency } from '../../../utils/formatters'
import { MARKETPLACE } from './marketplaceData'
import { Search, ShoppingCart, Plus, Trash2, Store, PackageCheck, Link2 } from 'lucide-react'

// Tab Marketplace B2B — navega catálogos de proveedores en la nube, arma un
// carrito y genera Órdenes de Compra (colección ordenesCompra). Esas OC quedan
// "En Tránsito" y aparecen en el WMS (Almacén › Recepción) para su check-in.
export default function MarketplaceTab() {
  const { insumos, proveedores, addOrdenCompra, addProveedor, showMessage } = useApp()

  const [busqueda, setBusqueda] = useState('')
  const [provSel, setProvSel] = useState(null)
  // cart: { [provId]: { prov, items: { [itemId]: {item, qty} } } }
  const [cart, setCart] = useState({})

  const proveedoresFiltrados = useMemo(() => {
    const q = busqueda.toLowerCase()
    return MARKETPLACE.filter(p =>
      p.nombre.toLowerCase().includes(q) || p.giro.toLowerCase().includes(q)
    )
  }, [busqueda])

  // Best-effort: enlaza un SKU del marketplace con un insumo del catálogo por nombre.
  const matchInsumo = (nombre) => {
    const n = nombre.toLowerCase()
    return insumos.find(i => (i.nombre || '').toLowerCase() === n)
      || insumos.find(i => n.includes((i.nombre || '').toLowerCase()) || (i.nombre || '').toLowerCase().includes(n))
  }

  function addToCart(prov, item) {
    setCart(prev => {
      const provEntry = prev[prov.id] || { prov, items: {} }
      const existing = provEntry.items[item.id]
      return {
        ...prev,
        [prov.id]: {
          ...provEntry,
          items: { ...provEntry.items, [item.id]: { item, qty: (existing?.qty || 0) + 1 } },
        },
      }
    })
  }
  function setQty(provId, itemId, qty) {
    setCart(prev => {
      const provEntry = prev[provId]
      if (!provEntry) return prev
      const items = { ...provEntry.items }
      if (qty <= 0) delete items[itemId]
      else items[itemId] = { ...items[itemId], qty }
      const next = { ...prev, [provId]: { ...provEntry, items } }
      if (Object.keys(items).length === 0) delete next[provId]
      return next
    })
  }

  const cartProviders = Object.values(cart)
  const totalCart = cartProviders.reduce((acc, pe) =>
    acc + Object.values(pe.items).reduce((s, { item, qty }) => s + item.precio * qty, 0), 0)

  async function generarOrdenes() {
    if (cartProviders.length === 0) { showMessage('El carrito está vacío.'); return }
    for (const pe of cartProviders) {
      // Conecta el proveedor a la cuenta si aún no existe
      if (!proveedores.some(p => (p.nombre || '').toLowerCase() === pe.prov.nombre.toLowerCase())) {
        await addProveedor({ nombre: pe.prov.nombre, giro: pe.prov.giro, origen: 'marketplace' })
      }
      const items = Object.values(pe.items).map(({ item, qty }) => {
        const ins = matchInsumo(item.nombre)
        return {
          insumoId: ins?.id || '', name: item.nombre, qty,
          unit: item.unidad, precio: item.precio,
        }
      })
      const total = items.reduce((s, it) => s + it.precio * it.qty, 0)
      await addOrdenCompra({
        prov: pe.prov.nombre, status: 'En Tránsito', origen: 'marketplace',
        fecha: new Date().toISOString().split('T')[0], total, items,
      })
    }
    setCart({})
    showMessage('🛒 Órdenes generadas. Revisa el check-in en Almacén › Recepción.')
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* ── Catálogo ── */}
      <div className="xl:col-span-2 space-y-5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar proveedor o giro (carnes, vegetales, limpieza…)"
            className="w-full bg-white border border-slate-200 pl-11 pr-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200"
          />
        </div>

        {!provSel ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {proveedoresFiltrados.map(p => (
              <button key={p.id} onClick={() => setProvSel(p)}
                className="glass-card p-5 rounded-2xl text-left hover:shadow-lg transition-all border-t-4 border-blue-500 cursor-pointer">
                <div className="flex items-start justify-between mb-2">
                  <span className="text-3xl">{p.icon}</span>
                  <span className="text-[9px] font-bold uppercase bg-slate-100 text-slate-500 px-2 py-1 rounded">{p.giro}</span>
                </div>
                <h4 className="font-black text-slate-800 leading-tight">{p.nombre}</h4>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.desc}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="glass-card rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{provSel.icon}</span>
                <div>
                  <h4 className="font-black text-slate-800">{provSel.nombre}</h4>
                  <p className="text-xs text-slate-500">{provSel.giro}</p>
                </div>
              </div>
              <button onClick={() => setProvSel(null)} className="text-sm font-bold text-blue-600 hover:text-blue-700 cursor-pointer">← Volver</button>
            </div>
            {provSel.catalogo.map(cat => (
              <div key={cat.categoria} className="mb-5">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{cat.categoria}</p>
                <div className="space-y-2">
                  {cat.items.map(item => {
                    const ins = matchInsumo(item.nombre)
                    return (
                      <div key={item.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3">
                        <div>
                          <p className="font-bold text-sm text-slate-700">{item.nombre}</p>
                          <p className="text-xs text-slate-400">${formatCurrency(item.precio)} / {item.unidad}
                            {ins && <span className="ml-2 text-emerald-600 inline-flex items-center gap-0.5"><Link2 className="w-3 h-3" /> insumo</span>}
                          </p>
                        </div>
                        <button onClick={() => addToCart(provSel, item)} className="bg-blue-600 text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-1 cursor-pointer">
                          <Plus className="w-3 h-3" /> Agregar
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Carrito ── */}
      <div className="xl:col-span-1">
        <div className="glass-card rounded-2xl p-6 sticky top-6">
          <h4 className="font-black text-slate-800 flex items-center gap-2 mb-4">
            <ShoppingCart className="w-5 h-5 text-blue-600" /> Carrito de compra
          </h4>
          {cartProviders.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              <Store className="w-8 h-8 mx-auto mb-2 opacity-40" />
              Agrega productos del catálogo para armar tus órdenes.
            </div>
          ) : (
            <div className="space-y-5">
              {cartProviders.map(pe => (
                <div key={pe.prov.id}>
                  <p className="text-xs font-black text-slate-700 mb-2">{pe.prov.icon} {pe.prov.nombre}</p>
                  <div className="space-y-2">
                    {Object.entries(pe.items).map(([itemId, { item, qty }]) => (
                      <div key={itemId} className="flex items-center gap-2 text-sm">
                        <span className="flex-1 text-slate-600 truncate">{item.nombre}</span>
                        <input type="number" min="0" step="0.01" value={qty}
                          onChange={e => setQty(pe.prov.id, itemId, parseFloat(e.target.value) || 0)}
                          className="w-16 border border-slate-200 rounded-lg px-2 py-1 text-center text-xs" />
                        <span className="text-xs text-slate-400 w-8">{item.unidad}</span>
                        <button onClick={() => setQty(pe.prov.id, itemId, 0)} className="text-slate-300 hover:text-red-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-4 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-400 uppercase">Estimado</span>
                <span className="font-black text-lg text-slate-800">${formatCurrency(totalCart)}</span>
              </div>
              <button onClick={generarOrdenes} className="w-full bg-slate-900 text-white font-bold py-3.5 rounded-xl hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer">
                <PackageCheck className="w-4 h-4" /> Generar {cartProviders.length > 1 ? `${cartProviders.length} órdenes` : 'orden'}
              </button>
              <p className="text-[11px] text-slate-400 text-center">Las OC quedan "En Tránsito" y pasan a Almacén › Recepción.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
