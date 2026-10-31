import React from 'react'
import { createPortal } from 'react-dom'
import { X, TrendingUp, TrendingDown, Calendar, Receipt, BarChart2 } from 'lucide-react'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

export default function PriceHistoryModal({
  open,
  onClose,
  title = 'Historial y Variación de Precios',
  subtitle = '',
  historyData = [],
  presentaciones = [],
  unit = 'pz',
  currentPrice = 0,
  avgPrice = 0
}) {
  if (!open) return null

  const normalizedHistory = (historyData || []).map(h => {
    let p = parseFloat(h.precio) || 0
    let q = parseFloat(h.cantidad) || 1
    let origQ = h.cantidadOriginal || q
    let origU = h.unidadOriginal || (h.unidad && h.unidad !== unit ? h.unidad : 'pz')

    let matchedPres = null
    if (Array.isArray(presentaciones) && presentaciones.length > 0) {
      matchedPres = presentaciones.find(pres => {
        const presName = (pres.nombre || pres.nombrePresentacion || '').toLowerCase().trim()
        const hPresName = (h.presentacion || '').toLowerCase().trim()
        return (presName && hPresName && (presName === hPresName || hPresName.includes(presName) || presName.includes(hPresName)))
      }) || presentaciones[0]
    }

    const rend = parseFloat(matchedPres?.rend || matchedPres?.rendimiento || 1) || 1
    const presName = matchedPres?.nombre || h.presentacion || title || 'Presentación Estándar'

    if (rend > 0 && rend !== 1) {
      const refPrice = currentPrice > 0 ? currentPrice : avgPrice
      if (refPrice > 0 && Math.abs(p - (refPrice * rend)) < 0.2 * (refPrice * rend)) {
        p = parseFloat((p / rend).toFixed(2))
        q = parseFloat((origQ * rend).toFixed(3))
      } else if (q === origQ && origU !== unit) {
        q = parseFloat((origQ * rend).toFixed(3))
      }
    }

    return {
      ...h,
      precio: p,
      cantidad: q,
      cantidadOriginal: origQ,
      unidadOriginal: origU,
      presentacion: presName
    }
  })

  const sortedHistory = [...normalizedHistory].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))

  const labels = sortedHistory.map(h => formatDateES(h.fecha || new Date().toISOString().split('T')[0]))
  const prices = sortedHistory.map(h => parseFloat(h.precio) || 0)

  const diffPct = avgPrice > 0 ? (((currentPrice - avgPrice) / avgPrice) * 100).toFixed(1) : '0.0'
  const isUp = parseFloat(diffPct) > 0

  const chartData = {
    labels: labels.length > 0 ? labels : ['Registro Inicial'],
    datasets: [
      {
        label: `Precio por ${unit} ($)`,
        data: prices.length > 0 ? prices : [currentPrice],
        borderColor: isUp ? '#ef4444' : '#10b981',
        backgroundColor: isUp ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
        borderWidth: 3,
        pointBackgroundColor: isUp ? '#dc2626' : '#059669',
        pointRadius: 5,
        pointHoverRadius: 7,
        tension: 0.3,
        fill: true
      }
    ]
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        callbacks: {
          label: (context) => ` Precio: $${formatCurrency(context.raw)} / ${unit}`
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { font: { size: 11, weight: 'bold' } }
      },
      y: {
        beginAtZero: false,
        ticks: {
          callback: (value) => `$${formatCurrency(value)}`,
          font: { size: 11 }
        }
      }
    }
  }

  return createPortal(
    <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex justify-between items-start bg-slate-50/50">
          <div>
            <span className="text-[10px] font-black tracking-widest text-emerald-600 uppercase block mb-0.5 flex items-center gap-1">
              <BarChart2 className="w-3.5 h-3.5" /> Análisis de Costos y Tendencia
            </span>
            <h3 className="text-xl font-black text-slate-800">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 font-semibold mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 db-scroll">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Última Compra / Costo</span>
              <span className="text-2xl font-black text-slate-800">${formatCurrency(currentPrice)}</span>
              <span className="text-[10px] font-bold text-slate-400 block mt-0.5">por {unit}</span>
            </div>

            <div className="bg-blue-50/60 p-4 rounded-2xl border border-blue-100">
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest block mb-1">Costo Promedio Ponderado</span>
              <span className="text-2xl font-black text-blue-700">${formatCurrency(avgPrice)}</span>
              <span className="text-[10px] font-bold text-blue-500 block mt-0.5">por {unit}</span>
            </div>

            <div className={`p-4 rounded-2xl border ${isUp ? 'bg-rose-50/60 border-rose-100' : 'bg-emerald-50/60 border-emerald-100'}`}>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1 flex items-center gap-1">
                Variación de Precio
              </span>
              <div className="flex items-center gap-2">
                <span className={`text-2xl font-black ${isUp ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {isUp ? `+${diffPct}%` : `${diffPct}%`}
                </span>
                {isUp ? (
                  <TrendingUp className="w-6 h-6 text-rose-500" />
                ) : (
                  <TrendingDown className="w-6 h-6 text-emerald-500" />
                )}
              </div>
              <span className="text-[10px] font-bold text-slate-400 block mt-0.5">vs. Promedio Histórico</span>
            </div>
          </div>

          {/* Chart View */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <h4 className="font-extrabold text-xs text-slate-600 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" /> Gráfica de Variación Histórica por Fecha
            </h4>
            <div className="h-64 relative">
              <Line data={chartData} options={chartOptions} />
            </div>
          </div>

          {/* History List */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-slate-700 text-xs uppercase tracking-wider flex items-center gap-2">
                <Receipt className="w-4 h-4 text-slate-500" /> Registro de Compras e Entradas ({sortedHistory.length})
              </h4>
            </div>

            {sortedHistory.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 italic">
                Aún no hay compras registradas para este elemento. El precio actual es el registrado manualmente al alta.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-white text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-2.5">Fecha</th>
                      <th className="px-4 py-2.5">Presentación Comprada</th>
                      <th className="px-4 py-2.5">Proveedor / Referencia</th>
                      <th className="px-4 py-2.5 text-right">Cant. Base</th>
                      <th className="px-4 py-2.5 text-right">Costo Eq. /{unit}</th>
                      <th className="px-4 py-2.5 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedHistory.map((h, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-bold text-slate-700">{formatDateES(h.fecha)}</td>
                        <td className="px-4 py-2.5 font-bold text-amber-700">
                          {(!h.presentacion || h.presentacion === 'Presentación Estándar') ? (title || 'Presentación Estándar') : h.presentacion}
                          {(h.cantidadOriginal || h.unidadOriginal) && (
                            <span className="text-[10px] text-slate-400 font-semibold block">
                              Formato: {h.cantidadOriginal || h.cantidad} {h.unidadOriginal || unit}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-600">
                          {h.proveedor || 'Sin Proveedor'} {h.folio ? `(${h.folio})` : ''}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-600">
                          {h.cantidad} <span className="text-[10px] font-normal uppercase text-slate-400">{unit}</span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-800">${formatCurrency(h.precio)}</td>
                        <td className="px-4 py-2.5 text-right font-black text-emerald-600">
                          ${formatCurrency((h.precio || 0) * (h.cantidad || 1))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
