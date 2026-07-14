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
import ConfirmDeleteModal from './components/common/ConfirmDeleteModal'
import { useApp } from './context/AppContext'

import LoginScreen from './components/auth/LoginScreen'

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

  if (!usuarioLogueado) {
    return (
      <>
        <LoginScreen />
        <Toast toasts={toasts} />
      </>
    )
  }

  const isCajero = usuarioLogueado?.rango === 'cajero'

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
      <main ref={mainRef} className={`flex-1 pt-18 lg:pt-10 p-4 sm:p-6 lg:p-10 lg:h-full lg:overflow-y-auto bg-slate-50 relative ${sidebarCollapsed ? 'lg:pl-16' : ''}`}>
        <Routes>
          {isCajero ? (
            <>
              <Route path="/ventas" element={<VentasSection />} />
              <Route path="*" element={<Navigate to="/ventas" replace />} />
            </>
          ) : (
            <>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardFinanzasSection />} />
              <Route path="/insumos" element={<InsumosSection />} />
              <Route path="/catalogo" element={<CatalogoGeneralSection />} />
              <Route path="/perfil" element={<PerfilSection />} />
              <Route path="/directorio" element={<DirectorioSection />} />
              <Route path="/compras" element={<ComprasSection />} />
              <Route path="/ventas" element={<VentasSection />} />
              <Route path="/eventos" element={<EventosSection />} />
              <Route path="/rh" element={<RecursosHumanosSection />} />
              <Route path="/almacen" element={<AlmacenSection />} />
              <Route path="/chatbot" element={<ChatbotSection />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </>
          )}
        </Routes>
      </main>
      <Toast toasts={toasts} />
      <ConfirmDeleteModal />
    </div>
  )
}

