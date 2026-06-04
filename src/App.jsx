import { useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/layout/Sidebar'
import Toast from './components/common/Toast'
import Dashboard from './components/dashboard/Dashboard'
import InsumosSection from './components/insumos/InsumosSection'
import PresentacionesSection from './components/presentaciones/PresentacionesSection'
import SubRecetasSection from './components/subrecetas/SubRecetasSection'
import ProductosSection from './components/productos/ProductosSection'
import ServiciosSection from './components/servicios/ServiciosSection'
import ProveedoresSection from './components/proveedores/ProveedoresSection'
import ComprasSection from './components/compras/ComprasSection'
import GastosSection from './components/gastos/GastosSection'
import VentasSection from './components/ventas/VentasSection'
import PerfilSection from './components/perfil/PerfilSection'
import EventosSection from './components/eventos/EventosSection'
import ChatbotSection from './components/chatbot/ChatbotSection'
import InventariosSection from './components/inventarios/InventariosSection'
import MermasSection from './components/mermas/MermasSection'
import DescuentosSection from './components/descuentos/DescuentosSection'
import FinanzasSection from './components/finanzas/FinanzasSection'
import PisoCocinaSection from './components/piso/PisoCocinaSection'
import RecursosHumanosSection from './components/rh/RecursosHumanosSection'
import AlmacenSection from './components/almacen/AlmacenSection'
import ConfirmDeleteModal from './components/common/ConfirmDeleteModal'
import { useApp } from './context/AppContext'

export default function App() {
  const { toasts } = useApp()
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

  return (
    <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen lg:overflow-hidden">
      <Sidebar />
      <main ref={mainRef} className="flex-1 pt-18 lg:pt-10 p-4 sm:p-6 lg:p-10 lg:h-full lg:overflow-y-auto bg-slate-50 relative">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/insumos" element={<InsumosSection />} />
          <Route path="/presentaciones" element={<PresentacionesSection />} />
          <Route path="/subrecetas" element={<SubRecetasSection />} />
          <Route path="/productos" element={<ProductosSection />} />
          <Route path="/servicios" element={<ServiciosSection />} />
          <Route path="/perfil" element={<PerfilSection />} />
          <Route path="/proveedores" element={<ProveedoresSection />} />
          <Route path="/compras" element={<ComprasSection />} />
          <Route path="/gastos" element={<GastosSection />} />
          <Route path="/ventas" element={<VentasSection />} />
          <Route path="/eventos" element={<EventosSection />} />
          <Route path="/inventarios" element={<InventariosSection />} />
          <Route path="/mermas" element={<MermasSection />} />
          <Route path="/descuentos" element={<DescuentosSection />} />
          <Route path="/finanzas" element={<FinanzasSection />} />
          <Route path="/piso" element={<PisoCocinaSection />} />
          <Route path="/rh" element={<RecursosHumanosSection />} />
          <Route path="/almacen" element={<AlmacenSection />} />
          <Route path="/chatbot" element={<ChatbotSection />} />
        </Routes>
      </main>
      <Toast toasts={toasts} />
      <ConfirmDeleteModal />
    </div>
  )
}
