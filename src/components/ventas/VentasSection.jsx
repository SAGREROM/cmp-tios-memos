import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel, printComandaCocina, printPrecuentaTicket } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import { hasPermission } from '../../utils/permissions'
import { Printer, FileSpreadsheet, Trash2, ShoppingCart, Plus, Minus, Search, Utensils, AlertCircle, CheckCircle2, LogOut, Clock, User, DollarSign, Users, Lock, ChevronRight, Calculator } from 'lucide-react'
import MapaMesas from './MapaMesas'
import SplitBillModal from './SplitBillModal'
import CierreCiegoModal from './CierreCiegoModal'
import CorteCajaModal from './CorteCajaModal'

export default function VentasSection() {
  const {
    ventasLog,
    productos,
    addVenta,
    deleteItem,
    showMessage,
    fetchVentasLog,
    empleados,
    addTurno,
    usuarioLogueado,
    perfilNegocio,
    comandas = []
  } = useApp()

  const [showCorteCajaModal, setShowCorteCajaModal] = useState(false)

  // Load ventas on mount (current month)
  useEffect(() => { 
    fetchVentasLog() 
  }, [fetchVentasLog])

  // Active shift state (session saved in localStorage)
  const [activeShift, setActiveShift] = useState(() => {
    const saved = localStorage.getItem('costmaster_turno_caja')
    return saved ? JSON.parse(saved) : null
  })

  // Navigation Tabs state
  const [activeTab, setActiveTab] = useState('mesas') // 'mesas' | 'comandero' | 'historial'
  const [selectedMesa, setSelectedMesa] = useState(null)
  const [showSplitModal, setShowSplitModal] = useState(false)
  const [showCierreCiegoModal, setShowCierreCiegoModal] = useState(false)

  // POS State
  const [activeCart, setActiveCart] = useState([]) // [{ product, quantity }]
  const [personalizingProduct, setPersonalizingProduct] = useState(null)
  const [selectedExtras, setSelectedExtras] = useState([])
  const [selectedCambios, setSelectedCambios] = useState([])
  const [selectedPreferencia, setSelectedPreferencia] = useState('')
  const [personalizeQty, setPersonalizeQty] = useState(1)
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Todos')

  // Calculations for active cart
  const cartTotals = useMemo(() => {
    let subtotal = 0
    let ivaCollected = 0
    
    activeCart.forEach(item => {
      const price = item.customPrice !== undefined ? item.customPrice : (item.product.precio || 0)
      const itemSub = price * item.quantity
      const itemIvaRate = item.product.iva || 16
      const itemNet = itemSub / (1 + itemIvaRate / 100)
      
      subtotal += itemNet
      ivaCollected += (itemSub - itemNet)
    })

    return {
      subtotal,
      ivaCollected,
      total: subtotal + ivaCollected
    }
  }, [activeCart])

  // Open shift form fields
  const [selectedCajeroId, setSelectedCajeroId] = useState('')
  const [aperturaPassword, setAperturaPassword] = useState('')
  const [customCajeroName, setCustomCajeroName] = useState('')
  const [fondoApertura, setFondoApertura] = useState('2000')

  // Payment modal state
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [pagoMetodo, setPagoMetodo] = useState('efectivo') // 'efectivo' | 'tarjeta' | 'mixto'
  const [propinaVal, setPropinaVal] = useState('')
  const [pagoEfectivoInput, setPagoEfectivoInput] = useState('')
  const [tarjetaDividida, setTarjetaDividida] = useState(false)
  const [tarjetaPartesCount, setTarjetaPartesCount] = useState(2)
  const [tarjetaPartesValores, setTarjetaPartesValores] = useState(['', ''])

  // Close shift form fields
  const [showCierreModal, setShowCierreModal] = useState(false)
  const [efectivoReal, setEfectivoReal] = useState('')
  const [notasCierre, setNotasCierre] = useState('')

  // Administrator authorization states
  const [showAdminAuthModal, setShowAdminAuthModal] = useState(false)
  const [adminAuthUser, setAdminAuthUser] = useState('')
  const [adminAuthPassword, setAdminAuthPassword] = useState('')

  // Cumulative sales of this shift
  const ventasDelTurno = useMemo(() => {
    if (!activeShift || !activeShift.ticketsIds) return 0
    return ventasLog
      .filter(v => activeShift.ticketsIds.includes(v.ticketId))
      .reduce((sum, v) => sum + (v.total || 0), 0)
  }, [ventasLog, activeShift])

  // Cash portion of shift sales
  const ventasEfectivoTurno = useMemo(() => {
    if (!activeShift || !activeShift.ticketsIds) return 0
    
    const tickets = {}
    ventasLog.forEach(v => {
      if (activeShift.ticketsIds.includes(v.ticketId)) {
        const tId = v.ticketId
        if (!tickets[tId]) {
          tickets[tId] = { total: 0, pagoEfectivo: null }
        }
        tickets[tId].total += parseFloat(v.total) || 0
        if (v.pagoEfectivo !== undefined && v.pagoEfectivo !== null && tickets[tId].pagoEfectivo === null) {
          tickets[tId].pagoEfectivo = parseFloat(v.pagoEfectivo) || 0
        } else if (v.metodoPago === 'efectivo' && tickets[tId].pagoEfectivo === null) {
          tickets[tId].pagoEfectivo = parseFloat(v.total) || 0
        }
      }
    })
    
    return Object.values(tickets).reduce((sum, t) => {
      return sum + (t.pagoEfectivo !== null ? t.pagoEfectivo : 0)
    }, 0)
  }, [ventasLog, activeShift])

  // Card portion of shift sales
  const ventasTarjetaTurno = useMemo(() => {
    if (!activeShift || !activeShift.ticketsIds) return 0
    
    const tickets = {}
    ventasLog.forEach(v => {
      if (activeShift.ticketsIds.includes(v.ticketId)) {
        const tId = v.ticketId
        if (!tickets[tId]) {
          tickets[tId] = { total: 0, pagoTarjeta: null }
        }
        tickets[tId].total += parseFloat(v.total) || 0
        if (v.pagoTarjeta !== undefined && v.pagoTarjeta !== null && tickets[tId].pagoTarjeta === null) {
          tickets[tId].pagoTarjeta = parseFloat(v.pagoTarjeta) || 0
        } else if (v.metodoPago === 'tarjeta' && tickets[tId].pagoTarjeta === null) {
          tickets[tId].pagoTarjeta = parseFloat(v.total) || 0
        }
      }
    })
    
    return Object.values(tickets).reduce((sum, t) => {
      return sum + (t.pagoTarjeta !== null ? t.pagoTarjeta : 0)
    }, 0)
  }, [ventasLog, activeShift])

  // Tips in shift
  const propinasDelTurno = useMemo(() => {
    if (!activeShift || !activeShift.ticketsIds) return 0
    return ventasLog
      .filter(v => activeShift.ticketsIds.includes(v.ticketId))
      .reduce((sum, v) => sum + (parseFloat(v.propina) || 0), 0)
  }, [ventasLog, activeShift])



  function handleOpenShift(e) {
    e.preventDefault()
    const cajeroName = selectedCajeroId === 'custom' ? customCajeroName : selectedCajeroId
    if (!cajeroName || !cajeroName.trim()) {
      showMessage('Ingrese el nombre del cajero responsable.')
      return
    }

    if (selectedCajeroId && selectedCajeroId !== 'custom') {
      const emp = empleados.find(e => e.nombre === selectedCajeroId)
      if (emp && emp.password !== aperturaPassword) {
        showMessage('Contraseña incorrecta.', 'error')
        return
      }
    }

    const nuevoTurno = {
      id: 'turno_caja_' + Date.now(),
      cajero: cajeroName,
      fondoApertura: parseFloat(fondoApertura) || 0,
      fechaApertura: new Date().toISOString(),
      ticketsIds: []
    }

    localStorage.setItem('costmaster_turno_caja', JSON.stringify(nuevoTurno))
    setActiveShift(nuevoTurno)
    setAperturaPassword('')
    showMessage('Turno de caja iniciado con éxito.')
  }

  const totalEsperado = activeShift ? (activeShift.fondoApertura + ventasEfectivoTurno) : 0
  const parsedEfectivoReal = parseFloat(efectivoReal) || 0
  const diferencia = parsedEfectivoReal - totalEsperado

  function handleOpenPaymentModal() {
    if (activeCart.length === 0) return
    setPagoMetodo('efectivo')
    setPropinaVal('')
    setPagoEfectivoInput('')
    setTarjetaDividida(false)
    setTarjetaPartesCount(2)
    
    const total = cartTotals.total
    const defaultPart = (total / 2).toFixed(2)
    setTarjetaPartesValores([defaultPart, defaultPart])
    
    setShowPaymentModal(true)
  }

  function handlePartesCountChange(count) {
    setTarjetaPartesCount(count)
    const totalTarjeta = pagoMetodo === 'mixto'
      ? Math.max(0, cartTotals.total - (parseFloat(pagoEfectivoInput) || 0))
      : cartTotals.total
    
    const defaultPart = (totalTarjeta / count).toFixed(2)
    const arr = []
    for (let i = 0; i < count; i++) {
      arr.push(defaultPart)
    }
    setTarjetaPartesValores(arr)
  }

  function handlePartValueChange(index, value) {
    setTarjetaPartesValores(prev => {
      const next = [...prev]
      next[index] = value
      return next
    })
  }

  const totalTarjetaEsperado = useMemo(() => {
    if (pagoMetodo === 'efectivo') return 0
    if (pagoMetodo === 'mixto') {
      return Math.max(0, cartTotals.total - (parseFloat(pagoEfectivoInput) || 0))
    }
    return cartTotals.total
  }, [pagoMetodo, cartTotals.total, pagoEfectivoInput])

  const sumPartesTarjeta = useMemo(() => {
    if (!tarjetaDividida) return totalTarjetaEsperado
    return tarjetaPartesValores.reduce((s, v) => s + (parseFloat(v) || 0), 0)
  }, [tarjetaDividida, tarjetaPartesValores, totalTarjetaEsperado])

  const tarjetaPartesDifieren = useMemo(() => {
    if (!tarjetaDividida) return false
    return Math.abs(sumPartesTarjeta - totalTarjetaEsperado) > 0.05
  }, [tarjetaDividida, sumPartesTarjeta, totalTarjetaEsperado])

  async function handleConfirmCierre(e) {
    e.preventDefault()

    const cierreData = {
      tipo: 'caja',
      fecha: new Date().toISOString().split('T')[0],
      cajero: activeShift.cajero,
      fechaApertura: activeShift.fechaApertura,
      fechaCierre: new Date().toISOString(),
      fondoApertura: activeShift.fondoApertura,
      ventasAcumuladas: ventasDelTurno,
      efectivoReal: parsedEfectivoReal,
      diferencia: diferencia,
      notas: notasCierre
    }

    await addTurno(cierreData)

    localStorage.removeItem('costmaster_turno_caja')
    setActiveShift(null)
    setShowCierreModal(false)
    
    showMessage(`Turno de caja cerrado con éxito. Diferencia: $${formatCurrency(diferencia)}`, 'success')
  }
  
  // Filters for history
  const [dateFilter, setDateFilter] = useState(null)
  
  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })

  // Categories helper
  const categories = useMemo(() => {
    const cats = new Set(productos.map(p => p.grupo || p.categoria || 'General'))
    return ['Todos', ...cats]
  }, [productos])

  // Filtered products list
  const filteredProducts = useMemo(() => {
    return productos.filter(p => {
      const matchesSearch = (p.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
      const pCat = p.grupo || p.categoria || 'General'
      const matchesCat = selectedCategory === 'Todos' || pCat === selectedCategory
      return matchesSearch && matchesCat
    })
  }, [productos, searchQuery, selectedCategory])

  // Add item to cart
  function handleAddToCart(product, cartItemId = null) {
    if (product.compuesto && !cartItemId) {
      setPersonalizingProduct(product)
      setSelectedExtras([])
      setSelectedCambios([])
      setSelectedPreferencia('')
      setPersonalizeQty(1)
      setShowCustomModal(true)
      return
    }

    setActiveCart(prev => {
      const existing = cartItemId
        ? prev.find(item => item.cartItemId === cartItemId)
        : prev.find(item => item.product.id === product.id && (!item.extras || item.extras.length === 0) && (!item.substitutions || item.substitutions.length === 0) && (!item.preferences || item.preferences.length === 0))
      
      if (existing) {
        return prev.map(item =>
          item === existing 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }
      return [...prev, {
        cartItemId: 'cit_' + Date.now() + Math.random(),
        product,
        quantity: 1,
        extras: [],
        substitutions: [],
        preferences: []
      }]
    })
  }

  // Decrease item quantity from cart
  function handleRemoveOne(cartItemId) {
    setActiveCart(prev => {
      const existing = prev.find(item => item.cartItemId === cartItemId || item.product.id === cartItemId)
      if (!existing) return prev
      if (existing.quantity === 1) {
        return prev.filter(item => item.cartItemId !== cartItemId && item.product.id !== cartItemId)
      }
      return prev.map(item =>
        (item.cartItemId === cartItemId || item.product.id === cartItemId)
          ? { ...item, quantity: item.quantity - 1 }
          : item
      )
    })
  }

  // Remove completely from cart
  function handleRemoveItem(cartItemId) {
    setActiveCart(prev => prev.filter(item => item.cartItemId !== cartItemId && item.product.id !== cartItemId))
  }



  function handleAdminAuthConfirm(e) {
    e.preventDefault()
    if (!adminAuthUser) {
      showMessage('Seleccione un administrador.')
      return
    }
    const admin = empleados.find(e => e.nombre === adminAuthUser && e.rango === 'administrador')
    if (admin && admin.password === adminAuthPassword) {
      setShowAdminAuthModal(false)
      setAdminAuthPassword('')
      setDeleteModal({ open: true, id: deleteModal.id })
      showMessage('Autorización concedida.', 'success')
    } else {
      showMessage('Contraseña de administrador incorrecta.', 'error')
    }
  }

  // Save/Charge ticket
  async function handleChargeOrder(e) {
    if (e && e.preventDefault) e.preventDefault()
    
    if (tarjetaPartesDifieren) {
      showMessage('La suma de las partes de tarjeta no coincide con el total.', 'error')
      return
    }

    const ticketId = 'tkt_' + Date.now()
    const propina = parseFloat(propinaVal) || 0
    const efectivo = pagoMetodo === 'efectivo' 
      ? cartTotals.total 
      : pagoMetodo === 'mixto' 
        ? parseFloat(pagoEfectivoInput) || 0 
        : 0
    const tarjeta = pagoMetodo === 'tarjeta' 
      ? cartTotals.total 
      : pagoMetodo === 'mixto' 
        ? totalTarjetaEsperado 
        : 0
    
    const partesTarjeta = tarjetaDividida 
      ? tarjetaPartesValores.map(v => parseFloat(v) || 0)
      : [tarjeta]
    
    // Process each item in the cart as a separate vlog entry
    let index = 0
    for (const item of activeCart) {
      const prod = item.product
      const itemPrice = item.customPrice !== undefined ? item.customPrice : (prod.precio || 0)
      const subtotal = itemPrice * item.quantity
      const ivaVal = prod.iva || 16
      
      const saleData = {
        fecha,
        prodId: prod.id,
        prodNombre: prod.nombre,
        cantidad: item.quantity,
        precioUnitario: itemPrice,
        total: subtotal,
        costoUnitario: prod.costoReceta || 0,
        iva: ivaVal,
        ticketId,
        // Payment details only written on the first item to prevent double counting
        metodoPago: pagoMetodo,
        propina: index === 0 ? propina : 0,
        pagoEfectivo: index === 0 ? efectivo : 0,
        pagoTarjeta: index === 0 ? tarjeta : 0,
        partesTarjeta: index === 0 ? partesTarjeta.filter(p => p > 0) : [],
        extras: item.extras || [],
        substitutions: item.substitutions || [],
        preferences: item.preferences || []
      }
      await addVenta(saleData, true)
      index++
    }

    // Link this ticket to the active shift session
    if (activeShift) {
      const updatedShift = {
        ...activeShift,
        ticketsIds: [...(activeShift.ticketsIds || []), ticketId]
      }
      localStorage.setItem('costmaster_turno_caja', JSON.stringify(updatedShift))
      setActiveShift(updatedShift)
    }

    showMessage('Orden registrada y cobrada exitosamente. Inventario descontado.', 'success')
    setActiveCart([]) // Clear cart
    setShowPaymentModal(false)
  }

  // Grouped tickets for display
  const groupedTickets = useMemo(() => {
    const groups = {}
    ventasLog.forEach(v => {
      const tId = v.ticketId || `single_${v.id}`
      if (!groups[tId]) {
        groups[tId] = {
          id: tId,
          fecha: v.fecha,
          items: [],
          total: 0
        }
      }
      groups[tId].items.push(v)
      groups[tId].total += v.total || 0
    })

    const filtered = Object.values(groups).filter(t => {
      return filterByDate([t], 'fecha', dateFilter).length > 0
    })

    return filtered.sort((a, b) => b.id.localeCompare(a.id))
  }, [ventasLog, dateFilter])

  async function handleDeleteConfirm() {
    const ticket = groupedTickets.find(t => t.id === deleteModal.id)
    if (ticket) {
      for (const item of ticket.items) {
        await deleteItem('venta', item.id)
      }
      showMessage('Ticket de venta cancelado/eliminado con éxito.')
    }
    setDeleteModal({ open: false, id: null })
  }

  if (!activeShift) {
    return (
      <div className="max-w-md mx-auto my-12 animate-in">
        <div className="glass-card p-8 rounded-3xl border-t-4 border-emerald-500 bg-white shadow-xl space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Clock className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black text-slate-800">Apertura de Turno - Comandero</h2>
            <p className="text-slate-500 text-sm mt-1">Inicie un nuevo turno para registrar ventas y llevar el control de caja.</p>
          </div>

          <form onSubmit={handleOpenShift} className="space-y-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Cajero / Responsable</label>
              <select
                value={selectedCajeroId}
                onChange={e => setSelectedCajeroId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm font-semibold animate-in"
                required
              >
                <option value="">Seleccione un empleado...</option>
                {empleados.map(emp => (
                  <option key={emp.id} value={emp.nombre}>{emp.nombre} - {emp.rol || emp.puesto || 'Empleado'}</option>
                ))}
                <option value="custom">Otro (Escribir nombre)...</option>
              </select>
            </div>

            {selectedCajeroId === 'custom' && (
              <div className="animate-in">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Nombre del Cajero</label>
                <input
                  type="text"
                  value={customCajeroName}
                  onChange={e => setCustomCajeroName(e.target.value)}
                  placeholder="Nombre y Apellido"
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm font-semibold"
                  required
                />
              </div>
            )}

            {selectedCajeroId && selectedCajeroId !== 'custom' && (
              <div className="animate-in">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Contraseña</label>
                <input
                  type="password"
                  value={aperturaPassword}
                  onChange={e => setAperturaPassword(e.target.value)}
                  placeholder="Ingrese la contraseña del usuario"
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm font-semibold"
                  required
                />
              </div>
            )}

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fondo Inicial de Caja</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                <input
                  type="number"
                  step="0.01"
                  value={fondoApertura}
                  onChange={e => setFondoApertura(e.target.value)}
                  onFocus={e => e.target.select()}
                  className="w-full bg-slate-50 border border-slate-200 pl-8 pr-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm font-semibold"
                  placeholder="0.00"
                  required
                  min="0"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-all shadow-md hover:shadow-lg cursor-pointer transform active:scale-95 text-sm"
            >
              Iniciar Turno y Abrir Caja
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-3xl font-black text-slate-800 flex items-center gap-2">
            <Utensils className="w-8 h-8 text-blue-600" /> Comandero
          </h2>
          <p className="text-slate-500 text-sm">Punto de venta sencillo para capturar comandas rápidas. Los ingredientes se descuentan del stock.</p>
        </div>

        {/* Active Shift Info & Close Shift Button */}
        <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-100 p-2.5 rounded-2xl shadow-sm text-xs w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="font-semibold">Turno Activo:</span>
            <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded uppercase">{activeShift.cajero}</span>
          </div>
          <div className="text-slate-400">|</div>
          <div className="text-slate-600">
            <span className="font-semibold">Fondo:</span> <span className="font-bold">${formatCurrency(activeShift.fondoApertura)}</span>
          </div>
          <div className="text-slate-400">|</div>
          <div className="text-slate-600">
            <span className="font-semibold">Ventas:</span> <span className="font-bold text-blue-600">${formatCurrency(ventasDelTurno)}</span>
          </div>
          {hasPermission(usuarioLogueado, 'ventas_cortes') && (
            <div className="flex items-center gap-2 ml-auto md:ml-4">
              <button
                onClick={() => setShowCorteCajaModal(true)}
                className="flex items-center gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700 px-3.5 py-2 rounded-xl font-black cursor-pointer transition-all shadow-sm text-xs"
                title="Realizar Arqueo Físico de Billetes/Monedas y Z-Report"
              >
                <Calculator className="w-3.5 h-3.5 text-indigo-200" /> Arqueo Z-Report
              </button>
              <button
                onClick={() => setShowCierreCiegoModal(true)}
                className="flex items-center gap-1.5 bg-rose-600 text-white hover:bg-rose-700 px-3.5 py-2 rounded-xl font-black cursor-pointer transition-all shadow-sm text-xs"
                title="Realizar Arqueo y Cierre Ciego de Caja"
              >
                <Lock className="w-3.5 h-3.5 text-amber-300" /> Cierre Ciego
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Sub-navigation Tabs ── */}
      <div className="flex gap-1 bg-slate-100 p-1.5 rounded-2xl w-full sm:w-auto self-start no-print">
        <button
          onClick={() => setActiveTab('mesas')}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
            activeTab === 'mesas'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
          }`}
        >
          <Users className="w-4 h-4 text-emerald-400" />
          Mapa de Mesas y Salón
        </button>
        {hasPermission(usuarioLogueado, 'ventas_comandero') && (
          <button
            onClick={() => setActiveTab('comandero')}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'comandero'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <Utensils className="w-4 h-4 text-amber-400" />
            Terminal POS / Comanda {selectedMesa ? `(${selectedMesa.numero})` : ''}
          </button>
        )}
        {hasPermission(usuarioLogueado, 'ventas_historial') && (
          <button
            onClick={() => setActiveTab('historial')}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === 'historial'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <Printer className="w-4 h-4 text-indigo-400" />
            Historial y Arqueos
          </button>
        )}
      </div>

      {/* ── MAPA DE MESAS TAB ── */}
      {activeTab === 'mesas' && (
        <MapaMesas
          onSelectMesa={(mesa) => {
            setSelectedMesa(mesa)
            setActiveTab('comandero')
            showMessage(`Mesa seleccionada: ${mesa.numero} (${mesa.zona}).`, 'info')
          }}
        />
      )}

      {/* ── POS GRID LAYOUT ── */}
      {activeTab === 'comandero' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* PANEL IZQUIERDO: PRODUCTOS (2/3 de ancho) */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* Barra de búsqueda y categorías */}
          <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm space-y-3">
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar producto..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 pl-11 pr-4 py-3 rounded-2xl outline-none focus:ring-2 focus:ring-blue-200 font-medium text-sm"
              />
            </div>
            
            <div className="flex gap-2 overflow-x-auto pb-1 db-scroll">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Cuadrícula de Productos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 max-h-[500px] overflow-y-auto pr-1 db-scroll">
            {filteredProducts.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-400 italic bg-white rounded-3xl border border-slate-100 shadow-sm">
                No se encontraron productos en esta categoría.
              </div>
            ) : (
              filteredProducts.map(prod => (
                <button
                  key={prod.id}
                  onClick={() => handleAddToCart(prod)}
                  className="bg-white border border-slate-100 rounded-3xl p-5 text-left transition-all hover:border-blue-500 hover:shadow-xl hover:-translate-y-0.5 flex flex-col justify-between h-40 cursor-pointer group"
                >
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      {prod.grupo || prod.categoria || 'General'}
                    </span>
                    <h4 className="font-bold text-slate-800 text-sm group-hover:text-blue-600 transition-colors line-clamp-2">
                      {prod.nombre}
                    </h4>
                  </div>
                  
                  <div className="flex justify-between items-end w-full mt-4">
                    <span className="text-lg font-black text-slate-900">
                      ${formatCurrency(prod.precio || 0)}
                    </span>
                    <div className="w-8 h-8 bg-blue-50 group-hover:bg-blue-600 text-blue-600 group-hover:text-white rounded-xl flex items-center justify-center transition-all shadow-sm">
                      <Plus className="w-4 h-4" />
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* PANEL DERECHO: TICKET ACTIVO (1/3 de ancho) */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-100 rounded-3xl shadow-xl p-6 space-y-6 sticky top-4">
            
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-800 text-lg flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-blue-600" /> Ticket Comanda
              </h3>
              <span className="bg-blue-100 text-blue-800 text-xs font-black px-2.5 py-1 rounded-lg">
                {activeCart.reduce((sum, item) => sum + item.quantity, 0)} items
              </span>
            </div>

            {/* Account Type / Location Origin Indicator */}
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Tipo de Comanda</span>
                {selectedMesa ? (
                  <span className="font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[10px] flex items-center gap-1">
                    🍽️ {selectedMesa.numero} ({selectedMesa.zona})
                  </span>
                ) : (
                  <span className="font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded text-[10px]">
                    ⚡ Venta Rápida / Barra
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('mesas')}
                  className={`py-1.5 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                    selectedMesa ? 'bg-emerald-600 text-white shadow-2xs' : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  🍽️ Mesa
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMesa(null)}
                  className={`py-1.5 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                    !selectedMesa ? 'bg-amber-600 text-white shadow-2xs' : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  ⚡ Barra
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const name = prompt('Ingrese el nombre del cliente para Llevar / Domicilio:')
                    if (name) {
                      setSelectedMesa({ numero: `Para Llevar: ${name}`, zona: 'Para Llevar' })
                    }
                  }}
                  className="py-1.5 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer"
                >
                  🛍️ Llevar
                </button>
              </div>
            </div>

            {/* Cart Items list */}
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1 db-scroll border-b border-slate-100 pb-4">
              {activeCart.length === 0 ? (
                <div className="text-center py-10 text-slate-400 text-xs italic">
                  Selecciona productos a la izquierda para armar la comanda.
                </div>
              ) : (
                activeCart.map(item => (
                  <div key={item.cartItemId || item.product.id} className="flex justify-between items-start gap-2 group border-b border-slate-50 pb-2">
                    <div className="flex-1 min-w-0">
                      <h5 className="font-bold text-slate-800 text-xs truncate">{item.product.nombre}</h5>
                      {((item.extras && item.extras.length > 0) || (item.substitutions && item.substitutions.length > 0) || (item.preferences && item.preferences.length > 0)) && (
                        <p className="text-[10px] text-slate-500 font-semibold leading-tight mt-0.5">
                          {[
                            ...(item.extras || []).map(e => `+${e.nombre} (+$${e.precio})`),
                            ...(item.substitutions || []),
                            ...(item.preferences || [])
                          ].join(', ')}
                        </p>
                      )}
                      <span className="text-[10px] text-slate-400 font-bold">${formatCurrency(item.customPrice !== undefined ? item.customPrice : item.product.precio)} c/u</span>
                    </div>
                    
                    <div className="flex items-center gap-2 mt-1">
                      <button
                        onClick={() => handleRemoveOne(item.cartItemId || item.product.id)}
                        className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-black text-slate-800 text-xs w-6 text-center">{item.quantity}</span>
                      <button
                        onClick={() => handleAddToCart(item.product, item.cartItemId || item.product.id)}
                        className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      
                      <button
                        onClick={() => handleRemoveItem(item.cartItemId || item.product.id)}
                        className="text-slate-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity ml-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Summary */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal (Neto):</span>
                <span className="font-bold">${formatCurrency(cartTotals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>IVA Trasladado (16%):</span>
                <span className="font-bold">${formatCurrency(cartTotals.ivaCollected)}</span>
              </div>
              <div className="flex justify-between text-slate-800 text-sm border-t border-slate-100 pt-3">
                <span className="font-black">Total a Cobrar:</span>
                <span className="font-black text-lg text-blue-600">${formatCurrency(cartTotals.total)}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    printComandaCocina(activeCart, selectedMesa, activeShift?.cajero || 'General', perfilNegocio || {})
                    showMessage('Comanda enviada e impresa para cocina.', 'success')
                  }}
                  disabled={activeCart.length === 0}
                  className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold py-2.5 rounded-xl transition-all text-xs disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                  title="Imprimir ticket de comanda para la cocina / barra"
                >
                  <Printer className="w-3.5 h-3.5" /> Comanda Cocina
                </button>
                
                <button
                  type="button"
                  onClick={() => {
                    printPrecuentaTicket(activeCart, cartTotals, selectedMesa, activeShift?.cajero || 'General', perfilNegocio || {})
                    showMessage('Ticket de pre-cuenta impreso.', 'info')
                  }}
                  disabled={activeCart.length === 0}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-extrabold py-2.5 rounded-xl transition-all text-xs disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                  title="Imprimir ticket de pre-cuenta para el cliente"
                >
                  <Printer className="w-3.5 h-3.5" /> Pre-cuenta
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSplitModal(true)}
                disabled={activeCart.length === 0}
                className="w-full bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-extrabold py-2 rounded-xl transition-all text-xs disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Users className="w-4 h-4" /> Dividir Cuenta (Split Bill)
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveCart([])}
                  disabled={activeCart.length === 0}
                  className="bg-slate-100 text-slate-600 font-bold py-3 rounded-xl hover:bg-slate-200 transition-all text-xs disabled:opacity-50 cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  type="button"
                  onClick={handleOpenPaymentModal}
                  disabled={activeCart.length === 0}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-all text-xs disabled:opacity-50 shadow-md shadow-blue-100 cursor-pointer flex justify-center items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> COBRAR ORDEN
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>
      )}

      {/* ── TICKETS HISTORY TABLE ── */}
      {activeTab === 'historial' && (
        <div id="tickets-history-panel" className="glass-card rounded-3xl overflow-hidden shadow-md bg-white border border-slate-100 mt-2">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <h3 className="font-black text-sm text-slate-600 uppercase tracking-widest">Historial de Ventas Reales (POS)</h3>
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            <DateFilter onChange={setDateFilter} colorClass="focus:ring-blue-100" />
            <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
              <button onClick={() => printDataTable('tickets-history-panel', 'Historial Ventas Reales')} className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer" title="Imprimir Tabla"><Printer className="w-4 h-4" /></button>
              <button onClick={() => exportTableToExcel('tickets-history-panel', 'Ventas_Reales')} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer" title="Exportar a Excel"><FileSpreadsheet className="w-4.5 h-4.5" /></button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto db-scroll">
          <table className="w-full text-left border-collapse text-sm min-w-[700px]">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
              <tr>
                <th className="px-6 py-4">Fecha</th>
                <th className="px-6 py-4">ID Ticket</th>
                <th className="px-6 py-4">Desglose de Productos</th>
                <th className="px-6 py-4 text-right">Total Cobrado</th>
                <th className="px-6 py-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-xs">
              {groupedTickets.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-slate-400 italic">
                    No se registran ventas para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                groupedTickets.map(tkt => (
                  <tr key={tkt.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-500">{formatDateES(tkt.fecha)}</td>
                    <td className="px-6 py-4 text-slate-400 font-mono text-[10px] font-bold">{tkt.id}</td>
                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        {tkt.items.map((item, idx) => (
                          <div key={idx} className="flex gap-2 items-center text-slate-700">
                            <span className="font-black text-slate-500">{item.cantidad}x</span>
                            <span className="font-semibold">{item.prodNombre}</span>
                            <span className="text-[10px] text-slate-400">(${formatCurrency(item.precioUnitario)})</span>
                          </div>
                        ))}
                      </div>
                      
                      {/* Payment method and Tip details */}
                      <div className="mt-2 flex flex-wrap gap-1.5 items-center">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                          {tkt.metodoPago === 'efectivo' ? '💵 Efectivo' : tkt.metodoPago === 'tarjeta' ? '💳 Tarjeta' : '🔄 Mixto'}
                        </span>
                        {tkt.propina > 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-[10px] font-bold text-emerald-700">
                            Propina: ${formatCurrency(tkt.propina)}
                          </span>
                        )}
                        {tkt.partesTarjeta && tkt.partesTarjeta.length > 1 && (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-[10px] font-bold text-indigo-700">
                            Tarjeta en {tkt.partesTarjeta.length} partes ({tkt.partesTarjeta.map(p => `$${formatCurrency(p)}`).join(' + ')})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right font-black text-blue-600 text-sm">${formatCurrency(tkt.total)}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          if (usuarioLogueado?.rango === 'administrador') {
                            setDeleteModal({ open: true, id: tkt.id })
                          } else {
                            setDeleteModal({ open: false, id: tkt.id }) // store ticket id to delete
                            setShowAdminAuthModal(true)
                          }
                        }}
                        className="text-slate-300 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 transition-all cursor-pointer inline-flex items-center"
                        title="Cancelar Venta"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      <DeleteModal
        open={deleteModal.open}
        text="¿Desea anular esta comanda de venta? Se restablecerán las cantidades de insumos correspondientes en el almacén."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />

      {/* ── COBRO MODAL (PAGO DETALLE) ── */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center animate-in no-print">
          <div className="bg-white p-8 rounded-3xl w-full max-w-2xl shadow-2xl m-4 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-black text-xl flex items-center gap-2 text-slate-800">
                <CheckCircle2 className="w-5 h-5 text-blue-600" /> Detalle de Pago y Cobro
              </h3>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleChargeOrder} className="overflow-y-auto flex-1 pr-2 space-y-4">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex justify-between items-center">
                <span className="text-slate-500 font-semibold text-sm">Total de la Orden:</span>
                <span className="font-black text-2xl text-blue-600">${formatCurrency(cartTotals.total)}</span>
              </div>

              {/* Método de pago tabs */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Método de Pago</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                  {['efectivo', 'tarjeta', 'mixto'].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setPagoMetodo(m)
                        if (m !== 'mixto') setPagoEfectivoInput('')
                      }}
                      className={`py-2 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                        pagoMetodo === m
                          ? 'bg-white text-slate-800 shadow-sm'
                          : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mixed Payment Details */}
              {pagoMetodo === 'mixto' && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-150 space-y-3 animate-in fade-in duration-200">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Pago Efectivo</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">$</span>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={pagoEfectivoInput}
                          onChange={e => {
                            setPagoEfectivoInput(e.target.value)
                            if (tarjetaDividida) {
                              const rawEfectivo = parseFloat(e.target.value) || 0
                              const remaining = Math.max(0, cartTotals.total - rawEfectivo)
                              const defaultPart = (remaining / tarjetaPartesCount).toFixed(2)
                              setTarjetaPartesValores(Array(tarjetaPartesCount).fill(defaultPart))
                            }
                          }}
                          onFocus={e => e.target.select()}
                          className="w-full bg-white border border-slate-200 pl-7 pr-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-blue-150 text-xs font-semibold"
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Pago Tarjeta (Restante)</label>
                      <div className="text-sm font-black text-slate-700 mt-2">
                        ${formatCurrency(totalTarjetaEsperado)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Card Split Options */}
              {pagoMetodo !== 'efectivo' && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-150 space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600">Dividir pago con tarjeta (Pagar en partes)</span>
                    <input
                      type="checkbox"
                      checked={tarjetaDividida}
                      onChange={e => {
                        setTarjetaDividida(e.target.checked)
                        if (e.target.checked) {
                          const defaultPart = (totalTarjetaEsperado / tarjetaPartesCount).toFixed(2)
                          setTarjetaPartesValores(Array(tarjetaPartesCount).fill(defaultPart))
                        }
                      }}
                      className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500 cursor-pointer"
                    />
                  </div>

                  {tarjetaDividida && (
                    <div className="space-y-3 pt-2 border-t border-slate-200 animate-in slide-in-from-top-2 duration-200">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Partes / Tarjetas</label>
                        <select
                          value={tarjetaPartesCount}
                          onChange={e => handlePartesCountChange(parseInt(e.target.value))}
                          className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold outline-none cursor-pointer"
                        >
                          <option value={2}>2 Partes</option>
                          <option value={3}>3 Partes</option>
                          <option value={4}>4 Partes</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {tarjetaPartesValores.map((val, idx) => (
                          <div key={idx}>
                            <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Tarjeta {idx + 1}</label>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">$</span>
                              <input
                                type="number"
                                step="0.01"
                                required
                                value={val}
                                onChange={e => handlePartValueChange(idx, e.target.value)}
                                onFocus={e => e.target.select()}
                                className="w-full bg-white border border-slate-200 pl-6 pr-2 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-blue-150 text-xs font-semibold"
                                placeholder="0.00"
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {tarjetaPartesDifieren && (
                        <p className="text-[10px] font-bold text-red-500">
                          ⚠️ La suma de las partes (${formatCurrency(sumPartesTarjeta)}) no coincide con el total de tarjeta (${formatCurrency(totalTarjetaEsperado)}).
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Quick Cash Buttons & Change Display */}
              {(pagoMetodo === 'efectivo' || pagoMetodo === 'mixto') && (
                <div className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-150 space-y-3">
                  <div className="flex justify-between items-center">
                    <label className="block text-[10px] font-black text-emerald-800 uppercase tracking-widest">Efectivo Recibido</label>
                    {(parseFloat(pagoEfectivoInput) || 0) >= cartTotals.total && (
                      <span className="text-xs font-black text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                        Cambio: ${formatCurrency((parseFloat(pagoEfectivoInput) || 0) - cartTotals.total)}
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={pagoEfectivoInput}
                      onChange={e => setPagoEfectivoInput(e.target.value)}
                      placeholder={`$ ${formatCurrency(cartTotals.total)}`}
                      className="w-full bg-white border border-slate-200 pl-8 pr-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm font-black text-right text-slate-800"
                    />
                  </div>

                  {/* Quick Billetes Buttons */}
                  <div className="grid grid-cols-6 gap-1.5 pt-1">
                    {[50, 100, 200, 500, 1000].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setPagoEfectivoInput(val.toString())}
                        className="py-1.5 bg-white border border-emerald-200 hover:bg-emerald-600 hover:text-white rounded-lg text-xs font-black text-emerald-800 transition-all cursor-pointer shadow-2xs"
                      >
                        ${val}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPagoEfectivoInput(cartTotals.total.toFixed(2))}
                      className="py-1.5 bg-emerald-700 text-white rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer shadow-2xs"
                    >
                      Exacto
                    </button>
                  </div>
                </div>
              )}

              {/* Tip Input & Presets */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Monto de Propina</label>
                  <div className="flex gap-1">
                    {[10, 15, 20].map(pct => {
                      const tipAmt = (cartTotals.total * (pct / 100)).toFixed(2)
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setPropinaVal(tipAmt)}
                          className="px-2 py-0.5 bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-600 rounded text-[10px] font-black transition-all cursor-pointer"
                        >
                          {pct}% (${tipAmt})
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      onClick={() => setPropinaVal('')}
                      className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded text-[10px] font-bold transition-all cursor-pointer"
                    >
                      0%
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                  <input
                    type="number"
                    step="0.01"
                    value={propinaVal}
                    onChange={e => setPropinaVal(e.target.value)}
                    onFocus={e => e.target.select()}
                    className="w-full bg-slate-50 border border-slate-200 pl-8 pr-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-150 text-sm font-semibold"
                    placeholder="0.00"
                    min="0"
                  />
                </div>
              </div>

              {/* Confirm Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-200 transition-all cursor-pointer text-center"
                >
                  CANCELAR
                </button>
                <button
                  type="submit"
                  disabled={tarjetaPartesDifieren}
                  className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 transition-all shadow-md shadow-blue-100 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" /> CONFIRMAR PAGO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── ADMINISTRATOR AUTHORIZATION MODAL ── */}
      {showAdminAuthModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[110] flex items-center justify-center animate-in no-print">
          <div className="bg-white p-6 rounded-3xl w-full max-w-sm shadow-2xl m-4 space-y-4">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="font-black text-lg text-slate-800">Autorización Requerida</h3>
              <p className="text-xs text-slate-500">Se requiere contraseña de un administrador para anular/editar ventas del historial.</p>
            </div>

            <form onSubmit={handleAdminAuthConfirm} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Seleccionar Administrador</label>
                <select
                  value={adminAuthUser}
                  onChange={e => setAdminAuthUser(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-red-100 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="">-- Seleccione Administrador --</option>
                  {empleados.filter(e => e.rango === 'administrador' && e.estatus === 'activo').map(emp => (
                    <option key={emp.id} value={emp.nombre}>{emp.nombre}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Contraseña</label>
                <input
                  type="password"
                  value={adminAuthPassword}
                  onChange={e => setAdminAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-red-100 text-sm font-medium"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminAuthModal(false)
                    setAdminAuthPassword('')
                  }}
                  className="flex-1 py-2.5 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-200 transition-all cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-bold text-xs hover:bg-red-700 transition-all shadow-md shadow-red-100 cursor-pointer"
                >
                  AUTORIZAR
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CIERRE DE TURNO MODAL ── */}
      {showCierreModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center animate-in no-print">
          <div className="bg-white p-8 rounded-3xl w-full max-w-lg shadow-2xl m-4 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-black text-xl flex items-center gap-2 text-slate-800">
                <LogOut className="w-5 h-5 text-red-500" /> Cierre de Turno y Arqueo
              </h3>
              <button
                onClick={() => setShowCierreModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto flex-1 pr-2 space-y-5">
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 text-sm space-y-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Cajero Responsable:</span>
                  <span className="font-bold text-slate-800 uppercase">{activeShift.cajero}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Fecha de Apertura:</span>
                  <span className="font-bold text-slate-700">{new Date(activeShift.fechaApertura).toLocaleString('es-MX')}</span>
                </div>
                <hr className="border-slate-200/60" />
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Fondo Inicial:</span>
                  <span className="font-bold text-slate-800">${formatCurrency(activeShift.fondoApertura)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500 pl-3">
                  <span>- Ventas en Efectivo:</span>
                  <span className="font-bold text-slate-700">${formatCurrency(ventasEfectivoTurno)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500 pl-3">
                  <span>- Ventas con Tarjeta:</span>
                  <span className="font-bold text-slate-700">${formatCurrency(ventasTarjetaTurno)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500 pl-3">
                  <span>- Propinas Registradas:</span>
                  <span className="font-bold text-slate-700">${formatCurrency(propinasDelTurno)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Ventas Totales:</span>
                  <span className="font-bold text-blue-600">${formatCurrency(ventasDelTurno)}</span>
                </div>
                <div className="flex justify-between bg-blue-50/50 p-2.5 rounded-xl border border-blue-100 font-black">
                  <span className="text-blue-800">Total Esperado en Caja (Efectivo):</span>
                  <span className="text-blue-800">${formatCurrency(totalEsperado)}</span>
                </div>
              </div>

              <form onSubmit={handleConfirmCierre} className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Efectivo Real en Caja (Arqueo)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={efectivoReal}
                      onChange={e => setEfectivoReal(e.target.value)}
                      onFocus={e => e.target.select()}
                      className="w-full bg-slate-50 border border-slate-200 pl-8 pr-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200 font-black text-lg text-slate-800"
                      placeholder="0.00"
                      required
                      min="0"
                      autoFocus
                    />
                  </div>
                </div>

                {efectivoReal !== '' && (
                  <div className={`p-4 rounded-2xl border text-center animate-in font-bold text-sm ${
                    diferencia < 0 ? 'bg-red-50 border-red-200 text-red-700' :
                    diferencia > 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                    'bg-slate-50 border-slate-200 text-slate-700'
                  }`}>
                    {diferencia < 0 ? (
                      <span>❌ Faltante en Caja: -${formatCurrency(Math.abs(diferencia))}</span>
                    ) : diferencia > 0 ? (
                      <span>⚠️ Sobrante en Caja: +${formatCurrency(diferencia)}</span>
                    ) : (
                      <span>✅ Caja Cuadrada Correctamente ($0.00 de diferencia)</span>
                    )}
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Notas / Observaciones del Cierre</label>
                  <textarea
                    value={notasCierre}
                    onChange={e => setNotasCierre(e.target.value)}
                    placeholder="Detalle aquí cualquier diferencia observada, retiros parciales de efectivo, etc..."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-slate-200 text-sm h-20 resize-none"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCierreModal(false)}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-3 rounded-xl transition-all cursor-pointer text-sm"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition-all shadow-md hover:shadow-lg cursor-pointer transform active:scale-95 text-sm"
                  >
                    Confirmar Cierre
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE PERSONALIZACIÓN DE PRODUCTO COMPUESTO */}
      {showCustomModal && personalizingProduct && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[150] flex items-center justify-center animate-in no-print p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Utensils className="w-4 h-4 text-amber-500" /> Personalizar: {personalizingProduct.nombre}
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-xl font-bold"
              >
                &times;
              </button>
            </div>
            
            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto db-scroll">
              {/* EXTRAS */}
              {personalizingProduct.extras && personalizingProduct.extras.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Extras Disponibles</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {personalizingProduct.extras.map((extra, idx) => {
                      const isSelected = selectedExtras.some(e => e.nombre === extra.nombre)
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedExtras(prev => prev.filter(e => e.nombre !== extra.nombre))
                            } else {
                              setSelectedExtras(prev => [...prev, extra])
                            }
                          }}
                          className={`p-3 rounded-xl border text-left text-xs transition-all flex justify-between items-center cursor-pointer ${
                            isSelected 
                              ? 'bg-amber-50 border-amber-400 text-amber-950 font-bold shadow-sm' 
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <span>{extra.nombre}</span>
                          <span className="font-extrabold text-slate-700">+${formatCurrency(extra.precio || 0)}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* CAMBIOS DE INGREDIENTES */}
              {personalizingProduct.cambios && personalizingProduct.cambios.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Cambios de Ingredientes</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {personalizingProduct.cambios.map((cambio, idx) => {
                      const isSelected = selectedCambios.includes(cambio)
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedCambios(prev => prev.filter(c => c !== cambio))
                            } else {
                              setSelectedCambios(prev => [...prev, cambio])
                            }
                          }}
                          className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-blue-50 border-blue-400 text-blue-950 font-bold shadow-sm' 
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {cambio}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* PREFERENCIAS */}
              {personalizingProduct.preferencias && personalizingProduct.preferencias.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Preferencia de Preparación</h4>
                  <div className="flex flex-wrap gap-2">
                    {personalizingProduct.preferencias.map((pref, idx) => {
                      const isSelected = selectedPreferencia === pref
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedPreferencia(pref)}
                          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold shadow-sm' 
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {pref}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* CANTIDAD */}
              <div className="flex justify-between items-center border-t border-slate-100 pt-4">
                <span className="text-sm font-bold text-slate-700">Cantidad</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPersonalizeQty(q => Math.max(1, q - 1))}
                    className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer font-bold text-base"
                  >
                    -
                  </button>
                  <span className="font-black text-slate-800 text-sm w-8 text-center">{personalizeQty}</span>
                  <button
                    type="button"
                    onClick={() => setPersonalizeQty(q => q + 1)}
                    className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer font-bold text-base"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 flex items-center justify-between border-t border-slate-100">
              <div className="text-left">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Total</p>
                <p className="font-black text-lg text-slate-900">
                  ${formatCurrency(
                    (personalizingProduct.precio + selectedExtras.reduce((sum, e) => sum + (e.precio || 0), 0)) * personalizeQty
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const itemPrice = personalizingProduct.precio + selectedExtras.reduce((sum, e) => sum + (e.precio || 0), 0)
                  setActiveCart(prev => [...prev, {
                    cartItemId: 'cit_' + Date.now() + Math.random(),
                    product: personalizingProduct,
                    quantity: personalizeQty,
                    extras: selectedExtras,
                    substitutions: selectedCambios,
                    preferences: selectedPreferencia ? [selectedPreferencia] : [],
                    customPrice: itemPrice
                  }])
                  setShowCustomModal(false)
                  showMessage('Producto personalizado agregado.')
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-6 py-3.5 rounded-xl shadow-md shadow-blue-100 transition-all cursor-pointer uppercase tracking-wider"
              >
                Agregar al Carrito
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Split Bill Modal */}
      <SplitBillModal
        open={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        cartItems={activeCart}
        totalBill={cartTotals.total}
        onPaySplit={(splitAmount) => {
          setShowSplitModal(false)
          setPagoMetodo('efectivo')
          setPagoEfectivoInput(splitAmount.toString())
          setShowPaymentModal(true)
        }}
      />

      {/* SoftRestaurant Blind Cash Closing Modal */}
      <CierreCiegoModal
        open={showCierreCiegoModal}
        onClose={() => setShowCierreCiegoModal(false)}
        activeShift={activeShift}
        expectedTotal={totalEsperado}
        onConfirmCierre={async (physicalTotal, counts, notas) => {
          setShowCierreCiegoModal(false)
          const discrepancia = physicalTotal - totalEsperado

          const cierreData = {
            tipo: 'caja',
            fecha: new Date().toISOString().split('T')[0],
            cajero: activeShift.cajero,
            fechaApertura: activeShift.fechaApertura,
            fechaCierre: new Date().toISOString(),
            fondoApertura: activeShift.fondoApertura,
            ventasDelTurno,
            ventasEfectivoTurno,
            ventasTarjetaTurno,
            propinasDelTurno,
            totalEsperado,
            efectivoReal: physicalTotal,
            diferencia: discrepancia,
            denominaciones: counts,
            notasCierre: notas,
            esCierreCiego: true
          }

          await addTurno(cierreData)
          localStorage.removeItem('costmaster_turno_caja')
          setActiveShift(null)
          setActiveCart([])
          
          if (Math.abs(discrepancia) < 0.01) {
            showMessage('Arqueo ciego finalizado con éxito. ¡Caja cuadrada perfectamente!', 'success')
          } else if (discrepancia > 0) {
            showMessage(`Arqueo ciego finalizado. Sobrante reportado de +$${formatCurrency(discrepancia)}.`, 'info')
          } else {
            showMessage(`⚠️ Arqueo ciego finalizado. Faltante detectado de -$${formatCurrency(Math.abs(discrepancia))}.`, 'error')
          }
        }}
      />

      <CorteCajaModal
        isOpen={showCorteCajaModal}
        onClose={() => setShowCorteCajaModal(false)}
        comandas={comandas}
        ventasLog={ventasLog}
      />
    </div>
  )
}

