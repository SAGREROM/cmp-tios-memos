import { useState } from 'react'
import {
  ShoppingBag, Store, Receipt, ArrowLeft, PlusCircle, ScanLine, FileText, ClipboardList
} from 'lucide-react'
import MarketplaceTab from './tabs/MarketplaceTab'
import RequisicionesTab from './tabs/RequisicionesTab'
import TicketsTab from './tabs/TicketsTab'
import RecetasProduccionesTab from './tabs/RecetasProduccionesTab'

const TABS = [
  { id: 'marketplace', label: 'Marketplace', icon: Store, desc: 'Catálogo de proveedores en la nube. Arma una requisición.' },
  { id: 'recetas-producciones', label: 'Por Platillo / Producción', icon: FileText, desc: 'Arma tu requisición de compras a partir de platillos o producciones.' },
  { id: 'requisiciones', label: 'Requisiciones', icon: ClipboardList, desc: 'Revisar, editar e imprimir las requisiciones de compras generadas.' },
]

export default function ComprasSection() {
  // mode can be: null, 'requisicion', 'tickets'
  const [mode, setMode] = useState(null)
  
  // state for internal tabs inside requisicion
  const [reqTab, setReqTab] = useState('marketplace')
  const reqMeta = TABS.find(t => t.id === reqTab)

  if (mode === 'requisicion') {
    return (
      <div className="space-y-6 animate-in">
        <div className="flex items-center gap-4 mb-4">
          <button 
            onClick={() => setMode(null)} 
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors"
            title="Volver a Opciones"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-blue-700 flex items-center gap-2">
              <ShoppingBag className="w-7 h-7" /> Nueva Requisición
            </h2>
            <p className="text-slate-500">{reqMeta?.desc}</p>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 db-scroll">
          {TABS.map(t => {
            const Icon = t.icon
            const active = reqTab === t.id
            return (
              <button key={t.id} onClick={() => setReqTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                  active ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                }`}>
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            )
          })}
        </div>

        {reqTab === 'marketplace' && <MarketplaceTab onRequisicionGenerada={() => setReqTab('requisiciones')} />}
        {reqTab === 'recetas-producciones' && <RecetasProduccionesTab />}
        {reqTab === 'requisiciones' && <RequisicionesTab />}
      </div>
    )
  }

  if (mode === 'tickets') {
    return (
      <div className="space-y-6 animate-in">
        <div className="flex items-center gap-4 mb-4">
          <button 
            onClick={() => setMode(null)} 
            className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-xl transition-colors"
            title="Volver a Opciones"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-emerald-700 flex items-center gap-2">
              <Receipt className="w-7 h-7" /> Facturas, Gastos & Tickets
            </h2>
            <p className="text-slate-500">Carga inteligente con extracción y clasificación de compras y gastos vía IA.</p>
          </div>
        </div>

        <TicketsTab />
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-in max-w-5xl mx-auto">
      <div className="text-center mt-4 mb-8">
        <h2 className="text-3xl sm:text-4xl font-black text-slate-800 flex justify-center items-center gap-3">
          <ShoppingBag className="w-8 h-8 text-blue-600" /> Compras y Gastos
        </h2>
        <p className="text-slate-500 mt-2">Selecciona un flujo de trabajo financiero</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Opción 1: Requisición */}
        <button 
          onClick={() => setMode('requisicion')}
          className="group relative bg-white border-2 border-slate-100 rounded-3xl p-8 hover:border-blue-500 hover:shadow-xl hover:shadow-blue-100 transition-all text-left flex flex-col justify-between overflow-hidden cursor-pointer"
        >
          <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
            <Store className="w-32 h-32 text-blue-600" />
          </div>
          <div className="relative z-10">
            <div className="w-14 h-14 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mb-6">
              <PlusCircle className="w-7 h-7" />
            </div>
            <h3 className="text-2xl font-black text-slate-800 mb-2 group-hover:text-blue-700 transition-colors">
              Nueva Requisición de Compra
            </h3>
            <p className="text-slate-500 text-sm mb-6 max-w-sm">
              Accede al Marketplace de proveedores para armar una nueva requisición, revisarla, editarla e imprimirla.
            </p>
          </div>
          <div className="relative z-10 flex items-center gap-2 text-blue-600 font-bold text-sm uppercase tracking-wide">
            Empezar Requisición <span className="group-hover:translate-x-1 transition-transform">→</span>
          </div>
        </button>

        {/* Opción 2: Escaneo de Tickets */}
        <button 
          onClick={() => setMode('tickets')}
          className="group relative bg-white border-2 border-slate-100 rounded-3xl p-8 hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-100 transition-all text-left flex flex-col justify-between overflow-hidden cursor-pointer"
        >
          <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
            <ScanLine className="w-32 h-32 text-emerald-600" />
          </div>
          <div className="relative z-10">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
              <FileText className="w-7 h-7" />
            </div>
            <h3 className="text-2xl font-black text-slate-800 mb-2 group-hover:text-emerald-700 transition-colors">
              Registro Inteligente de Facturas & Gastos
            </h3>
            <p className="text-slate-500 text-sm mb-6 max-w-sm">
              Sube tus facturas, tickets y recibos. La IA clasificará automáticamente si es una compra o un gasto (fijo/variable).
            </p>
          </div>
          <div className="relative z-10 flex items-center gap-2 text-emerald-600 font-bold text-sm uppercase tracking-wide">
            Subir Documento / Gasto <span className="group-hover:translate-x-1 transition-transform">→</span>
          </div>
        </button>

      </div>
    </div>
  )
}
