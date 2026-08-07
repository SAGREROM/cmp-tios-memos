import { useState, useMemo } from 'react'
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

export default function ReportesEjecutivosSection() {
  const {
    ventasLog = [],
    compras = [],
    gastos = [],
    nominas = [],
    mermas = [],
    productos = [],
    insumos = [],
    presentaciones = [],
    addRequisicion,
    perfilNegocio,
    setPerfilNegocio,
    showMessage
  } = useApp()

  const [dateFilter, setDateFilter] = useState(null)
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

  // Filtered collections by date
  const filteredVentas = useMemo(() => filterByDate(ventasLog, 'fecha', dateFilter), [ventasLog, dateFilter])
  const filteredCompras = useMemo(() => filterByDate(compras, 'fecha', dateFilter), [compras, dateFilter])
  const filteredGastos = useMemo(() => filterByDate(gastos, 'fecha', dateFilter), [gastos, dateFilter])
  const filteredNominas = useMemo(() => filterByDate(nominas, 'fecha', dateFilter), [nominas, dateFilter])
  const filteredMermas = useMemo(() => filterByDate(mermas, 'fecha', dateFilter), [mermas, dateFilter])

  // Calculated Financial Metrics for Reports
  const metrics = useMemo(() => {
    const totalVentasBrutas = filteredVentas.reduce((s, v) => s + (parseFloat(v.total) || 0), 0)
    const totalDescuentos = filteredVentas.reduce((s, v) => s + (parseFloat(v.descuento) || 0), 0)
    const ventasNetas = totalVentasBrutas - totalDescuentos

    const costoCompras = filteredCompras.reduce((s, c) => s + (parseFloat(c.monto) || 0), 0)
    const costoMermas = filteredMermas.reduce((s, m) => s + (parseFloat(m.costoTotal || m.costo) || 0), 0)

    const gastosFijos = filteredGastos.filter(g => g.tipo === 'Fijo').reduce((s, g) => s + (parseFloat(g.monto) || 0), 0)
    const gastosVariables = filteredGastos.filter(g => g.tipo === 'Variable').reduce((s, g) => s + (parseFloat(g.monto) || 0), 0)
    const totalGastos = gastosFijos + gastosVariables

    const sueldosNetos = filteredNominas.reduce((s, n) => s + (parseFloat(n.totalNeto) || 0), 0)
    const retencionesImpuestos = filteredNominas.reduce((s, n) => s + (parseFloat(n.retencionIsr || 0) + parseFloat(n.retencionImss || 0)), 0)
    const cargaPatronal = filteredNominas.reduce((s, n) => s + (parseFloat(n.costoPatronalTotal) || 0), 0)
    const totalNominaBruta = filteredNominas.reduce((s, n) => s + (parseFloat(n.totalBruto) || 0), 0)
    const costoEmpresaNomina = totalNominaBruta + cargaPatronal

    const costoVentasTeorico = filteredVentas.reduce((s, v) => s + (parseFloat(v.costoCalculado || v.costo) || 0), 0)
    const utilidadBruta = ventasNetas - costoVentasTeorico
    const utilidadNeta = utilidadBruta - totalGastos - costoMermas - costoEmpresaNomina

    // Payment methods breakdown
    let pagoEfectivo = 0
    let pagoTarjeta = 0
    let pagoTransferencia = 0
    filteredVentas.forEach(v => {
      const monto = parseFloat(v.total) || 0
      if (v.metodoPago === 'tarjeta') pagoTarjeta += monto
      else if (v.metodoPago === 'transferencia') pagoTransferencia += monto
      else pagoEfectivo += monto
    })

    // Expenses by Operative Area
    const egresosPorArea = {}
    filteredGastos.forEach(g => {
      const area = g.area || 'General'
      egresosPorArea[area] = (egresosPorArea[area] || 0) + (parseFloat(g.monto) || 0)
    })

    // Stock alerts (Mínimos y Máximos)
    const insumosCriticos = (insumos || []).filter(i => {
      const stock = parseFloat(i.stockActual || i.stock || 0)
      const min = parseFloat(i.stockMinimo || 0)
      return min > 0 && stock <= min
    })

    const insumosSobreStock = (insumos || []).filter(i => {
      const stock = parseFloat(i.stockActual || i.stock || 0)
      const max = parseFloat(i.stockMaximo || 0)
      return max > 0 && stock > max
    })

    return {
      ventasBrutas: totalVentasBrutas,
      ventasNetas,
      costoCompras,
      costoMermas,
      gastosFijos,
      gastosVariables,
      totalGastos,
      sueldosNetos,
      retencionesImpuestos,
      cargaPatronal,
      costoEmpresaNomina,
      costoVentasTeorico,
      utilidadBruta,
      utilidadNeta,
      pagoEfectivo,
      pagoTarjeta,
      pagoTransferencia,
      egresosPorArea,
      insumosCriticos,
      insumosSobreStock,
      insumosCriticosCount: insumosCriticos.length,
      insumosSobreStockCount: insumosSobreStock.length
    }
  }, [filteredVentas, filteredCompras, filteredGastos, filteredNominas, filteredMermas])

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
          <Layers className="w-4 h-4" /> 4. Egresos por Área Operativa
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
                <h4 className="font-black text-lg text-slate-800">Estado de Resultados P&L Consolidado</h4>
                <p className="text-xs text-slate-400">Resumen integral de ingresos, costos directos, gastos operativos y ganancia neta.</p>
              </div>
              <span className="text-xs font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
                P&L Oficial
              </span>
            </div>

            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 text-xs font-extrabold uppercase border-b border-slate-200">
                  <th className="py-3 px-4 text-left">Concepto Financiero</th>
                  <th className="py-3 px-4 text-right">Monto ($)</th>
                  <th className="py-3 px-4 text-right">% s/Ventas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="font-bold text-slate-800">
                  <td className="py-3 px-4">Ventas Netas</td>
                  <td className="py-3 px-4 text-right text-emerald-600 font-black">${formatCurrency(metrics.ventasNetas)}</td>
                  <td className="py-3 px-4 text-right">100.0%</td>
                </tr>

                <tr className="text-slate-600">
                  <td className="py-3 px-4 pl-8">(-) Costo de Ventas Teórico (Ingredientes)</td>
                  <td className="py-3 px-4 text-right text-rose-600">-${formatCurrency(metrics.costoVentasTeorico)}</td>
                  <td className="py-3 px-4 text-right">
                    {metrics.ventasNetas > 0 ? ((metrics.costoVentasTeorico / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                  </td>
                </tr>

                <tr className="font-black bg-emerald-50/50 text-emerald-950">
                  <td className="py-3 px-4 font-black">(=) UTILIDAD BRUTA DE OPERACIÓN</td>
                  <td className="py-3 px-4 text-right text-emerald-700 font-black">${formatCurrency(metrics.utilidadBruta)}</td>
                  <td className="py-3 px-4 text-right">
                    {metrics.ventasNetas > 0 ? ((metrics.utilidadBruta / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                  </td>
                </tr>

                <tr className="text-slate-600">
                  <td className="py-3 px-4 pl-8">(-) Gastos Fijos (Renta, Servicios, Software)</td>
                  <td className="py-3 px-4 text-right text-rose-600">-${formatCurrency(metrics.gastosFijos)}</td>
                  <td className="py-3 px-4 text-right">
                    {metrics.ventasNetas > 0 ? ((metrics.gastosFijos / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                  </td>
                </tr>

                <tr className="text-slate-600">
                  <td className="py-3 px-4 pl-8">(-) Gastos Variables Operativos</td>
                  <td className="py-3 px-4 text-right text-rose-600">-${formatCurrency(metrics.gastosVariables)}</td>
                  <td className="py-3 px-4 text-right">
                    {metrics.ventasNetas > 0 ? ((metrics.gastosVariables / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                  </td>
                </tr>

                <tr className="text-slate-600">
                  <td className="py-3 px-4 pl-8">(-) Costo Total Nómina + Cargas Sociales LFT</td>
                  <td className="py-3 px-4 text-right text-purple-600">-${formatCurrency(metrics.costoEmpresaNomina)}</td>
                  <td className="py-3 px-4 text-right">
                    {metrics.ventasNetas > 0 ? ((metrics.costoEmpresaNomina / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                  </td>
                </tr>

                <tr className="text-slate-600">
                  <td className="py-3 px-4 pl-8">(-) Mermas y Pérdidas de Inventario</td>
                  <td className="py-3 px-4 text-right text-rose-600">-${formatCurrency(metrics.costoMermas)}</td>
                  <td className="py-3 px-4 text-right">
                    {metrics.ventasNetas > 0 ? ((metrics.costoMermas / metrics.ventasNetas) * 100).toFixed(1) : 0}%
                  </td>
                </tr>

                <tr className="font-black text-base bg-slate-900 text-white">
                  <td className="py-4 px-4 font-black">(=) GANANCIA NETA DEL PERÍODO</td>
                  <td className={`py-4 px-4 text-right font-black text-lg ${metrics.utilidadNeta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    ${formatCurrency(metrics.utilidadNeta)}
                  </td>
                  <td className="py-4 px-4 text-right font-bold text-slate-300">
                    {metrics.ventasNetas > 0 ? ((metrics.utilidadNeta / metrics.ventasNetas) * 100).toFixed(1) : 0}%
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
                <h4 className="font-black text-lg text-slate-800">Reporte Desglosado de Ventas por Método de Pago</h4>
                <p className="text-xs text-slate-400">Balance entre cobros en Efectivo, Tarjetas bancarias y Transferencias.</p>
              </div>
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
                  <th className="py-3 px-4 text-left">Método Pago</th>
                  <th className="py-3 px-4 text-right">Monto Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVentas.length === 0 ? (
                  <tr><td colSpan="4" className="py-6 text-center text-slate-400 italic">No hay ventas registradas en el período.</td></tr>
                ) : filteredVentas.map(v => (
                  <tr key={v.id || v.ticketId} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-bold text-slate-800">{v.ticketId || v.id}</td>
                    <td className="py-2.5 px-4 text-slate-500">{formatDateES(v.fecha)}</td>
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
            <div className="border-b border-slate-100 pb-3">
              <h4 className="font-black text-lg text-slate-800">Reporte de Costeo e Ingeniería de Menú</h4>
              <p className="text-xs text-slate-400">Desglose de costo teórico de recetas vs compras y mermas del período.</p>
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

        {/* REPORTE 4: EGRESOS POR ÁREA OPERATIVA */}
        {activeReportTab === 'egresos' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h4 className="font-black text-lg text-slate-800">Reporte de Egresos por Área Operativa</h4>
              <p className="text-xs text-slate-400">Distribución de gastos entre Cocina, Barra, Piso, Caja y Administración.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.entries(metrics.egresosPorArea).map(([area, monto]) => (
                <div key={area} className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl flex justify-between items-center">
                  <span className="font-bold text-slate-700 text-xs">{area}</span>
                  <span className="font-black text-indigo-700 text-sm">${formatCurrency(monto)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* REPORTE 5: NÓMINA LFT E IMPUESTOS */}
        {activeReportTab === 'nomina' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h4 className="font-black text-lg text-slate-800">Reporte Consolidado de Nómina LFT e Impuestos</h4>
              <p className="text-xs text-slate-400">Sueldos netos, retenciones de ISR/IMSS y carga patronal LFT.</p>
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
          </div>
        )}

        {/* REPORTE 6: MERMAS Y PÉRDIDAS */}
        {activeReportTab === 'mermas' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-3">
              <h4 className="font-black text-lg text-slate-800">Reporte de Mermas y Pérdidas de Inventario</h4>
              <p className="text-xs text-slate-400">Detalle de desperdicios, mermas de preparación e insumos caducados.</p>
            </div>

            <div className="bg-rose-50 border border-rose-200 p-4 rounded-2xl flex justify-between items-center">
              <div>
                <span className="text-xs font-bold text-rose-900 uppercase block">Costo Total de Mermas del Período</span>
                <span className="text-2xl font-black text-rose-700 mt-1 block">${formatCurrency(metrics.costoMermas)}</span>
              </div>
              <AlertTriangle className="w-8 h-8 text-rose-500" />
            </div>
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
