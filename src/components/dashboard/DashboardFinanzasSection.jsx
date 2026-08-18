import React, { useState, Component } from 'react'
import { LayoutDashboard, DollarSign, BarChart2, FileSpreadsheet, RefreshCw } from 'lucide-react'

import Dashboard from './Dashboard'
import FinanzasSection from '../finanzas/FinanzasSection'
import ReportesEjecutivosSection from './ReportesEjecutivosSection'

class SectionErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error("Dashboard Section Error Caught:", error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-amber-50/80 border border-amber-200 rounded-3xl text-center my-6 shadow-sm">
          <div className="inline-flex p-3 bg-amber-100 rounded-2xl mb-3 text-amber-700">
            <BarChart2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-black text-slate-800 mb-1">Se detectó una inconsistencia en los datos del reporte</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mb-4 font-medium">
            {this.state.error?.message || 'Error de procesamiento en los datos del reporte.'}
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
  { id: 'dashboard', label: 'Análisis de Operación', icon: LayoutDashboard, desc: 'Resumen general, salud financiera y metas.' },
  { id: 'finanzas', label: 'Finanzas & Food Cost', icon: DollarSign, desc: 'Análisis detallado de utilidades, mermas y costeo.' },
  { id: 'reportes', label: 'Centro de Reportes Ejecutivos', icon: FileSpreadsheet, desc: 'Reportes oficiales de P&L, ventas, mermas, egresos y nómina.' },
]

export default function DashboardFinanzasSection() {
  const [tab, setTab] = useState('dashboard')

  const tabMeta = TABS.find(t => t.id === tab)

  return (
    <div className="animate-in">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2">
            <BarChart2 className="w-7 h-7 text-blue-600" /> Dashboard & Finanzas
          </h2>
          <p className="text-slate-500">{tabMeta?.desc}</p>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 db-scroll">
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
              <Icon className="w-4 h-4 text-blue-400" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* ── Content ── */}
      <SectionErrorBoundary key={tab}>
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'finanzas' && <FinanzasSection />}
        {tab === 'reportes' && <ReportesEjecutivosSection />}
      </SectionErrorBoundary>
    </div>
  )
}
