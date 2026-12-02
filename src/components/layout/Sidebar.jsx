import { useState, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import { getUserPermissions } from '../../utils/permissions'
import logoTioMemos from '../../assets/logo-tio-memos.jpg'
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
  Users,
  Contact,
  Boxes,
  ExternalLink,
  Menu,
  X,
  BookOpen,
  BookUser,
  ChevronLeft,
  Monitor,
  Maximize2
} from 'lucide-react'
import { toggleFullscreen } from '../../utils/fullscreen'

const navItems = [
  { type: 'divider', label: 'Direccion' },
  { path: '/dashboard', label: 'Dashboard & Finanzas', icon: LayoutDashboard },
  { path: '/eventos', label: 'Cotizaciones', icon: Calculator, badge: true },
  { path: '/perfil', label: 'Perfil Negocio', icon: Building2 },

  { type: 'divider', label: 'Catalogo & Costos' },
  { path: '/insumos', label: 'Insumos & Presentaciones', icon: Wheat },
  { path: '/catalogo', label: 'Catálogo & Recetas', icon: BookOpen },

  { type: 'divider', label: 'Abastecimiento' },
  { path: '/compras', label: 'Compras y Gastos', icon: ShoppingCart },
  { path: '/almacen', label: 'Almacén', icon: Boxes },

  { type: 'divider', label: 'Operacion & Control' },
  { path: '/ventas', label: 'Comandero', icon: Utensils },
  { path: '/kds', label: 'KDS Pantalla', icon: Monitor },
  { path: '/directorio', label: 'Directorio', icon: BookUser },

  { type: 'divider', label: 'Herramientas IA' },
  { path: '/chatbot', label: 'Chatbot IA', icon: Bot },
]

export default function Sidebar() {
  const { insumos, presentaciones, eventos, comandas, usuarioLogueado, logout, sidebarCollapsed, toggleSidebar, perfilNegocio } = useApp()
  const brandLogo = perfilNegocio?.logo || logoTioMemos
  const brandName = perfilNegocio?.nombreComercial || "Tío Memo's"
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const allowedPaths = getUserPermissions(usuarioLogueado)

  // Filter nav items based on user's specific allowed module paths
  const filteredNavItems = navItems.filter((item) => {
    if (item.type === 'divider') return true
    return allowedPaths.includes(item.path)
  }).filter((item, idx, arr) => {
    // Remove empty dividers
    if (item.type === 'divider') {
      const nextItem = arr[idx + 1]
      return nextItem && nextItem.type !== 'divider'
    }
    return true
  })

  const hoy = new Date(); hoy.setHours(0,0,0,0)
  const pendientes = eventos.filter(ev => {
    const evDate = ev.fecha ? new Date(ev.fecha) : new Date()
    evDate.setHours(0,0,0,0)
    return evDate >= hoy && ev.estadoPago !== 'Pagado 100%'
  }).length

  const pendingQuickInsumosCount = (insumos || []).filter(i => i.esRegistroRapido && !i.completado).length
  const pendingQuickPresCount = (presentaciones || []).filter(p => p.esRegistroRapido && !p.completado).length
  const totalPendingQuickInsumos = pendingQuickInsumosCount + pendingQuickPresCount

  // Active pending KDS comandas count for real-time notification badge
  const activeKdsComandasCount = (comandas || []).filter(c => {
    if (c.estado === 'entregado' || c.estado === 'archivado') return false
    const pendingItems = (c.items || []).filter(item => item.estado !== 'entregado')
    return pendingItems.length > 0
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
  const allowedNavLinks = filteredNavItems.filter(item => item.path)
  const mobileQuickLinks = allowedNavLinks.slice(0, 4)

  return (
    <>
      {/* Mobile top bar */}
      <div
        style={{ backgroundColor: 'var(--cmp-sidebar)', color: 'var(--cmp-sidebar-text)' }}
        className="lg:hidden fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-3 h-14 shadow-lg border-b border-white/10"
      >
        <button
          onClick={() => setMobileOpen(true)}
          className="p-2 -ml-1 rounded-xl hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
          aria-label="Abrir menu"
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={brandLogo}
            alt={brandName}
            className="w-7 h-7 rounded-full object-cover shrink-0 border border-amber-500/40 bg-[#faf7f0]"
          />
          <span className="text-sm font-extrabold tracking-tight truncate">
            {currentItem?.label || brandName}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {activeKdsComandasCount > 0 && location.pathname !== '/kds' && allowedPaths.includes('/kds') && (
            <NavLink
              to="/kds"
              className="bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow"
              title="Comandas activas en KDS"
            >
              KDS {activeKdsComandasCount}
            </NavLink>
          )}
          {usuarioLogueado ? (
            <button
              onClick={() => setMobileOpen(true)}
              className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-xs uppercase text-white shadow cursor-pointer"
              title={usuarioLogueado.nombre}
            >
              {usuarioLogueado.nombre.charAt(0)}
            </button>
          ) : (
            <div className="w-8">
              {currentItem?.icon && (
                <currentItem.icon className="w-5 h-5 text-amber-500 ml-auto" />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile bottom quick navigation bar */}
      <nav
        aria-label="Navegación rápida móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] pb-safe no-print"
      >
        <div className="flex items-stretch justify-around h-16 max-w-lg mx-auto">
          {mobileQuickLinks.map((item) => {
            const IconComponent = item.icon
            const isActive = location.pathname === item.path
            const badgeCount =
              item.badge && pendientes > 0 ? pendientes :
              item.path === '/insumos' && totalPendingQuickInsumos > 0 ? totalPendingQuickInsumos :
              item.path === '/kds' && activeKdsComandasCount > 0 ? activeKdsComandasCount : 0

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 px-1 relative transition-colors ${
                  isActive ? 'text-amber-600' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-amber-500 rounded-b-full" />
                )}
                <div className="relative">
                  {IconComponent && <IconComponent className={`w-5 h-5 ${isActive ? 'text-amber-600' : 'text-slate-400'}`} />}
                  {badgeCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 bg-red-600 text-white text-[9px] font-black px-1 min-w-[16px] h-4 rounded-full flex items-center justify-center shadow">
                      {badgeCount}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] leading-tight truncate max-w-full ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                  {item.label.split(' ')[0]}
                </span>
              </NavLink>
            )
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 px-1 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <Menu className="w-5 h-5 text-slate-400" />
            <span className="text-[10px] font-semibold leading-tight">Menú</span>
          </button>
        </div>
      </nav>

      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar panel */}
      <aside
        style={{ backgroundColor: 'var(--cmp-sidebar)', color: 'var(--cmp-sidebar-text)' }}
        className={`
          fixed top-0 left-0 bottom-0 w-72 z-50
          transform transition-transform duration-300 ease-in-out overflow-y-auto
          lg:relative lg:translate-x-0 lg:w-64 lg:flex-shrink-0
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          ${sidebarCollapsed ? 'lg:hidden' : ''}
        `}
      >
        <div className="p-5 flex items-center justify-between">
          <div className="flex items-center justify-between w-full gap-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={brandLogo}
                alt={brandName}
                className="w-10 h-10 rounded-full object-cover shrink-0 border-2 border-red-500/50 shadow-md bg-[#faf7f0]"
              />
              <div className="min-w-0">
                <h1 className="text-base font-extrabold tracking-tight leading-tight text-white truncate">
                  {brandName}
                </h1>
                <p className="text-[10px] text-amber-400 mt-0.5 uppercase tracking-wider font-bold truncate">
                  Pizzería • CMP
                </p>
              </div>
            </div>
            <div className="hidden lg:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleFullscreen}
                className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Pantalla completa (Ctrl+F)"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleSidebar}
                className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Ocultar barra lateral"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 -mr-2 rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Cerrar menu"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="px-5 mb-4">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-300 bg-slate-800/60 px-3 py-1.5 rounded-lg w-fit">
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
            <span>{isOnline ? 'Nube Firebase' : 'Modo Offline'}</span>
          </div>
        </div>

        <nav className="mt-2 px-3 lg:px-4 space-y-0.5 pb-20">
          {filteredNavItems.map((item, idx) => {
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
                {item.path === '/insumos' && totalPendingQuickInsumos > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-md animate-pulse" title={`${totalPendingQuickInsumos} insumos/presentaciones pendientes de revisar`}>
                    {totalPendingQuickInsumos}
                  </span>
                )}
                {item.path === '/kds' && activeKdsComandasCount > 0 && (
                  <span className="bg-red-600 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full shadow-md animate-pulse border border-red-400 flex items-center justify-center min-w-[20px]" title={`${activeKdsComandasCount} comandas activas en KDS`}>
                    {activeKdsComandasCount}
                  </span>
                )}
              </NavLink>
            )
          })}

          {/* User profile & Logout inline */}
          {usuarioLogueado && (
            <div className="mt-8 pt-4 border-t border-slate-800 space-y-2.5">
              <div className="flex items-center gap-2.5 px-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center font-bold text-xs uppercase text-white shadow">
                  {usuarioLogueado.nombre.charAt(0)}
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-bold text-slate-200 truncate uppercase">{usuarioLogueado.nombre}</p>
                  <p className="text-[9px] font-semibold text-slate-400 capitalize">{usuarioLogueado.rango || 'cajero'}</p>
                </div>
              </div>
              <button
                onClick={logout}
                className="w-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white font-bold py-2 rounded-xl text-xs transition-all cursor-pointer text-center"
              >
                Cerrar Sesión
              </button>
            </div>
          )}
        </nav>
      </aside>
    </>
  )
}
