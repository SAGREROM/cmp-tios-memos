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
  Bot
} from 'lucide-react'

const navItems = [
  { path: '/dashboard', label: 'Dashboard Operativo', icon: LayoutDashboard },
  { type: 'divider', label: 'Configuracion Base' },
  { path: '/insumos', label: 'Insumos Base', icon: Wheat },
  { path: '/presentaciones', label: 'Presentaciones', icon: Package },
  { type: 'divider', label: 'Produccion' },
  { path: '/subrecetas', label: 'Sub-Recetas', icon: Soup },
  { path: '/productos', label: 'Catalogo Productos', icon: Utensils },
  { path: '/servicios', label: 'Servicios', icon: Wrench },
  { type: 'divider', label: 'Administracion' },
  { path: '/perfil', label: 'Perfil Negocio', icon: Building2 },
  { path: '/proveedores', label: 'Proveedores', icon: Truck },
  { path: '/compras', label: 'Compras', icon: ShoppingCart },
  { path: '/gastos', label: 'Gastos Operativos', icon: Receipt },
  { path: '/ventas', label: 'Ventas Reales', icon: TrendingUp },
  { path: '/eventos', label: 'Cotizaciones', icon: Calculator, badge: true },
  { type: 'divider', label: 'Herramientas IA' },
  { path: '/chatbot', label: 'Chatbot IA', icon: Bot },
]

export default function Sidebar() {
  const { eventos } = useApp()
  const location = useLocation()

  const hoy = new Date(); hoy.setHours(0,0,0,0)
  const pendientes = eventos.filter(ev => {
    const evDate = ev.fecha ? new Date(ev.fecha) : new Date()
    evDate.setHours(0,0,0,0)
    return evDate >= hoy && ev.estadoPago !== 'Pagado 100%'
  }).length

  return (
    <aside className="w-full lg:w-64 bg-slate-900 text-white flex-shrink-0 z-50 overflow-y-auto">
      <div className="p-8">
        <h1 className="text-xl font-bold tracking-tighter flex items-center gap-2">
          <span className="text-amber-500">{'◈'}</span> CostMaster <span className="font-light">Pro</span>
        </h1>
        <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest font-bold">Gestion Integral</p>
        <div className="mt-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-800/50 px-3 py-1.5 rounded-lg w-fit">
          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
          <span>Guardado Local</span>
        </div>
      </div>

      <nav className="mt-2 px-4 space-y-1 pb-8">
        {navItems.map((item, idx) => {
          if (item.type === 'divider') {
            return <div key={idx} className="py-2 text-[10px] text-slate-500 font-bold uppercase px-4 mt-2">{item.label}</div>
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
  )
}
