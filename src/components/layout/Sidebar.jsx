import { NavLink, useLocation } from 'react-router-dom'
import { useApp } from '../../context/AppContext'

const navItems = [
  { path: '/dashboard', label: 'Dashboard Operativo', icon: '📊' },
  { type: 'divider', label: 'Configuracion Base' },
  { path: '/insumos', label: 'Insumos Base', icon: '🌾' },
  { path: '/presentaciones', label: 'Presentaciones', icon: '📦' },
  { type: 'divider', label: 'Produccion' },
  { path: '/subrecetas', label: 'Sub-Recetas', icon: '🥣' },
  { path: '/productos', label: 'Catalogo Productos', icon: '🍽️' },
  { path: '/servicios', label: 'Servicios', icon: '🛠️' },
  { type: 'divider', label: 'Administracion' },
  { path: '/perfil', label: 'Perfil Negocio', icon: '🏢' },
  { path: '/proveedores', label: 'Proveedores', icon: '🚚' },
  { path: '/compras', label: 'Compras', icon: '🛒' },
  { path: '/gastos', label: 'Gastos Operativos', icon: '💸' },
  { path: '/ventas', label: 'Ventas Reales', icon: '📈' },
  { path: '/eventos', label: 'Cotizaciones', icon: '🎉', badge: true },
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
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={`w-full flex items-center justify-between px-4 py-3 text-sm font-semibold rounded-xl transition-all ${
                isActive ? 'nav-item-active' : 'hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3">{item.icon} {item.label}</span>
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
