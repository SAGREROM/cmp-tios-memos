import { useState, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../context/AppContext'
import { formatCurrency } from '../../utils/formatters'
import { DollarSign, CreditCard, Calculator, Printer, CheckCircle2, AlertTriangle, ShieldCheck, X } from 'lucide-react'

export default function CorteCajaModal({ isOpen, onClose, comandas = [], ventasLog = [] }) {
  const { usuarioLogueado, perfilNegocio, addCorteCaja, showMessage } = useApp()

  // Denominations for physical cash count
  const [b500, setB500] = useState(0)
  const [b200, setB200] = useState(0)
  const [b100, setB100] = useState(0)
  const [b50, setB50] = useState(0)
  const [b20, setB20] = useState(0)
  const [monedas, setMonedas] = useState(0)

  // Operating parameters
  const [fondoInicial, setFondoInicial] = useState(1000)
  const [tarjetasDeclaradas, setTarjetasDeclaradas] = useState('')
  const [transferenciasDeclaradas, setTransferenciasDeclaradas] = useState('')
  const [notasCierre, setNotasCierre] = useState('')

  // Expected figures from system comandas / sales log
  const systemMetrics = useMemo(() => {
    // Filter closed sales for today or active shift
    const closedComandas = (comandas || []).filter(c => c.estado === 'cerrada' || c.estado === 'pagada' || c.estado === 'entregado' || c.estado === 'archivada')
    const itemsToEvaluate = closedComandas.length > 0 ? closedComandas : (ventasLog || [])

    let totalEfectivo = 0
    let totalTarjeta = 0
    let totalTransferencia = 0
    let totalPropinasEfectivo = 0
    let totalPropinasTarjeta = 0
    let totalVentas = 0

    itemsToEvaluate.forEach(c => {
      const monto = parseFloat(c.total || c.monto) || 0
      const propina = parseFloat(c.propina) || 0
      totalVentas += monto

      const metodo = (c.metodoPago || c.tipoPago || 'efectivo').toLowerCase()
      if (metodo.includes('tarjeta')) {
        totalTarjeta += monto
        totalPropinasTarjeta += propina
      } else if (metodo.includes('transferencia')) {
        totalTransferencia += monto
      } else {
        totalEfectivo += monto
        totalPropinasEfectivo += propina
      }
    })

    return {
      count: itemsToEvaluate.length,
      totalVentas,
      totalEfectivo,
      totalTarjeta,
      totalTransferencia,
      totalPropinasEfectivo,
      totalPropinasTarjeta
    }
  }, [comandas])

  // Calculated physical cash count
  const totalEfectivoContado = useMemo(() => {
    return (
      (parseInt(b500) || 0) * 500 +
      (parseInt(b200) || 0) * 200 +
      (parseInt(b100) || 0) * 100 +
      (parseInt(b50) || 0) * 50 +
      (parseInt(b20) || 0) * 20 +
      (parseFloat(monedas) || 0)
    )
  }, [b500, b200, b100, b50, b20, monedas])

  // Calculations for variance (Faltante / Sobrante)
  const efectivoEsperadoEnCaja = (parseFloat(fondoInicial) || 0) + systemMetrics.totalEfectivo
  const diferenciaEfectivo = totalEfectivoContado - efectivoEsperadoEnCaja

  const totalTarjetasNumber = parseFloat(tarjetasDeclaradas) || systemMetrics.totalTarjeta
  const diferenciaTarjeta = totalTarjetasNumber - systemMetrics.totalTarjeta

  if (!isOpen) return null

  const handleImprimirZReport = (corteData) => {
    const negocio = perfilNegocio?.nombre || 'Restaurante / Cafetería'
    const fechaStr = new Date().toLocaleString('es-MX')

    const printWindow = window.open('', '_blank', 'width=400,height=600')
    if (!printWindow) return

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Z-Report - Cierre de Caja</title>
          <style>
            body { font-family: monospace; font-size: 12px; margin: 10px; width: 280px; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .bold { font-weight: bold; }
            .border-b { border-bottom: 1px dashed #000; margin: 8px 0; }
            .flex-between { display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          <div class="text-center bold" style="font-size: 14px;">${negocio.toUpperCase()}</div>
          <div class="text-center bold">CORTE Y ARQUEO Z-REPORT</div>
          <div class="text-center" style="font-size: 10px;">${fechaStr}</div>
          <div class="border-b"></div>

          <div class="flex-between"><span>Cajero:</span><span class="bold">${usuarioLogueado?.nombre || 'Cajero'}</span></div>
          <div class="flex-between"><span>Comandas:</span><span class="bold">${systemMetrics.count}</span></div>
          
          <div class="border-b"></div>
          <div class="bold text-center">RESUMEN DE VENTAS</div>
          <div class="flex-between"><span>Efectivo:</span><span>$${formatCurrency(systemMetrics.totalEfectivo)}</span></div>
          <div class="flex-between"><span>Tarjeta:</span><span>$${formatCurrency(systemMetrics.totalTarjeta)}</span></div>
          <div class="flex-between"><span>Transferencia:</span><span>$${formatCurrency(systemMetrics.totalTransferencia)}</span></div>
          <div class="flex-between bold"><span>TOTAL VENTAS:</span><span>$${formatCurrency(systemMetrics.totalVentas)}</span></div>

          <div class="border-b"></div>
          <div class="bold text-center">ARQUEO FÍSICO DE CAJA</div>
          <div class="flex-between"><span>Fondo Inicial:</span><span>$${formatCurrency(fondoInicial)}</span></div>
          <div class="flex-between"><span>Efectivo Esperado:</span><span>$${formatCurrency(efectivoEsperadoEnCaja)}</span></div>
          <div class="flex-between bold"><span>Efectivo Contado:</span><span>$${formatCurrency(totalEfectivoContado)}</span></div>
          <div class="flex-between bold">
            <span>Diferencia:</span>
            <span>${diferenciaEfectivo >= 0 ? '+' : ''}$${formatCurrency(diferenciaEfectivo)}</span>
          </div>

          <div class="border-b"></div>
          <div class="flex-between"><span>Propinas Efectivo:</span><span>$${formatCurrency(systemMetrics.totalPropinasEfectivo)}</span></div>
          <div class="flex-between"><span>Propinas Tarjeta:</span><span>$${formatCurrency(systemMetrics.totalPropinasTarjeta)}</span></div>

          <div class="border-b" style="margin-top: 40px;"></div>
          <div class="text-center" style="font-size: 10px;">Firma del Cajero</div>

          <div class="border-b" style="margin-top: 40px;"></div>
          <div class="text-center" style="font-size: 10px;">Firma del Supervisor</div>
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
      printWindow.close()
    }, 300)
  }

  const handleFinalizarCorte = async () => {
    const corteData = {
      fecha: new Date().toISOString().split('T')[0],
      hora: new Date().toLocaleTimeString('es-MX'),
      usuario: usuarioLogueado?.nombre || 'Cajero',
      usuarioId: usuarioLogueado?.id || 'sys',
      fondoInicial: parseFloat(fondoInicial) || 0,
      
      // System metrics
      ventasCount: systemMetrics.count,
      ventasTotal: systemMetrics.totalVentas,
      ventasEfectivo: systemMetrics.totalEfectivo,
      ventasTarjeta: systemMetrics.totalTarjeta,
      ventasTransferencia: systemMetrics.totalTransferencia,
      propinasEfectivo: systemMetrics.totalPropinasEfectivo,
      propinasTarjeta: systemMetrics.totalPropinasTarjeta,

      // Physical audit breakdown
      billetes500: parseInt(b500) || 0,
      billetes200: parseInt(b200) || 0,
      billetes100: parseInt(b100) || 0,
      billetes50: parseInt(b50) || 0,
      billetes20: parseInt(b20) || 0,
      monedasTotal: parseFloat(monedas) || 0,
      
      efectivoContado: totalEfectivoContado,
      efectivoEsperado: efectivoEsperadoEnCaja,
      diferenciaEfectivo,
      tarjetasDeclaradas: totalTarjetasNumber,
      diferenciaTarjeta,
      notas: notasCierre,
      estado: 'cerrado'
    }

    await addCorteCaja(corteData)
    handleImprimirZReport(corteData)
    onClose()
  }

  return createPortal(
    <div className="fixed inset-0 w-screen h-screen bg-slate-950/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-2xl animate-in zoom-in-95 duration-150 border border-slate-100">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-5 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 border border-indigo-400/30 rounded-2xl">
              <Calculator className="w-6 h-6 text-indigo-300" />
            </div>
            <div>
              <h3 className="font-black text-base tracking-wide">Corte y Arqueo de Caja Z-Report</h3>
              <p className="text-xs text-indigo-200">Cierre oficial de turno, conteo físico y balance de efectivo</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white transition-colors cursor-pointer text-xl font-bold p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Comandas Cobradas</span>
              <span className="text-xl font-black text-slate-800">{systemMetrics.count}</span>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl">
              <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">Total Ventas Sistema</span>
              <span className="text-xl font-black text-emerald-700">${formatCurrency(systemMetrics.totalVentas)}</span>
            </div>
            <div className="bg-indigo-50 border border-indigo-200 p-3.5 rounded-2xl">
              <span className="text-[10px] font-extrabold text-indigo-700 uppercase tracking-wider block">Fondo + Efectivo Sistema</span>
              <span className="text-xl font-black text-indigo-700">${formatCurrency(efectivoEsperadoEnCaja)}</span>
            </div>
          </div>

          {/* Form Breakdown */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-xs font-black uppercase text-slate-700 tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" /> 1. Conteo Físico de Billetes y Monedas
              </h4>
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-slate-500">Fondo Inicial de Caja:</label>
                <input
                  type="number"
                  value={fondoInicial}
                  onChange={(e) => setFondoInicial(e.target.value)}
                  className="w-24 px-2 py-1 bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-right"
                />
              </div>
            </div>

            {/* Denomination Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-600">$500 MXN</span>
                <input
                  type="number"
                  min="0"
                  value={b500 || ''}
                  onChange={(e) => setB500(e.target.value)}
                  placeholder="0"
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-black text-center"
                />
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-600">$200 MXN</span>
                <input
                  type="number"
                  min="0"
                  value={b200 || ''}
                  onChange={(e) => setB200(e.target.value)}
                  placeholder="0"
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-black text-center"
                />
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-600">$100 MXN</span>
                <input
                  type="number"
                  min="0"
                  value={b100 || ''}
                  onChange={(e) => setB100(e.target.value)}
                  placeholder="0"
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-black text-center"
                />
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-600">$50 MXN</span>
                <input
                  type="number"
                  min="0"
                  value={b50 || ''}
                  onChange={(e) => setB50(e.target.value)}
                  placeholder="0"
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-black text-center"
                />
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-600">$20 MXN</span>
                <input
                  type="number"
                  min="0"
                  value={b20 || ''}
                  onChange={(e) => setB20(e.target.value)}
                  placeholder="0"
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-black text-center"
                />
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-600">Monedas ($)</span>
                <input
                  type="number"
                  min="0"
                  value={monedas || ''}
                  onChange={(e) => setMonedas(e.target.value)}
                  placeholder="0.00"
                  className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-black text-center"
                />
              </div>
            </div>

            {/* Total Efectivo & Variance Banner */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-center gap-3">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-extrabold tracking-wider block">Efectivo Total Contado</span>
                <span className="text-2xl font-black text-emerald-400">${formatCurrency(totalEfectivoContado)}</span>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase font-extrabold tracking-wider block">Diferencia (vs Esperado ${formatCurrency(efectivoEsperadoEnCaja)})</span>
                <span className={`text-xl font-black ${
                  Math.abs(diferenciaEfectivo) < 1 
                    ? 'text-emerald-400' 
                    : diferenciaEfectivo > 0 
                      ? 'text-blue-400' 
                      : 'text-rose-400'
                }`}>
                  {diferenciaEfectivo >= 0 ? '+' : ''}${formatCurrency(diferenciaEfectivo)}
                  {Math.abs(diferenciaEfectivo) < 1 && <span className="text-xs font-bold ml-1 text-emerald-300">(Caja Cuadrada)</span>}
                  {diferenciaEfectivo < 0 && <span className="text-xs font-bold ml-1 text-rose-300">(Faltante)</span>}
                  {diferenciaEfectivo > 0 && <span className="text-xs font-bold ml-1 text-blue-300">(Sobrante)</span>}
                </span>
              </div>
            </div>

            {/* Section 2: Vouchers / Tarjetas */}
            <div className="pt-2">
              <h4 className="text-xs font-black uppercase text-slate-700 tracking-wider flex items-center gap-1.5 mb-2">
                <CreditCard className="w-4 h-4 text-indigo-600" /> 2. Balance de Tarjetas y Terminales TPV
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <span className="font-extrabold text-slate-700 block">Ventas Tarjeta en Sistema</span>
                    <span className="text-[10px] text-slate-400">Total cobrado por TPV</span>
                  </div>
                  <span className="font-black text-indigo-700 text-sm">${formatCurrency(systemMetrics.totalTarjeta)}</span>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <span className="font-extrabold text-slate-700 block">Vouchers Declarados</span>
                    <span className="text-[10px] text-slate-400">Total impreso en bauchers</span>
                  </div>
                  <input
                    type="number"
                    value={tarjetasDeclaradas}
                    onChange={(e) => setTarjetasDeclaradas(e.target.value)}
                    placeholder={systemMetrics.totalTarjeta.toString()}
                    className="w-28 px-2 py-1 bg-white border border-slate-300 rounded-lg text-xs font-bold text-right"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Observaciones */}
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Notas u Observaciones del Cierre de Caja:</label>
              <textarea
                value={notasCierre}
                onChange={(e) => setNotasCierre(e.target.value)}
                placeholder="Ejemplo: Se retiraron $500 para pago de insumos urgentes, caja cuadrada..."
                rows={2}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleFinalizarCorte}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-all shadow-md shadow-indigo-100 flex items-center gap-2 cursor-pointer uppercase tracking-wider"
          >
            <Printer className="w-4 h-4" /> Registrar e Imprimir Z-Report
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
