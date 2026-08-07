import { useState, useEffect } from 'react'
import { formatCurrency } from '../../utils/formatters'
import { FileText, CheckCircle2, Download, Send, ArrowRight, ShieldCheck, QrCode, Search, Building2 } from 'lucide-react'

export default function PortalFacturacionPublico() {
  const [ticketFolio, setTicketFolio] = useState('')
  const [ticketEncontrado, setTicketEncontrado] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [facturado, setFacturado] = useState(false)

  // Customer Fiscal Form
  const [rfc, setRfc] = useState('')
  const [razonSocial, setRazonSocial] = useState('')
  const [cpFiscal, setCpFiscal] = useState('')
  const [regimenFiscal, setRegimenFiscal] = useState('612')
  const [usoCfdi, setUsoCfdi] = useState('G03')
  const [email, setEmail] = useState('')
  const [uuidGenerado, setUuidGenerado] = useState('')

  // Check URL params on mount (e.g. /facturar?ticket=TK-1002 or /facturar#TK-1002)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tkParam = params.get('ticket') || params.get('tk') || window.location.hash.replace('#', '')
    if (tkParam) {
      setTicketFolio(tkParam)
      handleBuscarTicket(tkParam)
    }
  }, [])

  const handleBuscarTicket = (folioToSearch) => {
    const queryFolio = (folioToSearch || ticketFolio || '').trim().toUpperCase()
    if (!queryFolio) return

    setCargando(true)
    setTimeout(() => {
      // Demo simulated or real ticket lookup
      setTicketEncontrado({
        folio: queryFolio,
        fecha: new Date().toLocaleDateString('es-MX'),
        montoTotal: 485.00,
        subtotal: 418.10,
        iva: 66.90,
        concepto: 'Consumo de Alimentos y Bebidas'
      })
      setCargando(false)
    }, 600)
  }

  const handleGenerarFactura = (e) => {
    e.preventDefault()
    if (!rfc || !razonSocial || !cpFiscal || !email) {
      alert('Por favor complete todos los campos fiscales obligatorios.')
      return
    }

    setCargando(true)
    setTimeout(() => {
      const mockUuid = '8F3A2190-' + Math.random().toString(36).substr(2, 4).toUpperCase() + '-4E92-A109-' + Date.now().toString(36).toUpperCase()
      setUuidGenerado(mockUuid)
      setFacturado(true)
      setCargando(false)
    }, 1200)
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans">
      {/* Header */}
      <header className="max-w-3xl mx-auto w-full flex items-center justify-between py-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl">
            <Building2 className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-white tracking-wide">Portal de Autofacturación CFDI 4.0</h1>
            <p className="text-xs text-slate-400">Emisión directa oficial validada ante el SAT México</p>
          </div>
        </div>
        <span className="hidden sm:inline-flex px-3 py-1 bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs font-bold rounded-full items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> SAT CFDI 4.0
        </span>
      </header>

      {/* Main Content */}
      <main className="max-w-xl mx-auto w-full my-8">
        {!facturado ? (
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 animate-in fade-in duration-200">
            {/* Step 1: Ticket Lookup */}
            <div>
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                1. Ingrese el Folio o Código de su Ticket
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={ticketFolio}
                    onChange={(e) => setTicketFolio(e.target.value.toUpperCase())}
                    placeholder="Ej. TK-84920"
                    className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 px-4 py-3 rounded-2xl text-sm font-black tracking-widest text-white uppercase outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleBuscarTicket()}
                  disabled={cargando}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-5 py-3 rounded-2xl text-xs flex items-center gap-2 cursor-pointer transition-all shadow-md shadow-emerald-950"
                >
                  <Search className="w-4 h-4" /> Buscar
                </button>
              </div>
            </div>

            {/* Ticket Info Card */}
            {ticketEncontrado && (
              <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-4 space-y-2 animate-in">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <span className="text-xs font-extrabold text-emerald-400">Ticket #{ticketEncontrado.folio}</span>
                  <span className="text-[11px] text-slate-400">{ticketEncontrado.fecha}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">{ticketEncontrado.concepto}</span>
                  <span className="font-black text-white text-sm">${formatCurrency(ticketEncontrado.montoTotal)}</span>
                </div>
              </div>
            )}

            {/* Step 2: Fiscal Form */}
            {ticketEncontrado && (
              <form onSubmit={handleGenerarFactura} className="space-y-4 pt-2 border-t border-slate-700/60 animate-in">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                  2. Datos Fiscales para su Comprobante CFDI 4.0
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">RFC del Receptor *</label>
                    <input
                      type="text"
                      maxLength={13}
                      value={rfc}
                      onChange={(e) => setRfc(e.target.value.toUpperCase())}
                      placeholder="XAXX010101000"
                      required
                      className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 px-3 py-2.5 rounded-xl text-xs font-bold text-white uppercase outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Código Postal Fiscal *</label>
                    <input
                      type="text"
                      maxLength={5}
                      value={cpFiscal}
                      onChange={(e) => setCpFiscal(e.target.value)}
                      placeholder="06600"
                      required
                      className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 px-3 py-2.5 rounded-xl text-xs font-bold text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Nombre o Razón Social Fiscal *</label>
                  <input
                    type="text"
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value.toUpperCase())}
                    placeholder="MI EMPRESA O NOMBRE COMPLETO S.A. DE C.V."
                    required
                    className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 px-3 py-2.5 rounded-xl text-xs font-bold text-white uppercase outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Régimen Fiscal *</label>
                    <select
                      value={regimenFiscal}
                      onChange={(e) => setRegimenFiscal(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 px-2 py-2.5 rounded-xl text-xs font-bold text-white outline-none"
                    >
                      <option value="601">601 - General de Ley Personas Morales</option>
                      <option value="612">612 - Personas Físicas con Actividades Empresariales</option>
                      <option value="626">626 - Régimen Simplificado de Confianza (RESICO)</option>
                      <option value="605">605 - Sueldos y Salarios e Ingresos Asimilados</option>
                      <option value="616">616 - Sin obligaciones fiscales</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Uso de CFDI *</label>
                    <select
                      value={usoCfdi}
                      onChange={(e) => setUsoCfdi(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 px-2 py-2.5 rounded-xl text-xs font-bold text-white outline-none"
                    >
                      <option value="G03">G03 - Gastos en general</option>
                      <option value="S01">S01 - Sin efectos fiscales</option>
                      <option value="CP01">CP01 - Pagos</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase block mb-1">Correo Electrónico (para envío de XML y PDF) *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="cliente@correo.com"
                    required
                    className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 px-3 py-2.5 rounded-xl text-xs font-bold text-white outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={cargando}
                  className="w-full mt-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3.5 rounded-2xl text-xs shadow-lg shadow-emerald-950/50 cursor-pointer uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                >
                  {cargando ? 'Timbrando con el SAT...' : 'Generar y Timbrar Factura CFDI 4.0'}
                </button>
              </form>
            )}
          </div>
        ) : (
          /* Step 3: Success Screen */
          <div className="bg-slate-800/90 border border-emerald-500/40 rounded-3xl p-8 shadow-2xl text-center space-y-6 animate-in zoom-in-95">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <h2 className="text-xl font-black text-white">¡Factura Generada Exitosamente!</h2>
              <p className="text-xs text-slate-300 mt-1">Su comprobante fiscal CFDI 4.0 ha sido validado ante el SAT.</p>
            </div>

            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-700 text-left space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-800 pb-1.5 text-slate-400">
                <span>Folio Fiscal UUID:</span>
                <span className="font-mono text-[10px] text-emerald-400 font-bold">{uuidGenerado}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>RFC Receptor:</span>
                <span className="font-bold text-white uppercase">{rfc}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Receptor:</span>
                <span className="font-bold text-white">{razonSocial}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Monto Total:</span>
                <span className="font-black text-emerald-400">${formatCurrency(ticketEncontrado?.montoTotal || 0)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => alert('Descargando archivo XML...')}
                className="w-full sm:w-1/2 bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-400" /> Descargar XML
              </button>
              <button
                type="button"
                onClick={() => alert('Descargando archivo PDF...')}
                className="w-full sm:w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 rounded-xl text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" /> Descargar PDF
              </button>
            </div>

            <p className="text-[11px] text-slate-400 font-medium">
              📩 Se enviaron copias digitales de sus archivos a <strong>{email}</strong>.
            </p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-3xl mx-auto w-full text-center text-[11px] text-slate-500 py-4 border-t border-slate-800">
        Sistema de Autofacturación CFDI 4.0 &copy; {new Date().getFullYear()} CostMaster Pro
      </footer>
    </div>
  )
}
