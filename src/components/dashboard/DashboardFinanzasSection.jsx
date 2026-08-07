import { useState } from 'react'
import { LayoutDashboard, DollarSign, BarChart2, FileSpreadsheet } from 'lucide-react'

import Dashboard from './Dashboard'
import FinanzasSection from '../finanzas/FinanzasSection'
import ReportesEjecutivosSection from './ReportesEjecutivosSection'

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
      {tab === 'dashboard' && <Dashboard />}
      {tab === 'finanzas' && <FinanzasSection />}
      {tab === 'reportes' && <ReportesEjecutivosSection />}
    </div>
  )
}
