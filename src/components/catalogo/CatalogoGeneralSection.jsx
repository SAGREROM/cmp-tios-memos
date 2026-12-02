import React, { useState, Component } from 'react'
import { Soup, Utensils, Wrench, BookOpen, LayoutGrid, RefreshCw, AlertTriangle } from 'lucide-react'

import SubRecetasSection from '../subrecetas/SubRecetasSection'
import ProductosSection from '../productos/ProductosSection'
import ServiciosSection from '../servicios/ServiciosSection'
import AreasSection from '../areas/AreasSection'

class SectionErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error("Catálogo Section Error Caught:", error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-amber-50/90 border border-amber-200 rounded-3xl text-center my-6 shadow-sm">
          <div className="inline-flex p-3 bg-amber-100 rounded-2xl mb-3 text-amber-700">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-black text-slate-800 mb-1">Se detectó una inconsistencia al visualizar esta sección</h3>
          <p className="text-xs text-slate-600 max-w-lg mx-auto mb-4 font-mono bg-white p-3 rounded-xl border border-slate-200 leading-relaxed text-left overflow-x-auto">
            {this.state.error?.message || String(this.state.error)}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition-all shadow-md inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reintentar Visualización
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

const TABS = [
  { id: 'productos', label: 'Catálogo Productos', icon: Utensils, desc: 'Platillos y bebidas finales para venta.' },
  { id: 'subrecetas', label: 'Sub-Recetas', icon: Soup, desc: 'Bases y preparaciones intermedias.' },
  { id: 'servicios', label: 'Servicios', icon: Wrench, desc: 'Costeo de servicios, renta de equipo, etc.' },
  { id: 'areas', label: 'Áreas', icon: LayoutGrid, desc: 'Gestión de áreas operativas (barra, cocina, repostería, etc.).' },
]

export default function CatalogoGeneralSection() {
  const [tab, setTab] = useState('productos')
  const [actionsTarget, setActionsTarget] = useState(null)

  const tabMeta = TABS.find(t => t.id === tab)

  return (
    <div className="animate-in">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-indigo-600" /> Catálogo & Recetas
          </h2>
          <p className="text-slate-500 text-sm">{tabMeta?.desc}</p>
        </div>
      </div>

      {/* ── Tabs & Contextual Actions aligned on the same row ── */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-5">
        <div className="flex gap-2 overflow-x-auto pb-1 db-scroll">
          {TABS.map(t => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                  active ? 'bg-slate-900 text-white shadow-md' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            )
          })}
        </div>
        <div ref={setActionsTarget} className="flex items-center gap-2.5 flex-wrap shrink-0" />
      </div>

      {/* ── Content ── */}
      <SectionErrorBoundary key={tab}>
        {tab === 'subrecetas' && <SubRecetasSection actionsPortalTarget={actionsTarget} />}
        {tab === 'productos' && <ProductosSection actionsPortalTarget={actionsTarget} />}
        {tab === 'servicios' && <ServiciosSection actionsPortalTarget={actionsTarget} />}
        {tab === 'areas' && <AreasSection actionsPortalTarget={actionsTarget} />}
      </SectionErrorBoundary>
    </div>
  )
}
