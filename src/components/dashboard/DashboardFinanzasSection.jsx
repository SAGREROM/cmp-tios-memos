import React, { useState, Component } from 'react'
import { LayoutDashboard, DollarSign, BarChart2, FileSpreadsheet, RefreshCw, Calendar, Printer } from 'lucide-react'

import Dashboard from './Dashboard'
import FinanzasSection from '../finanzas/FinanzasSection'
import ReportesEjecutivosSection from './ReportesEjecutivosSection'
import DateFilter from '../common/DateFilter'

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

  // Shared Date Filter state across all 3 sub-sections
  const now = new Date()
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const [dateFilter, setDateFilter] = useState({ type: 'month', value: currentMonthStr })

  const tabMeta = TABS.find(t => t.id === tab)

  return (
    <div className="animate-in space-y-6">
      {/* ── Header Bar ── */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2.5">
            <BarChart2 className="w-8 h-8 text-blue-600" /> Dashboard & Finanzas
          </h2>
          <p className="text-xs sm:text-sm font-medium text-slate-500 mt-1">{tabMeta?.desc}</p>
        </div>

        {/* Global Date Filter control in top bar */}
        <div className="flex items-center gap-2.5 bg-slate-50 p-2 rounded-2xl border border-slate-200 shadow-inner w-full lg:w-auto">
          <div className="flex items-center gap-1.5 px-2 text-slate-600 font-black text-xs uppercase tracking-wider shrink-0">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span className="hidden sm:inline">Filtrar Todo:</span>
          </div>
          <DateFilter value={dateFilter} onChange={setDateFilter} colorClass="focus:ring-blue-500" />
        </div>
      </div>

      {/* ── Tabs Navigation & Actions ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1 db-scroll w-full sm:w-auto">
          {TABS.map(t => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                  active 
                    ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/10 scale-[1.01]' 
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-blue-400' : 'text-slate-400'}`} /> {t.label}
              </button>
            )
          })}
        </div>

        {tab === 'dashboard' && (
          <button
            onClick={() => document.getElementById('btn-print-dashboard-trigger')?.click()}
            className="bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-2xl hover:bg-slate-800 transition-all shadow-sm flex items-center gap-2 cursor-pointer shrink-0 self-end sm:self-auto hover:scale-[1.02]"
          >
            <Printer className="w-3.5 h-3.5 text-blue-400" /> IMPRIMIR REPORTE
          </button>
        )}
      </div>

      {/* ── Content ── */}
      <SectionErrorBoundary key={tab}>
        {tab === 'dashboard' && <Dashboard dateFilter={dateFilter} onDateFilterChange={setDateFilter} />}
        {tab === 'finanzas' && <FinanzasSection dateFilter={dateFilter} onDateFilterChange={setDateFilter} />}
        {tab === 'reportes' && <ReportesEjecutivosSection dateFilter={dateFilter} onDateFilterChange={setDateFilter} />}
      </SectionErrorBoundary>
    </div>
  )
}
