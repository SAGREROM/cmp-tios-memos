import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import DateFilter, { filterByDate } from '../common/DateFilter'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import { calculateBankFee } from '../../utils/bankCommissionUtils'
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  PieChart,
  Target,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  Printer,
  FileSpreadsheet,
  Settings,
  Save,
  Info
} from 'lucide-react'

const TABS = [
  { id: 'foodcost', label: 'Food Cost', icon: PieChart },
  { id: 'estado', label: 'Estado de Resultados', icon: BarChart3 },
  { id: 'equilibrio', label: 'Punto de Equilibrio', icon: Target },
  { id: 'config', label: 'Configuración', icon: Settings },
]

const FOOD_COST_META_DEFAULT = 30
const FOOD_COST_CRITICO = 35

export default function FinanzasSection({ dateFilter: propDateFilter, onDateFilterChange }) {
  const {
    ventasLog, productos, compras, gastos, mermas, descuentosAplicados, descuentos,
    perfilNegocio, insumos, presentaciones, configFinanzas, setConfigFinanzas, showMessage, nominas,
    areas, eventos,
    fetchVentasLog, fetchCompras, fetchGastos, fetchMermas, fetchDescuentosAplicados, fetchNominas,
  } = useApp()

  // Load on-demand data on mount
  useEffect(() => {
    fetchVentasLog()
    fetchCompras()
    fetchGastos()
    fetchMermas()
    fetchDescuentosAplicados()
    fetchNominas()
  }, [fetchVentasLog, fetchCompras, fetchGastos, fetchMermas, fetchDescuentosAplicados, fetchNominas])

  const [tab, setTab] = useState('foodcost')
  const [localDateFilter, setLocalDateFilter] = useState(null)
  const dateFilter = propDateFilter !== undefined ? propDateFilter : localDateFilter
  const setDateFilter = onDateFilterChange || setLocalDateFilter

  // Config form
  const [metaFoodCost, setMetaFoodCost] = useState('')
  const [metaUtilidad, setMetaUtilidad] = useState('')
  const [editingConfig, setEditingConfig] = useState(false)

  // Derived config values
  const foodCostMeta = configFinanzas.metaFoodCost || FOOD_COST_META_DEFAULT
  const utilidadMeta = configFinanzas.metaUtilidad || 15

  // ============ FILTERED DATA ============
  const ventasFiltradas = useMemo(() => {
    return filterByDate(ventasLog, dateFilter, 'fecha')
  }, [ventasLog, dateFilter])

  const comprasFiltradas = useMemo(() => {
    return filterByDate(compras, dateFilter, 'fecha')
  }, [compras, dateFilter])

  const gastosFiltrados = useMemo(() => {
    return filterByDate(gastos, dateFilter, 'fecha')
  }, [gastos, dateFilter])

  const mermasFiltradas = useMemo(() => {
    return filterByDate(mermas, dateFilter, 'fecha')
  }, [mermas, dateFilter])

  const descuentosFiltrados = useMemo(() => {
    return filterByDate(descuentosAplicados, dateFilter, 'fecha')
  }, [descuentosAplicados, dateFilter])

  const nominasFiltradas = useMemo(() => {
    return filterByDate(nominas, dateFilter, 'fecha')
  }, [nominas, dateFilter])

  const areaEgresos = useMemo(() => {
    const areaMap = {}
    areas.forEach(a => {
      areaMap[a.nombre] = { compras: 0, gastos: 0, total: 0 }
    })

    comprasFiltradas.forEach(c => {
      const aName = c.area || 'Cocina'
      if (!areaMap[aName]) areaMap[aName] = { compras: 0, gastos: 0, total: 0 }
      areaMap[aName].compras += c.total || 0
      areaMap[aName].total += c.total || 0
    })

    gastosFiltrados.forEach(g => {
      const aName = g.area || 'Cocina'
      if (!areaMap[aName]) areaMap[aName] = { compras: 0, gastos: 0, total: 0 }
      areaMap[aName].gastos += g.total || g.monto || 0
      areaMap[aName].total += g.total || g.monto || 0
    })

    return areaMap
  }, [areas, comprasFiltradas, gastosFiltrados])

  // ============ FINANCIAL CALCULATIONS ============
  const finanzas = useMemo(() => {
    // INGRESOS
    const ventasBrutas = ventasFiltradas.reduce((s, v) => s + (v.total || 0), 0)
    const totalDescuentos = descuentosFiltrados.reduce((s, d) => s + (d.montoDescuento || 0), 0)
    const ventasNetas = ventasBrutas - totalDescuentos

    // COSTOS
    const costoVentasTeorico = ventasFiltradas.reduce((s, v) => s + ((v.costoUnitario || 0) * (v.cantidad || 0)), 0)
    const costoComprasReal = comprasFiltradas.reduce((s, c) => {
      const items = c.items || []
      return s + items.reduce((si, item) => si + ((item.precio || 0) * (item.cantidad || 0)), 0)
    }, 0)
    const costoMermas = mermasFiltradas.reduce((s, m) => s + (m.costoTotal || 0), 0)

    // GASTOS OPERATIVOS
    const gastosFijos = gastosFiltrados.filter(g => g.tipo === 'Fijo').reduce((s, g) => s + (g.monto || 0), 0)
    const gastosVariables = gastosFiltrados.filter(g => g.tipo !== 'Fijo').reduce((s, g) => s + (g.monto || 0), 0)
    
    // BANK CARD COMMISSIONS
    let totalComisionesBancarias = 0
    let totalTarjetaVentas = 0

    ventasFiltradas.forEach(v => {
      let cardPay = 0
      if (v.pagoTarjeta !== undefined && v.pagoTarjeta !== null) {
        cardPay = parseFloat(v.pagoTarjeta) || 0
      } else if (v.metodoPago === 'tarjeta') {
        cardPay = parseFloat(v.total) || 0
      }

      if (cardPay > 0) {
        totalTarjetaVentas += cardPay
        const feeRes = calculateBankFee(cardPay, {
          metodoPago: 'tarjeta',
          tipoTarjeta: v.tipoTarjeta || 'general',
          terminal: v.terminalObj,
          perfilNegocio,
          volumenVentasMes: ventasNetas
        })
        totalComisionesBancarias += feeRes.totalComision
      }
    })

    // EMPLOYER TAXES LFT
    const totalPatronal = nominasFiltradas.reduce((s, n) => s + (n.costoPatronalTotal || 0), 0)

    const totalGastos = gastosFijos + gastosVariables + totalComisionesBancarias + totalPatronal

    // FOOD COST
    const foodCostTeorico = ventasNetas > 0 ? (costoVentasTeorico / ventasNetas) * 100 : 0
    const foodCostReal = ventasNetas > 0 ? ((costoComprasReal + costoMermas) / ventasNetas) * 100 : 0

    // UTILIDAD
    const utilidadBruta = ventasNetas - costoVentasTeorico
    const utilidadOperativa = utilidadBruta - totalGastos - costoMermas
    const margenBruto = ventasNetas > 0 ? (utilidadBruta / ventasNetas) * 100 : 0
    const margenOperativo = ventasNetas > 0 ? (utilidadOperativa / ventasNetas) * 100 : 0

    // PUNTO DE EQUILIBRIO
    const uniqueTicketsCount = new Set(ventasFiltradas.map(v => v.ticketId || v.id)).size || ventasFiltradas.length
    const ticketPromedio = uniqueTicketsCount > 0
      ? ventasBrutas / uniqueTicketsCount
      : 0
    const costoVariableUnitarioPromedio = uniqueTicketsCount > 0
      ? (costoVentasTeorico + gastosVariables) / uniqueTicketsCount
      : 0
    const margenContribucion = ticketPromedio - costoVariableUnitarioPromedio
    const puntoEquilibrioUnidades = margenContribucion > 0 ? Math.ceil(gastosFijos / margenContribucion) : 0
    const puntoEquilibrioPesos = margenContribucion > 0 ? gastosFijos / (margenContribucion / ticketPromedio) : 0
    const unidadesVendidas = ventasFiltradas.reduce((s, v) => s + (v.cantidad || 0), 0)
    const avancePE = puntoEquilibrioUnidades > 0 ? (unidadesVendidas / puntoEquilibrioUnidades) * 100 : 0

    return {
      ventasBrutas, totalDescuentos, ventasNetas,
      costoVentasTeorico, costoComprasReal, costoMermas,
      gastosFijos, gastosVariables, totalGastos,
      foodCostTeorico, foodCostReal,
      utilidadBruta, utilidadOperativa, margenBruto, margenOperativo,
      puntoEquilibrioUnidades, puntoEquilibrioPesos, ticketPromedio,
      costoVariableUnitarioPromedio, margenContribucion,
      unidadesVendidas, avancePE,
      totalComisionesBancarias, totalPatronal
    }
  }, [ventasFiltradas, comprasFiltradas, gastosFiltrados, mermasFiltradas, descuentosFiltrados, nominasFiltradas, perfilNegocio])

  // ============ FOOD COST POR PRODUCTO ============
  const foodCostPorProducto = useMemo(() => {
    const map = {}
    ventasFiltradas.forEach(v => {
      if (!map[v.prodId]) {
        const prod = productos.find(p => p.id === v.prodId)
        map[v.prodId] = {
          nombre: v.prodNombre || 'Eliminado',
          cantidadVendida: 0,
          ingresoTotal: 0,
          costoTotal: 0,
          precio: prod ? prod.precio : v.precioUnitario,
          costoReceta: prod ? prod.costoReceta : v.costoUnitario,
        }
      }
      map[v.prodId].cantidadVendida += v.cantidad || 0
      map[v.prodId].ingresoTotal += v.total || 0
      map[v.prodId].costoTotal += (v.costoUnitario || 0) * (v.cantidad || 0)
    })

    return Object.entries(map)
      .map(([id, data]) => ({
        id,
        ...data,
        foodCost: data.ingresoTotal > 0 ? (data.costoTotal / data.ingresoTotal) * 100 : 0,
        utilidad: data.ingresoTotal - data.costoTotal,
        margen: data.ingresoTotal > 0 ? ((data.ingresoTotal - data.costoTotal) / data.ingresoTotal) * 100 : 0,
      }))
      .sort((a, b) => b.ingresoTotal - a.ingresoTotal)
  }, [ventasFiltradas, productos])

  // ============ TENDENCIA MENSUAL ============
  const tendenciaMensual = useMemo(() => {
    const meses = {}
    ventasLog.forEach(v => {
      if (!v.fecha) return
      const mes = v.fecha.substring(0, 7)
      if (!meses[mes]) meses[mes] = { ventas: 0, costos: 0, gastos: 0, mermas: 0 }
      meses[mes].ventas += v.total || 0
      meses[mes].costos += (v.costoUnitario || 0) * (v.cantidad || 0)
    })
    gastos.forEach(g => {
      if (!g.fecha) return
      const mes = g.fecha.substring(0, 7)
      if (!meses[mes]) meses[mes] = { ventas: 0, costos: 0, gastos: 0, mermas: 0 }
      meses[mes].gastos += g.monto || 0
    })
    mermas.forEach(m => {
      if (!m.fecha) return
      const mes = m.fecha.substring(0, 7)
      if (!meses[mes]) meses[mes] = { ventas: 0, costos: 0, gastos: 0, mermas: 0 }
      meses[mes].mermas += m.costoTotal || 0
    })

    return Object.entries(meses)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([mes, data]) => ({
        mes,
        mesLabel: new Date(mes + '-01').toLocaleDateString('es-MX', { month: 'short', year: '2-digit' }),
        ...data,
        foodCost: data.ventas > 0 ? (data.costos / data.ventas) * 100 : 0,
        utilidad: data.ventas - data.costos - data.gastos - data.mermas,
      }))
  }, [ventasLog, gastos, mermas])

  // ============ CONFIG HANDLERS ============
  function handleEditConfig() {
    setMetaFoodCost((configFinanzas.metaFoodCost || FOOD_COST_META_DEFAULT).toString())
    setMetaUtilidad((configFinanzas.metaUtilidad || 15).toString())
    setEditingConfig(true)
  }

  function handleSaveConfig() {
    const meta = parseFloat(metaFoodCost) || FOOD_COST_META_DEFAULT
    const util = parseFloat(metaUtilidad) || 15
    if (meta <= 0 || meta >= 100) { showMessage('La meta de food cost debe ser entre 1% y 99%.'); return }
    if (util < 0 || util >= 100) { showMessage('La meta de utilidad debe ser entre 0% y 99%.'); return }
    setConfigFinanzas({ ...configFinanzas, metaFoodCost: meta, metaUtilidad: util })
    setEditingConfig(false)
  }

  // ============ HELPERS ============
  const getFoodCostColor = (fc) => {
    if (fc <= foodCostMeta) return 'text-emerald-600'
    if (fc <= FOOD_COST_CRITICO) return 'text-amber-600'
    return 'text-red-600'
  }

  const getFoodCostBg = (fc) => {
    if (fc <= foodCostMeta) return 'bg-emerald-100 border-emerald-300'
    if (fc <= FOOD_COST_CRITICO) return 'bg-amber-100 border-amber-300'
    return 'bg-red-100 border-red-300'
  }

  // ============ SVG GAUGE ============
  function GaugeChart({ value, max = 50, label, size = 140 }) {
    const pct = Math.min(value / max, 1)
    const r = 55
    const circ = 2 * Math.PI * r
    const half = circ / 2
    const dashVal = half * pct
    const color = value <= foodCostMeta ? '#10b981' : value <= FOOD_COST_CRITICO ? '#f59e0b' : '#ef4444'

    return (
      <div className="flex flex-col items-center">
        <svg width={size} height={size * 0.6} viewBox="0 0 140 84">
          <path d="M 15 70 A 55 55 0 0 1 125 70" fill="none" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round" />
          <path d="M 15 70 A 55 55 0 0 1 125 70" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${dashVal} ${half}`} />
          <text x="70" y="60" textAnchor="middle" className="text-lg font-bold" fill={color} fontSize="22">{value.toFixed(1)}%</text>
          <text x="70" y="78" textAnchor="middle" fill="#64748b" fontSize="9">{label}</text>
        </svg>
      </div>
    )
  }

  // ============ MINI BAR CHART SVG ============
  function MiniBarChart({ data, height = 120 }) {
    if (data.length === 0) return <p className="text-slate-400 text-sm text-center py-8">Sin datos para graficar</p>
    const maxVal = Math.max(...data.map(d => d.ventas), 1)
    const barW = Math.max(Math.min(Math.floor(500 / data.length) - 6, 40), 12)
    const chartW = data.length * (barW + 6) + 20
    return (
      <div className="overflow-x-auto">
        <svg width={chartW} height={height + 30} viewBox={`0 0 ${chartW} ${height + 30}`}>
          {data.map((d, i) => {
            const bh = (d.ventas / maxVal) * height
            const x = 10 + i * (barW + 6)
            const fcH = (d.costos / maxVal) * height
            return (
              <g key={i}>
                <rect x={x} y={height - bh} width={barW} height={bh} rx="3" fill="#3b82f6" opacity="0.3" />
                <rect x={x} y={height - fcH} width={barW} height={fcH} rx="3" fill="#3b82f6" />
                <text x={x + barW / 2} y={height + 14} textAnchor="middle" fontSize="8" fill="#64748b">{d.mesLabel}</text>
                <title>{d.mesLabel}: Ventas {formatCurrency(d.ventas)} | Costo {formatCurrency(d.costos)} | FC {d.foodCost.toFixed(1)}%</title>
              </g>
            )
          })}
          <line x1="0" y1={height} x2={chartW} y2={height} stroke="#cbd5e1" strokeWidth="1" />
        </svg>
      </div>
    )
  }

  // ============ RENDER ============
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-end gap-4">
        <DateFilter value={dateFilter} onChange={setDateFilter} />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <TrendingUp className="w-3.5 h-3.5" /> Ventas Netas
          </div>
          <p className="text-xl font-bold text-slate-800">{formatCurrency(finanzas.ventasNetas)}</p>
          {finanzas.totalDescuentos > 0 && (
            <p className="text-[10px] text-red-500 mt-1">-{formatCurrency(finanzas.totalDescuentos)} descuentos</p>
          )}
        </div>

        <div className={`bg-white rounded-2xl border p-4 shadow-sm ${getFoodCostBg(finanzas.foodCostReal)}`}>
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <PieChart className="w-3.5 h-3.5" /> Food Cost Real
          </div>
          <p className={`text-xl font-bold ${getFoodCostColor(finanzas.foodCostReal)}`}>
            {finanzas.foodCostReal.toFixed(1)}%
          </p>
          <p className="text-[10px] text-slate-500 mt-1">Meta: {foodCostMeta}%</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            {finanzas.utilidadOperativa >= 0 ? <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" /> : <ArrowDownRight className="w-3.5 h-3.5 text-red-500" />}
            Utilidad Operativa
          </div>
          <p className={`text-xl font-bold ${finanzas.utilidadOperativa >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {formatCurrency(finanzas.utilidadOperativa)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">Margen: {finanzas.margenOperativo.toFixed(1)}%</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <Target className="w-3.5 h-3.5" /> Punto de Equilibrio
          </div>
          <p className="text-xl font-bold text-slate-800">{formatCurrency(finanzas.puntoEquilibrioPesos)}</p>
          <p className={`text-[10px] mt-1 font-semibold ${finanzas.avancePE >= 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
            {finanzas.avancePE >= 100 ? '✓ Alcanzado' : `${finanzas.avancePE.toFixed(0)}% avance`}
          </p>
        </div>
      </div>

      {/* Alert Banner */}
      {finanzas.foodCostReal > FOOD_COST_CRITICO && finanzas.ventasNetas > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 animate-pulse">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-red-700">Food Cost Crítico: {finanzas.foodCostReal.toFixed(1)}%</p>
            <p className="text-xs text-red-600 mt-1">
              El food cost real supera el umbral crítico de {FOOD_COST_CRITICO}%.
              Revisa precios de venta, costos de insumos y mermas.
              Excedente sobre meta: {formatCurrency((finanzas.foodCostReal - foodCostMeta) / 100 * finanzas.ventasNetas)}.
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 overflow-x-auto">
        {TABS.map(t => {
          const Icon = t.icon
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                tab === t.id ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}>
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* ============ TAB: FOOD COST ============ */}
      {tab === 'foodcost' && (
        <div className="space-y-6">
          {/* Gauges row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col items-center">
              <GaugeChart value={finanzas.foodCostTeorico} label="FC Teórico" />
              <p className="text-xs text-slate-500 mt-2">Basado en costos de receta</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col items-center">
              <GaugeChart value={finanzas.foodCostReal} label="FC Real" />
              <p className="text-xs text-slate-500 mt-2">Compras + mermas / ventas</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col items-center">
              <div className="flex flex-col items-center gap-3 py-2">
                <div className={`text-3xl font-bold ${finanzas.foodCostReal <= finanzas.foodCostTeorico ? 'text-emerald-600' : 'text-red-600'}`}>
                  {finanzas.foodCostReal > 0 ? (finanzas.foodCostReal - finanzas.foodCostTeorico > 0 ? '+' : '') : ''}
                  {(finanzas.foodCostReal - finanzas.foodCostTeorico).toFixed(1)}%
                </div>
                <p className="text-sm font-semibold text-slate-600">Diferencia Real vs Teórico</p>
                {finanzas.foodCostReal > finanzas.foodCostTeorico ? (
                  <div className="flex items-center gap-1 text-xs text-red-600 bg-red-50 px-3 py-1 rounded-full">
                    <AlertTriangle className="w-3 h-3" />
                    Sobre costo: {formatCurrency((finanzas.foodCostReal - finanzas.foodCostTeorico) / 100 * finanzas.ventasNetas)}
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-xs text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                    <CheckCircle2 className="w-3 h-3" />
                    Ahorro: {formatCurrency(Math.abs(finanzas.foodCostReal - finanzas.foodCostTeorico) / 100 * finanzas.ventasNetas)}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tendencia mensual */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-700 mb-4">Tendencia Mensual (últimos 12 meses)</h3>
            <MiniBarChart data={tendenciaMensual} />
            <div className="flex items-center gap-4 mt-3 text-xs text-slate-500">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-500 opacity-30 inline-block"></span> Ventas</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-500 inline-block"></span> Costo Insumos</span>
            </div>
          </div>

          {/* Food Cost por Producto */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700">Food Cost por Producto</h3>
              <div className="flex gap-2">
                <button onClick={() => printDataTable('food-cost-table')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500" title="Imprimir">
                  <Printer className="w-4 h-4" />
                </button>
                <button onClick={() => exportTableToExcel('food-cost-table', 'food_cost_productos')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500" title="Excel">
                  <FileSpreadsheet className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table id="food-cost-table" className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="px-4 py-3 text-left font-semibold">Producto</th>
                    <th className="px-4 py-3 text-right font-semibold">Vendidos</th>
                    <th className="px-4 py-3 text-right font-semibold">Ingreso</th>
                    <th className="px-4 py-3 text-right font-semibold">Costo</th>
                    <th className="px-4 py-3 text-right font-semibold">Food Cost</th>
                    <th className="px-4 py-3 text-right font-semibold">Utilidad</th>
                    <th className="px-4 py-3 text-right font-semibold">Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {foodCostPorProducto.length === 0 ? (
                    <tr><td colSpan="7" className="text-center py-8 text-slate-400">Sin ventas en el período</td></tr>
                  ) : foodCostPorProducto.map(p => (
                    <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-700">{p.nombre}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{p.cantidadVendida}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(p.ingresoTotal)}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(p.costoTotal)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold ${getFoodCostColor(p.foodCost)}`}>{p.foodCost.toFixed(1)}%</span>
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-semibold">{formatCurrency(p.utilidad)}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{p.margen.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
                {foodCostPorProducto.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-sm">
                      <td className="px-4 py-3 text-slate-700">TOTALES</td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {foodCostPorProducto.reduce((s, p) => s + p.cantidadVendida, 0)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(finanzas.ventasBrutas)}</td>
                      <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(finanzas.costoVentasTeorico)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={getFoodCostColor(finanzas.foodCostTeorico)}>{finanzas.foodCostTeorico.toFixed(1)}%</span>
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(finanzas.utilidadBruta)}</td>
                      <td className="px-4 py-3 text-right text-slate-700">{finanzas.margenBruto.toFixed(1)}%</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Productos problemáticos */}
          {foodCostPorProducto.filter(p => p.foodCost > foodCostMeta).length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <h4 className="text-sm font-bold text-amber-700 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Productos con Food Cost sobre meta ({foodCostMeta}%)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {foodCostPorProducto.filter(p => p.foodCost > foodCostMeta).map(p => (
                  <div key={p.id} className="bg-white rounded-lg p-3 border border-amber-200">
                    <p className="font-semibold text-slate-700 text-sm">{p.nombre}</p>
                    <div className="flex justify-between mt-1 text-xs">
                      <span className="text-red-600 font-bold">FC: {p.foodCost.toFixed(1)}%</span>
                      <span className="text-slate-500">Exceso: +{(p.foodCost - foodCostMeta).toFixed(1)}pp</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2">
                      <div className={`h-1.5 rounded-full ${p.foodCost > FOOD_COST_CRITICO ? 'bg-red-500' : 'bg-amber-500'}`}
                        style={{ width: `${Math.min(p.foodCost, 100)}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============ TAB: ESTADO DE RESULTADOS ============ */}
      {tab === 'estado' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700">Estado de Resultados</h3>
              <div className="flex gap-2">
                <button onClick={() => printDataTable('estado-resultados-table')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500" title="Imprimir">
                  <Printer className="w-4 h-4" />
                </button>
                <button onClick={() => exportTableToExcel('estado-resultados-table', 'estado_resultados')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500" title="Excel">
                  <FileSpreadsheet className="w-4 h-4" />
                </button>
              </div>
            </div>
            <table id="estado-resultados-table" className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <th className="px-6 py-3 text-left font-semibold">Concepto</th>
                  <th className="px-6 py-3 text-right font-semibold">Monto</th>
                  <th className="px-6 py-3 text-right font-semibold">% sobre Ventas</th>
                </tr>
              </thead>
              <tbody>
                {/* INGRESOS */}
                <tr className="bg-blue-50/50">
                  <td className="px-6 py-3 font-bold text-blue-700" colSpan="3">INGRESOS</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-slate-600">Ventas Brutas</td>
                  <td className="px-6 py-2.5 text-right text-slate-700 font-medium">{formatCurrency(finanzas.ventasBrutas)}</td>
                  <td className="px-6 py-2.5 text-right text-slate-500">100.0%</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-red-500">(–) Descuentos</td>
                  <td className="px-6 py-2.5 text-right text-red-500">({formatCurrency(finanzas.totalDescuentos)})</td>
                  <td className="px-6 py-2.5 text-right text-red-400">{finanzas.ventasBrutas > 0 ? (finanzas.totalDescuentos / finanzas.ventasBrutas * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                  <td className="px-6 py-3 text-slate-700">= Ventas Netas</td>
                  <td className="px-6 py-3 text-right text-slate-800">{formatCurrency(finanzas.ventasNetas)}</td>
                  <td className="px-6 py-3 text-right text-slate-600">{finanzas.ventasBrutas > 0 ? (finanzas.ventasNetas / finanzas.ventasBrutas * 100).toFixed(1) : '0.0'}%</td>
                </tr>

                {/* COSTOS */}
                <tr className="bg-orange-50/50">
                  <td className="px-6 py-3 font-bold text-orange-700" colSpan="3">COSTO DE VENTAS</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-slate-600">Costo de Insumos (Teórico)</td>
                  <td className="px-6 py-2.5 text-right text-slate-700 font-medium">{formatCurrency(finanzas.costoVentasTeorico)}</td>
                  <td className="px-6 py-2.5 text-right text-slate-500">{finanzas.ventasNetas > 0 ? (finanzas.costoVentasTeorico / finanzas.ventasNetas * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-slate-600">Mermas y Desperdicios</td>
                  <td className="px-6 py-2.5 text-right text-red-500">{formatCurrency(finanzas.costoMermas)}</td>
                  <td className="px-6 py-2.5 text-right text-red-400">{finanzas.ventasNetas > 0 ? (finanzas.costoMermas / finanzas.ventasNetas * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                  <td className="px-6 py-3 text-emerald-700">= Utilidad Bruta</td>
                  <td className="px-6 py-3 text-right text-emerald-700">{formatCurrency(finanzas.utilidadBruta)}</td>
                  <td className="px-6 py-3 text-right text-emerald-600">{finanzas.margenBruto.toFixed(1)}%</td>
                </tr>

                {/* GASTOS */}
                <tr className="bg-purple-50/50">
                  <td className="px-6 py-3 font-bold text-purple-700" colSpan="3">GASTOS OPERATIVOS</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-slate-600">Gastos Fijos</td>
                  <td className="px-6 py-2.5 text-right text-slate-700 font-medium">{formatCurrency(finanzas.gastosFijos)}</td>
                  <td className="px-6 py-2.5 text-right text-slate-500">{finanzas.ventasNetas > 0 ? (finanzas.gastosFijos / finanzas.ventasNetas * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-slate-600">Gastos Variables</td>
                  <td className="px-6 py-2.5 text-right text-slate-700 font-medium">{formatCurrency(finanzas.gastosVariables)}</td>
                  <td className="px-6 py-2.5 text-right text-slate-500">{finanzas.ventasNetas > 0 ? (finanzas.gastosVariables / finanzas.ventasNetas * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-slate-600 font-sans font-medium text-amber-700">Comisiones Bancarias (Tarjetas)</td>
                  <td className="px-6 py-2.5 text-right text-amber-700 font-semibold">{formatCurrency(finanzas.totalComisionesBancarias)}</td>
                  <td className="px-6 py-2.5 text-right text-amber-600">{finanzas.ventasNetas > 0 ? (finanzas.totalComisionesBancarias / finanzas.ventasNetas * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-6 py-2.5 pl-10 text-slate-600 font-sans font-medium text-rose-700">Costo Laboral Patronal (IMSS/ISN)</td>
                  <td className="px-6 py-2.5 text-right text-rose-700 font-semibold">{formatCurrency(finanzas.totalPatronal)}</td>
                  <td className="px-6 py-2.5 text-right text-rose-600">{finanzas.ventasNetas > 0 ? (finanzas.totalPatronal / finanzas.ventasNetas * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                  <td className="px-6 py-3 text-slate-700">= Total Gastos</td>
                  <td className="px-6 py-3 text-right text-slate-700">{formatCurrency(finanzas.totalGastos)}</td>
                  <td className="px-6 py-3 text-right text-slate-500">{finanzas.ventasNetas > 0 ? (finanzas.totalGastos / finanzas.ventasNetas * 100).toFixed(1) : '0.0'}%</td>
                </tr>

                {/* RESULTADO */}
                <tr className={`border-t-2 ${finanzas.utilidadOperativa >= 0 ? 'bg-emerald-50' : 'bg-red-50'}`}>
                  <td className={`px-6 py-4 font-bold text-lg ${finanzas.utilidadOperativa >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    UTILIDAD OPERATIVA
                  </td>
                  <td className={`px-6 py-4 text-right font-bold text-lg ${finanzas.utilidadOperativa >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {formatCurrency(finanzas.utilidadOperativa)}
                  </td>
                  <td className={`px-6 py-4 text-right font-bold ${finanzas.utilidadOperativa >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {finanzas.margenOperativo.toFixed(1)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Desglose de gastos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h4 className="text-sm font-bold text-slate-700 mb-4">Composición de Costos</h4>
              {finanzas.ventasNetas > 0 ? (
                <div className="space-y-3">
                  {[
                    { label: 'Costo Insumos', valor: finanzas.costoVentasTeorico, color: 'bg-orange-500' },
                    { label: 'Gastos Fijos', valor: finanzas.gastosFijos, color: 'bg-purple-500' },
                    { label: 'Gastos Variables', valor: finanzas.gastosVariables, color: 'bg-indigo-500' },
                    { label: 'Mermas', valor: finanzas.costoMermas, color: 'bg-red-500' },
                    { label: 'Descuentos', valor: finanzas.totalDescuentos, color: 'bg-pink-500' },
                  ].map((item, i) => {
                    const pct = (item.valor / finanzas.ventasBrutas) * 100
                    return (
                      <div key={i}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-600 font-medium">{item.label}</span>
                          <span className="text-slate-500">{formatCurrency(item.valor)} ({pct.toFixed(1)}%)</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2">
                          <div className={`h-2 rounded-full ${item.color}`} style={{ width: `${Math.min(pct, 100)}%` }}></div>
                        </div>
                      </div>
                    )
                  })}
                  <div className="border-t border-slate-200 pt-3 mt-3">
                    <div className="flex justify-between text-xs">
                      <span className="text-emerald-700 font-bold">Utilidad Neta</span>
                      <span className="text-emerald-700 font-bold">
                        {formatCurrency(finanzas.utilidadOperativa)} ({finanzas.margenOperativo.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-slate-400 text-sm text-center py-8">Sin datos en el período</p>
              )}
            </div>

            {/* Tendencia mensual de utilidad */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h4 className="text-sm font-bold text-slate-700 mb-4">Utilidad por Mes</h4>
              {tendenciaMensual.length > 0 ? (
                <div className="space-y-2">
                  {tendenciaMensual.map((m, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <span className="text-xs text-slate-500 w-16 flex-shrink-0">{m.mesLabel}</span>
                      <div className="flex-1 bg-slate-100 rounded-full h-4 relative overflow-hidden">
                        <div className={`h-4 rounded-full ${m.utilidad >= 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
                          style={{ width: `${Math.min(Math.abs(m.utilidad) / Math.max(...tendenciaMensual.map(t => Math.abs(t.utilidad)), 1) * 100, 100)}%` }}>
                        </div>
                      </div>
                      <span className={`text-xs font-semibold w-20 text-right flex-shrink-0 ${m.utilidad >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {formatCurrency(m.utilidad)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 text-sm text-center py-8">Sin datos históricos</p>
              )}
            </div>
          </div>

          {/* Desglose de Egresos por Área */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm mt-6">
            <h4 className="text-sm font-bold text-slate-700 mb-4">Egresos por Área Operativa</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                    <th className="px-6 py-3 text-left font-semibold">Área</th>
                    <th className="px-6 py-3 text-right font-semibold">Compras</th>
                    <th className="px-6 py-3 text-right font-semibold">Gastos Operativos</th>
                    <th className="px-6 py-3 text-right font-semibold">Total Egresos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {Object.keys(areaEgresos).map(aName => (
                    <tr key={aName} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3 font-semibold">{aName}</td>
                      <td className="px-6 py-3 text-right text-slate-500">${formatCurrency(areaEgresos[aName].compras)}</td>
                      <td className="px-6 py-3 text-right text-slate-500">${formatCurrency(areaEgresos[aName].gastos)}</td>
                      <td className="px-6 py-3 text-right font-bold text-slate-900">${formatCurrency(areaEgresos[aName].total)}</td>
                    </tr>
                  ))}
                  {Object.keys(areaEgresos).length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-4 text-center text-slate-400 italic">No hay áreas registradas.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: PUNTO DE EQUILIBRIO ============ */}
      {tab === 'equilibrio' && (
        <div className="space-y-6">
          {/* PE Principal */}
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
            <div className="text-center mb-8">
              <h3 className="text-lg font-bold text-slate-700 mb-2">Punto de Equilibrio</h3>
              <p className="text-slate-500 text-sm">Nivel de ventas donde ingresos igualan costos totales</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="text-center p-4 bg-slate-50 rounded-xl">
                <p className="text-xs text-slate-500 uppercase font-semibold mb-1">Gastos Fijos</p>
                <p className="text-2xl font-bold text-purple-600">{formatCurrency(finanzas.gastosFijos)}</p>
              </div>
              <div className="text-center p-4 bg-slate-50 rounded-xl">
                <p className="text-xs text-slate-500 uppercase font-semibold mb-1">Margen Contribución</p>
                <p className="text-2xl font-bold text-blue-600">{formatCurrency(finanzas.margenContribucion)}</p>
                <p className="text-[10px] text-slate-400">por unidad vendida</p>
              </div>
              <div className="text-center p-4 bg-slate-50 rounded-xl">
                <p className="text-xs text-slate-500 uppercase font-semibold mb-1">Ticket Promedio</p>
                <p className="text-2xl font-bold text-slate-700">{formatCurrency(finanzas.ticketPromedio)}</p>
              </div>
            </div>

            {/* PE en pesos y unidades */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className={`text-center p-6 rounded-2xl border-2 ${finanzas.ventasNetas >= finanzas.puntoEquilibrioPesos ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'}`}>
                <Target className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                <p className="text-xs text-slate-500 uppercase font-semibold mb-1">PE en Pesos</p>
                <p className="text-3xl font-bold text-slate-800">{formatCurrency(finanzas.puntoEquilibrioPesos)}</p>
              </div>
              <div className={`text-center p-6 rounded-2xl border-2 ${finanzas.unidadesVendidas >= finanzas.puntoEquilibrioUnidades ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'}`}>
                <BarChart3 className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                <p className="text-xs text-slate-500 uppercase font-semibold mb-1">PE en Unidades</p>
                <p className="text-3xl font-bold text-slate-800">{finanzas.puntoEquilibrioUnidades.toLocaleString()}</p>
              </div>
            </div>

            {/* Progress bar */}
            <div className="bg-slate-50 rounded-xl p-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-semibold text-slate-700">Avance hacia Punto de Equilibrio</span>
                <span className={`text-sm font-bold ${finanzas.avancePE >= 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {finanzas.avancePE.toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-4 relative">
                <div className={`h-4 rounded-full transition-all duration-500 ${finanzas.avancePE >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                  style={{ width: `${Math.min(finanzas.avancePE, 100)}%` }}>
                </div>
                {/* PE marker */}
                <div className="absolute top-0 h-4 border-r-2 border-dashed border-slate-600" style={{ left: '100%' }}></div>
              </div>
              <div className="flex justify-between mt-2 text-xs text-slate-500">
                <span>Vendido: {finanzas.unidadesVendidas.toLocaleString()} uds ({formatCurrency(finanzas.ventasNetas)})</span>
                <span>Meta PE: {finanzas.puntoEquilibrioUnidades.toLocaleString()} uds ({formatCurrency(finanzas.puntoEquilibrioPesos)})</span>
              </div>
              {finanzas.avancePE >= 100 && (
                <div className="mt-3 flex items-center justify-center gap-2 text-emerald-600 bg-emerald-100 rounded-lg py-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-sm font-semibold">Punto de equilibrio alcanzado — excedente: {formatCurrency(finanzas.ventasNetas - finanzas.puntoEquilibrioPesos)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Escenarios */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-500" />
              Simulación de Escenarios
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="px-4 py-3 text-left font-semibold">Escenario</th>
                    <th className="px-4 py-3 text-right font-semibold">Gastos Fijos</th>
                    <th className="px-4 py-3 text-right font-semibold">PE Pesos</th>
                    <th className="px-4 py-3 text-right font-semibold">PE Unidades</th>
                    <th className="px-4 py-3 text-right font-semibold">Diferencia</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: 'Actual', factor: 1 },
                    { label: 'Gastos +10%', factor: 1.1 },
                    { label: 'Gastos +20%', factor: 1.2 },
                    { label: 'Gastos -10%', factor: 0.9 },
                    { label: 'Gastos -20%', factor: 0.8 },
                  ].map((esc, i) => {
                    const gf = finanzas.gastosFijos * esc.factor
                    const peU = finanzas.margenContribucion > 0 ? Math.ceil(gf / finanzas.margenContribucion) : 0
                    const peP = finanzas.margenContribucion > 0 && finanzas.ticketPromedio > 0
                      ? gf / (finanzas.margenContribucion / finanzas.ticketPromedio) : 0
                    const diff = peP - finanzas.puntoEquilibrioPesos
                    return (
                      <tr key={i} className={`border-t border-slate-100 ${i === 0 ? 'bg-blue-50/50 font-semibold' : ''}`}>
                        <td className="px-4 py-3 text-slate-700">{esc.label}</td>
                        <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(gf)}</td>
                        <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(peP)}</td>
                        <td className="px-4 py-3 text-right text-slate-600">{peU.toLocaleString()}</td>
                        <td className={`px-4 py-3 text-right font-semibold ${diff > 0 ? 'text-red-500' : diff < 0 ? 'text-emerald-500' : 'text-slate-400'}`}>
                          {i === 0 ? '—' : `${diff > 0 ? '+' : ''}${formatCurrency(diff)}`}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: CONFIGURACIÓN ============ */}
      {tab === 'config' && (
        <div className="max-w-xl mx-auto space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-700 mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-500" />
              Metas Financieras
            </h3>

            {!editingConfig ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Meta de Food Cost</p>
                    <p className="text-xs text-slate-500">Porcentaje máximo objetivo del costo de insumos sobre ventas</p>
                  </div>
                  <span className="text-2xl font-bold text-blue-600">{foodCostMeta}%</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Meta de Utilidad Operativa</p>
                    <p className="text-xs text-slate-500">Porcentaje mínimo objetivo de utilidad sobre ventas</p>
                  </div>
                  <span className="text-2xl font-bold text-emerald-600">{utilidadMeta}%</span>
                </div>
                <button onClick={handleEditConfig}
                  className="w-full mt-2 py-3 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">
                  Editar Metas
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Meta Food Cost (%)</label>
                  <input type="number" value={metaFoodCost} onChange={e => setMetaFoodCost(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none"
                    min="1" max="99" step="0.5" />
                  <p className="text-xs text-slate-400 mt-1">Recomendado: 28-33% para restaurantes</p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Meta Utilidad Operativa (%)</label>
                  <input type="number" value={metaUtilidad} onChange={e => setMetaUtilidad(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none"
                    min="0" max="99" step="0.5" />
                  <p className="text-xs text-slate-400 mt-1">Recomendado: 10-20% para restaurantes</p>
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={handleSaveConfig}
                    className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2">
                    <Save className="w-4 h-4" /> Guardar
                  </button>
                  <button onClick={() => setEditingConfig(false)}
                    className="flex-1 py-3 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Preview section */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h4 className="text-sm font-bold text-slate-700 mb-4">Vista Rápida del Período</h4>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Ventas registradas</span>
                <span className="font-semibold text-slate-700">{ventasFiltradas.length} transacciones</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Productos vendidos</span>
                <span className="font-semibold text-slate-700">{foodCostPorProducto.length} diferentes</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Compras registradas</span>
                <span className="font-semibold text-slate-700">{comprasFiltradas.length} compras</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Gastos registrados</span>
                <span className="font-semibold text-slate-700">{gastosFiltrados.length} gastos</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mermas registradas</span>
                <span className="font-semibold text-slate-700">{mermasFiltradas.length} mermas</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Descuentos aplicados</span>
                <span className="font-semibold text-slate-700">{descuentosFiltrados.length} descuentos</span>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-blue-700">Nota sobre cálculos</p>
                <p className="text-xs text-blue-600 mt-1">
                  El <strong>Food Cost Teórico</strong> se calcula con los costos de receta de cada producto vendido.
                  El <strong>Food Cost Real</strong> usa las compras reales más mermas. La diferencia entre ambos
                  indica eficiencia operativa: si el real supera al teórico, hay desperdicio, porciones excesivas o mermas no registradas.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
