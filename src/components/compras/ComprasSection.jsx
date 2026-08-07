import { useState, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { hasPermission } from '../../utils/permissions'
import {
  ShoppingBag, Store, Receipt, ArrowLeft, PlusCircle, ScanLine, FileText, ClipboardList
} from 'lucide-react'
import MarketplaceTab from './tabs/MarketplaceTab'
import RequisicionesTab from './tabs/RequisicionesTab'
import TicketsTab from './tabs/TicketsTab'
import RecetasProduccionesTab from './tabs/RecetasProduccionesTab'

const ALL_TABS = [
  { id: 'marketplace', subKey: 'compras_marketplace', label: 'Marketplace', icon: Store, desc: 'Catálogo de proveedores en la nube. Arma una requisición.' },
  { id: 'recetas-producciones', subKey: 'compras_recetas', label: 'Por Platillo / Producción', icon: FileText, desc: 'Arma tu requisición de compras a partir de platillos o producciones.' },
  { id: 'requisiciones', subKey: 'compras_requisiciones', label: 'Requisiciones', icon: ClipboardList, desc: 'Revisar, editar e imprimir las requisiciones de compras generadas.' },
]

export default function ComprasSection() {
  const { usuarioLogueado } = useApp()

  const canFacturas = hasPermission(usuarioLogueado, 'compras_facturas')
  const availableTabs = useMemo(() => {
    return ALL_TABS.filter(t => hasPermission(usuarioLogueado, t.subKey))
  }, [usuarioLogueado])

  const canRequisiciones = availableTabs.length > 0

  // mode can be: null, 'requisicion', 'tickets'
  const [mode, setMode] = useState(null)
  
  // state for internal tabs inside requisicion
  const [reqTab, setReqTab] = useState(() => availableTabs[0]?.id || 'requisiciones')
  const [selectedReqId, setSelectedReqId] = useState(null)
  const reqMeta = ALL_TABS.find(t => t.id === reqTab)

  const handleRequisicionGenerada = (newId) => {
    if (newId) setSelectedReqId(newId)
    if (hasPermission(usuarioLogueado, 'compras_requisiciones')) {
      setReqTab('requisiciones')
    }
  }

  if (mode === 'requisicion') {
    return (
      <div className="space-y-6 animate-in">
        <div className="flex items-center gap-4 mb-4">
          <button 
            onClick={() => setMode(null)} 
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors cursor-pointer"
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

        {availableTabs.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 db-scroll">
            {availableTabs.map(t => {
              const Icon = t.icon
              const active = reqTab === t.id
              return (
                <button key={t.id} onClick={() => setReqTab(t.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                  }`}>
                  <Icon className="w-4 h-4" /> {t.label}
                </button>
              )
            })}
          </div>
        )}

        {reqTab === 'marketplace' && hasPermission(usuarioLogueado, 'compras_marketplace') && (
          <MarketplaceTab onRequisicionGenerada={handleRequisicionGenerada} />
        )}
        {reqTab === 'recetas-producciones' && hasPermission(usuarioLogueado, 'compras_recetas') && (
          <RecetasProduccionesTab onRequisicionGenerada={handleRequisicionGenerada} />
        )}
        {reqTab === 'requisiciones' && hasPermission(usuarioLogueado, 'compras_requisiciones') && (
          <RequisicionesTab initialSelectedId={selectedReqId} />
        )}
      </div>
    )
  }

  if (mode === 'tickets' && canFacturas) {
    return (
      <div className="space-y-6 animate-in">
        <div className="flex items-center gap-4 mb-4">
          <button 
            onClick={() => setMode(null)} 
            className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-xl transition-colors cursor-pointer"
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

      <div className={`grid grid-cols-1 ${canRequisiciones && canFacturas ? 'md:grid-cols-2' : 'max-w-xl mx-auto'} gap-6`}>
        
        {/* Opción 1: Requisición */}
        {canRequisiciones && (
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
        )}

        {/* Opción 2: Registro Manual de Facturas y Gastos */}
        {canFacturas && (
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
                Registro Manual de Facturas & Gastos
              </h3>
              <p className="text-slate-500 text-sm mb-6 max-w-sm">
                Registra compras y gastos operativos (fijos o variables) de forma manual con opción de adjuntar facturas y recibos.
              </p>
            </div>
            <div className="relative z-10 flex items-center gap-2 text-emerald-600 font-bold text-sm uppercase tracking-wide">
              Registrar Compra / Gasto <span className="group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </button>
        )}

      </div>
    </div>
  )
}
