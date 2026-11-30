import { useRef, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/layout/Sidebar'
import Toast from './components/common/Toast'
import { Menu } from 'lucide-react'

import DashboardFinanzasSection from './components/dashboard/DashboardFinanzasSection'
import InsumosSection from './components/insumos/InsumosSection'
import CatalogoGeneralSection from './components/catalogo/CatalogoGeneralSection'
import DirectorioSection from './components/directorio/DirectorioSection'
import ComprasSection from './components/compras/ComprasSection'
import VentasSection from './components/ventas/VentasSection'
import PerfilSection from './components/perfil/PerfilSection'
import EventosSection from './components/eventos/EventosSection'
import ChatbotSection from './components/chatbot/ChatbotSection'
import RecursosHumanosSection from './components/rh/RecursosHumanosSection'
import AlmacenSection from './components/almacen/AlmacenSection'
import KdsSection from './components/kds/KdsSection'
import LoginScreen from './components/auth/LoginScreen'
import ConfirmDeleteModal from './components/common/ConfirmDeleteModal'
import { useApp } from './context/AppContext'

import { getUserPermissions } from './utils/permissions'
import PortalFacturacionPublico from './components/facturacion/PortalFacturacionPublico'

export default function App() {
  const { toasts, usuarioLogueado, sidebarCollapsed, toggleSidebar } = useApp()
  const location = useLocation()
  const mainRef = useRef(null)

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

  // Fullscreen toggle shortcut (Ctrl + F / Cmd + F)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const isFKey = e.code === 'KeyF' || e.key === 'f' || e.key === 'F'
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && isFKey) {
        e.preventDefault()
        e.stopPropagation()
        if (e.repeat) return

        const fsElement =
          document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.msFullscreenElement

        if (!fsElement) {
          const docEl = document.documentElement
          if (docEl.requestFullscreen) {
            docEl.requestFullscreen().catch(err => console.error('Fullscreen error:', err))
          } else if (docEl.webkitRequestFullscreen) {
            docEl.webkitRequestFullscreen()
          } else if (docEl.msRequestFullscreen) {
            docEl.msRequestFullscreen()
          }
        } else {
          if (document.exitFullscreen) {
            document.exitFullscreen().catch(err => console.error('Exit fullscreen error:', err))
          } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen()
          } else if (document.msExitFullscreen) {
            document.msExitFullscreen()
          }
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => document.removeEventListener('keydown', handleKeyDown, { capture: true })
  }, [])

  // Public customer self-billing route (accessible without login)
  if (location.pathname.startsWith('/facturar')) {
    return <PortalFacturacionPublico />
  }

  if (!usuarioLogueado) {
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
        <button
          onClick={toggleSidebar}
          className="hidden lg:flex fixed top-4 left-4 z-40 bg-slate-900 text-white p-2.5 rounded-xl shadow-lg hover:bg-slate-800 transition-all items-center justify-center border border-slate-700 cursor-pointer animate-in fade-in duration-300"
          title="Mostrar barra lateral"
        >
          <Menu className="w-5 h-5" />
        </button>
      )}
      <main ref={mainRef} className={`flex-1 min-w-0 w-full overflow-x-hidden pt-16 pb-24 px-3 py-4 sm:p-6 sm:pt-18 sm:pb-24 lg:pt-10 lg:pb-10 lg:p-10 lg:h-full lg:overflow-y-auto bg-slate-50 relative ${sidebarCollapsed ? 'lg:pl-16' : ''}`}>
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
      </main>
      <Toast toasts={toasts} />
      <ConfirmDeleteModal />
    </div>
  )
}

