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
    insumos = [],
    productos = [],
    servicios = [],
    compras = [],
    gastos = [],
    ventasLog = [],
    eventos = [],
    perfilNegocio = {},
    nominas = [],
    areas = [],
    empleados = [],
    fetchCompras,
    fetchGastos,
    fetchVentasLog,
    fetchNominas,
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
    fetchNominas(sd, ed)
  }, [filterType, filterMonth, filterYear, filterStart, filterEnd, fetchVentasLog, fetchCompras, fetchGastos, fetchNominas])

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
  let totalTarjetaVentas = 0

  // 1. Sales from log
  ventasLog.forEach(v => {
    if (v.fecha >= startDate && v.fecha <= endDate) {
      const vTotal = parseFloat(v.total) || 0
      const vQty = parseFloat(v.cantidad) || 0
      const vCostoUnit = parseFloat(v.costoUnitario) || 0
      const vIva = parseFloat(v.iva) || 16

      totalIngresos += vTotal
      totalCogs += vQty * vCostoUnit
      
      let cardPay = 0
      if (v.pagoTarjeta !== undefined && v.pagoTarjeta !== null) {
        cardPay = parseFloat(v.pagoTarjeta) || 0
      } else if (v.metodoPago === 'tarjeta') {
        cardPay = vTotal
      }
      totalTarjetaVentas += cardPay

      const valSinIva = vTotal / (1 + vIva / 100)
      totalIvaCollected += vTotal - valSinIva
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
      if (ev.metodoPago === 'tarjeta') {
        totalTarjetaVentas += totalFinal
      }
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

  // 5. Carga Patronal from nominas in period
  let totalPatronal = 0
  nominas.forEach(n => {
    if (n.fecha >= startDate && n.fecha <= endDate) {
      totalPatronal += n.costoPatronalTotal || 0
    }
  })

  // 6. Bank commissions based on card sales
  const comisionPct = parseFloat(perfilNegocio.comisionBancaria || 0) / 100
  const totalComisionBancaria = totalTarjetaVentas * comisionPct

  const totalEgresos = totalGastosOp + totalCompras + totalPatronal + totalComisionBancaria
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

  // 3.5. Income & Expenses by Area Operativa
  const areaData = {}
  areas.forEach(a => {
    areaData[a.nombre] = { ingresos: 0, compras: 0, gastos: 0, totalEgresos: 0, balance: 0 }
  })

  // Sales from ventasLog
  ventasLog.forEach(v => {
    if (v.fecha >= startDate && v.fecha <= endDate) {
      const prod = productos.find(p => p.id === v.prodId)
      const serv = servicios.find(s => s.id === v.prodId)
      const areaName = prod?.area || serv?.area || 'Cocina'
      if (!areaData[areaName]) {
        areaData[areaName] = { ingresos: 0, compras: 0, gastos: 0, totalEgresos: 0, balance: 0 }
      }
      areaData[areaName].ingresos += parseFloat(v.total) || 0
    }
  })

  // Sales from 100% paid events (not generated into ventasLog)
  eventos.forEach(ev => {
    if (ev.estadoPago === 'Pagado 100%' && !ev.ventasGeneradas && ev.fecha >= startDate && ev.fecha <= endDate) {
      let subtotalEv = 0
      let itemsWithArea = []
      ;(ev.items || []).forEach(item => {
        let areaName = 'Cocina'
        let price = 0
        if (item.itemType === 'serv') {
          const s = servicios.find(x => x.id === item.prodId)
          if (s) {
            price = (s.precio || 0) * item.qty
            areaName = s.area || 'Cocina'
          }
        } else {
          const p = productos.find(x => x.id === item.prodId)
          if (p) {
            price = (p.precio || 0) * item.qty
            areaName = p.area || 'Cocina'
          }
        }
        subtotalEv += price
        itemsWithArea.push({ price, areaName })
      })

      const descMonto = subtotalEv * ((ev.descuento || 0) / 100)
      const subConDesc = subtotalEv - descMonto
      const impMonto = subConDesc * ((ev.impuesto || 0) / 100)
      const servMonto = subConDesc * ((ev.servicio || 0) / 100)
      const totalFinal = subConDesc + impMonto + servMonto

      const evTotal = subtotalEv || 1
      itemsWithArea.forEach(item => {
        const proportion = item.price / evTotal
        const allocatedIncome = totalFinal * proportion
        if (!areaData[item.areaName]) {
          areaData[item.areaName] = { ingresos: 0, compras: 0, gastos: 0, totalEgresos: 0, balance: 0 }
        }
        areaData[item.areaName].ingresos += allocatedIncome
      })
    }
  })
  
  compras.forEach(c => {
    if (c.fecha >= startDate && c.fecha <= endDate) {
      const areaName = c.area || 'Cocina'
      if (!areaData[areaName]) {
        areaData[areaName] = { ingresos: 0, compras: 0, gastos: 0, totalEgresos: 0, balance: 0 }
      }
      areaData[areaName].compras += c.total || 0
      areaData[areaName].totalEgresos += c.total || 0
    }
  })

  // Calculate card payment per area to distribute bank commission
  const cardPayByArea = {}
  areas.forEach(a => {
    cardPayByArea[a.nombre] = 0
  })

  // Group ticket sales to distribute card payment proportionally
  const ticketTotals = {}
  const ticketCardPays = {}
  const ticketItems = {}

  ventasLog.forEach(v => {
    if (v.fecha >= startDate && v.fecha <= endDate) {
      const tId = v.ticketId || v.id
      if (!ticketTotals[tId]) {
        ticketTotals[tId] = 0
        ticketCardPays[tId] = 0
        ticketItems[tId] = []
      }
      const itemTotal = parseFloat(v.total) || 0
      ticketTotals[tId] += itemTotal
      ticketItems[tId].push(v)

      let itemCardPay = 0
      if (v.pagoTarjeta !== undefined && v.pagoTarjeta !== null) {
        itemCardPay = parseFloat(v.pagoTarjeta) || 0
      } else if (v.metodoPago === 'tarjeta') {
        itemCardPay = itemTotal
      }
      ticketCardPays[tId] += itemCardPay
    }
  })

  // Distribute card payments to areas based on ticket items
  Object.keys(ticketItems).forEach(tId => {
    const totalCard = ticketCardPays[tId]
    const totalTkt = ticketTotals[tId] || 1
    const items = ticketItems[tId]
    items.forEach(item => {
      const prod = productos.find(p => p.id === item.prodId)
      const areaName = prod?.area || 'Cocina'
      const itemTotal = parseFloat(item.total) || 0
      const proportion = itemTotal / totalTkt
      const allocatedCardPay = totalCard * proportion
      if (!cardPayByArea[areaName]) cardPayByArea[areaName] = 0
      cardPayByArea[areaName] += allocatedCardPay
    })
  })

  // Distribute event card payments to areas based on event items
  eventos.forEach(ev => {
    if (ev.estadoPago === 'Pagado 100%' && !ev.ventasGeneradas && ev.fecha >= startDate && ev.fecha <= endDate) {
      let subtotalEv = 0
      let itemsWithArea = []
      ;(ev.items || []).forEach(item => {
        let areaName = 'Cocina'
        let price = 0
        if (item.itemType === 'serv') {
          const s = servicios.find(x => x.id === item.prodId)
          if (s) {
            price = (s.precio || 0) * item.qty
            areaName = s.area || 'Cocina'
          }
        } else {
          const p = productos.find(x => x.id === item.prodId)
          if (p) {
            price = (p.precio || 0) * item.qty
            areaName = p.area || 'Cocina'
          }
        }
        subtotalEv += price
        itemsWithArea.push({ price, areaName })
      })

      const descMonto = subtotalEv * ((ev.descuento || 0) / 100)
      const subConDesc = subtotalEv - descMonto
      const impMonto = subConDesc * ((ev.impuesto || 0) / 100)
      const servMonto = subConDesc * ((ev.servicio || 0) / 100)
      const totalFinal = subConDesc + impMonto + servMonto

      if (ev.metodoPago === 'tarjeta') {
        const evTotal = subtotalEv || 1
        itemsWithArea.forEach(item => {
          const proportion = item.price / evTotal
          const allocatedCardPay = totalFinal * proportion
          if (!cardPayByArea[item.areaName]) cardPayByArea[item.areaName] = 0
          cardPayByArea[item.areaName] += allocatedCardPay
        })
      }
    }
  })

  gastos.forEach(g => {
    if (g.fecha >= startDate && g.fecha <= endDate) {
      const areaName = g.area || 'Cocina'
      if (!areaData[areaName]) {
        areaData[areaName] = { ingresos: 0, compras: 0, gastos: 0, totalEgresos: 0, balance: 0 }
      }
      areaData[areaName].gastos += g.total || g.monto || 0
      areaData[areaName].totalEgresos += g.total || g.monto || 0
    }
  })

  // Add bank commissions to areas
  const comisionPctArea = parseFloat(perfilNegocio.comisionBancaria || 0) / 100
  Object.keys(cardPayByArea).forEach(areaName => {
    const areaComm = (cardPayByArea[areaName] || 0) * comisionPctArea
    if (areaComm > 0) {
      if (!areaData[areaName]) {
        areaData[areaName] = { ingresos: 0, compras: 0, gastos: 0, totalEgresos: 0, balance: 0 }
      }
      areaData[areaName].gastos += areaComm
      areaData[areaName].totalEgresos += areaComm
    }
  })

  // Add carga patronal from payroll (nominas) to area expenses
  nominas.forEach(n => {
    if (n.fecha >= startDate && n.fecha <= endDate) {
      const emp = empleados.find(e => e.id === n.empleadoId)
      const areaName = emp?.area || 'General'
      const costoPat = n.costoPatronalTotal || 0
      if (costoPat > 0) {
        if (!areaData[areaName]) {
          areaData[areaName] = { ingresos: 0, compras: 0, gastos: 0, totalEgresos: 0, balance: 0 }
        }
        areaData[areaName].gastos += costoPat
        areaData[areaName].totalEgresos += costoPat
      }
    }
  })

  const areaNames = Object.keys(areaData)
  const areaIngresos = areaNames.map(name => areaData[name].ingresos)
  const areaEgresos = areaNames.map(name => areaData[name].totalEgresos)
  const hasAreaData = areaNames.some(name => areaData[name].ingresos > 0 || areaData[name].totalEgresos > 0)

  const areaChartData = {
    labels: areaNames.length > 0 ? areaNames : ['Sin datos'],
    datasets: [
      {
        label: 'Ingresos (Ventas)',
        data: hasAreaData ? areaIngresos : [0],
        backgroundColor: '#10b981',
        borderRadius: 6
      },
      {
        label: 'Egresos (Compras + Gastos)',
        data: hasAreaData ? areaEgresos : [0],
        backgroundColor: '#f43f5e',
        borderRadius: 6
      }
    ]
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
            <td style="padding:12px; border-bottom:1px solid #ddd;">IVA Retenido</td>
            <td style="padding:12px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold;">$${formatCurrency(totalIvaCollected)}</td>
          </tr>
          <tr>
            <td style="padding:12px; border-bottom:1px solid #ddd;">Egresos de Periodo (Gastos + Compras + Carga Patronal + Comisiones)</td>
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
      <div className="flex justify-end gap-4">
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

      {/* 🌟 Main KPI Executive Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 text-white p-5 rounded-3xl shadow-lg shadow-blue-500/10 border border-blue-400/20 relative overflow-hidden transition-all hover:scale-[1.02]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-black uppercase tracking-wider text-blue-200 block">Ventas Netas Totales (Sin IVA)</span>
            <span className="bg-blue-400/20 text-blue-200 text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-400/30">
              Subtotal Netos
            </span>
          </div>
          <h3 className="text-2xl font-black mt-2 text-white tracking-tight">${formatCurrency(ingresosSinIva)}</h3>
          <span className="text-[10px] text-blue-200/80 mt-2 block font-medium">Facturado subtotal sin impuesto en período</span>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-200/80 relative group cursor-help transition-all hover:scale-[1.02] hover:shadow-md">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">Egresos Operativos</span>
            <span className="bg-rose-50 text-rose-600 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-100">
              Gastos + Compras
            </span>
          </div>
          <h3 className="text-2xl font-black mt-2 text-slate-900 tracking-tight">${formatCurrency(totalEgresos)}</h3>
          <span className="text-[10px] text-slate-400 mt-2 block font-medium">Incluye compras, nómina y servicios</span>
          <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block w-64 bg-slate-900 text-white text-xs p-3 rounded-2xl shadow-xl z-20 font-medium">
            Gastos Operativos + Compras de Insumos + Cargas Sociales LFT + TPVs.
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-200/80 transition-all hover:scale-[1.02] hover:shadow-md">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">IVA Retenido (SAT)</span>
            <span className="bg-purple-50 text-purple-600 text-[10px] font-bold px-2 py-0.5 rounded-full border border-purple-100">
              Impuestos
            </span>
          </div>
          <h3 className="text-2xl font-black mt-2 text-slate-900 tracking-tight">${formatCurrency(totalIvaCollected)}</h3>
          <span className="text-[10px] text-slate-400 mt-2 block font-medium">IVA trasladado en ventas</span>
        </div>

        <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 text-white p-5 rounded-3xl shadow-lg shadow-emerald-500/10 border border-emerald-400/20 transition-all hover:scale-[1.02]">
          <div className="flex justify-between items-start">
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-200 block">Ganancia Neta Real</span>
            <span className="bg-emerald-400/20 text-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-400/30">
              Utilidad
            </span>
          </div>
          <h3 className={`text-2xl font-black mt-2 tracking-tight ${gananciaNeta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
            ${formatCurrency(gananciaNeta)}
          </h3>
          <span className="text-[10px] text-emerald-200/80 mt-2 block font-medium">Utilidad disponible libre de polvo y paja</span>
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

        <div className="glass-card p-8 rounded-3xl lg:col-span-2">
          <h4 className="font-bold text-slate-800 mb-1 uppercase tracking-wider text-xs flex items-center gap-2">
            📊 Reporte de Ingresos y Egresos por Área
          </h4>
          <p className="text-xs text-slate-500 mb-6 font-semibold">
            Visualice el flujo de ingresos (ventas), egresos (compras y gastos) y balance neto por cada área operativa del restaurante.
          </p>
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 chart-container" style={{ height: '300px' }}>
              <Bar
                data={areaChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'top', labels: { font: { weight: 'bold', size: 11 } } },
                    tooltip: {
                      callbacks: {
                        label: (ctx) => ` ${ctx.dataset.label}: $${formatCurrency(ctx.raw)}`
                      }
                    }
                  },
                  scales: {
                    x: { grid: { display: false }, ticks: { font: { weight: 'bold' } } },
                    y: {
                      beginAtZero: true,
                      ticks: { callback: (val) => `$${formatCurrency(val)}` }
                    }
                  }
                }}
              />
            </div>
            
            <div className="lg:col-span-7 overflow-x-auto">
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">
                      <th className="px-4 py-3">Área Operativa</th>
                      <th className="px-4 py-3 text-right text-emerald-700">Ingresos (Ventas)</th>
                      <th className="px-4 py-3 text-right text-rose-700">Egresos Totales</th>
                      <th className="px-4 py-3 text-right">Balance / Utilidad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {areaNames.map(name => {
                      const data = areaData[name]
                      const balance = (data?.ingresos || 0) - (data?.totalEgresos || 0)
                      return (
                        <tr key={name} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3 font-bold text-slate-800">{name}</td>
                          <td className="px-4 py-3 text-right font-extrabold text-emerald-600">${formatCurrency(data?.ingresos || 0)}</td>
                          <td className="px-4 py-3 text-right font-extrabold text-rose-600">${formatCurrency(data?.totalEgresos || 0)}</td>
                          <td className={`px-4 py-3 text-right font-black text-sm ${balance >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                            ${formatCurrency(balance)}
                          </td>
                        </tr>
                      )
                    })}
                    {areaNames.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-slate-400 italic">No hay áreas registradas.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
