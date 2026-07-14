import { Boxes } from 'lucide-react'
import InventariosSection from '../inventarios/InventariosSection'

export default function AlmacenSection() {
  return (
    <div className="animate-in">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800 flex items-center gap-2">
            <Boxes className="w-7 h-7 text-emerald-600" /> Almacén
          </h2>
          <p className="text-slate-500">Gestión de inventario teórico, auditorías físicas y registro de mermas.</p>
        </div>
      </div>

      {/* Unified Inventory and Mermas Section */}
      <InventariosSection />
    </div>
  )
}
