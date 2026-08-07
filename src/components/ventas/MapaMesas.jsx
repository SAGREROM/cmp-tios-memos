import React, { useState } from 'react'
import { Utensils, Clock, User, Plus, Move, Layers, Receipt, AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react'
import { formatCurrency } from '../../utils/formatters'

export const ZONAS_SALON = ['Comedor Principal', 'Barra', 'Terraza VIP', 'Para Llevar / Domicilio']

export const MESAS_DEFAULT = [
  { id: 'm1', numero: 'Mesa 1', zona: 'Comedor Principal', capacidad: 4, estado: 'disponible', mesero: '', comensales: 0, cuentaTotal: 0, tiempoApertura: null },
  { id: 'm2', numero: 'Mesa 2', zona: 'Comedor Principal', capacidad: 2, estado: 'ocupada', mesero: 'Juan Pérez', comensales: 2, cuentaTotal: 485.50, tiempoApertura: '14:20' },
  { id: 'm3', numero: 'Mesa 3', zona: 'Comedor Principal', capacidad: 6, estado: 'precuenta', mesero: 'Maria López', comensales: 5, cuentaTotal: 1250.00, tiempoApertura: '13:45' },
  { id: 'm4', numero: 'Mesa 4', zona: 'Comedor Principal', capacidad: 4, estado: 'disponible', mesero: '', comensales: 0, cuentaTotal: 0, tiempoApertura: null },
  { id: 'b1', numero: 'Barra 1', zona: 'Barra', capacidad: 1, estado: 'ocupada', mesero: 'Carlos Ramos', comensales: 1, cuentaTotal: 180.00, tiempoApertura: '14:35' },
  { id: 'b2', numero: 'Barra 2', zona: 'Barra', capacidad: 1, estado: 'disponible', mesero: '', comensales: 0, cuentaTotal: 0, tiempoApertura: null },
  { id: 'b3', numero: 'Barra 3', zona: 'Barra', capacidad: 1, estado: 'disponible', mesero: '', comensales: 0, cuentaTotal: 0, tiempoApertura: null },
  { id: 't1', numero: 'Terraza 1', zona: 'Terraza VIP', capacidad: 4, estado: 'preparacion', mesero: 'Maria López', comensales: 4, cuentaTotal: 890.00, tiempoApertura: '14:10' },
  { id: 't2', numero: 'Terraza 2', zona: 'Terraza VIP', capacidad: 8, estado: 'disponible', mesero: '', comensales: 0, cuentaTotal: 0, tiempoApertura: null },
  { id: 'd1', numero: 'Pedido #101', zona: 'Para Llevar / Domicilio', capacidad: 1, estado: 'ocupada', mesero: 'UberEats', comensales: 1, cuentaTotal: 340.00, tiempoApertura: '14:40' },
]

export default function MapaMesas({
  mesas = MESAS_DEFAULT,
  onSelectMesa,
  onMoverMesa,
  onUnirMesas
}) {
  const [activeZona, setActiveZona] = useState('Todas')
  const [movingMesa, setMovingMesa] = useState(null)

  const filteredMesas = mesas.filter(m => activeZona === 'Todas' || m.zona === activeZona)

  const ocupadasCount = mesas.filter(m => m.estado !== 'disponible').length
  const disponiblesCount = mesas.filter(m => m.estado === 'disponible').length
  const precuentaCount = mesas.filter(m => m.estado === 'precuenta').length
  const totalVentasActivas = mesas.reduce((sum, m) => sum + (m.cuentaTotal || 0), 0)

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center font-black">
            {disponiblesCount}
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Disponibles</span>
            <span className="text-xs font-black text-slate-800">Mesas Libres</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center font-black">
            {ocupadasCount}
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Ocupadas</span>
            <span className="text-xs font-black text-slate-800">Cuentas Abiertas</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center font-black">
            {precuentaCount}
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Pre-Cuenta</span>
            <span className="text-xs font-black text-slate-800">Por Cobrar</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center font-black text-xs">
            $
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Ventas Activas</span>
            <span className="text-sm font-black text-emerald-600">${formatCurrency(totalVentasActivas)}</span>
          </div>
        </div>
      </div>

      {/* Zona Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-2 rounded-2xl border border-slate-200/60">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveZona('Todas')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeZona === 'Todas'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200'
            }`}
          >
            Todas las Zonas ({mesas.length})
          </button>
          {ZONAS_SALON.map(z => {
            const count = mesas.filter(m => m.zona === z).length
            return (
              <button
                key={z}
                onClick={() => setActiveZona(z)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  activeZona === z
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200'
                }`}
              >
                {z} ({count})
              </button>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-wider px-2 text-slate-500">
          <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Disponible</div>
          <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Ocupada</div>
          <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Pre-Cuenta</div>
          <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> En Preparación</div>
        </div>
      </div>

      {/* Grid of Tables */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {filteredMesas.map(mesa => {
          let statusBg = 'bg-white border-slate-200 hover:border-emerald-400'
          let statusHeader = 'bg-emerald-50 text-emerald-700 border-emerald-200'
          let statusBadge = 'bg-emerald-500 text-white'
          let statusText = 'LIBRE'

          if (mesa.estado === 'ocupada') {
            statusBg = 'bg-rose-50/20 border-rose-200 hover:border-rose-400 shadow-sm'
            statusHeader = 'bg-rose-500 text-white border-rose-500'
            statusBadge = 'bg-rose-600 text-white'
            statusText = 'OCUPADA'
          } else if (mesa.estado === 'precuenta') {
            statusBg = 'bg-amber-50/30 border-amber-300 hover:border-amber-500 shadow-sm animate-pulse'
            statusHeader = 'bg-amber-500 text-white border-amber-500'
            statusBadge = 'bg-amber-600 text-white'
            statusText = 'PRE-CUENTA'
          } else if (mesa.estado === 'preparacion') {
            statusBg = 'bg-blue-50/20 border-blue-200 hover:border-blue-400 shadow-sm'
            statusHeader = 'bg-blue-600 text-white border-blue-600'
            statusBadge = 'bg-blue-600 text-white'
            statusText = 'COCINA'
          }

          return (
            <div
              key={mesa.id}
              onClick={() => onSelectMesa(mesa)}
              className={`rounded-2xl border-2 transition-all cursor-pointer overflow-hidden flex flex-col justify-between p-4 ${statusBg}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-black text-sm text-slate-800">{mesa.numero}</span>
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${statusBadge}`}>
                    {statusText}
                  </span>
                </div>

                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  {mesa.zona}
                </div>

                {mesa.estado !== 'disponible' ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-1 font-bold"><User className="w-3.5 h-3.5 text-slate-400" /> Mesero:</span>
                      <span className="font-extrabold text-slate-800 truncate">{mesa.mesero || 'General'}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-1 font-bold"><Clock className="w-3.5 h-3.5 text-slate-400" /> Hora:</span>
                      <span className="font-semibold text-slate-700">{mesa.tiempoApertura || '--:--'}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Consumo:</span>
                      <span className="font-black text-sm text-emerald-600">${formatCurrency(mesa.cuentaTotal)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <span className="text-xs text-slate-400 font-bold block">Capacidad: {mesa.capacidad} personas</span>
                    <span className="text-[10px] text-emerald-600 font-extrabold block mt-1">+ Tocar para abrir comanda</span>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Ver Comanda</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
