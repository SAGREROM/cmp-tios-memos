import { useState, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import {
  LayoutDashboard,
  Wheat,
  Package,
  Soup,
  Utensils,
  Wrench,
  Building2,
  Truck,
  ShoppingCart,
  Receipt,
  TrendingUp,
  Calculator,
  Bot,
  ClipboardList,
  Flame,
  Tags,
  DollarSign,
  ChefHat,
  Users,
  Boxes,
  Tablet,
  ExternalLink,
  Menu,
  X
} from 'lucide-react'

const navItems = [
  { type: 'divider', label: 'Direccion' },
  { path: '/dashboard', label: 'Dashboard Operativo', icon: LayoutDashboard },
  { path: '/finanzas', label: 'Finanzas & Food Cost', icon: DollarSign },
  { path: '/eventos', label: 'Cotizaciones', icon: Calculator, badge: true },
  { path: '/perfil', label: 'Perfil Negocio', icon: Building2 },

  { type: 'divider', label: 'Catalogo & Costos' },
  { path: '/insumos', label: 'Insumos Base', icon: Wheat },
  { path: '/presentaciones', label: 'Presentaciones', icon: Package },
  { path: '/subrecetas', label: 'Sub-Recetas', icon: Soup },
  { path: '/productos', label: 'Catalogo Productos', icon: Utensils },
  { path: '/servicios', label: 'Servicios', icon: Wrench },
  { path: '/descuentos', label: 'Descuentos', icon: Tags },

  { type: 'divider', label: 'Abastecimiento' },
  { path: '/proveedores', label: 'Proveedores', icon: Truck },
  { path: '/compras', label: 'Compras (Portal B2B)', icon: ShoppingCart },
  { path: '/almacen', label: 'Almacen / WMS', icon: Boxes },
  { path: '/gastos', label: 'Gastos Operativos', icon: Receipt },

  { type: 'divider', label: 'Operacion & Control' },
  { path: '/ventas', label: 'Ventas Reales', icon: TrendingUp },
  { path: '/inventarios', label: 'Inventarios', icon: ClipboardList },
  { path: '/mermas', label: 'Mermas', icon: Flame },
  { path: '/piso', label: 'Piso / Cocina / Barra', icon: ChefHat },
  { path: '/rh', label: 'Recursos Humanos', icon: Users },

  { type: 'divider', label: 'Herramientas IA' },
  { path: '/chatbot', label: 'Chatbot IA', icon: Bot },

  { type: 'divider', label: 'Apps de Piso' },
  { launch: '/apps/pos/index.html', label: 'POS / Comandero', icon: Tablet },
  { launch: '/apps/kds/index.html', label: 'KDS / Cocina', icon: ChefHat },
]

export default function Sidebar() {
  const { eventos } = useApp()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  const hoy = new Date(); hoy.setHours(0,0,0,0)
  const pendientes = eventos.filter(ev => {
    const evDate = ev.fecha ? new Date(ev.fecha) : new Date()
    evDate.setHours(0,0,0,0)
    return evDate >= hoy && ev.estadoPago !== 'Pagado 100%'
  }).length

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  const currentItem = navItems.find(item => item.path === location.pathname)

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-slate-900 text-white flex items-center justify-between px-4 h-14 shadow-lg">
        <button
          onClick={() => setMobileOpen(true)}
          className="p-2 -ml-2 rounded-lg hover:bg-slate-800 transition-colors"
          aria-label="Abrir menu"
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-amber-500 text-lg">{'◈'}</span>
          <span className="text-sm font-bold tracking-tight">CostMaster Pro</span>
        </div>
        <div className="w-10">
          {currentItem?.icon && (
            <currentItem.icon className="w-5 h-5 text-amber-500 ml-auto" />
          )}
        </div>
      </div>

      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={`
          fixed top-0 left-0 bottom-0 w-72 bg-slate-900 text-white z-50
          transform transition-transform duration-300 ease-in-out overflow-y-auto
          lg:relative lg:translate-x-0 lg:w-64 lg:flex-shrink-0
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="p-6 lg:p-8 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tighter flex items-center gap-2">
              <span className="text-amber-500">{'◈'}</span> CostMaster <span className="font-light">Pro</span>
            </h1>
            <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest font-bold">Gestion Integral</p>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 -mr-2 rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Cerrar menu"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="px-6 lg:px-8 mb-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-800/50 px-3 py-1.5 rounded-lg w-fit">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            <span>Guardado Local</span>
          </div>
        </div>

        <nav className="mt-2 px-3 lg:px-4 space-y-0.5 pb-8">
          {navItems.map((item, idx) => {
            if (item.type === 'divider') {
              return <div key={idx} className="py-2 text-[10px] text-slate-500 font-bold uppercase px-4 mt-2">{item.label}</div>
            }
            if (item.launch) {
              const LaunchIcon = item.icon
              return (
                <a
                  key={item.launch}
                  href={item.launch}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-xl transition-all hover:bg-slate-800"
                >
                  <span className="flex items-center gap-3">
                    {LaunchIcon && <LaunchIcon className="w-4 h-4 text-emerald-400" />}
                    <span>{item.label}</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                </a>
              )
            }
            const isActive = location.pathname === item.path
            const IconComponent = item.icon
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`w-full flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-xl transition-all ${
                  isActive ? 'nav-item-active' : 'hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-3">
                  {IconComponent && <IconComponent className={`w-4 h-4 ${isActive ? 'text-amber-500' : 'text-slate-400'}`} />}
                  <span>{item.label}</span>
                </span>
                {item.badge && pendientes > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">{pendientes}</span>
                )}
              </NavLink>
            )
          })}
        </nav>
      </aside>
    </>
  )
}
