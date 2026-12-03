import { useRef, useEffect, useState, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/layout/Sidebar'
import Toast from './components/common/Toast'
import { Menu, Maximize2, Minimize2 } from 'lucide-react'
import { isDocumentFullscreen, toggleFullscreen } from './utils/fullscreen'
import { applySystemTheme } from './utils/theme'

const DashboardFinanzasSection = lazy(() => import('./components/dashboard/DashboardFinanzasSection'))
const InsumosSection = lazy(() => import('./components/insumos/InsumosSection'))
const CatalogoGeneralSection = lazy(() => import('./components/catalogo/CatalogoGeneralSection'))
const DirectorioSection = lazy(() => import('./components/directorio/DirectorioSection'))
const ComprasSection = lazy(() => import('./components/compras/ComprasSection'))
const VentasSection = lazy(() => import('./components/ventas/VentasSection'))
const PerfilSection = lazy(() => import('./components/perfil/PerfilSection'))
const EventosSection = lazy(() => import('./components/eventos/EventosSection'))
const ChatbotSection = lazy(() => import('./components/chatbot/ChatbotSection'))
const AlmacenSection = lazy(() => import('./components/almacen/AlmacenSection'))
const KdsSection = lazy(() => import('./components/kds/KdsSection'))
const PortalFacturacionPublico = lazy(() => import('./components/facturacion/PortalFacturacionPublico'))

import LoginScreen from './components/auth/LoginScreen'
import ConfirmDeleteModal from './components/common/ConfirmDeleteModal'
import { useApp } from './context/AppContext'

import { getUserPermissions } from './utils/permissions'

const RouteFallback = () => (
  <div className="flex items-center justify-center min-h-[40vh] text-slate-400 text-sm font-semibold">
    Cargando módulo...
  </div>
)

export default function App() {
  const { toasts, usuarioLogueado, logout, sidebarCollapsed, toggleSidebar, showMessage, perfilNegocio } = useApp()
  const location = useLocation()
  const mainRef = useRef(null)
  const hasClearedLoginRef = useRef(false)
  const [isFullscreen, setIsFullscreen] = useState(isDocumentFullscreen)

  const isLoginRoute = location.pathname === '/login'

  useEffect(() => {
    if (isLoginRoute && !hasClearedLoginRef.current) {
      hasClearedLoginRef.current = true
      if (usuarioLogueado) {
        logout()
      }
    } else if (!isLoginRoute) {
      hasClearedLoginRef.current = false
    }
  }, [isLoginRoute, usuarioLogueado, logout])

  // Sync browser tab favicon and title with Perfil de Negocio logo/name
  useEffect(() => {
    const customLogo = perfilNegocio?.logo
    let link = document.querySelector("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = customLogo || './logo-tio-memos.jpg'

    if (perfilNegocio?.nombreComercial) {
      document.title = `${perfilNegocio.nombreComercial} - CMP`
    } else {
      document.title = "Tío Memo's Pizzería - CMP"
    }
  }, [perfilNegocio?.logo, perfilNegocio?.nombreComercial])

  // Apply custom colors & typography from Perfil de Negocio
  useEffect(() => {
    applySystemTheme(perfilNegocio?.temaSistema)
  }, [perfilNegocio?.temaSistema])

  useEffect(() => {
    // Reset scroll positions at window level (mobile layout)
    window.scrollTo(0, 0)
    document.body.scrollTop = 0
    document.documentElement.scrollTop = 0

    // Reset scroll position at container level (desktop layout)
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
    }
  }, [location.pathname])

  const handleToggleFullscreen = () => {
    toggleFullscreen((err) => {
      showMessage(`No se pudo cambiar a pantalla completa (${err?.message || 'bloqueado por el navegador'}). Prueba con F11.`, 'error')
    })
  }

  // Fullscreen toggle shortcut (Ctrl + F / Cmd + F) and state sync
  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(isDocumentFullscreen())
    const handleKeyDown = (e) => {
      const isFKey = e.code === 'KeyF' || e.key === 'f' || e.key === 'F'
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && isFKey) {
        e.preventDefault()
        e.stopPropagation()
        if (e.repeat) return
        handleToggleFullscreen()
      }
    }

    document.addEventListener('keydown', handleKeyDown, { capture: true })
    document.addEventListener('fullscreenchange', syncFullscreen)
    document.addEventListener('webkitfullscreenchange', syncFullscreen)
    return () => {
      document.removeEventListener('keydown', handleKeyDown, { capture: true })
      document.removeEventListener('fullscreenchange', syncFullscreen)
      document.removeEventListener('webkitfullscreenchange', syncFullscreen)
    }
  }, [])

  // Public customer self-billing route (accessible without login)
  if (location.pathname.startsWith('/facturar')) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PortalFacturacionPublico />
      </Suspense>
    )
  }

  if (!usuarioLogueado || (isLoginRoute && !hasClearedLoginRef.current)) {
    return (
      <>
        <LoginScreen />
        <Toast toasts={toasts} />
      </>
    )
  }

  const allowedPaths = getUserPermissions(usuarioLogueado)
  const defaultFallbackPath = allowedPaths[0] || '/ventas'

  return (
    <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen lg:overflow-hidden relative">
      <Sidebar />
      {sidebarCollapsed && (
        <div className="hidden lg:flex fixed top-4 left-4 z-40 items-center gap-2 animate-in fade-in duration-300">
          <button
            type="button"
            onClick={toggleSidebar}
            className="bg-slate-900 text-white p-2.5 rounded-xl shadow-lg hover:bg-slate-800 transition-all flex items-center justify-center border border-slate-700 cursor-pointer"
            title="Mostrar barra lateral"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="bg-slate-900 text-white p-2.5 rounded-xl shadow-lg hover:bg-slate-800 transition-all flex items-center justify-center border border-slate-700 cursor-pointer"
            title={isFullscreen ? 'Salir de pantalla completa (Ctrl+F)' : 'Pantalla completa (Ctrl+F)'}
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
        </div>
      )}
      <main
        ref={mainRef}
        style={{ backgroundColor: 'var(--cmp-bg)' }}
        className={`flex-1 min-w-0 w-full overflow-x-hidden pt-16 pb-24 px-3 py-4 sm:p-6 sm:pt-18 sm:pb-24 lg:pt-10 lg:pb-10 lg:p-10 lg:h-full lg:overflow-y-auto relative ${sidebarCollapsed ? 'lg:pl-32' : ''}`}
      >
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to={defaultFallbackPath} replace />} />
            {allowedPaths.includes('/dashboard') && <Route path="/dashboard" element={<DashboardFinanzasSection />} />}
            {allowedPaths.includes('/insumos') && <Route path="/insumos" element={<InsumosSection />} />}
            {allowedPaths.includes('/catalogo') && <Route path="/catalogo" element={<CatalogoGeneralSection />} />}
            {allowedPaths.includes('/perfil') && <Route path="/perfil" element={<PerfilSection />} />}
            {allowedPaths.includes('/directorio') && <Route path="/directorio" element={<DirectorioSection />} />}
            {allowedPaths.includes('/compras') && <Route path="/compras" element={<ComprasSection />} />}
            {allowedPaths.includes('/ventas') && <Route path="/ventas" element={<VentasSection />} />}
            {allowedPaths.includes('/kds') && <Route path="/kds" element={<KdsSection />} />}
            {allowedPaths.includes('/eventos') && <Route path="/eventos" element={<EventosSection />} />}
            {allowedPaths.includes('/almacen') && <Route path="/almacen" element={<AlmacenSection />} />}
            {allowedPaths.includes('/chatbot') && <Route path="/chatbot" element={<ChatbotSection />} />}
            <Route path="*" element={<Navigate to={defaultFallbackPath} replace />} />
          </Routes>
        </Suspense>
      </main>
      <Toast toasts={toasts} />
      <ConfirmDeleteModal />
    </div>
  )
}

