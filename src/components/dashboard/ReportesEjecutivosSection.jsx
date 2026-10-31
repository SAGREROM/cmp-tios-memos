import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import { sendRealReportEmail } from '../../utils/emailService'
import {
  FileSpreadsheet, Printer, TrendingUp, DollarSign, Utensils,
  PackageCheck, AlertTriangle, Users, ShieldCheck, PieChart, BarChart3, ArrowUpRight, ArrowDownRight, Layers,
  Mail, Send, Plus, Trash2, CheckCircle2, Clock, Calendar, Settings, Sparkles, Check
} from 'lucide-react'

export default function ReportesEjecutivosSection({ dateFilter: propDateFilter, onDateFilterChange }) {
  const {
    ventasLog = [],
    compras = [],
    gastos = [],
    nominas = [],
    mermas = [],
    productos = [],
    insumos = [],
    presentaciones = [],
    areas = [],
    empleados = [],
    getConceptoForGrupo,
    addRequisicion,
    perfilNegocio,
    setPerfilNegocio,
    showMessage,
    fetchNominas,
    fetchCompras,
    fetchGastos,
    fetchVentasLog
  } = useApp()

  useEffect(() => {
    if (fetchNominas) fetchNominas()
    if (fetchCompras) fetchCompras()
    if (fetchGastos) fetchGastos()
    if (fetchVentasLog) fetchVentasLog()
  }, [fetchNominas, fetchCompras, fetchGastos, fetchVentasLog])

  const [localDateFilter, setLocalDateFilter] = useState(null)
  const dateFilter = propDateFilter !== undefined ? propDateFilter : localDateFilter
  const setDateFilter = onDateFilterChange || setLocalDateFilter
  const [selectedArea, setSelectedArea] = useState('ALL') // 'ALL' or specific area
  const [activeReportTab, setActiveReportTab] = useState('pnl') 
  // 'pnl' | 'ventas' | 'foodcost' | 'egresos' | 'nomina' | 'mermas'

  // Automated Email Sending Modal States
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [emailAccessKey, setEmailAccessKey] = useState(perfilNegocio?.emailAccessKey || '')
  const [correosProgramados, setCorreosProgramados] = useState(
    perfilNegocio?.correosReportes || [
      {
        id: 'c1',
        email: 'gerencia@restaurante.com',
        nombre: 'Gerente General',
        frecuencia: 'diario',
        modulos: ['ventas', 'asistencia', 'mermas', 'pnl']
      },
      {
        id: 'c2',
        email: 'socio@restaurante.com',
        nombre: 'Socio Director',
        frecuencia: 'mensual',
        modulos: ['ventas', 'pnl', 'nomina']
      }
    ]
  )

  // New Recipient Form
  const [newEmail, setNewEmail] = useState('')
  const [newNombre, setNewNombre] = useState('')
  const [newFrecuencia, setNewFrecuencia] = useState('diario')
  const [newModulos, setNewModulos] = useState(['ventas', 'asistencia', 'pnl'])

  // Filtered collections by date (Defensive array safety)
  const filteredVentas = useMemo(() => filterByDate(ventasLog || [], 'fecha', dateFilter) || [], [ventasLog, dateFilter])
  const filteredCompras = useMemo(() => filterByDate(compras || [], 'fecha', dateFilter) || [], [compras, dateFilter])
  const filteredGastos = useMemo(() => filterByDate(gastos || [], 'fecha', dateFilter) || [], [gastos, dateFilter])
  const filteredNominas = useMemo(() => filterByDate(nominas || [], 'fecha', dateFilter) || [], [nominas, dateFilter])
  const filteredMermas = useMemo(() => filterByDate(mermas || [], 'fecha', dateFilter) || [], [mermas, dateFilter])

  // Area List Extracted (Registered areas + ALWAYS Administración)
  const allAreasList = useMemo(() => {
    const set = new Set()
    if (Array.isArray(areas) && areas.length > 0) {
      areas.forEach(a => {
        const name = typeof a === 'string' ? a : a?.nombre
        if (name && name.trim()) set.add(name.trim())
      })
    } else {
      ['Cocina', 'Barra'].forEach(a => set.add(a))
    }
    // Always include Administración
    set.add('Administración')
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
  }, [areas])

  // Area-Filtered Collections (Defensive Array Checks)
  const filteredVentasArea = useMemo(() => {
    if (!Array.isArray(filteredVentas)) return []
    if (selectedArea === 'ALL') return filteredVentas
    const cleanSel = (selectedArea || '').toLowerCase().trim()
    return filteredVentas.filter(v => (v?.area || '').toLowerCase().trim() === cleanSel || (cleanSel.includes('barra') && (v?.categoria || '').toLowerCase().includes('bebida')))
  }, [filteredVentas, selectedArea])

  const filteredComprasArea = useMemo(() => {
    if (!Array.isArray(filteredCompras)) return []
    if (selectedArea === 'ALL') return filteredCompras
    return filteredCompras.filter(c => (c?.area || '').toLowerCase().trim() === (selectedArea || '').toLowerCase().trim())
  }, [filteredCompras, selectedArea])

  const filteredGastosArea = useMemo(() => {
    if (!Array.isArray(filteredGastos)) return []
    if (selectedArea === 'ALL') return filteredGastos
    return filteredGastos.filter(g => (g?.area || '').toLowerCase().trim() === (selectedArea || '').toLowerCase().trim())
  }, [filteredGastos, selectedArea])

  const filteredNominasArea = useMemo(() => {
    if (!Array.isArray(filteredNominas)) return []
    if (selectedArea === 'ALL') return filteredNominas
    const cleanSel = (selectedArea || '').toLowerCase().trim()
    return filteredNominas.filter(n => {
      let aName = (n?.area || n?.departamento || '').toLowerCase().trim()
      if (!aName && (n?.empleadoId || n?.empleadoNombre)) {
        const emp = (empleados || []).find(e => e?.id === n?.empleadoId || (e?.nombre || '').toLowerCase().trim() === (n?.empleadoNombre || '').toLowerCase().trim())
        if (emp && emp.area) aName = emp.area.toLowerCase().trim()
      }
      return aName === cleanSel
    })
  }, [filteredNominas, selectedArea, empleados])

  const filteredMermasArea = useMemo(() => {
    if (!Array.isArray(filteredMermas)) return []
    if (selectedArea === 'ALL') return filteredMermas
    return filteredMermas.filter(m => (m?.area || '').toLowerCase().trim() === (selectedArea || '').toLowerCase().trim())
  }, [filteredMermas, selectedArea])

  // Helper to resolve financial concept for any group
  const resolveConcepto = (grupoNombre) => {
    if (getConceptoForGrupo) return getConceptoForGrupo(grupoNombre)
    const cleanG = (grupoNombre || '').trim().toLowerCase()
    if (cleanG.includes('bebida') || cleanG.includes('bar') || cleanG.includes('licor') || cleanG.includes('vino')) return 'Bebidas'
    if (cleanG.includes('limpieza') || cleanG.includes('sanit')) return 'Limpieza y Sanitización'
    if (cleanG.includes('empaque') || cleanG.includes('desechable') || cleanG.includes('caja') || cleanG.includes('bolsa')) return 'Empaque y Desechables'
    if (cleanG.includes('equipo') || cleanG.includes('utensilio') || cleanG.includes('herramienta')) return 'Equipo y Utensilios'
    if (cleanG.includes('mantenimiento') || cleanG.includes('reparación')) return 'Mantenimiento y Operación'
    if (cleanG.includes('admin') || cleanG.includes('oficina') || cleanG.includes('contab') || cleanG.includes('papelería')) return 'Administración'
    return 'Alimentos'
  }

  // Calculated Financial Metrics for Reports (Reflecting selectedArea)
  const metrics = useMemo(() => {
    const isDel = (item) => Boolean(item && (item.eliminado === true || item.eliminada === true || item.estado === 'eliminado'))
    const vList = (filteredVentasArea || []).filter(item => !isDel(item))
    const cList = (filteredComprasArea || []).filter(item => !isDel(item))
    const gList = (filteredGastosArea || []).filter(item => !isDel(item))
    const nList = (filteredNominasArea || []).filter(item => !isDel(item))
    const mList = (filteredMermasArea || []).filter(item => !isDel(item))

    const totalVentasBrutas = vList.reduce((s, v) => s + (parseFloat(v?.total) || 0), 0)
    const totalDescuentos = vList.reduce((s, v) => s + (parseFloat(v?.descuento) || 0), 0)
    const ventasNetas = totalVentasBrutas - totalDescuentos

    const costoMermas = mList.reduce((s, m) => s + (parseFloat(m?.costoTotal || m?.costo) || 0), 0)

    // Categorización de Compras por Concepto Financiero de Grupo
    const comprasPorConcepto = {
      'Alimentos': 0,
      'Bebidas': 0,
      'Empaque y Desechables': 0,
      'Limpieza y Sanitización': 0,
      'Equipo y Utensilios': 0,
      'Mantenimiento y Operación': 0,
      'Administración': 0,
      'Varios / Otros': 0
    }

    cList.forEach(c => {
      const items = c?.items || []
      if (items.length > 0) {
        items.forEach(it => {
          const cant = parseFloat(it?.cantidad) || 1
          const prec = parseFloat(it?.precio || it?.costoUnitario) || 0
          const sub = (parseFloat(it?.total) || (cant * prec)) || 0
          
          const ins = (insumos || []).find(i => i?.id === it?.insumoId || i?.nombre === it?.nombre)
          const pres = (presentaciones || []).find(p => p?.id === it?.presentacionId)
          const grp = it?.grupo || ins?.grupo || pres?.grupo || c?.grupo || 'Abarrotes'
          const conc = resolveConcepto(grp)

          comprasPorConcepto[conc] = (comprasPorConcepto[conc] || 0) + sub
        })
      } else {
        const monto = parseFloat(c?.total || c?.monto) || 0
        const grp = c?.grupo || c?.area || 'Abarrotes'
        const conc = resolveConcepto(grp)
        comprasPorConcepto[conc] = (comprasPorConcepto[conc] || 0) + monto
      }
    })

    // 1. FOOD COST
    const foodCostAlimentos = comprasPorConcepto['Alimentos'] || 0
    const foodCostBebidas = comprasPorConcepto['Bebidas'] || 0
    const foodCostEmpaque = comprasPorConcepto['Empaque y Desechables'] || 0
    const totalFoodCostCompras = foodCostAlimentos + foodCostBebidas + foodCostEmpaque
    const totalFoodCost = totalFoodCostCompras + costoMermas

    // 2. MANO DE OBRA
    const sueldosNetos = nList.reduce((s, n) => s + (parseFloat(n?.totalNeto || n?.salarioNeto) || 0), 0)
    const nominaBruta = nList.reduce((s, n) => s + (parseFloat(n?.totalBruto || n?.sueldoBruto) || 0), 0)
    const cargasSocialesIMSS = nList.reduce((s, n) => s + (parseFloat(n?.imssPatronal || n?.costoPatronalTotal || n?.retencionImss || 0)), 0)
    const impuestoSobreNominaISN = nList.reduce((s, n) => s + (parseFloat(n?.isnPatronal || n?.impuestoNomina || 0)), 0)
    
    const baseSueldos = nominaBruta > 0 ? nominaBruta : sueldosNetos
    const totalCargasEImpuestosNomina = cargasSocialesIMSS + impuestoSobreNominaISN
    const totalManoDeObra = baseSueldos + totalCargasEImpuestosNomina

    // 3. GASTOS OPERATIVOS
    const opexLimpieza = comprasPorConcepto['Limpieza y Sanitización'] || 0
    const opexEquipoCocina = comprasPorConcepto['Equipo y Utensilios'] || 0
    const opexMantenimiento = comprasPorConcepto['Mantenimiento y Operación'] || 0
    const opexAdmin = comprasPorConcepto['Administración'] || 0
    const opexVarios = comprasPorConcepto['Varios / Otros'] || 0

    const gastosFijos = gList.filter(g => g?.tipo === 'Fijo').reduce((s, g) => s + (parseFloat(g?.monto || g?.total) || 0), 0)
    const gastosVariables = gList.filter(g => g?.tipo !== 'Fijo').reduce((s, g) => s + (parseFloat(g?.monto || g?.total) || 0), 0)
    const gastosServiciosEInmueble = gastosFijos + gastosVariables

    const totalGastosOperativos = opexLimpieza + opexEquipoCocina + opexMantenimiento + opexAdmin + opexVarios + gastosServiciosEInmueble

    // TOTALES Y GANANCIA NETA
    const totalEgresosEstructurado = totalFoodCost + totalManoDeObra + totalGastosOperativos
    const gananciaNetaEstructurada = ventasNetas - totalEgresosEstructurado

    // Payment methods breakdown
    let pagoEfectivo = 0
    let pagoTarjeta = 0
    let pagoTransferencia = 0
    vList.forEach(v => {
      const monto = parseFloat(v?.total) || 0
      if (v?.metodoPago === 'tarjeta') pagoTarjeta += monto
      else if (v?.metodoPago === 'transferencia') pagoTransferencia += monto
      else pagoEfectivo += monto
    })

    // Expenses by Operative Area
    const egresosPorArea = {}
    gList.forEach(g => {
      const area = g?.area || 'General'
      egresosPorArea[area] = (egresosPorArea[area] || 0) + (parseFloat(g?.monto) || 0)
    })

    // Stock alerts
    const insumosCriticos = (insumos || []).filter(i => {
      const stock = parseFloat(i?.stockActual || i?.stock || 0)
      const min = parseFloat(i?.stockMinimo || 0)
      return min > 0 && stock <= min
    })

    const insumosSobreStock = (insumos || []).filter(i => {
      const stock = parseFloat(i?.stockActual || i?.stock || 0)
      const max = parseFloat(i?.stockMaximo || 0)
      return max > 0 && stock > max
    })

    return {
      ventasBrutas: totalVentasBrutas,
      ventasNetas,
      foodCostAlimentos,
      foodCostBebidas,
      foodCostEmpaque,
      costoMermas,
      totalFoodCost,
      pctFoodCost: ventasNetas > 0 ? (totalFoodCost / ventasNetas) * 100 : 0,
      baseSueldos,
      cargasSocialesIMSS,
      impuestoSobreNominaISN,
      totalCargasEImpuestosNomina,
      totalManoDeObra,
      pctManoDeObra: ventasNetas > 0 ? (totalManoDeObra / ventasNetas) * 100 : 0,
      opexLimpieza,
      opexEquipoCocina,
      opexMantenimiento,
      opexAdmin,
      opexVarios,
      gastosServiciosEInmueble,
      totalGastosOperativos,
      pctGastosOperativos: ventasNetas > 0 ? (totalGastosOperativos / ventasNetas) * 100 : 0,
      totalEgresosEstructurado,
      gananciaNetaEstructurada,
      pctGananciaNeta: ventasNetas > 0 ? (gananciaNetaEstructurada / ventasNetas) * 100 : 0,
      costoCompras: totalFoodCostCompras,
      gastosFijos,
      gastosVariables,
      sueldosNetos: baseSueldos,
      retencionesImpuestos: totalCargasEImpuestosNomina,
      cargaPatronal: cargasSocialesIMSS,
      costoEmpresaNomina: totalManoDeObra,
      utilidadNeta: gananciaNetaEstructurada,
      pagoEfectivo,
      pagoTarjeta,
      pagoTransferencia,
      comprasPorConcepto,
      egresosPorArea,
      insumosCriticos,
      insumosSobreStock,
      insumosCriticosCount: insumosCriticos.length,
      insumosSobreStockCount: insumosSobreStock.length
    }
  }, [filteredVentasArea, filteredComprasArea, filteredGastosArea, filteredNominasArea, filteredMermasArea, insumos, presentaciones])

  // Desglose Comparativo Multi-Área (Defensive array safety)
  const desglosePorAreas = useMemo(() => {
    if (!Array.isArray(allAreasList)) return []
    const fVentas = filteredVentas || []
    const fCompras = filteredCompras || []
    const fGastos = filteredGastos || []
    const fNominas = filteredNominas || []
    const fMermas = filteredMermas || []

    return allAreasList.map(aName => {
      const cleanA = (aName || '').toLowerCase().trim()

      const vList = fVentas.filter(v => (v?.area || '').toLowerCase().trim() === cleanA || (cleanA.includes('barra') && (v?.categoria || '').toLowerCase().includes('bebida')))
      const cList = fCompras.filter(c => (c?.area || '').toLowerCase().trim() === cleanA)
      const gList = fGastos.filter(g => (g?.area || '').toLowerCase().trim() === cleanA)
      const nList = fNominas.filter(n => {
        let a = (n?.area || n?.departamento || '').toLowerCase().trim()
        if (!a && (n?.empleadoId || n?.empleadoNombre)) {
          const emp = (empleados || []).find(e => e?.id === n?.empleadoId || (e?.nombre || '').toLowerCase().trim() === (n?.empleadoNombre || '').toLowerCase().trim())
          if (emp && emp.area) a = emp.area.toLowerCase().trim()
        }
        return a === cleanA
      })
      const mList = fMermas.filter(m => (m?.area || '').toLowerCase().trim() === cleanA)

      const ventas = vList.reduce((s, v) => s + (parseFloat(v?.total) || 0), 0)
      const foodCost = cList.reduce((s, c) => s + (parseFloat(c?.total || c?.monto) || 0), 0) + mList.reduce((s, m) => s + (parseFloat(m?.costoTotal || m?.costo) || 0), 0)
      const manoDeObra = nList.reduce((s, n) => s + (parseFloat(n?.totalBruto || n?.totalNeto) || 0) + (parseFloat(n?.costoPatronalTotal || n?.imssPatronal || 0)), 0)
      const opex = gList.reduce((s, g) => s + (parseFloat(g?.monto || g?.total) || 0), 0)

      const totalEgresos = foodCost + manoDeObra + opex
      const utilidad = ventas - totalEgresos
      const pctMargen = ventas > 0 ? (utilidad / ventas) * 100 : 0

      return {
        nombre: aName,
        ventas,
        foodCost,
        manoDeObra,
        opex,
        totalEgresos,
        utilidad,
        pctMargen
      }
    })
  }, [allAreasList, filteredVentas, filteredCompras, filteredGastos, filteredNominas, filteredMermas, empleados])

  // Email Recipient Management Handlers
  const handleAddCorreo = (e) => {
    e.preventDefault()
    if (!newEmail || !newEmail.includes('@')) {
      if (showMessage) showMessage('Por favor ingrese un correo electrónico válido.')
      return
    }

    const item = {
      id: 'c_' + Date.now(),
      email: newEmail.trim().toLowerCase(),
      nombre: newNombre.trim() || newEmail.split('@')[0],
      frecuencia: newFrecuencia,
      modulos: newModulos
    }

    const updated = [...correosProgramados, item]
    setCorreosProgramados(updated)
    if (setPerfilNegocio) {
      setPerfilNegocio(prev => ({ ...prev, correosReportes: updated }))
    }

    setNewEmail('')
    setNewNombre('')
    if (showMessage) showMessage(`✅ ${item.email} agregado a los envíos automáticos de reportes.`)
  }

  const handleDeleteCorreo = (id) => {
    const updated = correosProgramados.filter(c => c.id !== id)
    setCorreosProgramados(updated)
    if (setPerfilNegocio) {
      setPerfilNegocio(prev => ({ ...prev, correosReportes: updated }))
    }
    if (showMessage) showMessage('Correo eliminado de la programación.')
  }

  const handleSendTestEmail = async (targetEmail, recipientName = 'Gerente') => {
    if (showMessage) showMessage(`📩 Generando y enviando reporte real a ${targetEmail}...`)
    
    const res = await sendRealReportEmail({
      targetEmail,
      recipientName,
      perfilNegocio,
      metrics,
      ventasCount: filteredVentas.length,
      mermasCount: filteredMermas.length
    })

    if (showMessage) showMessage(res.message || '✅ Reporte enviado con éxito.')
  }

  const toggleModulo = (modKey) => {
    setNewModulos(prev =>
      prev.includes(modKey) ? prev.filter(m => m !== modKey) : [...prev, modKey]
    )
  }

  return (
    <div className="space-y-6 animate-in">
      {/* ── Top Header Controls ── */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-600/20 border border-blue-500/30 rounded-2xl">
            <BarChart3 className="w-8 h-8 text-blue-400" />
          </div>
          <div>
            <h3 className="text-xl font-black tracking-wide">Centro de Reportes Ejecutivos</h3>
            <p className="text-xs text-slate-400">Consolidado oficial de Estados Financieros, Ventas, Nómina, Mermas y Food Cost</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          {/* Selector de Área u Opción Consolidada General */}
          <select
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
            className="bg-slate-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer shadow-sm"
          >
            <option value="ALL">🏢 Reporte General (Consolidado)</option>
            {allAreasList.map(a => (
              <option key={a} value={a}>📍 Área: {a}</option>
            ))}
          </select>

          <DateFilter onChange={setDateFilter} colorClass="focus:ring-blue-400" />
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => printDataTable('reporte-panel-activo', `Reporte_${activeReportTab.toUpperCase()}`)}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-all border border-slate-700"
              title="Imprimir Reporte PDF"
            >
              <Printer className="w-3.5 h-3.5 text-blue-400" /> Imprimir PDF
            </button>

            <button
              onClick={() => exportTableToExcel('reporte-panel-activo', `Reporte_${activeReportTab.toUpperCase()}`)}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-all shadow-md"
              title="Exportar a Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
            </button>

            <button
              onClick={() => setShowEmailModal(true)}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-xl flex items-center gap-1.5 cursor-pointer transition-all shadow-md shadow-indigo-950"
              title="Configurar Envíos Automáticos por Correo"
            >
              <Mail className="w-3.5 h-3.5 text-amber-300" /> Envíos Automáticos Email
            </button>
          </div>
        </div>
      </div>

      {/* ── Report Type Sub-Navigation Pills ── */}
      <div className="flex gap-2 overflow-x-auto pb-2 db-scroll">
        <button
          onClick={() => setActiveReportTab('pnl')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'pnl' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <DollarSign className="w-4 h-4" /> 1. Estado de Resultados (P&L)
        </button>

        <button
          onClick={() => setActiveReportTab('ventas')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'ventas' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <TrendingUp className="w-4 h-4" /> 2. Ventas y Métodos de Pago
        </button>

        <button
          onClick={() => setActiveReportTab('foodcost')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'foodcost' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Utensils className="w-4 h-4" /> 3. Food Cost Teórico vs Real
        </button>

        <button
          onClick={() => setActiveReportTab('egresos')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'egresos' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-4 h-4" /> 4. Egresos por Concepto Financiero
        </button>

        <button
          onClick={() => setActiveReportTab('areas')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'areas' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> 5. Comparativo por Área Operativa
        </button>

        <button
          onClick={() => setActiveReportTab('nomina')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'nomina' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" /> 5. Nómina LFT e Impuestos
        </button>

        <button
          onClick={() => setActiveReportTab('mermas')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'mermas' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle className="w-4 h-4" /> 6. Mermas y Pérdidas
        </button>

        <button
          onClick={() => setActiveReportTab('stock')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
            activeReportTab === 'stock' ? 'bg-amber-600 text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <PackageCheck className="w-4 h-4" /> 7. Alertas de Stock (Mín / Máx)
          {metrics.insumosCriticosCount > 0 && (
            <span className="bg-rose-500 text-white font-black text-[9px] px-1.5 py-0.5 rounded-full animate-pulse">
              {metrics.insumosCriticosCount}
            </span>
          )}
        </button>
      </div>

      {/* ── Active Report View ── */}
      <div id="reporte-panel-activo" className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-6">
        
        {/* REPORTE 1: P&L ESTADO DE RESULTADOS */}
        {activeReportTab === 'pnl' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h4 className="font-black text-lg text-slate-800 flex items-center gap-2">
                  Estado de Resultados P&L Estructurado
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${selectedArea !== 'ALL' ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-blue-100 text-blue-900 border border-blue-300'}`}>
                    {selectedArea !== 'ALL' ? `📍 Área: ${selectedArea}` : '🏢 Consolidado General (Todas las Áreas)'}
                  </span>
                </h4>
                <p className="text-xs text-slate-400">
                  {selectedArea === 'ALL'
                    ? 'Resumen General Consolidado de todo el negocio (Food Cost, Mano de Obra y OPEX).'
                    : `Desglose de ingresos y costos asignados exclusivamente al área de ${selectedArea}.`}
                </p>
              </div>
              <span className="text-xs font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                {selectedArea === 'ALL' ? 'P&L Consolidado General' : `P&L ${selectedArea}`}
              </span>
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 text-xs font-extrabold uppercase border-b border-slate-200">
                  <th className="py-3 px-4 text-left">Concepto Financiero / Rubro</th>
                  <th className="py-3 px-4 text-right">Monto ($)</th>
                  <th className="py-3 px-4 text-right">% s/Ventas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {/* INGRESOS */}
                <tr className="font-extrabold text-slate-800 bg-slate-50/80">
                  <td className="py-3 px-4 font-black">VENTAS NETAS TOTALES</td>
                  <td className="py-3 px-4 text-right text-emerald-600 font-black">${formatCurrency(metrics.ventasNetas)}</td>
                  <td className="py-3 px-4 text-right font-black">100.0%</td>
                </tr>

                {/* 1. FOOD COST */}
                <tr className="font-extrabold text-amber-900 bg-amber-50/50">
                  <td className="py-2.5 px-4 font-black uppercase tracking-wider text-xs" colSpan={3}>
                    1. FOOD COST (Materia Prima & Desechables)
                  </td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Alimentos</td>
                  <td className="py-2 px-4 text-right text-amber-700 font-bold">${formatCurrency(metrics.foodCostAlimentos)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.foodCostAlimentos / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Bebidas</td>
                  <td className="py-2 px-4 text-right text-amber-700 font-bold">${formatCurrency(metrics.foodCostBebidas)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.foodCostBebidas / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Empaque y Desechables</td>
                  <td className="py-2 px-4 text-right text-amber-700 font-bold">${formatCurrency(metrics.foodCostEmpaque)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.foodCostEmpaque / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Mermas y Pérdidas de Inventario</td>
                  <td className="py-2 px-4 text-right text-rose-600 font-bold">${formatCurrency(metrics.costoMermas)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.costoMermas / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="font-black text-amber-950 bg-amber-100/60 text-xs">
                  <td className="py-2.5 px-4 pl-6">SUBTOTAL FOOD COST</td>
                  <td className="py-2.5 px-4 text-right font-black text-amber-900">${formatCurrency(metrics.totalFoodCost)}</td>
                  <td className="py-2.5 px-4 text-right font-black text-amber-900">{metrics.pctFoodCost.toFixed(1)}%</td>
                </tr>

                {/* 2. MANO DE OBRA */}
                <tr className="font-extrabold text-purple-900 bg-purple-50/50">
                  <td className="py-2.5 px-4 font-black uppercase tracking-wider text-xs" colSpan={3}>
                    2. MANO DE OBRA (Nómina & Cargas Sociales LFT)
                  </td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Sueldos y Salarios Pagados</td>
                  <td className="py-2 px-4 text-right text-purple-700 font-bold">${formatCurrency(metrics.baseSueldos)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.baseSueldos / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Cargas Sociales Patrón & IMSS</td>
                  <td className="py-2 px-4 text-right text-purple-700 font-bold">${formatCurrency(metrics.cargasSocialesIMSS)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.cargasSocialesIMSS / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Impuestos sobre Nómina (ISN 2-3%)</td>
                  <td className="py-2 px-4 text-right text-purple-700 font-bold">${formatCurrency(metrics.impuestoSobreNominaISN)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.impuestoSobreNominaISN / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="font-black text-purple-950 bg-purple-100/60 text-xs">
                  <td className="py-2.5 px-4 pl-6">SUBTOTAL MANO DE OBRA</td>
                  <td className="py-2.5 px-4 text-right font-black text-purple-900">${formatCurrency(metrics.totalManoDeObra)}</td>
                  <td className="py-2.5 px-4 text-right font-black text-purple-900">{metrics.pctManoDeObra.toFixed(1)}%</td>
                </tr>

                {/* 3. GASTOS OPERATIVOS */}
                <tr className="font-extrabold text-blue-900 bg-blue-50/50">
                  <td className="py-2.5 px-4 font-black uppercase tracking-wider text-xs" colSpan={3}>
                    3. GASTOS OPERATIVOS (OPEX & Servicios)
                  </td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Limpieza y Sanitización</td>
                  <td className="py-2 px-4 text-right text-blue-700 font-bold">${formatCurrency(metrics.opexLimpieza)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.opexLimpieza / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Equipo y Utensilios</td>
                  <td className="py-2 px-4 text-right text-blue-700 font-bold">${formatCurrency(metrics.opexEquipoCocina)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.opexEquipoCocina / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Mantenimiento y Operación</td>
                  <td className="py-2 px-4 text-right text-blue-700 font-bold">${formatCurrency(metrics.opexMantenimiento + metrics.opexVarios)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? (((metrics.opexMantenimiento + metrics.opexVarios) / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="text-slate-600 text-xs">
                  <td className="py-2 px-4 pl-8 font-semibold">(-) Servicios e Inmueble (Renta, Luz, Agua, Gas, Software, etc.)</td>
                  <td className="py-2 px-4 text-right text-blue-700 font-bold">${formatCurrency(metrics.gastosServiciosEInmueble)}</td>
                  <td className="py-2 px-4 text-right font-bold">{metrics.ventasNetas > 0 ? ((metrics.gastosServiciosEInmueble / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%</td>
                </tr>
                <tr className="font-black text-blue-950 bg-blue-100/60 text-xs">
                  <td className="py-2.5 px-4 pl-6">SUBTOTAL GASTOS OPERATIVOS</td>
                  <td className="py-2.5 px-4 text-right font-black text-blue-900">${formatCurrency(metrics.totalGastosOperativos)}</td>
                  <td className="py-2.5 px-4 text-right font-black text-blue-900">{metrics.pctGastosOperativos.toFixed(1)}%</td>
                </tr>

                {/* TOTAL EGRESOS Y GANANCIA NETA */}
                <tr className="font-black text-xs bg-slate-100 text-slate-900 border-t-2 border-slate-300">
                  <td className="py-3 px-4 font-black">TOTAL DE EGRESOS DEL PERÍODO</td>
                  <td className="py-3 px-4 text-right font-black text-rose-600">-${formatCurrency(metrics.totalEgresosEstructurado)}</td>
                  <td className="py-3 px-4 text-right font-black text-slate-800">
                    {metrics.ventasNetas > 0 ? ((metrics.totalEgresosEstructurado / metrics.ventasNetas) * 100).toFixed(1) : '0.0'}%
                  </td>
                </tr>

                <tr className="font-black text-base bg-slate-900 text-white">
                  <td className="py-4 px-4 font-black">(=) GANANCIA NETA DEL PERÍODO</td>
                  <td className={`py-4 px-4 text-right font-black text-lg ${metrics.gananciaNetaEstructurada >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    ${formatCurrency(metrics.gananciaNetaEstructurada)}
                  </td>
                  <td className="py-4 px-4 text-right font-bold text-slate-300">
                    {metrics.pctGananciaNeta.toFixed(1)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* REPORTE 2: VENTAS Y MÉTODOS DE PAGO */}
        {activeReportTab === 'ventas' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h4 className="font-black text-lg text-slate-800 flex items-center gap-2">
                  Reporte Desglosado de Ventas por Método de Pago
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${selectedArea !== 'ALL' ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-blue-100 text-blue-900 border border-blue-300'}`}>
                    {selectedArea !== 'ALL' ? `📍 Área: ${selectedArea}` : '🏢 Consolidado General (Todas las Áreas)'}
                  </span>
                </h4>
                <p className="text-xs text-slate-400">
                  {selectedArea === 'ALL' ? 'Balance entre cobros en Efectivo, Tarjetas bancarias y Transferencias.' : `Ventas y cobros generados exclusivamente en el área de ${selectedArea}.`}
                </p>
              </div>
              <span className="text-xs font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                {selectedArea === 'ALL' ? 'Ventas General' : `Ventas ${selectedArea}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl">
                <span className="text-xs font-bold text-emerald-800 uppercase block">Ventas en Efectivo</span>
                <span className="text-2xl font-black text-emerald-700 mt-1 block">${formatCurrency(metrics.pagoEfectivo)}</span>
              </div>

              <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-2xl">
                <span className="text-xs font-bold text-indigo-800 uppercase block">Ventas con Tarjeta</span>
                <span className="text-2xl font-black text-indigo-700 mt-1 block">${formatCurrency(metrics.pagoTarjeta)}</span>
              </div>

              <div className="bg-purple-50 border border-purple-200 p-4 rounded-2xl">
                <span className="text-xs font-bold text-purple-800 uppercase block">Transferencias / Otros</span>
                <span className="text-2xl font-black text-purple-700 mt-1 block">${formatCurrency(metrics.pagoTransferencia)}</span>
              </div>
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 text-xs font-extrabold uppercase border-b border-slate-200">
                  <th className="py-3 px-4 text-left">Folio Ticket</th>
                  <th className="py-3 px-4 text-left">Fecha</th>
                  <th className="py-3 px-4 text-left">Área</th>
                  <th className="py-3 px-4 text-left">Método Pago</th>
                  <th className="py-3 px-4 text-right">Monto Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVentasArea.length === 0 ? (
                  <tr><td colSpan="5" className="py-6 text-center text-slate-400 italic">No hay ventas registradas para este filtro de área.</td></tr>
                ) : filteredVentasArea.map(v => (
                  <tr key={v.id || v.ticketId} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-bold text-slate-800">{v.ticketId || v.id}</td>
                    <td className="py-2.5 px-4 text-slate-500">{formatDateES(v.fecha)}</td>
                    <td className="py-2.5 px-4 text-xs font-bold text-slate-600">{v.area || selectedArea}</td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                        {v.metodoPago || 'Efectivo'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-black text-slate-900">${formatCurrency(v.total || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* REPORTE 3: FOOD COST TEÓRICO VS REAL */}
        {activeReportTab === 'foodcost' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h4 className="font-black text-lg text-slate-800 flex items-center gap-2">
                  Reporte de Costeo e Ingeniería de Menú
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${selectedArea !== 'ALL' ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-blue-100 text-blue-900 border border-blue-300'}`}>
                    {selectedArea !== 'ALL' ? `📍 Área: ${selectedArea}` : '🏢 Consolidado General (Todas las Áreas)'}
                  </span>
                </h4>
                <p className="text-xs text-slate-400">
                  {selectedArea === 'ALL' ? 'Desglose de costo teórico de recetas vs compras y mermas del período.' : `Costo de ingredientes y mermas asignados a ${selectedArea}.`}
                </p>
              </div>
              <span className="text-xs font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                {selectedArea === 'ALL' ? 'Food Cost General' : `Food Cost ${selectedArea}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                <span className="text-xs font-bold text-slate-500 uppercase block">Food Cost Teórico Recetas</span>
                <span className="text-2xl font-black text-slate-800 mt-1 block">
                  {metrics.ventasNetas > 0 ? ((metrics.costoVentasTeorico / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                </span>
                <span className="text-[10px] text-slate-400">Calculado a partir de fichas técnicas</span>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl">
                <span className="text-xs font-bold text-amber-900 uppercase block">Food Cost Real Almacén</span>
                <span className="text-2xl font-black text-amber-800 mt-1 block">
                  {metrics.ventasNetas > 0 ? (((metrics.costoCompras + metrics.costoMermas) / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                </span>
                <span className="text-[10px] text-amber-800">Incluye compras y mermas operativas</span>
              </div>
            </div>
          </div>
        )}

        {/* REPORTE 4: EGRESOS POR CONCEPTO FINANCIERO Y DESTINO */}
        {activeReportTab === 'egresos' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h4 className="font-black text-lg text-slate-800 flex items-center gap-2">
                  Reporte de Egresos por Concepto Financiero y Destino
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${selectedArea !== 'ALL' ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-blue-100 text-blue-900 border border-blue-300'}`}>
                    {selectedArea !== 'ALL' ? `📍 Área: ${selectedArea}` : '🏢 Consolidado General (Todas las Áreas)'}
                  </span>
                </h4>
                <p className="text-xs text-slate-400">
                  {selectedArea === 'ALL' ? 'Desglose acumulado por rubro (Alimentos, Bebidas, Empaque, Limpieza, Nómina y Servicios).' : `Egresos y clasificación financiera atribuida a ${selectedArea}.`}
                </p>
              </div>
              <span className="text-xs font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                {selectedArea === 'ALL' ? 'Egresos General' : `Egresos ${selectedArea}`}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* CARD 1: FOOD COST */}
              <div className="bg-amber-50/70 border border-amber-200 p-5 rounded-3xl shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-black uppercase text-amber-900 tracking-wider">1. Food Cost (Materia Prima)</span>
                  <Utensils className="w-5 h-5 text-amber-600" />
                </div>
                <div className="text-3xl font-black text-amber-950 mb-1">${formatCurrency(metrics.totalFoodCost)}</div>
                <div className="text-xs font-bold text-amber-800 mb-4">{metrics.pctFoodCost.toFixed(1)}% de las ventas totales</div>

                <div className="space-y-2 text-xs border-t border-amber-200/60 pt-3">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Alimentos:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.foodCostAlimentos)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Bebidas:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.foodCostBebidas)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Empaque y Desechables:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.foodCostEmpaque)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-rose-700">
                    <span>Mermas y Pérdidas:</span>
                    <span className="font-bold text-rose-800">${formatCurrency(metrics.costoMermas)}</span>
                  </div>
                </div>
              </div>

              {/* CARD 2: MANO DE OBRA */}
              <div className="bg-purple-50/70 border border-purple-200 p-5 rounded-3xl shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-black uppercase text-purple-900 tracking-wider">2. Mano de Obra (Nómina)</span>
                  <Users className="w-5 h-5 text-purple-600" />
                </div>
                <div className="text-3xl font-black text-purple-950 mb-1">${formatCurrency(metrics.totalManoDeObra)}</div>
                <div className="text-xs font-bold text-purple-800 mb-4">{metrics.pctManoDeObra.toFixed(1)}% de las ventas totales</div>

                <div className="space-y-2 text-xs border-t border-purple-200/60 pt-3">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Sueldos y Salarios:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.baseSueldos)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Cargas Sociales IMSS:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.cargasSocialesIMSS)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Impuestos s/Nómina (ISN):</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.impuestoSobreNominaISN)}</span>
                  </div>
                </div>
              </div>

              {/* CARD 3: GASTOS OPERATIVOS */}
              <div className="bg-blue-50/70 border border-blue-200 p-5 rounded-3xl shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-xs font-black uppercase text-blue-900 tracking-wider">3. Gastos Operativos (OPEX)</span>
                  <Layers className="w-5 h-5 text-blue-600" />
                </div>
                <div className="text-3xl font-black text-blue-950 mb-1">${formatCurrency(metrics.totalGastosOperativos)}</div>
                <div className="text-xs font-bold text-blue-800 mb-4">{metrics.pctGastosOperativos.toFixed(1)}% de las ventas totales</div>

                <div className="space-y-2 text-xs border-t border-blue-200/60 pt-3">
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Limpieza y Sanitización:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.opexLimpieza)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Equipo y Utensilios:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.opexEquipoCocina)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Mantenimiento & Varios:</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.opexMantenimiento + metrics.opexVarios)}</span>
                  </div>
                  <div className="flex justify-between font-medium text-slate-700">
                    <span>Servicios (Renta, Luz, Gas, etc.):</span>
                    <span className="font-bold text-slate-900">${formatCurrency(metrics.gastosServiciosEInmueble)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* TABLA DETALLADA DE CONCEPTOS */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden mt-4">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 font-extrabold text-slate-400 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Concepto Financiero</th>
                    <th className="px-4 py-3">Categoría Macro</th>
                    <th className="px-4 py-3 text-right">Monto Total ($)</th>
                    <th className="px-4 py-3 text-right">% Participación s/Egresos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                  <tr>
                    <td className="px-4 py-2.5">Alimentos</td>
                    <td className="px-4 py-2.5 text-amber-800">Food Cost</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.foodCostAlimentos)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.foodCostAlimentos / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Bebidas</td>
                    <td className="px-4 py-2.5 text-amber-800">Food Cost</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.foodCostBebidas)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.foodCostBebidas / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Empaque y Desechables</td>
                    <td className="px-4 py-2.5 text-amber-800">Food Cost</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.foodCostEmpaque)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.foodCostEmpaque / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Mermas y Pérdidas</td>
                    <td className="px-4 py-2.5 text-amber-800">Food Cost</td>
                    <td className="px-4 py-2.5 text-right font-black text-rose-600">${formatCurrency(metrics.costoMermas)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.costoMermas / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Sueldos y Salarios (Nómina)</td>
                    <td className="px-4 py-2.5 text-purple-800">Mano de Obra</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.baseSueldos)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.baseSueldos / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Cargas Sociales Patrón e IMSS</td>
                    <td className="px-4 py-2.5 text-purple-800">Mano de Obra</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.cargasSocialesIMSS)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.cargasSocialesIMSS / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Impuesto sobre Nómina (ISN)</td>
                    <td className="px-4 py-2.5 text-purple-800">Mano de Obra</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.impuestoSobreNominaISN)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.impuestoSobreNominaISN / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Limpieza y Sanitización</td>
                    <td className="px-4 py-2.5 text-blue-800">Gastos Operativos</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.opexLimpieza)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.opexLimpieza / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Equipo y Utensilios</td>
                    <td className="px-4 py-2.5 text-blue-800">Gastos Operativos</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.opexEquipoCocina)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.opexEquipoCocina / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Administración y Papelería</td>
                    <td className="px-4 py-2.5 text-blue-800">Gastos Operativos</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.opexAdmin || 0)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? (((metrics.opexAdmin || 0) / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5">Servicios Facturados (Renta, Luz, Agua, Gas, etc.)</td>
                    <td className="px-4 py-2.5 text-blue-800">Gastos Operativos</td>
                    <td className="px-4 py-2.5 text-right font-black text-slate-900">${formatCurrency(metrics.gastosServiciosEInmueble)}</td>
                    <td className="px-4 py-2.5 text-right">{metrics.totalEgresosEstructurado > 0 ? ((metrics.gastosServiciosEInmueble / metrics.totalEgresosEstructurado) * 100).toFixed(1) : '0.0'}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPORTE: COMPARATIVO Y RENDIMIENTO POR ÁREA OPERATIVA */}
        {activeReportTab === 'areas' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h4 className="font-black text-lg text-slate-800">Reporte Comparativo por Área Operativa</h4>
                <p className="text-xs text-slate-400">Rendimiento, ingresos, egresos y utilidad independiente de Cocina, Barra, Piso y Administración.</p>
              </div>
              <span className="text-xs font-extrabold text-purple-600 bg-purple-50 px-3 py-1 rounded-full border border-purple-100">
                Desglose por Área
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {desglosePorAreas.map(item => (
                <div key={item.nombre} className="bg-slate-50 border border-slate-200 p-4 rounded-3xl space-y-3 hover:shadow-md transition-all">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-200/80">
                    <span className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                      📍 {item.nombre}
                    </span>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${item.utilidad >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                      {item.pctMargen.toFixed(1)}% Margen
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Ventas Netas</span>
                      <span className="font-black text-emerald-600 text-sm">${formatCurrency(item.ventas)}</span>
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Food Cost</span>
                      <span className="font-black text-amber-700 text-sm">${formatCurrency(item.foodCost)}</span>
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Mano de Obra</span>
                      <span className="font-black text-purple-700 text-sm">${formatCurrency(item.manoDeObra)}</span>
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Gastos Operativos</span>
                      <span className="font-black text-blue-700 text-sm">${formatCurrency(item.opex)}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 flex justify-between items-center">
                    <span className="text-xs font-extrabold text-slate-600">Ganancia del Área:</span>
                    <span className={`text-base font-black ${item.utilidad >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      ${formatCurrency(item.utilidad)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Tabla Comparativa de Áreas */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden mt-4">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-900 text-slate-300 font-extrabold uppercase border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Área Operativa</th>
                    <th className="px-4 py-3 text-right">Ventas ($)</th>
                    <th className="px-4 py-3 text-right">Food Cost ($)</th>
                    <th className="px-4 py-3 text-right">Mano de Obra ($)</th>
                    <th className="px-4 py-3 text-right">OPEX ($)</th>
                    <th className="px-4 py-3 text-right">Total Egresos ($)</th>
                    <th className="px-4 py-3 text-right">Ganancia Neta ($)</th>
                    <th className="px-4 py-3 text-right">% Margen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                  {desglosePorAreas.map(a => (
                    <tr key={a.nombre} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-extrabold text-slate-900">📍 {a.nombre}</td>
                      <td className="px-4 py-3 text-right text-emerald-600 font-black">${formatCurrency(a.ventas)}</td>
                      <td className="px-4 py-3 text-right text-amber-700">${formatCurrency(a.foodCost)}</td>
                      <td className="px-4 py-3 text-right text-purple-700">${formatCurrency(a.manoDeObra)}</td>
                      <td className="px-4 py-3 text-right text-blue-700">${formatCurrency(a.opex)}</td>
                      <td className="px-4 py-3 text-right text-rose-600 font-black">-${formatCurrency(a.totalEgresos)}</td>
                      <td className={`px-4 py-3 text-right font-black ${a.utilidad >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        ${formatCurrency(a.utilidad)}
                      </td>
                      <td className="px-4 py-3 text-right font-black">{a.pctMargen.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPORTE 5: NÓMINA LFT E IMPUESTOS */}
        {activeReportTab === 'nomina' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h4 className="font-black text-lg text-slate-800 flex items-center gap-2">
                  Reporte Consolidado de Nómina LFT e Impuestos
                  {selectedArea !== 'ALL' && (
                    <span className="bg-amber-100 text-amber-900 border border-amber-300 text-xs px-2.5 py-0.5 rounded-full font-bold">
                      📍 Área: {selectedArea}
                    </span>
                  )}
                </h4>
                <p className="text-xs text-slate-400">Sueldos netos, retenciones de ISR/IMSS y carga patronal LFT asignados a {selectedArea === 'ALL' ? 'todas las áreas' : `el área de ${selectedArea}`}.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <span className="text-xs font-bold text-slate-500 uppercase block">Sueldos Netos Entregados</span>
                <span className="text-2xl font-black text-slate-800 mt-1 block">${formatCurrency(metrics.sueldosNetos)}</span>
              </div>

              <div className="bg-rose-50 p-4 rounded-2xl border border-rose-200">
                <span className="text-xs font-bold text-rose-900 uppercase block">Retenciones (ISR + IMSS)</span>
                <span className="text-2xl font-black text-rose-700 mt-1 block">${formatCurrency(metrics.retencionesImpuestos)}</span>
              </div>

              <div className="bg-purple-50 p-4 rounded-2xl border border-purple-200">
                <span className="text-xs font-bold text-purple-900 uppercase block">Carga Patronal LFT (~26%)</span>
                <span className="text-2xl font-black text-purple-700 mt-1 block">${formatCurrency(metrics.cargaPatronal)}</span>
              </div>
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 text-xs font-extrabold uppercase border-b border-slate-200">
                  <th className="py-3 px-4 text-left">Colaborador</th>
                  <th className="py-3 px-4 text-left">Puesto</th>
                  <th className="py-3 px-4 text-left">Área</th>
                  <th className="py-3 px-4 text-right">Sueldo Neto</th>
                  <th className="py-3 px-4 text-right">Carga IMSS/ISN</th>
                  <th className="py-3 px-4 text-right">Costo Empresa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredNominasArea.length === 0 ? (
                  <tr><td colSpan="6" className="py-6 text-center text-slate-400 italic">No hay nóminas registradas para este filtro de área.</td></tr>
                ) : filteredNominasArea.map(n => {
                  const emp = (empleados || []).find(e => e.id === n.empleadoId || e.nombre === n.empleadoNombre)
                  const areaDisp = n.area || n.departamento || emp?.area || 'General'
                  const neto = parseFloat(n.totalNeto || n.salarioNeto) || 0
                  const imss = parseFloat(n.imssPatronal || n.costoPatronalTotal || 0)
                  const totalEmp = neto + imss
                  return (
                    <tr key={n.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-bold text-slate-800">{n.empleadoNombre || emp?.nombre || 'Empleado'}</td>
                      <td className="py-2.5 px-4 text-slate-500 text-xs">{n.puesto || emp?.rol || 'Personal'}</td>
                      <td className="py-2.5 px-4 text-xs font-bold text-purple-700">{areaDisp}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-800">${formatCurrency(neto)}</td>
                      <td className="py-2.5 px-4 text-right text-rose-600 font-bold">${formatCurrency(imss)}</td>
                      <td className="py-2.5 px-4 text-right font-black text-purple-900">${formatCurrency(totalEmp)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* REPORTE 6: MERMAS Y PÉRDIDAS */}
        {activeReportTab === 'mermas' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
              <div>
                <h4 className="font-black text-lg text-slate-800 flex items-center gap-2">
                  Reporte de Mermas y Pérdidas de Inventario
                  {selectedArea !== 'ALL' && (
                    <span className="bg-amber-100 text-amber-900 border border-amber-300 text-xs px-2.5 py-0.5 rounded-full font-bold">
                      📍 Área: {selectedArea}
                    </span>
                  )}
                </h4>
                <p className="text-xs text-slate-400">Detalle de desperdicios, mermas de preparación e insumos caducados en {selectedArea === 'ALL' ? 'todas las áreas' : `el área de ${selectedArea}`}.</p>
              </div>
            </div>

            <div className="bg-rose-50 border border-rose-200 p-4 rounded-2xl flex justify-between items-center">
              <div>
                <span className="text-xs font-bold text-rose-900 uppercase block">Costo Total de Mermas del Período</span>
                <span className="text-2xl font-black text-rose-700 mt-1 block">${formatCurrency(metrics.costoMermas)}</span>
              </div>
              <AlertTriangle className="w-8 h-8 text-rose-500" />
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 text-xs font-extrabold uppercase border-b border-slate-200">
                  <th className="py-3 px-4 text-left">Insumo / Producto</th>
                  <th className="py-3 px-4 text-left">Fecha</th>
                  <th className="py-3 px-4 text-left">Área</th>
                  <th className="py-3 px-4 text-left">Motivo / Tipo</th>
                  <th className="py-3 px-4 text-right">Costo Perdido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMermasArea.length === 0 ? (
                  <tr><td colSpan="5" className="py-6 text-center text-slate-400 italic">No hay mermas registradas para este filtro de área.</td></tr>
                ) : filteredMermasArea.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-bold text-slate-800">{m.insumoNombre || m.itemNombre || m.nombre || 'Insumo'}</td>
                    <td className="py-2.5 px-4 text-slate-500 text-xs">{formatDateES(m.fecha)}</td>
                    <td className="py-2.5 px-4 text-xs font-bold text-rose-700">{m.area || selectedArea}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{m.motivo || m.tipo || 'Merma Operativa'}</td>
                    <td className="py-2.5 px-4 text-right font-black text-rose-600">${formatCurrency(parseFloat(m.costoTotal || m.costo) || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* REPORTE 7: ALERTAS DE STOCK (MÍNIMOS Y SOBRE-STOCK) */}
        {activeReportTab === 'stock' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h4 className="font-black text-lg text-slate-800">Reporte de Alertas de Inventario (Mínimos y Sobre-Stock)</h4>
                <p className="text-xs text-slate-400">Identifica insumos críticos por reorden y productos con exceso de almacén.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!metrics.insumosCriticos || metrics.insumosCriticos.length === 0) {
                    if (showMessage) showMessage('ℹ️ Todos los insumos tienen un nivel de stock saludable.')
                    return
                  }
                  const items = metrics.insumosCriticos.map(item => {
                    const cant = parseFloat(item.stockActual || item.stock || 0)
                    const min = parseFloat(item.stockMinimo || 0)
                    const max = parseFloat(item.stockMaximo || 0)
                    const cantSugerida = max > cant ? (max - cant) : (min * 2 - cant)
                    const qtyFinal = Math.max(1, Math.ceil(cantSugerida))
                    const unitCost = item.costoPromedio || item.costo || 0
                    const pres = (presentaciones || []).find(p => p.insumoId === item.id)
                    return {
                      insumoId: item.id,
                      insumoNombre: item.nombre,
                      presentacionNombre: pres ? (pres.nombre || pres.nombrePresentacion) : item.nombre,
                      cantidad: qtyFinal,
                      unidad: item.unidad || 'u',
                      costoUnitario: unitCost,
                      costoTotal: Math.round((qtyFinal * unitCost) * 100) / 100,
                      proveedorHabitual: pres?.prov || 'Proveedor General'
                    }
                  })
                  const newReqData = {
                    fecha: new Date().toISOString().split('T')[0],
                    solicitante: 'Gerente General (Reporte)',
                    area: 'Cocina',
                    titulo: `Requisición Automática por Stock Bajo (${items.length} insumos)`,
                    grupo: 'Auto-Generada',
                    estado: 'Pendiente',
                    items,
                    costoEstimadoTotal: items.reduce((s, i) => s + (i.costoTotal || 0), 0),
                    notas: 'Generada automáticamente desde el Centro de Reportes Ejecutivos.'
                  }
                  const created = await addRequisicion(newReqData)
                  if (showMessage) showMessage(`⚡ ¡Requisición #${created.id} generada exitosamente con ${items.length} insumos de stock bajo!`)
                }}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2 shrink-0"
              >
                <Sparkles className="w-4 h-4 text-amber-200" /> Auto-Generar Requisición
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-rose-50 border border-rose-200 p-4 rounded-2xl">
                <span className="text-xs font-bold text-rose-900 uppercase block">Insumos en Stock Bajo (Reorden Crítico)</span>
                <span className="text-3xl font-black text-rose-700 mt-1 block">{metrics.insumosCriticosCount} Ítems</span>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl">
                <span className="text-xs font-bold text-amber-900 uppercase block">Insumos en Sobre-Stock (Exceso de Inventario)</span>
                <span className="text-3xl font-black text-amber-800 mt-1 block">{metrics.insumosSobreStockCount} Ítems</span>
              </div>
            </div>

            {/* Insumos Críticos Table */}
            <div className="space-y-3">
              <h5 className="font-black text-sm text-slate-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" /> Insumos en Stock Bajo (Sugeridos para Reorden)
              </h5>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 text-xs font-extrabold uppercase border-b border-slate-200">
                    <th className="py-3 px-4 text-left">Insumo</th>
                    <th className="py-3 px-4 text-left">Grupo</th>
                    <th className="py-3 px-4 text-right">Stock Actual</th>
                    <th className="py-3 px-4 text-right">Stock Mínimo</th>
                    <th className="py-3 px-4 text-right">Sugerido a Comprar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.insumosCriticos.length === 0 ? (
                    <tr><td colSpan="5" className="py-6 text-center text-slate-400 italic">No hay insumos por debajo del stock mínimo.</td></tr>
                  ) : metrics.insumosCriticos.map(item => {
                    const actual = parseFloat(item.stockActual || item.stock || 0)
                    const min = parseFloat(item.stockMinimo || 0)
                    const max = parseFloat(item.stockMaximo || 0)
                    const sug = max > actual ? (max - actual) : (min * 2 - actual)
                    return (
                      <tr key={item.id} className="hover:bg-rose-50/40">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{item.nombre}</td>
                        <td className="py-2.5 px-4 text-slate-500 text-xs">{item.grupo}</td>
                        <td className="py-2.5 px-4 text-right font-black text-rose-600">{actual} {item.unidad}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-slate-600">{min} {item.unidad}</td>
                        <td className="py-2.5 px-4 text-right font-black text-emerald-600">+{sug.toFixed(1)} {item.unidad}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Insumos Sobre-Stock Table */}
            <div className="space-y-3 pt-4">
              <h5 className="font-black text-sm text-slate-800 flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-amber-600" /> Insumos en Sobre-Stock (Exceso de Almacén)
              </h5>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 text-xs font-extrabold uppercase border-b border-slate-200">
                    <th className="py-3 px-4 text-left">Insumo</th>
                    <th className="py-3 px-4 text-left">Grupo</th>
                    <th className="py-3 px-4 text-right">Stock Actual</th>
                    <th className="py-3 px-4 text-right">Stock Máximo</th>
                    <th className="py-3 px-4 text-right">Excedente</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.insumosSobreStock.length === 0 ? (
                    <tr><td colSpan="5" className="py-6 text-center text-slate-400 italic">No hay insumos con exceso de stock.</td></tr>
                  ) : metrics.insumosSobreStock.map(item => {
                    const actual = parseFloat(item.stockActual || item.stock || 0)
                    const max = parseFloat(item.stockMaximo || 0)
                    const exc = actual - max
                    return (
                      <tr key={item.id} className="hover:bg-amber-50/40">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{item.nombre}</td>
                        <td className="py-2.5 px-4 text-slate-500 text-xs">{item.grupo}</td>
                        <td className="py-2.5 px-4 text-right font-black text-amber-600">{actual} {item.unidad}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-slate-600">{max} {item.unidad}</td>
                        <td className="py-2.5 px-4 text-right font-black text-amber-700">+{exc.toFixed(1)} {item.unidad}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── MODAL: CONFIGURACIÓN DE ENVÍOS AUTOMÁTICOS POR CORREO ── */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-2xl animate-in zoom-in-95 duration-150 border border-slate-100 space-y-0">
            {/* Header */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-5 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-500/20 border border-indigo-400/30 rounded-2xl">
                  <Mail className="w-6 h-6 text-indigo-300" />
                </div>
                <div>
                  <h3 className="font-black text-base">Envíos Automáticos de Reportes por Correo</h3>
                  <p className="text-xs text-slate-300">Programa el envío diario o mensual de ventas, nómina y mermas</p>
                </div>
              </div>
              <button onClick={() => setShowEmailModal(false)} className="text-white/70 hover:text-white text-xl font-bold">&times;</button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto db-scroll">
              {/* Status Banner */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-extrabold text-xs text-emerald-950 block">Servicio de Envíos Automáticos Cloud</span>
                    <span className="text-[11px] text-emerald-800">Se compila y envía el PDF consolidado según la frecuencia configurada.</span>
                  </div>
                </div>
                <span className="bg-emerald-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">
                  Activo
                </span>
              </div>

              {/* Cloud Mail Server Access Key Card */}
              <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-2 border border-slate-800">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" /> Llave de Envío Directo a Bandeja (Web3Forms API)
                  </span>
                  <span className="text-[10px] text-slate-400">Gratuito</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={emailAccessKey}
                    onChange={e => setEmailAccessKey(e.target.value)}
                    placeholder="Ej. 5c28e8f8-7b9a-4c2d-8e4a-9b1c2d3e4f5a"
                    className="w-full bg-slate-800 border border-slate-700 px-3 py-2 rounded-xl text-xs font-mono font-bold text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (setPerfilNegocio) {
                        setPerfilNegocio(prev => ({ ...prev, emailAccessKey }))
                      }
                      if (showMessage) showMessage('✅ Llave API de envío de correo guardada.')
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-3.5 py-2 rounded-xl cursor-pointer shrink-0 uppercase"
                  >
                    Guardar Llave
                  </button>
                </div>
                <p className="text-[10px] text-slate-400">
                  💡 Para recibir los reportes directamente en tu correo sin confirmaciones, obtén tu llave gratuita en <strong>web3forms.com</strong> ingresando tu e-mail.
                </p>
              </div>

              {/* Form Add New Recipient */}
              <form onSubmit={handleAddCorreo} className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-4">
                <h4 className="font-black text-xs uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-indigo-600" /> Agregar Nuevo Correo Receptor
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Correo Electrónico *</label>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={e => setNewEmail(e.target.value)}
                      placeholder="socio@restaurante.com"
                      className="w-full bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Nombre / Rol de Destinatario</label>
                    <input
                      type="text"
                      value={newNombre}
                      onChange={e => setNewNombre(e.target.value)}
                      placeholder="Ej. Socio Director / Contador"
                      className="w-full bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Frecuencia de Envío *</label>
                    <select
                      value={newFrecuencia}
                      onChange={e => setNewFrecuencia(e.target.value)}
                      className="w-full bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                    >
                      <option value="diario">📆 Diario (Al Cierre de Turno / 22:00 hrs)</option>
                      <option value="mensual">🗓️ Mensual (Primer día de cada Mes)</option>
                      <option value="ambos">✨ Ambos (Diario y Mensual)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Módulos a Incluir</label>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[
                        { key: 'ventas', label: 'Ventas' },
                        { key: 'stock', label: 'Alertas Stock (Mín/Máx)' },
                        { key: 'asistencia', label: 'Asistencia' },
                        { key: 'mermas', label: 'Mermas' },
                        { key: 'pnl', label: 'P&L Neta' },
                        { key: 'nomina', label: 'Nómina' }
                      ].map(mod => {
                        const active = newModulos.includes(mod.key)
                        return (
                          <button
                            type="button"
                            key={mod.key}
                            onClick={() => toggleModulo(mod.key)}
                            className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition-all ${
                              active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
                            }`}
                          >
                            {active ? '✓ ' : ''}{mod.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-md transition-all cursor-pointer"
                >
                  Guardar y Programar Correo
                </button>
              </form>

              {/* List of Configured Email Recipients */}
              <div className="space-y-3">
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-700">
                  Correos Receptores Configurados ({correosProgramados.length})
                </h4>

                {correosProgramados.length === 0 ? (
                  <p className="text-xs text-slate-400 italic text-center py-4">No hay correos programados. Agregue el primero arriba.</p>
                ) : (
                  <div className="space-y-2.5">
                    {correosProgramados.map(item => (
                      <div key={item.id} className="bg-white border border-slate-200 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm hover:border-indigo-200 transition-all">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-xs text-slate-900">{item.nombre}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-indigo-50 text-indigo-700 border border-indigo-100">
                              {item.frecuencia === 'diario' ? '📆 Diario' : item.frecuencia === 'mensual' ? '🗓️ Mensual' : '✨ Diario & Mensual'}
                            </span>
                          </div>
                          <span className="text-xs font-mono font-bold text-slate-600 block">{item.email}</span>
                          <div className="flex items-center gap-1 text-[10px] text-slate-400">
                            <span>Módulos:</span>
                            <span className="font-bold text-slate-600 uppercase">{(item.modulos || []).join(', ')}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                          <button
                            type="button"
                            onClick={() => handleSendTestEmail(item.email, item.nombre)}
                            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold rounded-xl flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
                          >
                            <Send className="w-3 h-3 text-emerald-400" /> Enviar Prueba
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCorreo(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Eliminar correo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowEmailModal(false)}
                className="px-5 py-2 bg-slate-900 text-white font-bold text-xs rounded-xl hover:bg-slate-800 transition-all cursor-pointer uppercase"
              >
                Listo / Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
