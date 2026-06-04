import { useState } from 'react'
import {
  ShoppingBag, Store, ClipboardList, Truck, Receipt, BarChart3, Construction,
} from 'lucide-react'
import MarketplaceTab from './tabs/MarketplaceTab'
import SolicitudesTab from './tabs/SolicitudesTab'
import OrdenesTab from './tabs/OrdenesTab'
import TicketsTab from './tabs/TicketsTab'

// Portal de Compras B2B — shell con pestañas por flujo.
// Solicitudes → OC → (WMS) Recepción → Lotes. Tickets preserva el libro de gastos.
const TABS = [
  { id: 'solicitudes', label: 'Solicitudes', icon: ClipboardList, desc: 'Requisiciones de cocina y barra. Apruébalas para generar órdenes.' },
  { id: 'marketplace', label: 'Marketplace', icon: Store, desc: 'Catálogo de proveedores en la nube. Arma órdenes por proveedor.' },
  { id: 'ordenes', label: 'Órdenes de Compra', icon: Truck, desc: 'Seguimiento de OC en tránsito y recibidas (sincronizado con Almacén).' },
  { id: 'tickets', label: 'Tickets & Gastos', icon: Receipt, desc: 'Registro manual de facturas/tickets pagados. Afecta egresos.' },
  { id: 'analitica', label: 'Analítica', icon: BarChart3, desc: 'Control presupuestal y gasto por proveedor.' },
]

export default function ComprasSection() {
  const [tab, setTab] = useState('solicitudes')
  const meta = TABS.find(t => t.id === tab)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2">
          <ShoppingBag className="w-7 h-7 text-blue-600" /> Portal de Compras B2B
        </h2>
        <p className="text-slate-500">{meta?.desc}</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 db-scroll">
        {TABS.map(t => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                active ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
              }`}>
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {tab === 'solicitudes' && <SolicitudesTab />}
      {tab === 'marketplace' && <MarketplaceTab />}
      {tab === 'ordenes' && <OrdenesTab />}
      {tab === 'tickets' && <TicketsTab />}
      {tab === 'analitica' && (
        <div className="text-center py-16 bg-white border border-dashed border-slate-200 rounded-3xl">
          <Construction className="w-12 h-12 text-amber-400 mx-auto mb-4" />
          <h3 className="font-black text-lg text-slate-700">Analítica de Compras</h3>
          <p className="text-slate-400 max-w-md mx-auto mt-2 text-sm">Control presupuestal, gasto por proveedor y calendario de compras. Próxima fase del roadmap.</p>
        </div>
      )}
    </div>
  )
}
