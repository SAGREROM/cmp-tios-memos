import { useState } from 'react'
import { Soup, Utensils, Wrench, BookOpen, LayoutGrid } from 'lucide-react'

import SubRecetasSection from '../subrecetas/SubRecetasSection'
import ProductosSection from '../productos/ProductosSection'
import ServiciosSection from '../servicios/ServiciosSection'
import AreasSection from '../areas/AreasSection'

const TABS = [
  { id: 'productos', label: 'Catálogo Productos', icon: Utensils, desc: 'Platillos y bebidas finales para venta.' },
  { id: 'subrecetas', label: 'Sub-Recetas', icon: Soup, desc: 'Bases y preparaciones intermedias.' },
  { id: 'servicios', label: 'Servicios', icon: Wrench, desc: 'Costeo de servicios, renta de equipo, etc.' },
  { id: 'areas', label: 'Áreas', icon: LayoutGrid, desc: 'Gestión de áreas operativas (barra, cocina, repostería, etc.).' },
]

export default function CatalogoGeneralSection() {
  const [tab, setTab] = useState('productos')

  const tabMeta = TABS.find(t => t.id === tab)

  return (
    <div className="animate-in">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-indigo-600" /> Catálogo & Recetas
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
      {tab === 'subrecetas' && <SubRecetasSection />}
      {tab === 'productos' && <ProductosSection />}
      {tab === 'servicios' && <ServiciosSection />}
      {tab === 'areas' && <AreasSection />}
    </div>
  )
}
