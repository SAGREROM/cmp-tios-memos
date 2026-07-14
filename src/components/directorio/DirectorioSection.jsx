import { useState } from 'react'
import { Users, Truck, BookUser, Briefcase } from 'lucide-react'

import ClientesSection from '../clientes/ClientesSection'
import ProveedoresSection from '../proveedores/ProveedoresSection'
import RecursosHumanosSection from '../rh/RecursosHumanosSection'

const TABS = [
  { id: 'clientes', label: 'Clientes', icon: Users, desc: 'Gestione la información, consumos e historial de pagos de sus clientes.' },
  { id: 'proveedores', label: 'Proveedores', icon: Truck, desc: 'Gestione la información y contacto de sus socios comerciales (proveedores).' },
  { id: 'rh', label: 'Recursos Humanos', icon: Briefcase, desc: 'Gestione los horarios, asistencias, nóminas y propinas de su personal.' },
]

export default function DirectorioSection() {
  const [tab, setTab] = useState('clientes')

  const tabMeta = TABS.find(t => t.id === tab)

  return (
    <div className="animate-in">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2">
            <BookUser className="w-7 h-7 text-indigo-600" /> Directorio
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
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                active ? 'bg-slate-900 text-white shadow-md' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* ── Content ── */}
      {tab === 'clientes' && <ClientesSection />}
      {tab === 'proveedores' && <ProveedoresSection />}
      {tab === 'rh' && <RecursosHumanosSection />}
    </div>
  )
}
