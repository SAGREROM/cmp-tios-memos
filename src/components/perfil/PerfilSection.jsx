import { useState, useEffect, useRef, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatInputNumber } from '../../utils/formatters'
import { printSalesPresentationPDF } from '../../utils/printUtils'
import {
  calculateBankFee,
  TIPOS_TARJETA_DEFAULT,
  getTerminalPredeterminada
} from '../../utils/bankCommissionUtils'
import {
  Pencil, Camera, Download, Upload, AlertTriangle, CreditCard,
  Star, Plus, Trash2, CheckCircle2, Calculator, X, Settings2, Copy, Landmark, Crop, Palette, Type, RotateCcw
} from 'lucide-react'
import ImageCropModal from '../common/ImageCropModal'
import { DEFAULT_THEME, THEME_PRESETS, FONT_OPTIONS, applySystemTheme } from '../../utils/theme'

export default function PerfilSection() {
  const {
    perfilNegocio,
    setPerfilNegocio,
    exportarDatos,
    importarDatos,
    showMessage
  } = useApp()

  const [viewOnly, setViewOnly] = useState(true)

  // Basic Info States
  const [nombre, setNombre] = useState('')
  const [razon, setRazon] = useState('')
  const [rfc, setRfc] = useState('')
  const [dir, setDir] = useState('')
  const [tel, setTel] = useState('')
  const [email, setEmail] = useState('')
  const [logo, setLogo] = useState('')
  const [banco, setBanco] = useState('')
  const [cuentaBancaria, setCuentaBancaria] = useState('')
  const [clabe, setClabe] = useState('')
  const [titularCuenta, setTitularCuenta] = useState('')
  const [datosBancarios, setDatosBancarios] = useState('')
  const [comisionBancaria, setComisionBancaria] = useState('0')

  // SAT Fiscal Configuration States
  const [regimenFiscal, setRegimenFiscal] = useState('601')
  const [cpFiscal, setCpFiscal] = useState('')
  const [pacProveedor, setPacProveedor] = useState('Facturama / SW SmarterWeb')
  const [autofacturacionActiva, setAutofacturacionActiva] = useState(true)
  const [timbresContratados, setTimbresContratados] = useState('500')
  const [timbresUsados, setTimbresUsados] = useState('15')

  // SaaS Subscription & CFDI Reseller States
  const [planSuscripcion, setPlanSuscripcion] = useState('Plan Pro Restaurantero')
  const [estadoSuscripcion, setEstadoSuscripcion] = useState('Activa')
  const [fechaVencimiento, setFechaVencimiento] = useState('2026-12-31')
  const [showPaquetesModal, setShowPaquetesModal] = useState(false)
  const [showMasterModal, setShowMasterModal] = useState(false)
  const [timbresAAsignar, setTimbresAAsignar] = useState(500)

  // Bank Commissions Terminal States
  const [terminales, setTerminales] = useState([])
  const [terminalPredeterminadaId, setTerminalPredeterminadaId] = useState('')

  // Terminal Modal State
  const [showTerminalModal, setShowTerminalModal] = useState(false)
  const [editingTerminalId, setEditingTerminalId] = useState(null)
  const [termNombre, setTermNombre] = useState('')
  const [termAplicaIva, setTermAplicaIva] = useState(true)
  const [termVariaPorTarjeta, setTermVariaPorTarjeta] = useState(false)
  const [termAplicaVolumen, setTermAplicaVolumen] = useState(false)
  const [termReglas, setTermReglas] = useState([
    { id: 'reg_gen', tipoTarjeta: 'general', porcentaje: '2.15', cuotaFija: '0' }
  ])
  const [termEscalasVolumen, setTermEscalasVolumen] = useState([
    {
      id: 'esc_1',
      montoDesde: '0',
      montoHasta: '50000',
      reglas: [
        { tipoTarjeta: 'general', porcentaje: '2.50', cuotaFija: '3.00' }
      ]
    },
    {
      id: 'esc_2',
      montoDesde: '50001',
      montoHasta: '150000',
      reglas: [
        { tipoTarjeta: 'general', porcentaje: '2.10', cuotaFija: '2.50' }
      ]
    },
    {
      id: 'esc_3',
      montoDesde: '150001',
      montoHasta: '0',
      reglas: [
        { tipoTarjeta: 'general', porcentaje: '1.80', cuotaFija: '2.00' }
      ]
    }
  ])

  // Live Simulator States
  const [simMonto, setSimMonto] = useState('1000')
  const [simTerminalId, setSimTerminalId] = useState('')
  const [simTipoTarjeta, setSimTipoTarjeta] = useState('general')
  const [simVolumenMensual, setSimVolumenMensual] = useState('60000')
  const [cropImageSrc, setCropImageSrc] = useState('')
  const [temaSistema, setTemaSistema] = useState(DEFAULT_THEME)
  const [customPresets, setCustomPresets] = useState([])
  const [newPresetName, setNewPresetName] = useState('')

  const fileInputRef = useRef(null)
  const importInputRef = useRef(null)

  useEffect(() => {
    setNombre(perfilNegocio.nombreComercial || '')
    setRazon(perfilNegocio.razonSocial || '')
    setRfc(perfilNegocio.rfc || '')
    setDir(perfilNegocio.direccion || '')
    setTel(perfilNegocio.tel || '')
    setEmail(perfilNegocio.email || '')
    setLogo(perfilNegocio.logo || '')
    setBanco(perfilNegocio.banco || '')
    setCuentaBancaria(perfilNegocio.cuentaBancaria || '')
    setClabe(perfilNegocio.clabe || '')
    setTitularCuenta(perfilNegocio.titularCuenta || '')
    setDatosBancarios(perfilNegocio.datosBancarios || '')
    setComisionBancaria((perfilNegocio.comisionBancaria || 0).toString())
    setTemaSistema({ ...DEFAULT_THEME, ...(perfilNegocio.temaSistema || {}) })
    setCustomPresets(Array.isArray(perfilNegocio.temasPersonalizados) ? perfilNegocio.temasPersonalizados : [])

    const cfg = perfilNegocio.configComisionesBancarias || perfilNegocio.configComisiones || {}
    const initialTerminales = cfg.terminales || []
    setTerminales(initialTerminales)
    setTerminalPredeterminadaId(cfg.terminalPredeterminadaId || (initialTerminales[0]?.id || ''))
    if (initialTerminales.length > 0 && !simTerminalId) {
      setSimTerminalId(cfg.terminalPredeterminadaId || initialTerminales[0].id)
    }
  }, [perfilNegocio, viewOnly])

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    applySystemTheme(perfilNegocio.temaSistema)
    setViewOnly(true)
  }

  function updateTema(patch) {
    if (viewOnly) return
    setTemaSistema(prev => {
      const next = { ...prev, ...patch }
      applySystemTheme(next)
      return next
    })
  }

  function handleSaveCustomPreset() {
    if (viewOnly) return
    const cleanName = newPresetName.trim()
    if (!cleanName) {
      showMessage('Escribe un nombre para tu combinación personalizada.', 'error')
      return
    }
    const preset = {
      id: 'custom_' + Date.now(),
      name: cleanName,
      theme: { ...temaSistema },
    }
    setCustomPresets(prev => [...prev, preset])
    setNewPresetName('')
    showMessage(`Combinación "${cleanName}" agregada. Haz clic en "APLICAR CAMBIOS" para guardarla.`, 'success')
  }

  function handleDeleteCustomPreset(id) {
    if (viewOnly) return
    setCustomPresets(prev => prev.filter(p => p.id !== id))
  }

  function handleLogoUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result
      if (typeof rawDataUrl === 'string') {
        setCropImageSrc(rawDataUrl)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  function handleRemoveLogo() {
    setLogo('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function updateRulePorcentaje(index, val) {
    setTermReglas(prev => {
      const copy = [...prev]
      if (!copy[index]) {
        copy[index] = { id: 'r_' + index, tipoTarjeta: 'general', porcentaje: val, cuotaFija: '0' }
      } else {
        copy[index] = { ...copy[index], porcentaje: val }
      }
      return copy
    })
  }

  function updateRuleCuotaFija(index, val) {
    setTermReglas(prev => {
      const copy = [...prev]
      if (!copy[index]) {
        copy[index] = { id: 'r_' + index, tipoTarjeta: 'general', porcentaje: '0', cuotaFija: val }
      } else {
        copy[index] = { ...copy[index], cuotaFija: val }
      }
      return copy
    })
  }

  // Modal Handlers for Terminales
  function handleOpenNewTerminal() {
    setEditingTerminalId(null)
    setTermNombre('')
    setTermAplicaIva(true)
    setTermVariaPorTarjeta(false)
    setTermAplicaVolumen(false)
    setTermReglas([
      { id: 'r1', tipoTarjeta: 'general', porcentaje: '2.15', cuotaFija: '0' }
    ])
    setTermEscalasVolumen([
      { id: 'e1', montoDesde: '0', montoHasta: '50000', reglas: [{ tipoTarjeta: 'general', porcentaje: '2.50', cuotaFija: '3.00' }] },
      { id: 'e2', montoDesde: '50001', montoHasta: '150000', reglas: [{ tipoTarjeta: 'general', porcentaje: '2.10', cuotaFija: '2.50' }] },
      { id: 'e3', montoDesde: '150001', montoHasta: '0', reglas: [{ tipoTarjeta: 'general', porcentaje: '1.80', cuotaFija: '2.00' }] }
    ])
    setShowTerminalModal(true)
  }

  function handleEditTerminal(t) {
    setEditingTerminalId(t.id)
    setTermNombre(t.nombre || '')
    setTermAplicaIva(t.aplicaIva !== undefined ? t.aplicaIva : true)
    const hasMultipleCards = !!t.variaPorTarjeta || (t.reglas && t.reglas.length > 1 && t.reglas.some(r => r.tipoTarjeta !== 'general'))
    setTermVariaPorTarjeta(hasMultipleCards)
    setTermAplicaVolumen(!!t.aplicaVolumen)
    setTermReglas(t.reglas || [
      { id: 'r1', tipoTarjeta: 'general', porcentaje: (t.porcentajeDefault || 0).toString(), cuotaFija: (t.cuotaFijaDefault || 0).toString() }
    ])
    setTermEscalasVolumen(t.escalasVolumen || [])
    setShowTerminalModal(true)
  }

  function handleSaveTerminal(e) {
    e.preventDefault()
    if (!termNombre.trim()) {
      showMessage('Ingrese el nombre de la terminal bancaria.')
      return
    }

    const termId = editingTerminalId || 'term_' + Date.now()
    const isFirst = terminales.length === 0

    let finalReglas = termReglas
    if (!termVariaPorTarjeta) {
      const genRule = termReglas.find(r => r.tipoTarjeta === 'general') || termReglas[0] || { porcentaje: '2.15', cuotaFija: '0' }
      finalReglas = [{ id: 'reg_gen', tipoTarjeta: 'general', porcentaje: genRule.porcentaje, cuotaFija: genRule.cuotaFija }]
    }

    const newTerm = {
      id: termId,
      nombre: termNombre.trim(),
      aplicaIva: termAplicaIva,
      variaPorTarjeta: termVariaPorTarjeta,
      aplicaVolumen: termAplicaVolumen,
      reglas: finalReglas,
      escalasVolumen: termAplicaVolumen ? termEscalasVolumen : []
    }

    let updatedList = []
    if (editingTerminalId) {
      updatedList = terminales.map(t => t.id === editingTerminalId ? newTerm : t)
    } else {
      updatedList = [...terminales, newTerm]
    }

    setTerminales(updatedList)
    if (isFirst || !terminalPredeterminadaId) {
      setTerminalPredeterminadaId(termId)
    }
    setShowTerminalModal(false)
    showMessage(`Terminal "${termNombre}" guardada.`)
  }

  function handleDeleteTerminal(id) {
    if (window.confirm('¿Eliminar esta terminal bancaria?')) {
      const updated = terminales.filter(t => t.id !== id)
      setTerminales(updated)
      if (terminalPredeterminadaId === id) {
        setTerminalPredeterminadaId(updated[0]?.id || '')
      }
      showMessage('Terminal eliminada.')
    }
  }

  function handleSetPredeterminada(id) {
    setTerminalPredeterminadaId(id)
    showMessage('Terminal predeterminada actualizada.')
  }

  function handleSubmit(e) {
    e.preventDefault()

    const configComisiones = {
      modo: 'terminales',
      terminalPredeterminadaId,
      terminales
    }

    const constructedBankInfo = (banco || clabe || cuentaBancaria)
      ? `Banco: ${banco || ''}${clabe ? ' | CLABE: ' + clabe : ''}${cuentaBancaria ? ' | Cuenta: ' + cuentaBancaria : ''}${titularCuenta ? ' | Titular: ' + titularCuenta : ''}`
      : ''

    const data = {
      nombreComercial: nombre,
      razonSocial: razon,
      rfc,
      direccion: dir,
      tel,
      email,
      logo,
      banco,
      cuentaBancaria,
      clabe,
      titularCuenta,
      datosBancarios: datosBancarios || constructedBankInfo,
      comisionBancaria: parseFloat(comisionBancaria) || 0,
      regimenFiscal,
      cpFiscal,
      pacProveedor,
      autofacturacionActiva,
      timbresContratados,
      timbresUsados,
      planSuscripcion,
      estadoSuscripcion,
      fechaVencimiento,
      configComisionesBancarias: configComisiones,
      configComisiones,
      temaSistema,
      temasPersonalizados: customPresets
    }

    setPerfilNegocio(data)
    showMessage('Perfil de negocio, comisiones bancarias y configuración SAT guardadas.')
    setViewOnly(true)
  }

  function handleImport(e) {
    const file = e.target.files[0]
    if (file) {
      importarDatos(file)
    }
  }

  // Live simulation calculation
  const simResult = useMemo(() => {
    const cleanMonto = parseFloat(simMonto.toString().replace(/,/g, '')) || 0
    const cleanVolumen = parseFloat(simVolumenMensual.toString().replace(/,/g, '')) || 0
    const termObj = terminales.find(t => t.id === simTerminalId) || getTerminalPredeterminada({ configComisionesBancarias: { terminales, terminalPredeterminadaId } })
    return calculateBankFee(cleanMonto, {
      metodoPago: 'tarjeta',
      tipoTarjeta: simTipoTarjeta,
      terminal: termObj,
      volumenVentasMes: cleanVolumen,
      perfilNegocio: { comisionBancaria: parseFloat(comisionBancaria) || 0 }
    })
  }, [simMonto, simTerminalId, simTipoTarjeta, simVolumenMensual, terminales, terminalPredeterminadaId, comisionBancaria])

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-800">Datos de Empresa & Comisiones</h2>
          <p className="text-slate-500 font-medium">Configuración fiscal, comisiones por tarjeta y marcas PDF.</p>
        </div>
        {viewOnly && (
          <button
            type="button"
            onClick={handleEdit}
            className="bg-slate-900 text-white font-bold px-6 py-3 rounded-xl hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 cursor-pointer"
          >
            <Pencil className="w-4 h-4" /> EDITAR INFORMACIÓN
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Info Form */}
          <div className="lg:col-span-8 space-y-6">
            <div className="glass-card p-8 rounded-3xl bg-white shadow-sm border border-slate-100">
              <h3 className="font-bold text-xl text-slate-800 mb-6 border-b border-slate-100 pb-4">
                Info Fiscal / Legal
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre Comercial</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Nombre comercial del restaurante"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-bold transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Razón Social</label>
                  <input
                    type="text"
                    value={razon}
                    onChange={e => setRazon(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Razón Social S.A. de C.V."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">RFC</label>
                  <input
                    type="text"
                    value={rfc}
                    onChange={e => setRfc(e.target.value.toUpperCase())}
                    disabled={viewOnly}
                    placeholder="RFC de la empresa"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 uppercase transition-colors"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Dirección Corporativa</label>
                  <input
                    type="text"
                    value={dir}
                    onChange={e => setDir(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Calle, No, Colonia, Ciudad"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Teléfono Principal</label>
                  <input
                    type="tel"
                    value={tel}
                    onChange={e => setTel(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Teléfono de contacto"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Mail de Ventas</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    disabled={viewOnly}
                    placeholder="correo@negocio.com"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
              </div>

              {/* 💳 SECCIÓN DATOS BANCARIOS PARA TRANSFERENCIAS & COTIZACIONES */}
              <div className="pt-6 border-t border-slate-100 space-y-4">
                <h4 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-blue-600" /> Datos Bancarios para Transferencias & Cotizaciones
                </h4>
                <p className="text-xs text-slate-500">
                  Esta información se utilizará para mostrar a tus clientes las opciones de depósito/transferencia en las propuestas comerciales y cotizaciones impresas.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1 min-h-[24px] flex items-end">Banco Principal</label>
                    <input
                      type="text"
                      value={banco}
                      onChange={e => setBanco(e.target.value)}
                      disabled={viewOnly}
                      placeholder="Ej. BBVA, Banorte"
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-semibold text-xs transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1 min-h-[24px] flex items-end">Número de Cuenta</label>
                    <input
                      type="text"
                      value={cuentaBancaria}
                      onChange={e => setCuentaBancaria(e.target.value)}
                      disabled={viewOnly}
                      placeholder="Ej. 1234567890"
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-mono text-xs transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1 min-h-[24px] flex items-end">CLABE (18 dígitos)</label>
                    <input
                      type="text"
                      maxLength={18}
                      value={clabe}
                      onChange={e => setClabe(e.target.value)}
                      disabled={viewOnly}
                      placeholder="Ej. 012180001234567890"
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-mono text-xs transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1 min-h-[24px] flex items-end">Titular / Beneficiario</label>
                    <input
                      type="text"
                      value={titularCuenta}
                      onChange={e => setTitularCuenta(e.target.value)}
                      disabled={viewOnly}
                      placeholder="Ej. Empresa S.A. de C.V."
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-semibold text-xs transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Leyenda Personalizada para Cotización Impresa (Opcional)</label>
                  <input
                    type="text"
                    value={datosBancarios}
                    onChange={e => setDatosBancarios(e.target.value)}
                    disabled={viewOnly}
                    placeholder={
                      (banco || clabe || cuentaBancaria)
                        ? `Ej. Banco: ${banco || 'BBVA'}${clabe ? ' | CLABE: ' + clabe : ''}${cuentaBancaria ? ' | Cuenta: ' + cuentaBancaria : ''}${titularCuenta ? ' | Titular: ' + titularCuenta : ''}`
                        : 'Ej. Banco: BBVA | CLABE: 012180001234567890 | Cuenta: 1234567890 | Titular: Mi Empresa'
                    }
                    className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 text-xs transition-colors"
                  />
                  <p className="text-[10px] text-slate-400 mt-1 italic">
                    Si dejas este campo en blanco, se generará automáticamente usando el Banco, Cuenta, CLABE y Titular arriba capturados.
                  </p>
                </div>
              </div>

              {/* 🏛️ SECCIÓN CONFIGURACIÓN SAT CFDI 4.0 & AUTOFACTURACIÓN */}
              <div className="pt-6 border-t border-slate-100 space-y-4">
                <h4 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Settings2 className="w-4 h-4 text-emerald-600" /> Configuración Fiscal SAT CFDI 4.0 & Autofacturación
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Régimen Fiscal SAT</label>
                    <select
                      value={regimenFiscal}
                      onChange={e => setRegimenFiscal(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none text-xs font-bold text-slate-700"
                    >
                      <option value="601">601 - General de Ley Personas Morales</option>
                      <option value="612">612 - Personas Físicas con Actividades Empresariales</option>
                      <option value="626">626 - Régimen Simplificado de Confianza (RESICO)</option>
                      <option value="603">603 - Personas Morales con Fines no Lucrativos</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Código Postal Fiscal</label>
                    <input
                      type="text"
                      maxLength={5}
                      value={cpFiscal}
                      onChange={e => setCpFiscal(e.target.value)}
                      disabled={viewOnly}
                      placeholder="Ej. 06600"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none text-xs font-bold text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Motor de Timbrado Fiscal</label>
                    <div className="w-full bg-emerald-50 border border-emerald-200 px-3 py-2.5 rounded-xl text-xs font-black text-emerald-800 flex items-center justify-between">
                      <span className="truncate">CostMaster Pro Invoicing Engine</span>
                      <span className="bg-emerald-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded shrink-0">ACTIVO</span>
                    </div>
                  </div>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <span className="font-extrabold text-xs text-emerald-950 block">Portal de Autofacturación QR en Tickets</span>
                      <span className="text-[11px] text-emerald-800">Imprimir código QR y folio de facturación automática en tickets del Comandero.</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={autofacturacionActiva}
                    onChange={e => setAutofacturacionActiva(e.target.checked)}
                    disabled={viewOnly}
                    className="w-5 h-5 text-emerald-600 rounded cursor-pointer"
                  />
                </div>

                {/* 💳 TARJETA CONTADOR DE TIMBRES FISCALES & LINK DE AUTOFACTURACIÓN */}
                <div className="bg-slate-900 text-white rounded-2xl p-5 space-y-4 shadow-lg border border-slate-800">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <span className="text-[10px] uppercase font-extrabold tracking-wider text-emerald-400 block">Enlace de Portal de Autofacturación para Clientes</span>
                      <span className="text-xs font-mono font-bold text-slate-200">
                        {window.location.origin}/facturar
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/facturar`)
                        showMessage('Link de autofacturación copiado al portapapeles.', 'success')
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-3.5 py-2 rounded-xl cursor-pointer transition-all flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copiar Enlace de Autofacturación
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700">
                      <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block mb-1">Timbres Contratados</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={timbresContratados}
                          onChange={e => setTimbresContratados(e.target.value)}
                          disabled={viewOnly}
                          className="w-20 bg-slate-900 border border-slate-700 text-white font-black text-sm px-2 py-1 rounded text-center"
                        />
                        <span className="text-slate-400 text-xs font-bold">timbres</span>
                      </div>
                    </div>

                    <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700">
                      <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block mb-1">Timbres Usados</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={timbresUsados}
                          onChange={e => setTimbresUsados(e.target.value)}
                          disabled={viewOnly}
                          className="w-20 bg-slate-900 border border-slate-700 text-amber-400 font-black text-sm px-2 py-1 rounded text-center"
                        />
                        <span className="text-slate-400 text-xs font-bold">timbres</span>
                      </div>
                    </div>

                    <div className="bg-emerald-950/40 p-3.5 rounded-xl border border-emerald-500/40">
                      <span className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-wider block mb-1">Timbres Restantes Disponibles</span>
                      <span className="text-xl font-black text-emerald-300 block">
                        {(parseInt(timbresContratados) || 0) - (parseInt(timbresUsados) || 0)} timbres
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar for Subscription & Reseller */}
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span className="font-extrabold text-slate-300">Plan: {planSuscripcion}</span>
                      <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold px-2 py-0.5 rounded border border-emerald-500/30">
                        {estadoSuscripcion}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPaquetesModal(true)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer transition-all shadow-sm flex items-center gap-1.5"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-300" /> Comprar Timbres CFDI / Renovar Plan
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowMasterModal(true)}
                        className="bg-purple-600 hover:bg-purple-700 text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer transition-all shadow-sm flex items-center gap-1.5"
                      >
                        <Settings2 className="w-3.5 h-3.5 text-purple-200" /> Panel Máster Distribuidor SaaS
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 💳 SECCIÓN CONFIGURACIÓN DE COMISIONES Y TERMINALES */}
            <div className="glass-card p-8 rounded-3xl bg-white shadow-sm border border-slate-100 space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
                  <CreditCard className="w-6 h-6 text-indigo-600" />
                  Comisiones Bancarias y Terminales (TPVs)
                </h3>
                <p className="text-xs text-slate-500 font-semibold mt-1">
                  Configura cuotas fijas por transacción ($), porcentajes (%), IVA y escalas por volumen de venta.
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h4 className="font-extrabold text-sm text-slate-700 uppercase tracking-wider">
                    Terminales Registradas ({terminales.length})
                  </h4>
                  {!viewOnly && (
                    <button
                      type="button"
                      onClick={handleOpenNewTerminal}
                      className="bg-indigo-600 text-white text-xs font-bold px-4 py-2 rounded-xl hover:bg-indigo-700 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Plus className="w-4 h-4" /> Agregar Terminal Bancaria
                    </button>
                  )}
                </div>

                  {terminales.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                      <CreditCard className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-500">No se han registrado terminales bancarias aún.</p>
                      {!viewOnly && (
                        <button
                          type="button"
                          onClick={handleOpenNewTerminal}
                          className="text-xs text-indigo-600 font-bold hover:underline"
                        >
                          Haz clic aquí para agregar tu primera terminal (ej. BBVA, Clip, Banorte)
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {terminales.map(t => {
                        const isDefault = terminalPredeterminadaId === t.id
                        return (
                          <div
                            key={t.id}
                            className={`p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-4 ${
                              isDefault ? 'bg-indigo-50/60 border-indigo-300 shadow-sm' : 'bg-white border-slate-200'
                            }`}
                          >
                            <div>
                              <div className="flex justify-between items-start">
                                <div className="flex items-center gap-2">
                                  <span className="font-black text-sm text-slate-800">{t.nombre}</span>
                                  {isDefault && (
                                    <span className="bg-indigo-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full flex items-center gap-1">
                                      <Star className="w-2.5 h-2.5 fill-current" /> PREDETERMINADA
                                    </span>
                                  )}
                                </div>

                                {!viewOnly && (
                                  <div className="flex items-center gap-1">
                                    {!isDefault && (
                                      <button
                                        type="button"
                                        onClick={() => handleSetPredeterminada(t.id)}
                                        className="text-slate-400 hover:text-amber-500 p-1 cursor-pointer"
                                        title="Marcar como predeterminada"
                                      >
                                        <Star className="w-4 h-4" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleEditTerminal(t)}
                                      className="text-slate-400 hover:text-indigo-600 p-1 cursor-pointer"
                                      title="Editar terminal"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteTerminal(t.id)}
                                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                                      title="Eliminar terminal"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                )}
                              </div>

                              <div className="mt-3 text-xs text-slate-600 space-y-1 font-medium">
                                <div className="flex items-center gap-2">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${t.aplicaIva !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                    {t.aplicaIva !== false ? 'Aplica IVA 16%' : 'Sin IVA sobre comisión'}
                                  </span>
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${t.aplicaVolumen ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                    {t.aplicaVolumen ? 'Escalas de Volumen' : 'Tarifa Plana Estándar'}
                                  </span>
                                </div>

                                {t.reglas && t.reglas.length > 0 && (
                                  <div className="pt-2 grid grid-cols-2 gap-2 text-[11px]">
                                    {t.reglas.map(r => (
                                      <div key={r.id || r.tipoTarjeta} className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                        <span className="font-bold text-slate-700 uppercase block text-[9px]">
                                          {r.tipoTarjeta}
                                        </span>
                                        <span className="font-extrabold text-indigo-700">
                                          {r.porcentaje || 0}% {parseFloat(r.cuotaFija) > 0 ? `+ $${formatCurrency(r.cuotaFija)}` : ''}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* SIMULADOR EN VIVO */}
                  <div className="p-6 bg-gradient-to-br from-indigo-50/70 to-slate-50 rounded-3xl border border-indigo-100 space-y-4">
                    <div className="flex items-center gap-2">
                      <Calculator className="w-5 h-5 text-indigo-600" />
                      <h4 className="font-black text-sm text-indigo-950 uppercase tracking-wider">
                        Simulador de Cobro con Tarjeta en Vivo
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
                      <div>
                        <div className="h-8 flex flex-col justify-end mb-1">
                          <label className="font-bold text-slate-500 block truncate">Monto Pruebas ($)</label>
                        </div>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={formatInputNumber(simMonto)}
                          onChange={e => {
                            const raw = e.target.value.replace(/,/g, '')
                            setSimMonto(raw)
                          }}
                          placeholder="1,000"
                          className="w-full h-11 bg-white border border-slate-200 px-3 py-2 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                        />
                      </div>
                      <div>
                        <div className="h-8 flex flex-col justify-end mb-1">
                          <label className="font-bold text-slate-500 block truncate">Terminal a Evaluar</label>
                        </div>
                        <select
                          value={simTerminalId}
                          onChange={e => setSimTerminalId(e.target.value)}
                          className="w-full h-11 bg-white border border-slate-200 px-3 py-2 rounded-xl font-semibold text-slate-700 outline-none cursor-pointer"
                        >
                          {terminales.map(t => (
                            <option key={t.id} value={t.id}>{t.nombre}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <div className="h-8 flex flex-col justify-end mb-1">
                          <label className="font-bold text-slate-500 block truncate">Tipo de Tarjeta</label>
                        </div>
                        <select
                          value={simTipoTarjeta}
                          onChange={e => setSimTipoTarjeta(e.target.value)}
                          className="w-full h-11 bg-white border border-slate-200 px-3 py-2 rounded-xl font-semibold text-slate-700 outline-none cursor-pointer"
                        >
                          {TIPOS_TARJETA_DEFAULT.map(tc => (
                            <option key={tc.id} value={tc.id}>
                              {tc.id === 'general' ? 'Todas (General)' : tc.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <div className="h-8 flex flex-col justify-end mb-1">
                          <div className="flex items-center justify-between gap-1">
                            <label className="font-bold text-slate-500 truncate">Volumen Mes ($)</label>
                            {!(terminales.find(t => t.id === simTerminalId)?.aplicaVolumen) && (
                              <span className="text-[9px] text-amber-600 font-bold lowercase whitespace-nowrap">(tarifa fija)</span>
                            )}
                          </div>
                        </div>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={formatInputNumber(simVolumenMensual)}
                          onChange={e => {
                            const raw = e.target.value.replace(/,/g, '')
                            setSimVolumenMensual(raw)
                          }}
                          disabled={!(terminales.find(t => t.id === simTerminalId)?.aplicaVolumen)}
                          placeholder="60,000"
                          title={!(terminales.find(t => t.id === simTerminalId)?.aplicaVolumen) ? 'Esta terminal usa tarifa plana fija sin escalas por volumen' : 'Ingrese las ventas estimadas del mes'}
                          className={`w-full h-11 border px-3 py-2 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 ${
                            !(terminales.find(t => t.id === simTerminalId)?.aplicaVolumen)
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                              : 'bg-white border-slate-200'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Simulation Result Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 items-stretch">
                      <div className="bg-white p-3.5 rounded-2xl border border-indigo-100 shadow-2xs flex flex-col justify-between">
                        <div className="h-7 flex items-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase leading-tight">Comisión (%) + Fijo</span>
                        </div>
                        <div>
                          <span className="text-base font-black text-slate-800 block">${formatCurrency(simResult.subtotalComision)}</span>
                          <span className="text-[10px] text-slate-400 block font-semibold">{simResult.porcentaje}% {simResult.cuotaFija > 0 ? `+ $${formatCurrency(simResult.cuotaFija)}` : ''}</span>
                        </div>
                      </div>
                      <div className="bg-white p-3.5 rounded-2xl border border-indigo-100 shadow-2xs flex flex-col justify-between">
                        <div className="h-7 flex items-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase leading-tight">IVA Comisión (16%)</span>
                        </div>
                        <div>
                          <span className="text-base font-black text-purple-700 block">${formatCurrency(simResult.ivaComision)}</span>
                        </div>
                      </div>
                      <div className="bg-white p-3.5 rounded-2xl border border-indigo-100 shadow-2xs flex flex-col justify-between">
                        <div className="h-7 flex items-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase leading-tight">Total Retenido por Banco</span>
                        </div>
                        <div>
                          <span className="text-base font-black text-red-600 block">${formatCurrency(simResult.totalComision)}</span>
                          <span className="text-[10px] text-red-500 font-bold block">{simResult.tasaEfectivaPct}% Tasa Efectiva</span>
                        </div>
                      </div>
                      <div className="bg-white p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/30 shadow-2xs flex flex-col justify-between">
                        <div className="h-7 flex items-center">
                          <span className="text-[10px] font-bold text-emerald-800 uppercase leading-tight">Neto Depositado</span>
                        </div>
                        <div>
                          <span className="text-base font-black text-emerald-600 block">${formatCurrency(simResult.netoRecibido)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
            </div>
          </div>

          {/* Logo Upload Panel */}
          <div className="lg:col-span-4">
            <div className="glass-card p-8 rounded-3xl bg-white shadow-sm border border-slate-100 flex flex-col items-center justify-center text-center h-full">
              <h3 className="font-bold text-xl text-slate-800 mb-2">Logotipo</h3>
              <p className="text-xs text-slate-500 mb-6 font-semibold">Logo Membrete PDF.</p>
              <div
                onClick={() => {
                  if (viewOnly) setViewOnly(false)
                  fileInputRef.current?.click()
                }}
                className="w-48 h-48 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center relative overflow-hidden mb-4 transition-colors group cursor-pointer hover:bg-slate-100 hover:border-blue-300"
              >
                {logo ? (
                  <img src={logo} alt="Logo" className="absolute inset-0 w-full h-full object-contain p-2 bg-white" />
                ) : (
                  <div className="flex flex-col items-center justify-center">
                    <Camera className="w-8 h-8 mb-2 text-slate-400 group-hover:text-blue-500 transition-colors" />
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400 group-hover:text-blue-500 transition-colors">Subir Imagen</span>
                  </div>
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (viewOnly) setViewOnly(false)
                  fileInputRef.current?.click()
                }}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 uppercase tracking-widest mb-2 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> {logo ? 'Cambiar Logotipo' : 'Seleccionar Logotipo'}
              </button>
              {logo && (
                <button
                  type="button"
                  onClick={() => {
                    if (viewOnly) setViewOnly(false)
                    setCropImageSrc(logo)
                  }}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-700 uppercase tracking-widest mb-2 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Crop className="w-3.5 h-3.5" /> Ajustar / Posicionar
                </button>
              )}
              {logo && !viewOnly && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="text-xs font-bold text-slate-400 hover:text-red-500 uppercase tracking-widest mb-4 transition-colors cursor-pointer"
                >
                  Desvincular Logo
                </button>
              )}
            </div>
          </div>

          {/* Apariencia: Colores & Tipografía */}
          <div className="lg:col-span-12">
            <div className="glass-card p-6 sm:p-8 rounded-3xl bg-white shadow-sm border border-slate-100 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-bold text-xl text-slate-800 flex items-center gap-2">
                    <Palette className="w-5 h-5 text-amber-500" /> Apariencia: Colores & Tipografía
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Personaliza los colores y la fuente del sistema en vivo. Presiona &quot;APLICAR CAMBIOS&quot; para guardar.
                  </p>
                </div>
                {!viewOnly && (
                  <button
                    type="button"
                    onClick={() => updateTema(DEFAULT_THEME)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl flex items-center gap-1.5 w-fit cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restaurar Predeterminado
                  </button>
                )}
              </div>

              {/* Presets */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-400 uppercase block">Estilos Rápidos y Mis Combinaciones</label>
                <div className="flex flex-wrap gap-2.5">
                  {THEME_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={viewOnly}
                      onClick={() => updateTema(preset.theme)}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 transition-all ${
                        viewOnly ? 'opacity-60 cursor-not-allowed' : 'hover:border-slate-400 hover:bg-white cursor-pointer'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: preset.theme.sidebarColor }} />
                        <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: preset.theme.accentColor }} />
                      </span>
                      <span>{preset.name}</span>
                    </button>
                  ))}
                  {customPresets.map(preset => (
                    <div
                      key={preset.id}
                      className={`flex items-center gap-1.5 pl-3.5 pr-2 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 text-xs font-bold text-indigo-900 ${
                        viewOnly ? 'opacity-60' : ''
                      }`}
                    >
                      <button
                        type="button"
                        disabled={viewOnly}
                        onClick={() => updateTema(preset.theme)}
                        className={`flex items-center gap-2 ${viewOnly ? 'cursor-not-allowed' : 'cursor-pointer hover:opacity-80'}`}
                      >
                        <span className="flex items-center gap-1">
                          <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: preset.theme.sidebarColor }} />
                          <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: preset.theme.accentColor }} />
                        </span>
                        <span>{preset.name}</span>
                      </button>
                      {!viewOnly && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomPreset(preset.id)}
                          className="p-0.5 rounded-md hover:bg-indigo-200/70 text-indigo-500 hover:text-rose-600 cursor-pointer"
                          title="Eliminar combinación"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Guardar combinación propia */}
                {!viewOnly && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={e => setNewPresetName(e.target.value)}
                      placeholder="Nombre para guardar tu combinación actual (ej. Tío Memo's Rojo)..."
                      className="flex-1 bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-800 outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomPreset}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Guardar Combinación
                    </button>
                  </div>
                )}
              </div>

              {/* Color Pickers + Font */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {[
                  { key: 'sidebarColor', label: 'Barra Lateral' },
                  { key: 'sidebarTextColor', label: 'Texto Barra Lateral' },
                  { key: 'accentColor', label: 'Color de Acento' },
                  { key: 'cardColor', label: 'Fondo de Tarjetas' },
                  { key: 'bgColor', label: 'Fondo General' },
                  { key: 'textColor', label: 'Texto Principal' },
                ].map(({ key, label }) => (
                  <div key={key} className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                    <label className="text-[11px] font-bold text-slate-500 uppercase block mb-2">{label}</label>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="color"
                        disabled={viewOnly}
                        value={temaSistema[key] || DEFAULT_THEME[key]}
                        onChange={e => updateTema({ [key]: e.target.value })}
                        className={`w-10 h-9 rounded-lg border border-slate-300 bg-white p-0.5 shrink-0 ${viewOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                      />
                      <input
                        type="text"
                        disabled={viewOnly}
                        value={temaSistema[key] || DEFAULT_THEME[key]}
                        onChange={e => updateTema({ [key]: e.target.value })}
                        maxLength={7}
                        className="w-full bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold text-slate-700 uppercase"
                      />
                    </div>
                  </div>
                ))}

                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 sm:col-span-2 lg:col-span-3 xl:col-span-2">
                  <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1.5 mb-2">
                    <Type className="w-3.5 h-3.5" /> Tipografía del Sistema
                  </label>
                  <select
                    disabled={viewOnly}
                    value={temaSistema.fontFamily}
                    onChange={e => updateTema({ fontFamily: e.target.value })}
                    className={`w-full bg-white border border-slate-300 px-3 py-2 rounded-xl text-xs font-bold text-slate-800 outline-none ${viewOnly ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {FONT_OPTIONS.map(font => (
                      <option key={font} value={font}>{font}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Actions panel */}
          {!viewOnly && (
            <div className="lg:col-span-12 flex justify-end gap-4">
              <button
                type="button"
                onClick={handleCancel}
                className="bg-slate-200 text-slate-700 font-bold px-10 py-4 rounded-xl hover:bg-slate-300 transition-all shadow-sm cursor-pointer"
              >
                CANCELAR
              </button>
              <button
                type="submit"
                className="bg-blue-600 text-white font-bold px-10 py-4 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 cursor-pointer"
              >
                APLICAR CAMBIOS
              </button>
            </div>
          )}

          {/* System Backups */}
          <div className="lg:col-span-12">
            <div className="glass-card p-8 rounded-3xl border-t-4 border-slate-800 shadow-lg bg-white">
              <h3 className="font-bold text-xl text-slate-800 mb-2">Archivos Sistema (Copia de Seguridad)</h3>
              <p className="text-sm text-slate-500 mb-6 font-semibold">
                Importe y Exporte JSON crudos de su BD completa. Ideal para migraciones Offline.
              </p>
              <div className="flex flex-wrap gap-4 mb-4">
                <button
                  type="button"
                  onClick={exportarDatos}
                  className="bg-slate-900 text-white font-bold px-8 py-3 rounded-xl hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> DESCARGAR RESPALDO
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (importInputRef.current) {
                      importInputRef.current.click()
                    }
                  }}
                  className="bg-white border border-slate-300 text-slate-700 font-bold px-8 py-3 rounded-xl hover:bg-slate-50 transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" /> CARGAR RESPALDO (.json)
                </button>
                <input
                  type="file"
                  ref={importInputRef}
                  accept=".json"
                  className="hidden"
                  onChange={handleImport}
                />
              </div>
              <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-lg border border-amber-200 inline-flex items-center font-medium">
                <AlertTriangle className="w-4 h-4 mr-2 text-amber-600 flex-shrink-0" /> <span><b>Cuidado:</b> Importar reescribe su memoria actual local al instante.</span>
              </p>
            </div>
          </div>
        </div>
      </form>

      {/* 🛠️ MODAL DE CREACIÓN / EDICIÓN DE TERMINAL BANCARIA */}
      {showTerminalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-6 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <h3 className="font-black text-slate-800 text-xl flex items-center gap-2">
                <CreditCard className="w-6 h-6 text-indigo-600" />
                {editingTerminalId ? 'Editar Terminal Bancaria' : 'Nueva Terminal Bancaria'}
              </h3>
              <button
                type="button"
                onClick={() => setShowTerminalModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTerminal} className="space-y-6">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Nombre / Identificador de la Terminal</label>
                <input
                  type="text"
                  value={termNombre}
                  onChange={e => setTermNombre(e.target.value)}
                  placeholder="Ej. BBVA Terminal Barra, Mercado Pago Point, Clip"
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm font-bold text-slate-800"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex items-center gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={termAplicaIva}
                    onChange={e => setTermAplicaIva(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">Aplica IVA 16%</span>
                    <span className="text-[10px] text-slate-500 font-medium">Sobre comisión</span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={termVariaPorTarjeta}
                    onChange={e => {
                      const val = e.target.checked
                      setTermVariaPorTarjeta(val)
                      if (val && termReglas.length <= 1) {
                        setTermReglas([
                          { id: 'r_gen', tipoTarjeta: 'general', porcentaje: termReglas[0]?.porcentaje || '2.15', cuotaFija: termReglas[0]?.cuotaFija || '0' },
                          { id: 'r_deb', tipoTarjeta: 'debito', porcentaje: '1.80', cuotaFija: '0' },
                          { id: 'r_cred', tipoTarjeta: 'credito', porcentaje: '2.40', cuotaFija: '0' },
                          { id: 'r_amex', tipoTarjeta: 'amex', porcentaje: '3.50', cuotaFija: '0' }
                        ])
                      }
                    }}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">Varía por Tarjeta</span>
                    <span className="text-[10px] text-slate-500 font-medium">Débito / Crédito / Amex</span>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={termAplicaVolumen}
                    onChange={e => setTermAplicaVolumen(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">Escala por Volumen</span>
                    <span className="text-[10px] text-slate-500 font-medium">Ventas del mes</span>
                  </div>
                </label>
              </div>

              {!termAplicaVolumen ? (
                /* REGLAS TARIFA ESTÁNDAR / FIJA */
                <div className="space-y-3">
                  <h4 className="font-extrabold text-xs text-slate-700 uppercase tracking-wider">
                    {termVariaPorTarjeta ? 'Tarifas Diferenciadas por Tipo de Tarjeta' : 'Tarifa General Única (% y $ Fijo)'}
                  </h4>
                  <div className="space-y-2">
                    {(!termVariaPorTarjeta ? termReglas.slice(0, 1) : termReglas).map((r, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                        <div className="col-span-4 font-bold text-slate-700 uppercase">
                          {r.tipoTarjeta === 'general' ? 'Todas las Tarjetas (Tarifa Única)' : r.tipoTarjeta}
                        </div>
                        <div className="col-span-4 flex items-center gap-1">
                          <span className="text-slate-400 font-bold">%</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={r.porcentaje !== undefined && r.porcentaje !== null ? r.porcentaje : ''}
                            onChange={e => updateRulePorcentaje(idx, e.target.value)}
                            placeholder="0.00"
                            className="w-full bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                          />
                        </div>
                        <div className="col-span-4 flex items-center gap-1">
                          <span className="text-slate-400 font-bold">$ Fijo</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={r.cuotaFija !== undefined && r.cuotaFija !== null ? r.cuotaFija : ''}
                            onChange={e => updateRuleCuotaFija(idx, e.target.value)}
                            placeholder="0.00"
                            className="w-full bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* TABLA DE ESCALAS POR VOLUMEN MENSUAL */
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="font-extrabold text-xs text-slate-700 uppercase tracking-wider">
                      Escalas de Tarifas por Volumen Mensual
                    </h4>
                    <button
                      type="button"
                      onClick={() => setTermEscalasVolumen(prev => [
                        ...prev,
                        { id: 'esc_' + Date.now(), montoDesde: '0', montoHasta: '0', reglas: [{ tipoTarjeta: 'general', porcentaje: '2.00', cuotaFija: '2.00' }] }
                      ])}
                      className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar Rango de Volumen
                    </button>
                  </div>

                  <div className="space-y-3">
                    {termEscalasVolumen.map((esc, idx) => (
                      <div key={esc.id || idx} className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                        <div className="flex justify-between items-center gap-2 text-xs font-bold text-slate-700">
                          <span>Rango #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => setTermEscalasVolumen(prev => prev.filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-700 text-xs cursor-pointer font-semibold"
                          >
                            Eliminar
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Ventas Desde ($)</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={esc.montoDesde || ''}
                              onChange={e => {
                                const val = e.target.value
                                setTermEscalasVolumen(prev => prev.map((item, i) => i === idx ? { ...item, montoDesde: val } : item))
                              }}
                              className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Ventas Hasta ($) [0 = Sin Límite]</label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={esc.montoHasta || ''}
                              onChange={e => {
                                const val = e.target.value
                                setTermEscalasVolumen(prev => prev.map((item, i) => i === idx ? { ...item, montoHasta: val } : item))
                              }}
                              className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                            />
                          </div>
                        </div>

                        {/* Rules inside scale */}
                        {(esc.reglas || []).map((r, rIdx) => (
                          <div key={rIdx} className="grid grid-cols-2 gap-3 pt-2 text-xs">
                            <div>
                              <label className="text-[10px] text-slate-400 font-bold block mb-1">Comisión (%)</label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={r.porcentaje || ''}
                                onChange={e => {
                                  const val = e.target.value
                                  setTermEscalasVolumen(prev => prev.map((item, i) => {
                                    if (i !== idx) return item
                                    const nextReglas = [...(item.reglas || [])]
                                    nextReglas[rIdx] = { ...nextReglas[rIdx], porcentaje: val }
                                    return { ...item, reglas: nextReglas }
                                  }))
                                }}
                                className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 font-bold block mb-1">Cuota Fija ($)</label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={r.cuotaFija || ''}
                                onChange={e => {
                                  const val = e.target.value
                                  setTermEscalasVolumen(prev => prev.map((item, i) => {
                                    if (i !== idx) return item
                                    const nextReglas = [...(item.reglas || [])]
                                    nextReglas[rIdx] = { ...nextReglas[rIdx], cuotaFija: val }
                                    return { ...item, reglas: nextReglas }
                                  }))
                                }}
                                className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowTerminalModal(false)}
                  className="w-1/2 bg-slate-100 text-slate-600 font-bold py-3 rounded-xl hover:bg-slate-200 transition-all cursor-pointer text-xs uppercase"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="w-1/2 bg-indigo-600 text-white font-bold py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 cursor-pointer text-xs uppercase"
                >
                  Guardar Terminal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1: COMPRAR PAQUETES DE TIMBRES / RENOVAR PLAN */}
      {showPaquetesModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-xl animate-in zoom-in-95 duration-150 border border-slate-100">
            <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-indigo-900 px-6 py-5 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/20 border border-amber-400/30 rounded-2xl">
                  <Star className="w-6 h-6 text-amber-300" />
                </div>
                <div>
                  <h3 className="font-black text-base">Paquetes de Timbres Fiscales CFDI 4.0</h3>
                  <p className="text-xs text-slate-300">Seleccione un paquete de recarga directa con su proveedor</p>
                </div>
              </div>
              <button onClick={() => setShowPaquetesModal(false)} className="text-white/70 hover:text-white text-xl font-bold">&times;</button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl text-center space-y-2 hover:border-indigo-500 transition-all cursor-pointer">
                  <span className="text-xs font-black text-slate-700 block uppercase">Básico</span>
                  <span className="text-2xl font-black text-indigo-700 block">500</span>
                  <span className="text-[10px] text-slate-500 block">Timbres CFDI</span>
                  <span className="text-xs font-bold text-emerald-600 block">$250 MXN</span>
                  <button
                    onClick={() => {
                      setTimbresContratados(prev => (parseInt(prev) + 500).toString())
                      setShowPaquetesModal(false)
                      showMessage('✅ Se han abonado +500 Timbres a su cuenta.', 'success')
                    }}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl text-xs uppercase"
                  >
                    Comprar
                  </button>
                </div>

                <div className="bg-gradient-to-b from-amber-50 to-orange-50 border-2 border-amber-400 p-4 rounded-2xl text-center space-y-2 relative shadow-sm cursor-pointer">
                  <span className="bg-amber-500 text-slate-900 text-[9px] font-black uppercase px-2 py-0.5 rounded-full absolute -top-2.5 left-1/2 -translate-x-1/2">
                    Popular
                  </span>
                  <span className="text-xs font-black text-amber-950 block uppercase">Pro</span>
                  <span className="text-2xl font-black text-amber-700 block">1,000</span>
                  <span className="text-[10px] text-amber-900 block">Timbres CFDI</span>
                  <span className="text-xs font-bold text-emerald-700 block">$450 MXN</span>
                  <button
                    onClick={() => {
                      setTimbresContratados(prev => (parseInt(prev) + 1000).toString())
                      setShowPaquetesModal(false)
                      showMessage('✅ Se han abonado +1,000 Timbres a su cuenta.', 'success')
                    }}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white font-black py-2 rounded-xl text-xs uppercase"
                  >
                    Comprar
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl text-center space-y-2 hover:border-indigo-500 transition-all cursor-pointer">
                  <span className="text-xs font-black text-slate-700 block uppercase">Empresarial</span>
                  <span className="text-2xl font-black text-indigo-700 block">3,000</span>
                  <span className="text-[10px] text-slate-500 block">Timbres CFDI</span>
                  <span className="text-xs font-bold text-emerald-600 block">$1,200 MXN</span>
                  <button
                    onClick={() => {
                      setTimbresContratados(prev => (parseInt(prev) + 3000).toString())
                      setShowPaquetesModal(false)
                      showMessage('✅ Se han abonado +3,000 Timbres a su cuenta.', 'success')
                    }}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl text-xs uppercase"
                  >
                    Comprar
                  </button>
                </div>
              </div>
            </div>
            
            <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex justify-end">
              <button onClick={() => setShowPaquetesModal(false)} className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: PANEL MÁSTER DISTRIBUIDOR SAAS (CONTROL DE REVENDEDOR) */}
      {showMasterModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-lg animate-in zoom-in-95 duration-150 border border-purple-100">
            <div className="bg-gradient-to-r from-purple-900 via-indigo-950 to-purple-900 px-6 py-5 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-purple-500/20 border border-purple-400/30 rounded-2xl">
                  <Settings2 className="w-6 h-6 text-purple-300" />
                </div>
                <div>
                  <h3 className="font-black text-base">Panel Máster Distribuidor SaaS</h3>
                  <p className="text-xs text-purple-200">Asignación directa de timbres y control de licencias</p>
                </div>
              </div>
              <button onClick={() => setShowMasterModal(false)} className="text-white/70 hover:text-white text-xl font-bold">&times;</button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="bg-purple-50 border border-purple-200 p-4 rounded-2xl space-y-2">
                <span className="font-extrabold text-purple-950 block">Modo Revendedor / Super Admin</span>
                <p className="text-purple-900">Como dueño de la plataforma, puedes recargar el bolsón de timbres del restaurante cliente o modificar la vigencia de su suscripción.</p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Cantidad de Timbres a Recargar al Cliente:</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={timbresAAsignar}
                      onChange={e => setTimbresAAsignar(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 font-black text-sm px-3 py-2 rounded-xl text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const addAmt = parseInt(timbresAAsignar) || 0
                        setTimbresContratados(prev => (parseInt(prev) + addAmt).toString())
                        setShowMasterModal(false)
                        showMessage(`👑 Recarga Máster exitosa: Se asignaron +${addAmt} Timbres CFDI al cliente.`, 'success')
                      }}
                      className="bg-purple-600 hover:bg-purple-700 text-white font-black px-4 py-2 rounded-xl text-xs shrink-0 cursor-pointer uppercase"
                    >
                      Asignar Timbres
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Plan de Suscripción del Cliente:</label>
                  <select
                    value={planSuscripcion}
                    onChange={e => setPlanSuscripcion(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 font-bold px-3 py-2 rounded-xl text-slate-800"
                  >
                    <option value="Proyecto ERP / CRM A la Medida">Proyecto ERP / CRM A la Medida (Cotización tras Diagnóstico)</option>
                    <option value="Demostración Técnica CostMaster Pro">Demostración Técnica CostMaster Pro (Prototipo Vivo)</option>
                  </select>
                </div>

                <div className="pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => printSalesPresentationPDF({
                      nombre,
                      tel,
                      email
                    })}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-3 rounded-2xl text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all uppercase tracking-wider"
                  >
                    <Download className="w-4 h-4 text-emerald-400" /> Generar Folleto Comercial PDF para Clientes
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
              <button onClick={() => setShowMasterModal(false)} className="px-4 py-2 text-xs font-bold text-slate-600">Cerrar</button>
            </div>
          </div>
        </div>
      )}
      {cropImageSrc && (
        <ImageCropModal
          imageSrc={cropImageSrc}
          onCancel={() => setCropImageSrc('')}
          onConfirm={(croppedDataUrl) => {
            setLogo(croppedDataUrl)
            setCropImageSrc('')
            if (viewOnly) setViewOnly(false)
            showMessage('Imagen ajustada. Haz clic en "APLICAR CAMBIOS" para guardar.', 'success')
          }}
        />
      )}
    </div>
  )
}
