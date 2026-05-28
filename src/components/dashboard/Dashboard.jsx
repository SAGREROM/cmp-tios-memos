import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency } from '../../utils/formatters'
import { Printer } from 'lucide-react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title as ChartTitle,
  Tooltip,
  Legend
} from 'chart.js'
import { Doughnut, Bar, Scatter } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  ChartTitle,
  Tooltip,
  Legend
)

export default function Dashboard() {
  const {
    insumos,
    productos,
    servicios,
    compras,
    gastos,
    ventasLog,
    eventos,
    perfilNegocio,
    fetchCompras,
    fetchGastos,
    fetchVentasLog,
  } = useApp()

  // Date filters states
  const now = new Date()
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const [filterType, setFilterType] = useState('month')
  const [filterMonth, setFilterMonth] = useState(currentMonthStr)
  const [filterYear, setFilterYear] = useState(now.getFullYear().toString())
  const [filterStart, setFilterStart] = useState(() => {
    const d = new Date(now.getFullYear(), now.getMonth(), 1)
    return d.toISOString().split('T')[0]
  })
  const [filterEnd, setFilterEnd] = useState(() => {
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return d.toISOString().split('T')[0]
  })

  // Fetch on-demand data when date range changes
  useEffect(() => {
    let sd = '2000-01-01', ed = '2100-12-31'
    if (filterType === 'month' && filterMonth) {
      const [y, m] = filterMonth.split('-')
      sd = `${y}-${m}-01`
      ed = new Date(parseInt(y), parseInt(m), 0).toISOString().split('T')[0]
    } else if (filterType === 'year' && filterYear && filterYear.length === 4) {
      sd = `${filterYear}-01-01`
      ed = `${filterYear}-12-31`
    } else if (filterType === 'range') {
      sd = filterStart || '2000-01-01'
      ed = filterEnd || '2100-12-31'
    }
    fetchVentasLog(sd, ed)
    fetchCompras(sd, ed)
    fetchGastos(sd, ed)
  }, [filterType, filterMonth, filterYear, filterStart, filterEnd, fetchVentasLog, fetchCompras, fetchGastos])

  // Determine date ranges based on selection
  let startDate = '2000-01-01'
  let endDate = '2100-12-31'
  let periodLabel = 'Todo el historial'

  if (filterType === 'month' && filterMonth) {
    const [y, m] = filterMonth.split('-')
    startDate = `${y}-${m}-01`
    endDate = new Date(parseInt(y), parseInt(m), 0).toISOString().split('T')[0]
    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
    periodLabel = `${months[parseInt(m) - 1]} ${y}`
  } else if (filterType === 'year' && filterYear && filterYear.length === 4) {
    startDate = `${filterYear}-01-01`
    endDate = `${filterYear}-12-31`
    periodLabel = `Año ${filterYear}`
  } else if (filterType === 'range') {
    startDate = filterStart || '2000-01-01'
    endDate = filterEnd || '2100-12-31'
    periodLabel = `Rango ${startDate} a ${endDate}`
  }

  // --- KPI CALCULATIONS ---
  let totalIngresos = 0
  let totalCogs = 0 // Cost of Goods Sold
  let totalIvaCollected = 0

  // 1. Sales from log
  ventasLog.forEach(v => {
    if (v.fecha >= startDate && v.fecha <= endDate) {
      totalIngresos += v.total || 0
      totalCogs += (v.cantidad || 0) * (v.costoUnitario || 0)
      const valSinIva = (v.total || 0) / (1 + (v.iva || 16) / 100)
      totalIvaCollected += (v.total || 0) - valSinIva
    }
  })

  // 2. Unfused paid events
  eventos.forEach(ev => {
    if (ev.estadoPago === 'Pagado 100%' && !ev.ventasGeneradas && ev.fecha >= startDate && ev.fecha <= endDate) {
      let subtotalEv = 0
      let costoEv = 0
      ;(ev.items || []).forEach(item => {
        if (item.itemType === 'serv') {
          const s = servicios.find(x => x.id === item.prodId)
          if (s) {
            subtotalEv += (s.precio || 0) * item.qty
            costoEv += (s.costo || 0) * item.qty
          }
        } else {
          const p = productos.find(x => x.id === item.prodId)
          if (p) {
            subtotalEv += (p.precio || 0) * item.qty
            costoEv += (p.costoReceta || 0) * item.qty
          }
        }
      })
      const descMonto = subtotalEv * ((ev.descuento || 0) / 100)
      const subConDesc = subtotalEv - descMonto
      const impMonto = subConDesc * ((ev.impuesto || 0) / 100)
      const servMonto = subConDesc * ((ev.servicio || 0) / 100)
      const totalFinal = subConDesc + impMonto + servMonto

      totalIngresos += totalFinal
      totalCogs += costoEv
      totalIvaCollected += impMonto
    }
  })

  // 3. Operating expenses in period
  let totalGastosOp = 0
  gastos.forEach(g => {
    if (g.fecha >= startDate && g.fecha <= endDate) {
      totalGastosOp += g.monto || 0
    }
  })

  // 4. Purchases in period
  let totalCompras = 0
  compras.forEach(c => {
    if (c.fecha >= startDate && c.fecha <= endDate) {
      totalCompras += c.total || 0
    }
  })

  const totalEgresos = totalCogs + totalGastosOp + totalCompras
  const ingresosSinIva = totalIngresos - totalIvaCollected
  const gananciaNeta = ingresosSinIva - totalEgresos

  // --- STATS OVERVIEW ---
  const validProducts = productos.filter(p => p.precio > 0)
  const avgFoodCost = validProducts.length > 0 ? validProducts.reduce((sum, p) => sum + (p.foodCost || 0), 0) / validProducts.length : 0
  const activeInsumosCount = insumos.length
  const alertsCount = validProducts.filter(p => p.foodCost > 35).length
  const avgUtility = validProducts.length > 0 ? validProducts.reduce((sum, p) => sum + (p.margen || 0), 0) / validProducts.length : 0

  // --- CHARTS CONFIGURATIONS ---

  // 1. Insumos distribution (Doughnut)
  const groupsCount = { Proteinas: 0, Mariscos: 0, Abarrotes: 0, Lacteos: 0, Vegetales: 0, Bebidas: 0 }
  insumos.forEach(ins => {
    // Normalize accent mark if any
    const groupKey = (ins.grupo || '')
      .replace('í', 'i')
      .replace('á', 'a')
    if (groupsCount[groupKey] !== undefined) {
      groupsCount[groupKey] += 1
    }
  })

  const doughnutDataValues = [
    groupsCount.Proteinas,
    groupsCount.Mariscos,
    groupsCount.Abarrotes,
    groupsCount.Lacteos,
    groupsCount.Vegetales,
    groupsCount.Bebidas
  ]
  const hasDoughnutData = doughnutDataValues.some(val => val > 0)

  const distChartData = {
    labels: ['Proteínas', 'Mariscos', 'Abarrotes', 'Lácteos', 'Vegetales', 'Bebidas'],
    datasets: [{
      data: hasDoughnutData ? doughnutDataValues : [1],
      backgroundColor: hasDoughnutData
        ? ['#ef4444', '#06b6d4', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6']
        : ['#e2e8f0'],
      borderWidth: 0,
      hoverOffset: 4
    }]
  }

  // 2. Top 5 platos con mayor margen (Bar)
  const sortedProds = [...productos]
    .filter(p => p.margen !== undefined && p.precio > 0)
    .sort((a, b) => b.margen - a.margen)
    .slice(0, 5)

  const barLabels = sortedProds.length > 0 ? sortedProds.map(p => p.nombre) : ['Sin datos']
  const barData = sortedProds.length > 0 ? sortedProds.map(p => p.margen) : [0]

  const profitChartData = {
    labels: barLabels,
    datasets: [{
      label: 'Margen (%)',
      data: barData,
      backgroundColor: '#f59e0b',
      borderRadius: 6,
      barThickness: 30
    }]
  }

  // 3. Horizontal purchase expenses by supplier (Bar)
  const provPurchases = {}
  compras.forEach(cmp => {
    if (cmp.fecha >= startDate && cmp.fecha <= endDate) {
      const pName = cmp.prov ? cmp.prov.trim() : 'Sin Proveedor'
      provPurchases[pName] = (provPurchases[pName] || 0) + (cmp.total || 0)
    }
  })

  const sortedProvs = Object.keys(provPurchases)
    .sort((a, b) => provPurchases[b] - provPurchases[a])
    .slice(0, 8)

  const provLabels = sortedProvs.length > 0 ? sortedProvs : ['Sin datos']
  const provData = sortedProvs.length > 0 ? sortedProvs.map(p => provPurchases[p]) : [0]

  const provChartData = {
    labels: provLabels,
    datasets: [{
      label: 'Total Gastado ($)',
      data: provData,
      backgroundColor: '#3b82f6',
      borderRadius: 6,
      barThickness: 20
    }]
  }

  // 4. Matriz BCG Scatter plot
  let bcgDataSets = []
  if (validProducts.length > 0) {
    const periodSales = {}
    ventasLog.forEach(v => {
      if (v.fecha >= startDate && v.fecha <= endDate) {
        periodSales[v.prodId] = (periodSales[v.prodId] || 0) + (parseFloat(v.cantidad) || 0)
      }
    })

    const avgVentas = validProducts.reduce((sum, p) => sum + (periodSales[p.id] || 0), 0) / validProducts.length
    const avgMargen = validProducts.reduce((sum, p) => sum + (p.margen || 0), 0) / validProducts.length

    const estrellas = []
    const vacas = []
    const interrogantes = []
    const perros = []

    validProducts.forEach(p => {
      const x = periodSales[p.id] || 0
      const y = p.margen || 0
      const point = { x, y, pName: p.nombre }

      if (x >= avgVentas && y >= avgMargen) estrellas.push(point)
      else if (x >= avgVentas && y < avgMargen) vacas.push(point)
      else if (x < avgVentas && y >= avgMargen) interrogantes.push(point)
      else perros.push(point)
    })

    bcgDataSets = [
      { label: '⭐ Estrellas', data: estrellas, backgroundColor: '#f59e0b', pointRadius: 8, pointHoverRadius: 10 },
      { label: '🐄 Vacas', data: vacas, backgroundColor: '#3b82f6', pointRadius: 8, pointHoverRadius: 10 },
      { label: '❓ Interrogantes', data: interrogantes, backgroundColor: '#8b5cf6', pointRadius: 8, pointHoverRadius: 10 },
      { label: '🐶 Perros', data: perros, backgroundColor: '#ef4444', pointRadius: 8, pointHoverRadius: 10 }
    ]
  }

  const bcgChartData = {
    datasets: bcgDataSets
  }

  const bcgChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const point = ctx.raw
            return `${point.pName} (Ventas: ${point.x}, Margen: ${point.y.toFixed(1)}%)`
          }
        }
      },
      legend: {
        position: 'bottom',
        labels: { boxWidth: 12, padding: 15 }
      }
    },
    scales: {
      x: { title: { display: true, text: 'Popularidad (Ventas en el Periodo)', font: { weight: 'bold' } } },
      y: { title: { display: true, text: 'Rentabilidad (Margen %)', font: { weight: 'bold' } } }
    }
  }

  function handlePrintReport() {
    const printContainer = document.getElementById('print-container')
    if (!printContainer) return

    const negocioNombre = perfilNegocio.nombreComercial || 'CostMaster Pro'

    printContainer.innerHTML = `
      <div style="font-family: Arial, sans-serif; padding: 25px; color: #333;">
        <h1 style="font-size:24px; font-weight:bold; margin-bottom:5px; text-transform:uppercase;">Reporte de Operación</h1>
        <h2 style="font-size:14px; color:#555; margin-bottom:25px;">${negocioNombre} - Periodo: ${periodLabel}</h2>
        
        <table style="width:100%; border-collapse:collapse; margin-bottom:30px;">
          <tr style="background:#f3f4f6; border-bottom:2px solid #ddd;">
            <th style="padding:12px; text-align:left;">Métrica Financiera</th>
            <th style="padding:12px; text-align:right;">Monto</th>
          </tr>
          <tr>
            <td style="padding:12px; border-bottom:1px solid #ddd;">Ingresos Totales (Caja)</td>
            <td style="padding:12px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold;">$${formatCurrency(totalIngresos)}</td>
          </tr>
          <tr>
            <td style="padding:12px; border-bottom:1px solid #ddd;">IVA por Pagar</td>
            <td style="padding:12px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold;">$${formatCurrency(totalIvaCollected)}</td>
          </tr>
          <tr>
            <td style="padding:12px; border-bottom:1px solid #ddd;">Egresos de Periodo (COGS + Gastos + Compras)</td>
            <td style="padding:12px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold; color:#ef4444;">$${formatCurrency(totalEgresos)}</td>
          </tr>
          <tr style="background:#f0fdf4;">
            <td style="padding:12px; border-top:2px solid #16a34a; font-weight:bold;">Flujo de Caja Neto (Ganancia Neta)</td>
            <td style="padding:12px; border-top:2px solid #16a34a; text-align:right; font-weight:bold; font-size:16px; color:#16a34a;">$${formatCurrency(gananciaNeta)}</td>
          </tr>
        </table>

        <div style="display:flex; justify-content:space-between; margin-bottom:30px;">
          <div style="border:1px solid #ddd; padding:15px; border-radius:8px; width:22%; text-align:center;">
            <strong>Food Cost Promedio</strong><br><span style="font-size:20px; font-weight:bold; color:#f59e0b;">${avgFoodCost.toFixed(1)}%</span>
          </div>
          <div style="border:1px solid #ddd; padding:15px; border-radius:8px; width:22%; text-align:center;">
            <strong>Insumos Activos</strong><br><span style="font-size:20px; font-weight:bold;">${activeInsumosCount}</span>
          </div>
          <div style="border:1px solid #ddd; padding:15px; border-radius:8px; width:22%; text-align:center;">
            <strong>Platos con Food Cost Alto (>35%)</strong><br><span style="font-size:20px; font-weight:bold; color:#ef4444;">${alertsCount}</span>
          </div>
          <div style="border:1px solid #ddd; padding:15px; border-radius:8px; width:22%; text-align:center;">
            <strong>Utilidad Promedio Menú</strong><br><span style="font-size:20px; font-weight:bold; color:#10b981;">${avgUtility.toFixed(1)}%</span>
          </div>
        </div>

        <p style="text-align:center; font-size:10px; color:#888; margin-top:50px;">Generado automáticamente por CostMaster Pro</p>
      </div>
    `
    printContainer.style.display = 'block'
    setTimeout(() => {
      window.print()
      printContainer.style.display = 'none'
    }, 500)
  }

  return (
    <div className="space-y-6">
      {/* Title & Filters */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-end gap-4">
        <div>
          <h2 className="text-3xl font-bold">Análisis de Operación</h2>
          <p className="text-slate-500">Resumen de salud financiera y costos en el periodo seleccionado.</p>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          <button
            onClick={handlePrintReport}
            className="bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-slate-800 transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> IMPRIMIR REPORTE
          </button>
          <div className="bg-white px-4 py-2 rounded-xl shadow-sm border border-slate-200 text-xs font-bold text-slate-700 flex flex-wrap items-center gap-2">
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="bg-transparent text-blue-600 outline-none focus:ring-0 border-none cursor-pointer p-0 font-bold"
            >
              <option value="month">Por Mes</option>
              <option value="year">Por Año</option>
              <option value="range">Por Rango</option>
            </select>
            {filterType === 'month' && (
              <input
                type="month"
                value={filterMonth}
                onChange={e => setFilterMonth(e.target.value)}
                className="text-slate-700 bg-transparent outline-none cursor-pointer border-none p-0 focus:ring-0"
              />
            )}
            {filterType === 'year' && (
              <input
                type="number"
                placeholder="YYYY"
                value={filterYear}
                onChange={e => setFilterYear(e.target.value)}
                className="text-slate-700 bg-transparent outline-none border-b border-slate-300 w-16 p-0 focus:ring-0 text-center"
              />
            )}
            {filterType === 'range' && (
              <div className="flex items-center gap-2">
                <span>De:</span>
                <input
                  type="date"
                  value={filterStart}
                  onChange={e => setFilterStart(e.target.value)}
                  className="text-slate-700 bg-transparent outline-none cursor-pointer border-none p-0 focus:ring-0"
                />
                <span className="text-slate-300">|</span>
                <span>A:</span>
                <input
                  type="date"
                  value={filterEnd}
                  onChange={e => setFilterEnd(e.target.value)}
                  className="text-slate-700 bg-transparent outline-none cursor-pointer border-none p-0 focus:ring-0"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card p-6 rounded-3xl border-l-4 border-blue-500">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ingresos (Periodo)</p>
          <h3 className="text-3xl font-black mt-2 text-slate-800">${formatCurrency(totalIngresos)}</h3>
        </div>
        <div className="glass-card p-6 rounded-3xl border-l-4 border-red-500 relative group cursor-help">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Egresos Totales</p>
          <h3 className="text-3xl font-black mt-2 text-slate-800">${formatCurrency(totalEgresos)}</h3>
          <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block w-64 bg-slate-900 text-white text-xs p-3 rounded-lg shadow-xl z-10 font-medium">
            Costo de lo Vendido (COGS) + Gastos Operativos + Compras Registradas en el periodo.
          </div>
        </div>
        <div className="glass-card p-6 rounded-3xl border-l-4 border-purple-500 relative group cursor-help">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">IVA por Pagar</p>
          <h3 className="text-3xl font-black mt-2 text-slate-800">${formatCurrency(totalIvaCollected)}</h3>
          <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block w-48 bg-slate-900 text-white text-xs p-3 rounded-lg shadow-xl z-10 font-medium">
            IVA retenido de ventas del periodo.
          </div>
        </div>
        <div className="glass-card p-6 rounded-3xl border-l-4 border-emerald-500 bg-emerald-50">
          <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Flujo de Caja (Neta)</p>
          <h3 className={`text-3xl font-black mt-2 ${gananciaNeta >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
            ${formatCurrency(gananciaNeta)}
          </h3>
        </div>
      </div>

      {/* Auxiliary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="glass-card p-6 rounded-2xl bg-slate-100/50">
          <p className="text-xs font-bold text-slate-500 uppercase">Food Cost Catálogo</p>
          <h3 className="text-2xl font-bold mt-1 text-slate-800">{avgFoodCost.toFixed(0)}%</h3>
        </div>
        <div className="glass-card p-6 rounded-2xl bg-slate-100/50">
          <p className="text-xs font-bold text-slate-500 uppercase">Insumos Activos</p>
          <h3 className="text-2xl font-bold mt-1 text-slate-800">{activeInsumosCount}</h3>
        </div>
        <div className="glass-card p-6 rounded-2xl bg-slate-100/50">
          <p className="text-xs font-bold text-slate-500 uppercase">Alertas Margen Plato</p>
          <h3 className={`text-2xl font-bold mt-1 ${alertsCount > 0 ? 'text-red-500 font-extrabold animate-pulse' : 'text-slate-800'}`}>
            {alertsCount}
          </h3>
        </div>
        <div className="glass-card p-6 rounded-2xl bg-amber-500 text-white border-none shadow-lg shadow-amber-200">
          <p className="text-xs font-bold opacity-80 uppercase">Margen Promedio Menú</p>
          <h3 className="text-2xl font-bold mt-1">{avgUtility.toFixed(0)}%</h3>
        </div>
      </div>

      {/* Grid of charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="glass-card p-8 rounded-3xl">
          <h4 className="font-bold text-slate-800 mb-6 uppercase tracking-wider text-xs">Distribución de Insumos</h4>
          <div className="chart-container">
            <Doughnut
              data={distChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'right', labels: { font: { weight: 'bold' } } },
                  tooltip: {
                    callbacks: {
                      label: (ctx) => {
                        if (!hasDoughnutData) return 'Sin datos aún'
                        return ` ${ctx.label}: ${ctx.raw} Insumo(s)`
                      }
                    }
                  }
                },
                cutout: '70%'
              }}
            />
          </div>
        </div>

        <div className="glass-card p-8 rounded-3xl">
          <h4 className="font-bold text-slate-800 mb-6 uppercase tracking-wider text-xs">Top 5 Platos Mayor Margen</h4>
          <div className="chart-container">
            <Bar
              data={profitChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  y: { beginAtZero: true, max: 100, ticks: { callback: (val) => val + '%' } }
                },
                plugins: {
                  legend: { display: false }
                }
              }}
            />
          </div>
        </div>

        <div className="glass-card p-8 rounded-3xl lg:col-span-2">
          <h4 className="font-bold text-slate-800 mb-2 uppercase tracking-wider text-xs">Gasto en Compras por Proveedor</h4>
          <p className="text-xs text-slate-500 mb-6 font-semibold">Analiza a quién le compra más en el periodo seleccionado.</p>
          <div className="chart-container">
            <Bar
              data={provChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                scales: {
                  x: { beginAtZero: true }
                },
                plugins: {
                  legend: { display: false }
                }
              }}
            />
          </div>
        </div>

        <div className="glass-card p-8 rounded-3xl lg:col-span-2">
          <h4 className="font-bold text-slate-800 mb-2 uppercase tracking-wider text-xs">Matriz BCG (Ventas Reales)</h4>
          <p className="text-xs text-slate-500 mb-6 font-semibold">
            Popularidad (Unidades Vendidas en el Periodo) vs Rentabilidad (Margen Catálogo).
          </p>
          <div className="chart-container" style={{ height: '380px' }}>
            {validProducts.length > 0 ? (
              <Scatter data={bcgChartData} options={bcgChartOptions} />
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400 italic">
                Añada productos y cargue ventas para ver la matriz.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
