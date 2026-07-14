import { useState, useMemo } from 'react'
import { useApp } from '../../../context/AppContext'
import { formatCurrency } from '../../../utils/formatters'
import { Search, ShoppingCart, Plus, Trash2, Store, PackageCheck, Link2 } from 'lucide-react'

// Tab Marketplace B2B — navega catálogos de proveedores en la nube, arma un
// carrito y genera Órdenes de Compra (colección ordenesCompra). Esas OC quedan
// "En Tránsito" y aparecen en el WMS (Almacén › Recepción) para su check-in.
export default function MarketplaceTab({ onRequisicionGenerada }) {
  const { insumos, presentaciones, proveedores, areas, addRequisicion, addProveedor, showMessage } = useApp()

  const [busqueda, setBusqueda] = useState('')
  const [provSel, setProvSel] = useState(null)
  // cart: { [provId]: { prov, items: { [itemId]: {item, qty} } } }
  const [cart, setCart] = useState({})
  const [showSuccess, setShowSuccess] = useState(false)
  const [requisicionArea, setRequisicionArea] = useState('Cocina')

  const dynamicMarketplace = useMemo(() => {
    const provGroups = {}
    
    presentaciones.forEach(pres => {
      const provName = pres.prov || 'Proveedor General'
      if (!provGroups[provName]) {
        provGroups[provName] = {
          id: `prov_dyn_${provName}`,
          nombre: provName,
          giro: 'Varios',
          desc: 'Catálogo dinámico basado en presentaciones registradas.',
          icon: '📦',
          color: 'slate',
          items: []
        }
      }
      
      provGroups[provName].items.push({
        id: pres.id,
        nombre: pres.nombre || 'Presentación sin nombre',
        unidad: pres.unidad || 'u',
        precio: pres.costo || 0,
        grupo: pres.grupo || 'General',
        insumoId: pres.insumoId
      })
    })
    
    return Object.values(provGroups).map(prov => {
      const catGroups = {}
      prov.items.forEach(item => {
        if (!catGroups[item.grupo]) catGroups[item.grupo] = []
        catGroups[item.grupo].push(item)
      })
      
      prov.catalogo = Object.keys(catGroups).map(catName => ({
        categoria: catName,
        items: catGroups[catName]
      }))
      
      return prov
    })
  }, [presentaciones])

  const proveedoresFiltrados = useMemo(() => {
    const q = busqueda.toLowerCase()
    return dynamicMarketplace.filter(p =>
      p.nombre.toLowerCase().includes(q) || p.giro.toLowerCase().includes(q)
    )
  }, [busqueda, dynamicMarketplace])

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
  function setQty(provId, itemId, rawQty) {
    setCart(prev => {
      const provEntry = prev[provId]
      if (!provEntry) return prev
      const items = { ...provEntry.items }
      items[itemId] = { ...items[itemId], qty: rawQty }
      return { ...prev, [provId]: { ...provEntry, items } }
    })
  }

  function removeCartItem(provId, itemId) {
    setCart(prev => {
      const provEntry = prev[provId]
      if (!provEntry) return prev
      const items = { ...provEntry.items }
      delete items[itemId]
      const next = { ...prev, [provId]: { ...provEntry, items } }
      if (Object.keys(items).length === 0) delete next[provId]
      return next
    })
  }

  const cartProviders = Object.values(cart)
  const totalCart = cartProviders.reduce((acc, pe) =>
    acc + Object.values(pe.items).reduce((s, { item, qty }) => s + item.precio * (parseFloat(qty) || 0), 0), 0)

  async function generarOrdenes() {
    if (cartProviders.length === 0) { showMessage('El carrito está vacío.'); return }
    
    const flatItems = []
    
    for (const pe of cartProviders) {
      // Conecta el proveedor a la cuenta si aún no existe
      if (!proveedores.some(p => (p.nombre || '').toLowerCase() === pe.prov.nombre.toLowerCase())) {
        addProveedor({ nombre: pe.prov.nombre, giro: pe.prov.giro, origen: 'marketplace' }, true)
      }
      
      const items = Object.values(pe.items)
        .filter(({ qty }) => parseFloat(qty) > 0)
        .map(({ item, qty }) => {
          const ins = matchInsumo(item.nombre)
          return {
            insumoId: ins?.id || '', 
            name: item.nombre, 
            qty: parseFloat(qty),
            unit: item.unidad, 
            precio: item.precio,
            proveedor: pe.prov.nombre
          }
        })
      
      flatItems.push(...items)
    }

    if (flatItems.length === 0) {
      showMessage('No hay artículos con cantidad mayor a cero.');
      return;
    }
    
    const total = flatItems.reduce((s, it) => s + it.precio * it.qty, 0)
    await addRequisicion({
      chef: 'Marketplace',
      area: requisicionArea,
      prov: 'Múltiple', 
      status: 'Pendiente', 
      origen: 'marketplace',
      fecha: new Date().toISOString().split('T')[0], 
      total, 
      items: flatItems,
    })

    setCart({})
    setShowSuccess(true)
    showMessage('🛒 Requisición unificada generada con éxito.')
    
    if (onRequisicionGenerada) {
      setTimeout(() => {
        onRequisicionGenerada()
      }, 1000)
    }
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
              <button type="button" key={p.id} onClick={() => setProvSel(p)}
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
              <button type="button" onClick={() => setProvSel(null)} className="text-sm font-bold text-blue-600 hover:text-blue-700 cursor-pointer">← Volver</button>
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
                        <button type="button" onClick={() => addToCart(provSel, item)} className="bg-blue-600 text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-1 cursor-pointer">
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
          
          {showSuccess ? (
            <div className="text-center py-8 animate-in zoom-in duration-300">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
                <PackageCheck className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-slate-800 mb-2">¡Solicitud enviada!</h3>
              <p className="text-sm text-slate-500 mb-6 px-4">Tu solicitud se mandó correctamente. Revisa la pestaña de Solicitudes para aprobarla.</p>
              <button type="button" onClick={() => setShowSuccess(false)} className="bg-blue-600 text-white font-bold px-6 py-2.5 rounded-xl hover:bg-blue-700 shadow-md shadow-blue-200 cursor-pointer">
                Crear nueva solicitud
              </button>
            </div>
          ) : cartProviders.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-sm">
              <Store className="w-8 h-8 mx-auto mb-2 opacity-40" />
              Agrega productos del catálogo para armar tus solicitudes.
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
                          onChange={e => setQty(pe.prov.id, itemId, e.target.value)}
                          className="w-16 border border-slate-200 rounded-lg px-2 py-1 text-center text-xs" />
                        <span className="text-xs text-slate-400 w-8">{item.unidad}</span>
                        <button type="button" onClick={() => removeCartItem(pe.prov.id, itemId)} className="text-slate-300 hover:text-red-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div className="border-t border-slate-100 pt-4 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-400 uppercase">Estimado</span>
                <span className="font-black text-lg text-slate-800">${formatCurrency(totalCart)}</span>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Área Destino</label>
                <select
                  value={requisicionArea}
                  onChange={e => setRequisicionArea(e.target.value)}
                  className="w-full text-xs font-bold px-3 py-2 border border-slate-200 focus:border-slate-400 rounded-xl outline-none bg-white text-slate-700"
                >
                  {areas.map(a => (
                    <option key={a.id} value={a.nombre}>{a.nombre}</option>
                  ))}
                  {areas.length === 0 && (
                    <>
                      <option value="Cocina">Cocina</option>
                      <option value="Barra">Barra</option>
                      <option value="Cafetería">Cafetería</option>
                      <option value="Repostería">Repostería</option>
                    </>
                  )}
                </select>
              </div>
              <button type="button" onClick={generarOrdenes} className="w-full bg-slate-900 text-white font-bold py-3.5 rounded-xl hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer">
                <PackageCheck className="w-4 h-4" /> Generar {cartProviders.length > 1 ? `${cartProviders.length} solicitudes` : 'solicitud'}
              </button>
              <p className="text-[11px] text-slate-400 text-center">Las solicitudes se enviarán a la pestaña "Solicitudes" para su revisión.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
