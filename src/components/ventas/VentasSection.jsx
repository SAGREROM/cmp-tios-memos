import React, { useState, useEffect, useMemo, useRef, Component } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel, printComandaCocina, printPrecuentaTicket } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import { hasPermission } from '../../utils/permissions'
import { Printer, FileSpreadsheet, Trash2, ShoppingCart, Plus, Minus, Search, Utensils, AlertCircle, CheckCircle2, LogOut, Clock, User, DollarSign, Users, Lock, ChevronRight, Calculator, BookOpen } from 'lucide-react'
import SplitBillModal from './SplitBillModal'
import CierreCiegoModal from './CierreCiegoModal'
import CorteCajaModal from './CorteCajaModal'

class SectionErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error("VentasSection Error Caught:", error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-amber-50/80 border border-amber-200 rounded-3xl text-center my-6 shadow-sm">
          <div className="inline-flex p-3 bg-amber-100 rounded-2xl mb-3 text-amber-700 font-bold">
            ⚠️ Error en Comandero
          </div>
          <h3 className="text-base font-black text-slate-800 mb-1">Inconsistencia al cargar el Comandero POS</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mb-4 font-mono bg-white p-3 rounded-xl border border-amber-200">
            {this.state.error?.message || 'Error de rendering'}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition-all shadow-md inline-flex items-center gap-2 cursor-pointer"
          >
            Reintentar Carga
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function VentasSection() {
  return (
    <SectionErrorBoundary>
      <VentasSectionInner />
    </SectionErrorBoundary>
  )
}

function VentasSectionInner() {
  const {
    ventasLog = [],
    productos = [],
    areas = [],
    clientes = [],
    addVenta = () => {},
    addComanda = () => {},
    updateComanda = () => {},
    addCliente = () => {},
    deleteItem = () => {},
    showMessage = () => {},
    fetchVentasLog = () => {},
    empleados = [],
    addTurno = () => {},
    usuarioLogueado = null,
    perfilNegocio = {},
    comandas = []
  } = useApp() || {}

  const [showCorteCajaModal, setShowCorteCajaModal] = useState(false)
  const cartPanelRef = useRef(null)

  // Load ventas on mount (current month)
  useEffect(() => { 
    fetchVentasLog() 
  }, [fetchVentasLog])

  // Active shift state (session saved in localStorage)
  const [activeShift, setActiveShift] = useState(() => {
    const saved = localStorage.getItem('costmaster_turno_caja')
    return saved ? JSON.parse(saved) : null
  })

  // Navigation Tabs state (Fast Service POS by default)
  const [activeTab, setActiveTab] = useState('comandero') // 'comandero' | 'cuentas' | 'historial'
  const [tipoServicio, setTipoServicio] = useState('Comer Aquí') // 'Comer Aquí' | 'Para Llevar' | 'Domicilio'
  const [selectedMesa, setSelectedMesa] = useState(null)
  const [showSplitModal, setShowSplitModal] = useState(false)
  const [showCierreCiegoModal, setShowCierreCiegoModal] = useState(false)
  const [editingComandaId, setEditingComandaId] = useState(null)

  // Custom Modals state
  const [showAbrirCuentaModal, setShowAbrirCuentaModal] = useState(false)
  const [accountNameInput, setAccountNameInput] = useState('')
  const [accountClientMode, setAccountClientMode] = useState('referencia') // 'referencia' | 'directorio' | 'nuevo'
  const [selectedClientObj, setSelectedClientObj] = useState(null)
  const [clientSearchQuery, setClientSearchQuery] = useState('')
  const [newClientForm, setNewClientForm] = useState({ nombre: '', telefono: '', direccion: '', email: '' })

  const [showDomicilioRefModal, setShowDomicilioRefModal] = useState(false)
  const [domicilioRefInput, setDomicilioRefInput] = useState('')
  const [deletingAccount, setDeletingAccount] = useState(null)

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
  const [selectedCategory, setSelectedCategory] = useState(() => localStorage.getItem('cmp_pos_category') || 'Todos')
  const [autoPrintTicket, setAutoPrintTicket] = useState(true)
  const productSearchRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('cmp_pos_category', selectedCategory)
  }, [selectedCategory])

  useEffect(() => {
    const handleSearchShortcut = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase()
      const isEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable
      const isCtrlK = (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')
      const isSlash = !isEditable && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/'

      if (isCtrlK || isSlash) {
        e.preventDefault()
        productSearchRef.current?.focus()
        productSearchRef.current?.select()
      }
    }
    window.addEventListener('keydown', handleSearchShortcut)
    return () => window.removeEventListener('keydown', handleSearchShortcut)
  }, [])

  // Touch screen numpad handler for payment modal
  function handleNumpadKey(key) {
    if (key === 'C') {
      setPagoEfectivoInput('')
    } else if (key === '⌫') {
      setPagoEfectivoInput(prev => prev.slice(0, -1))
    } else if (key === 'EXACTO') {
      setPagoEfectivoInput(totalConPropina.toFixed(2))
    } else if (key.startsWith('+')) {
      const addVal = parseFloat(key.replace('+', '')) || 0
      const current = parseFloat(pagoEfectivoInput) || 0
      setPagoEfectivoInput((current + addVal).toFixed(2).replace(/\.00$/, ''))
    } else {
      setPagoEfectivoInput(prev => {
        if (key === '.' && prev.includes('.')) return prev
        if (prev === '0' && key !== '.') return key
        return prev + key
      })
    }
  }

  // Calculations for active cart
  const cartTotals = useMemo(() => {
    let subtotal = 0
    let ivaCollected = 0
    
    activeCart.forEach(item => {
      const price = item.customPrice !== undefined ? item.customPrice : (item.product.precio || 0)
      const itemSub = price * item.quantity
      const itemIvaRate = item.product?.iva !== undefined && item.product?.iva !== null && item.product?.iva !== '' ? parseFloat(item.product.iva) : 16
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

  const totalConPropina = useMemo(() => {
    return cartTotals.total + (parseFloat(propinaVal) || 0)
  }, [cartTotals.total, propinaVal])

  const totalTarjetaEsperado = useMemo(() => {
    if (pagoMetodo === 'efectivo') return 0
    if (pagoMetodo === 'mixto') {
      return Math.max(0, totalConPropina - (parseFloat(pagoEfectivoInput) || 0))
    }
    return totalConPropina
  }, [pagoMetodo, totalConPropina, pagoEfectivoInput])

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

  // Categories (Áreas operativas) helper
  const categories = useMemo(() => {
    const areaNamesFromProducts = (productos || []).map(p => p.area || p.grupo || p.categoria || 'General')
    const registeredAreaNames = (areas || []).map(a => a.nombre)
    const allCats = new Set([...registeredAreaNames, ...areaNamesFromProducts])
    const cleanCats = Array.from(allCats).filter(Boolean)
    return ['Todos', ...cleanCats]
  }, [productos, areas])

  // Filtered products list by Area / Search
  const filteredProducts = useMemo(() => {
    return (productos || []).filter(p => {
      if (!p) return false
      const matchesSearch = (p.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
      const pArea = p.area || p.grupo || p.categoria || 'General'
      const matchesArea = selectedCategory === 'Todos' || pArea === selectedCategory
      return matchesSearch && matchesArea
    })
  }, [productos, searchQuery, selectedCategory])

  // Filter active open accounts
  const cuentasAbiertas = useMemo(() => {
    return (comandas || []).filter(c => c.estado === 'abierta' || c.estado === 'pendiente' || !c.estado)
  }, [comandas])

  // Open account handler from POS (triggers custom modal)
  const handleAbrirCuenta = () => {
    if (activeCart.length === 0) return
    const defaultName = editingComandaId 
      ? (comandas.find(c => c.id === editingComandaId)?.nombreCuenta || 'Cuenta') 
      : `Cuenta #${cuentasAbiertas.length + 1}`
    setAccountNameInput(defaultName)
    setSelectedClientObj(null)
    setAccountClientMode('referencia')
    setShowAbrirCuentaModal(true)
  }

  // Confirm Save/Open Account
  const handleConfirmAbrirCuenta = async (e) => {
    e.preventDefault()
    const accountName = selectedClientObj ? selectedClientObj.nombre : (accountNameInput.trim() || `Cuenta #${cuentasAbiertas.length + 1}`)

    const normalizedItems = (activeCart || []).map(item => {
      const p = item.product || {}
      return {
        prodId: p.id || 'prod_' + Date.now(),
        nombre: p.nombre || item.nombre || item.name || 'Producto',
        qty: item.quantity || item.qty || 1,
        cantidad: item.quantity || item.qty || 1,
        area: p.area || p.grupo || p.categoria || 'Cocina',
        notas: item.notas || (item.extras && item.extras.length > 0 ? item.extras.join(', ') : ''),
        estado: 'pendiente',
        precio: item.customPrice !== undefined ? item.customPrice : (p.precio || 0),
        product: p
      }
    })

    const cuentaData = {
      nombreCuenta: accountName,
      clienteId: selectedClientObj?.id || null,
      clienteNombre: selectedClientObj?.nombre || accountName,
      clienteTelefono: selectedClientObj?.telefono || '',
      items: normalizedItems,
      tipoServicio,
      subtotal: cartTotals.subtotal,
      iva: cartTotals.ivaCollected,
      total: cartTotals.total,
      estado: 'abierta',
      fecha: new Date().toISOString().split('T')[0],
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      creadaEn: new Date().toISOString(),
      cajero: activeShift?.cajero || 'General'
    }

    if (editingComandaId) {
      await updateComanda(editingComandaId, cuentaData)
      setEditingComandaId(null)
      showMessage(`Cuenta "${accountName}" actualizada y enviada a KDS.`, 'success')
    } else {
      await addComanda(cuentaData)
      showMessage(`Cuenta "${accountName}" registrada con éxito y enviada a KDS.`, 'success')
    }

    setShowAbrirCuentaModal(false)
    setActiveCart([])
    setActiveTab('cuentas')
  }

  // Enviar Comanda a KDS e imprimir
  const handleEnviarComandaCocina = async () => {
    if (activeCart.length === 0) return
    const normalizedItems = (activeCart || []).map(item => {
      const p = item.product || {}
      return {
        prodId: p.id || 'prod_' + Date.now(),
        nombre: p.nombre || item.nombre || item.name || 'Producto',
        qty: item.quantity || item.qty || 1,
        cantidad: item.quantity || item.qty || 1,
        area: p.area || p.grupo || p.categoria || 'Cocina',
        notas: item.notas || (item.extras && item.extras.length > 0 ? item.extras.join(', ') : ''),
        estado: 'pendiente',
        precio: item.customPrice !== undefined ? item.customPrice : (p.precio || 0),
        product: p
      }
    })

    const accountName = editingComandaId 
      ? (comandas.find(c => c.id === editingComandaId)?.nombreCuenta || 'Comanda')
      : (selectedMesa ? `Mesa ${selectedMesa}` : `Comanda #${Date.now().toString().slice(-4)}`)

    const comandaData = {
      nombreCuenta: accountName,
      mesa: selectedMesa || null,
      items: normalizedItems,
      tipoServicio,
      subtotal: cartTotals.subtotal,
      iva: cartTotals.ivaCollected,
      total: cartTotals.total,
      estado: 'pendiente',
      fecha: new Date().toISOString().split('T')[0],
      hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      creadaEn: new Date().toISOString(),
      cajero: activeShift?.cajero || 'General'
    }

    if (editingComandaId) {
      await updateComanda(editingComandaId, comandaData)
      setEditingComandaId(null)
    } else {
      await addComanda(comandaData)
    }

    printComandaCocina(activeCart, selectedMesa, activeShift?.cajero || 'General', perfilNegocio || {})
    showMessage('Comanda enviada a KDS e impresa para cocina 🚀', 'success')
  }

  // Quick Add Client Handler
  const handleQuickAddClient = async (e) => {
    e.preventDefault()
    if (!newClientForm.nombre.trim()) return
    const newCli = await addCliente({
      nombre: newClientForm.nombre.trim(),
      telefono: newClientForm.telefono.trim(),
      direccion: newClientForm.direccion.trim(),
      email: newClientForm.email.trim(),
      fechaRegistro: new Date().toISOString()
    })
    setSelectedClientObj(newCli)
    setAccountNameInput(newCli.nombre)
    setNewClientForm({ nombre: '', telefono: '', direccion: '', email: '' })
    setAccountClientMode('directorio')
    showMessage(`Cliente "${newCli.nombre}" registrado en el directorio y seleccionado.`, 'success')
  }

  // Confirm Domicilio Reference
  const handleConfirmDomicilioRef = (e) => {
    e.preventDefault()
    const ref = domicilioRefInput.trim()
    if (ref) {
      setTipoServicio(`Domicilio: ${ref}`)
    } else {
      setTipoServicio('Domicilio')
    }
    setShowDomicilioRefModal(false)
  }

  // Confirm Delete Open Account
  const handleConfirmDeleteAccount = async () => {
    if (!deletingAccount) return
    await deleteItem('comandas', deletingAccount.id)
    showMessage(`Cuenta "${deletingAccount.nombreCuenta}" cancelada.`, 'info')
    setDeletingAccount(null)
  }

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
      const ivaVal = prod.iva !== undefined && prod.iva !== null && prod.iva !== '' ? parseFloat(prod.iva) : 16
      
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

    // Auto-print receipt ticket if enabled
    if (autoPrintTicket) {
      try {
        printPrecuentaTicket(activeCart, cartTotals, selectedMesa, activeShift?.cajero || 'General', perfilNegocio || {})
      } catch (err) {
        console.warn('Error al imprimir ticket:', err)
      }
    }

    showMessage('Orden registrada y cobrada exitosamente. Inventario descontado.', 'success')
    
    // Close comanda if completing payment for an open account
    if (editingComandaId) {
      await updateComanda(editingComandaId, { estado: 'pagada' })
      setEditingComandaId(null)
    }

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
    <div className="space-y-3 animate-in">
      {/* ── Compact Single-Row Header + Tabs ── */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-2.5 border-b border-slate-200 pb-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
            <Utensils className="w-5 h-5 text-blue-600" /> Comandero
          </h2>
          <div className="flex items-center gap-2 bg-white border border-slate-200 px-2.5 py-1 rounded-xl text-[11px] text-slate-600 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
            <span className="font-bold text-slate-800 uppercase">{activeShift.cajero}</span>
            <span className="text-slate-300">|</span>
            <span>Fondo: <strong className="text-slate-800">${formatCurrency(activeShift.fondoApertura)}</strong></span>
            <span className="text-slate-300">|</span>
            <span>Ventas: <strong className="text-blue-600">${formatCurrency(ventasDelTurno)}</strong></span>
          </div>
        </div>

        {/* ── Sub-navigation Tabs ── */}
        <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl w-full xl:w-auto no-print">
          {hasPermission(usuarioLogueado, 'ventas_comandero') && (
            <button
              onClick={() => setActiveTab('comandero')}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                activeTab === 'comandero'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Utensils className="w-3.5 h-3.5 text-amber-400" />
              Punto de Venta
            </button>
          )}

          <button
            onClick={() => setActiveTab('cuentas')}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer relative ${
              activeTab === 'cuentas'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-400" />
            Cuentas Abiertas
            {cuentasAbiertas.length > 0 && (
              <span className="bg-amber-500 text-slate-950 font-black text-[10px] px-1.5 py-0.5 rounded-full ml-0.5">
                {cuentasAbiertas.length}
              </span>
            )}
          </button>

          {hasPermission(usuarioLogueado, 'ventas_cortes') && (
            <button
              onClick={() => setActiveTab('cortes')}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                activeTab === 'cortes'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-400" />
              Cortes y Turno
            </button>
          )}

          {hasPermission(usuarioLogueado, 'ventas_historial') && (
            <button
              onClick={() => setActiveTab('historial')}
              className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                activeTab === 'historial'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Printer className="w-3.5 h-3.5 text-indigo-400" />
              Historial
            </button>
          )}
        </div>
      </div>

      {/* ── POS GRID LAYOUT (CraftPOS Aesthetic) ── */}
      {activeTab === 'comandero' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* PANEL IZQUIERDO: PRODUCTOS (2/3 de ancho) */}
          <div className="lg:col-span-2 space-y-3">
            
            {/* Categorías y Barra de Búsqueda */}
            <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
              <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5">
                {/* Selector de Categorías (Pills) */}
                <div className="flex gap-2 overflow-x-auto pb-1 db-scroll flex-1">
                  {categories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-slate-900 text-white shadow-md'
                          : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Búsqueda */}
                <div className="relative min-w-[200px] sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={productSearchRef}
                    type="text"
                    placeholder="Buscar producto... (/ o Ctrl+K)"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Escape' && searchQuery) {
                        setSearchQuery('')
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 pl-10 pr-4 py-2 rounded-2xl outline-none focus:ring-2 focus:ring-amber-200 text-xs font-semibold text-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Cuadrícula de Productos (CraftPOS Cards Grid) */}
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:max-h-[calc(100vh-195px)] lg:overflow-y-auto lg:pr-1 db-scroll">
              {filteredProducts.length === 0 ? (
                <div className="col-span-full py-16 text-center text-slate-400 italic bg-white rounded-3xl border border-slate-100 shadow-sm">
                  No se encontraron productos en esta categoría.
                </div>
              ) : (
                filteredProducts.map(prod => {
                  const inCartCount = activeCart
                    .filter(i => i.product.id === prod.id)
                    .reduce((s, i) => s + i.quantity, 0)
                  const isSelected = inCartCount > 0

                  return (
                    <button
                      key={prod.id}
                      onClick={() => handleAddToCart(prod)}
                      className={`bg-white border rounded-3xl p-3 sm:p-4 text-left transition-all hover:shadow-xl hover:-translate-y-1 active:scale-[0.98] relative overflow-hidden flex flex-col justify-between cursor-pointer group ${
                        prod.imagen ? 'h-48 sm:h-60' : 'h-36 sm:h-44'
                      } ${
                        isSelected ? 'border-2 border-amber-400 shadow-md ring-2 ring-amber-100' : 'border-slate-100 hover:border-amber-300'
                      }`}
                    >
                      {/* Quarter-circle Accent Top Right */}
                      <div className={`absolute top-0 right-0 w-10 h-10 rounded-bl-2xl transition-colors flex items-start justify-end p-2 z-10 ${
                        isSelected ? 'bg-amber-500 text-white' : 'bg-slate-900/60 backdrop-blur-md text-white group-hover:bg-amber-500'
                      }`}>
                        {isSelected ? (
                          <span className="font-black text-xs">{inCartCount}</span>
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                      </div>

                      {/* Product Image Header if available */}
                      {prod.imagen ? (
                        <div className="relative w-full h-28 rounded-2xl overflow-hidden mb-2.5 bg-slate-100 shrink-0">
                          <img src={prod.imagen} alt={prod.nombre} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                          <span className="absolute bottom-2 left-2 text-[9px] font-black text-white uppercase tracking-widest bg-slate-900/80 backdrop-blur-md px-2 py-0.5 rounded-md shadow-sm">
                            {prod.area || prod.grupo || prod.categoria || 'General'}
                          </span>
                        </div>
                      ) : (
                        <div>
                          {/* Área Operativa Badge Top Left */}
                          <span className="text-[9px] font-black text-amber-800 uppercase tracking-widest bg-amber-100/80 px-2 py-0.5 rounded-md inline-block">
                            {prod.area || prod.grupo || prod.categoria || 'General'}
                          </span>
                        </div>
                      )}

                      <div className="flex-1 flex flex-col justify-between">
                        {/* Nombre del Producto */}
                        <h4 className="font-extrabold text-slate-900 text-sm group-hover:text-amber-600 transition-colors line-clamp-2 leading-snug">
                          {prod.nombre}
                        </h4>
                        
                        {/* Precio */}
                        <div className="flex justify-between items-end w-full mt-2">
                          <span className="text-lg font-black text-amber-600">
                            ${formatCurrency(prod.precio || 0)}
                          </span>
                        </div>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* PANEL DERECHO: ORDEN ACTUAL (CraftPOS Ticket Panel) */}
          <div ref={cartPanelRef} className="lg:col-span-1 scroll-mt-16">
            <div className="bg-white border border-slate-100 rounded-3xl shadow-xl p-4 sm:p-6 space-y-5 lg:sticky lg:top-4">
              
              {/* Indicador de Edición de Cuenta Activa */}
              {editingComandaId && (
                <div className="bg-amber-50 border border-amber-300 p-3 rounded-2xl flex items-center justify-between gap-2 animate-in fade-in duration-200">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
                    <div className="truncate">
                      <p className="text-[9px] font-black text-amber-800 uppercase tracking-widest">Editando Cuenta</p>
                      <p className="text-xs font-extrabold text-amber-950 truncate">
                        {comandas.find(c => c.id === editingComandaId)?.nombreCuenta || 'Cuenta Activa'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingComandaId(null)
                      setActiveCart([])
                      showMessage('Edición desvinculada. Carrito limpio.', 'info')
                    }}
                    className="text-[10px] bg-amber-200 hover:bg-amber-300 text-amber-900 font-extrabold px-2.5 py-1.5 rounded-xl cursor-pointer transition-colors shrink-0"
                    title="Desvincular comanda y comenzar una nueva orden independiente"
                  >
                    Nueva Orden
                  </button>
                </div>
              )}

              {/* Header de la Orden */}
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-black text-slate-900 text-lg">Orden Actual</h3>
                  <p className="text-xs text-slate-400 font-medium">Ticket en preparación</p>
                </div>
                <span className="bg-amber-100 text-amber-900 text-xs font-black px-3 py-1 rounded-full">
                  {activeCart.reduce((sum, item) => sum + item.quantity, 0)} items
                </span>
              </div>

              {/* Fast Service Order Type Selector */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-400 uppercase text-[9px] tracking-wider">Tipo de Servicio</span>
                  <span className="font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded text-[10px]">
                    {tipoServicio === 'Comer Aquí' && '⚡ Consumo en Local'}
                    {tipoServicio === 'Para Llevar' && '🛍️ Pedido Para Llevar'}
                    {tipoServicio.startsWith('Domicilio') && `🛵 ${tipoServicio}`}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => setTipoServicio('Comer Aquí')}
                    className={`py-1.5 rounded-xl text-[10px] font-black uppercase transition-all cursor-pointer ${
                      tipoServicio === 'Comer Aquí' ? 'bg-amber-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    ⚡ Aquí
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoServicio('Para Llevar')}
                    className={`py-1.5 rounded-xl text-[10px] font-black uppercase transition-all cursor-pointer ${
                      tipoServicio === 'Para Llevar' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    🛍️ Llevar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDomicilioRefInput(tipoServicio.startsWith('Domicilio:') ? tipoServicio.replace('Domicilio: ', '') : '')
                      setShowDomicilioRefModal(true)
                    }}
                    className={`py-1.5 rounded-xl text-[10px] font-black uppercase transition-all cursor-pointer ${
                      tipoServicio.startsWith('Domicilio') ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    🛵 Domicilio
                  </button>
                </div>
              </div>

              {/* Cart Items list / Empty State (CraftPOS exact match) */}
              <div className="space-y-3 max-h-64 overflow-y-auto pr-1 db-scroll border-b border-slate-100 pb-4">
                {activeCart.length === 0 ? (
                  <div className="text-center py-12 px-4 space-y-2">
                    <div className="w-16 h-16 bg-slate-100/80 rounded-full flex items-center justify-center mx-auto text-slate-300">
                      <ShoppingCart className="w-7 h-7" />
                    </div>
                    <h5 className="font-extrabold text-slate-700 text-sm">No hay productos en la orden</h5>
                    <p className="text-xs text-slate-400 leading-snug">
                      Haz clic en cualquier bebida o alimento para agregarlo.
                    </p>
                  </div>
                ) : (
                  activeCart.map(item => (
                    <div key={item.cartItemId || item.product.id} className="flex justify-between items-start gap-2 group border-b border-slate-50 pb-2.5">
                      <div className="flex-1 min-w-0">
                        <h5 className="font-black text-slate-900 text-xs truncate">{item.product.nombre}</h5>
                        {((item.extras && item.extras.length > 0) || (item.substitutions && item.substitutions.length > 0) || (item.preferences && item.preferences.length > 0)) && (
                          <p className="text-[10px] text-slate-500 font-semibold leading-tight mt-0.5">
                            {[
                              ...(item.extras || []).map(e => `+${e.nombre} (+$${e.precio})`),
                              ...(item.substitutions || []),
                              ...(item.preferences || [])
                            ].join(', ')}
                          </p>
                        )}
                        <span className="text-[10px] text-amber-600 font-black">${formatCurrency(item.customPrice !== undefined ? item.customPrice : item.product.precio)} c/u</span>
                      </div>
                      
                      <div className="flex items-center gap-2 mt-0.5">
                        <button
                          onClick={() => handleRemoveOne(item.cartItemId || item.product.id)}
                          className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer font-black"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-black text-slate-900 text-xs w-6 text-center">{item.quantity}</span>
                        <button
                          onClick={() => handleAddToCart(item.product, item.cartItemId || item.product.id)}
                          className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200 cursor-pointer font-black"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        
                        <button
                          onClick={() => handleRemoveItem(item.cartItemId || item.product.id)}
                          className="text-slate-300 hover:text-rose-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity ml-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Resumen Financiero CraftPOS */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-500 font-medium">
                  <span>Subtotal:</span>
                  <span className="font-bold text-slate-800">${formatCurrency(cartTotals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500 font-medium">
                  <span>Impuestos (Incluidos):</span>
                  <span className="font-bold text-slate-800">${formatCurrency(cartTotals.ivaCollected)}</span>
                </div>
                <div className="flex justify-between text-slate-900 text-base border-t border-slate-100 pt-3">
                  <span className="font-black">Total</span>
                  <span className="font-black text-2xl text-slate-900">${formatCurrency(cartTotals.total)}</span>
                </div>
              </div>

              {/* Botón Principal y Acciones */}
              <div className="space-y-2.5 pt-1">
                {activeCart.length === 0 ? (
                  <button
                    disabled
                    className="w-full bg-slate-100 text-slate-400 font-bold py-3.5 rounded-2xl text-xs cursor-not-allowed text-center"
                  >
                    Agrega productos
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPaymentModal(true)}
                    className="w-full bg-amber-500 hover:bg-amber-600 text-white font-extrabold py-3.5 rounded-2xl transition-all text-sm shadow-md flex justify-center items-center gap-2 cursor-pointer active:scale-98"
                  >
                    <CheckCircle2 className="w-5 h-5" /> COBRAR ORDEN (${formatCurrency(cartTotals.total)})
                  </button>
                )}

                {activeCart.length > 0 && (
                  <>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleAbrirCuenta}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-2.5 rounded-xl transition-all text-xs cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                        title="Registrar esta comanda como cuenta abierta y ver en la pestaña Cuentas Abiertas"
                      >
                        <BookOpen className="w-4 h-4 text-amber-300" /> Abrir Cuenta
                      </button>

                      <button
                        type="button"
                        onClick={handleEnviarComandaCocina}
                        className="bg-slate-800 hover:bg-slate-900 text-white font-extrabold py-2 rounded-xl transition-all text-[11px] cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                        title="Enviar comanda a la pantalla KDS de Cocina y Barra e imprimir ticket"
                      >
                        <Printer className="w-3.5 h-3.5 text-amber-400" /> Mandar Comanda KDS
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setShowSplitModal(true)}
                        className="bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-extrabold py-2 rounded-xl transition-all text-[11px] cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Users className="w-3.5 h-3.5" /> Dividir Cuenta
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveCart([])
                          setEditingComandaId(null)
                        }}
                        className="bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 font-extrabold py-2 rounded-xl transition-all text-[11px] cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Cancelar
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barra Flotante Móvil para Ir a Comanda */}
      {activeTab === 'comandero' && activeCart.length > 0 && (
        <div className="lg:hidden fixed bottom-18 left-3 right-3 z-30 no-print">
          <button
            type="button"
            onClick={() => cartPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="w-full bg-slate-900 text-white rounded-2xl px-4 py-3 shadow-2xl border border-slate-700/80 flex items-center justify-between active:scale-[0.98] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="bg-amber-500 text-slate-950 font-black text-xs px-2.5 py-1 rounded-xl">
                {activeCart.reduce((s, i) => s + (i.quantity || 1), 0)}
              </span>
              <span className="text-xs font-extrabold tracking-tight">Ver Comanda Actual</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black text-amber-400">${formatCurrency(cartTotals.total || 0)}</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>
      )}

      {/* ── CUENTAS ABIERTAS TAB ── */}
      {activeTab === 'cuentas' && (
        <div id="cuentas-abiertas-panel" className="space-y-6 animate-in">
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h3 className="font-black text-xl text-slate-900 flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-blue-600" /> Cuentas Abiertas
                <span className="bg-blue-100 text-blue-800 text-xs font-black px-3 py-1 rounded-full">
                  {cuentasAbiertas.length} activas
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Gestión de cuentas activas en consumo. Desde aquí puedes imprimir pre-cuentas, agregar platillos o cobrar la cuenta.
              </p>
            </div>

            <button
              onClick={() => {
                setActiveCart([])
                setEditingComandaId(null)
                setActiveTab('comandero')
              }}
              className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold px-5 py-3 rounded-2xl text-xs shadow-md flex items-center gap-2 cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4" /> Abrir Nueva Cuenta en POS
            </button>
          </div>

          {cuentasAbiertas.length === 0 ? (
            <div className="bg-white rounded-3xl p-16 text-center border border-slate-100 shadow-sm space-y-4">
              <div className="w-20 h-20 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto">
                <BookOpen className="w-10 h-10" />
              </div>
              <h4 className="font-extrabold text-slate-800 text-lg">No hay cuentas abiertas activas</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Todas las ventas han sido cobradas o no hay consumos abiertos registrados.
              </p>
              <button
                onClick={() => setActiveTab('comandero')}
                className="bg-slate-900 text-white font-extrabold px-6 py-3 rounded-2xl text-xs cursor-pointer hover:bg-slate-800 transition-all inline-block"
              >
                Ir al Punto de Venta
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {cuentasAbiertas.map(account => {
                const itemsCount = (account.items || []).reduce((s, i) => s + (i.quantity || 1), 0)
                
                return (
                  <div key={account.id} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      {/* Header de la cuenta */}
                      <div className="flex justify-between items-start pb-3 border-b border-slate-100">
                        <div>
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">
                            {account.tipoServicio || 'Consumo'}
                          </span>
                          <h4 className="font-black text-slate-900 text-base">{account.nombreCuenta}</h4>
                        </div>
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">
                          {account.estado || 'abierta'}
                        </span>
                      </div>

                      {/* Info cajero y hora */}
                      <div className="flex justify-between text-xs text-slate-400 font-medium">
                        <span>Cajero: <strong className="text-slate-700">{account.cajero || 'General'}</strong></span>
                        <span>{itemsCount} platillos</span>
                      </div>

                      {/* Lista de platillos */}
                      <div className="space-y-2 max-h-40 overflow-y-auto db-scroll pr-1 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                        {(account.items || []).map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center text-xs">
                            <span className="font-extrabold text-slate-800 truncate pr-2">
                              {item.quantity}x {item.product?.nombre || 'Platillo'}
                            </span>
                            <span className="font-black text-slate-900">
                              ${formatCurrency((item.customPrice !== undefined ? item.customPrice : item.product?.precio || 0) * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Total */}
                      <div className="flex justify-between items-end pt-1">
                        <span className="text-xs font-bold text-slate-400 uppercase">Total a Cobrar</span>
                        <span className="text-2xl font-black text-slate-900">${formatCurrency(account.total || 0)}</span>
                      </div>
                    </div>

                    {/* Botones de Acción para Cuentas Abiertas */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const computedTotal = account.total || (account.items || []).reduce((s, i) => s + ((i.customPrice !== undefined ? i.customPrice : i.product?.precio || 0) * (i.quantity || 1)), 0)
                            const computedIva = account.iva !== undefined ? account.iva : (computedTotal * 0.16 / 1.16)
                            const computedSubtotal = account.subtotal !== undefined ? account.subtotal : (computedTotal - computedIva)
                            printPrecuentaTicket(
                              account.items || [],
                              { subtotal: computedSubtotal, ivaCollected: computedIva, total: computedTotal },
                              { numero: account.nombreCuenta },
                              account.cajero || 'General',
                              perfilNegocio || {}
                            )
                            showMessage(`Pre-cuenta impresa para ${account.nombreCuenta}.`, 'info')
                          }}
                          className="bg-slate-800 hover:bg-slate-900 text-white font-extrabold py-2.5 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                        >
                          <Printer className="w-3.5 h-3.5 text-amber-400" /> Pre-cuenta
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveCart(account.items || [])
                            setEditingComandaId(account.id)
                            setActiveTab('comandero')
                            showMessage(`Cargada ${account.nombreCuenta} en el POS para agregar platillos.`, 'info')
                          }}
                          className="bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-extrabold py-2.5 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" /> Agregar
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCart(account.items || [])
                            setEditingComandaId(account.id)
                            handleOpenPaymentModal()
                          }}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-black py-2.5 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-1.5 transition-all shadow-sm"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Cobrar
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingAccount(account)}
                          className="bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 font-extrabold py-2.5 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Cancelar
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── CORTES Y TURNO TAB ── */}
      {activeTab === 'cortes' && hasPermission(usuarioLogueado, 'ventas_cortes') && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-2 animate-in">
          <div className="glass-card p-6 rounded-3xl bg-white border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
              <h3 className="text-base font-black text-slate-800 uppercase tracking-wide">Turno Activo</h3>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-semibold">Cajero</span>
                <span className="font-extrabold text-slate-800 uppercase">{activeShift.cajero}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-semibold">Fondo de Apertura</span>
                <span className="font-extrabold text-slate-800">${formatCurrency(activeShift.fondoApertura)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 font-semibold">Ventas del Turno</span>
                <span className="font-extrabold text-blue-600">${formatCurrency(ventasDelTurno)}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 font-semibold">Efectivo Esperado</span>
                <span className="font-black text-emerald-600">${formatCurrency(totalEsperado)}</span>
              </div>
            </div>
          </div>

          <div className="glass-card p-6 rounded-3xl bg-white border border-indigo-100 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                <Calculator className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-slate-800">Arqueo Físico & Z-Report</h3>
              <p className="text-xs text-slate-500 mt-1">
                Realiza conteo de billetes y monedas, revisa diferencias y genera el reporte Z del turno.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCorteCajaModal(true)}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white hover:bg-indigo-700 px-4 py-3 rounded-2xl font-black cursor-pointer transition-all shadow-md text-sm"
            >
              <Calculator className="w-4 h-4" /> Abrir Arqueo Z-Report
            </button>
          </div>

          <div className="glass-card p-6 rounded-3xl bg-white border border-rose-100 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-slate-800">Cierre Ciego de Caja</h3>
              <p className="text-xs text-slate-500 mt-1">
                Registra el efectivo contado sin mostrar el esperado antes de confirmar y cierra el turno actual.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCierreCiegoModal(true)}
              className="w-full flex items-center justify-center gap-2 bg-rose-600 text-white hover:bg-rose-700 px-4 py-3 rounded-2xl font-black cursor-pointer transition-all shadow-md text-sm"
            >
              <Lock className="w-4 h-4 text-amber-300" /> Iniciar Cierre Ciego
            </button>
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

      {/* ── COBRO MODAL (PAGO DETALLE INTUITIVO & TÁCTIL) ── */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[120] flex items-center justify-center animate-in no-print p-3 sm:p-6">
          <div className="bg-white p-6 sm:p-8 rounded-[2.5rem] w-full max-w-5xl shadow-2xl m-2 flex flex-col max-h-[94vh]">
            {/* Modal Header */}
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
              <h3 className="font-black text-2xl flex items-center gap-3 text-slate-800">
                <CheckCircle2 className="w-7 h-7 text-blue-600" /> Detalle de Pago y Cobro
              </h3>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="text-slate-400 hover:text-slate-700 font-black text-2xl p-1.5 rounded-xl transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleChargeOrder} className="overflow-y-auto flex-1 pr-1">
              {/* 2-Column Grid Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* ── LEFT COLUMN: RESUMEN DE COBRO Y FORMAS DE PAGO ── */}
                <div className="lg:col-span-6 space-y-4">
                  {/* Total Banner */}
                  <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-950 text-white p-5 rounded-3xl shadow-md relative overflow-hidden flex justify-between items-center">
                    <div>
                      <span className="text-indigo-300 font-black text-[10px] uppercase tracking-widest block mb-0.5">Monto Total a Liquidar {parseFloat(propinaVal) > 0 ? '(con Propina)' : ''}</span>
                      <span className="text-slate-300 text-xs font-semibold">Consumo: ${formatCurrency(cartTotals.total)} {parseFloat(propinaVal) > 0 ? `| Propina: +$${formatCurrency(parseFloat(propinaVal))}` : ''}</span>
                    </div>
                    <span className="font-black text-3xl sm:text-4xl text-amber-400 tracking-tight">${formatCurrency(totalConPropina)}</span>
                  </div>

                  {/* Método de pago tabs */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-1.5">Método de Pago</label>
                    <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-2xl">
                      {['efectivo', 'tarjeta', 'mixto'].map(m => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setPagoMetodo(m)
                            if (m === 'tarjeta') {
                              setPagoEfectivoInput(cartTotals.total.toFixed(2))
                            } else if (m === 'efectivo') {
                              setPagoEfectivoInput('')
                            }
                          }}
                          className={`py-3 rounded-xl text-xs sm:text-sm font-extrabold capitalize transition-all cursor-pointer ${
                            pagoMetodo === m
                              ? 'bg-white text-slate-900 shadow-md scale-[1.01]'
                              : 'text-slate-500 hover:text-slate-800 hover:bg-white/60'
                          }`}
                        >
                          {m === 'efectivo' ? '💵 Efectivo' : m === 'tarjeta' ? '💳 Tarjeta' : '🔄 Mixto'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mixed Payment Details */}
                  {pagoMetodo === 'mixto' && (
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 animate-in fade-in duration-200">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Pago Efectivo</label>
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
                              className="w-full bg-white border border-slate-200 pl-7 pr-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-xs font-bold"
                              placeholder="0.00"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Tarjeta (Restante)</label>
                          <div className="text-base font-black text-slate-800 bg-white px-3 py-2 rounded-xl border border-slate-200">
                            ${formatCurrency(totalTarjetaEsperado)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Card Split Options */}
                  {pagoMetodo !== 'efectivo' && (
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700">Dividir pago con tarjeta (Partes)</span>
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
                            <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Número de Tarjetas</label>
                            <select
                              value={tarjetaPartesCount}
                              onChange={e => handlePartesCountChange(parseInt(e.target.value))}
                              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-extrabold outline-none cursor-pointer"
                            >
                              <option value={2}>2 Partes</option>
                              <option value={3}>3 Partes</option>
                              <option value={4}>4 Partes</option>
                            </select>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {tarjetaPartesValores.map((val, idx) => (
                              <div key={idx}>
                                <label className="block text-[9px] font-extrabold text-slate-400 uppercase mb-1">Tarjeta {idx + 1}</label>
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">$</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    required
                                    value={val}
                                    onChange={e => handlePartValueChange(idx, e.target.value)}
                                    onFocus={e => e.target.select()}
                                    className="w-full bg-white border border-slate-200 pl-6 pr-2 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-blue-200 text-xs font-bold"
                                    placeholder="0.00"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          {tarjetaPartesDifieren && (
                            <p className="text-[10px] font-bold text-red-500 bg-red-50 p-2 rounded-lg border border-red-200">
                              ⚠️ La suma de las partes (${formatCurrency(sumPartesTarjeta)}) no coincide con el total.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tip Input & Presets */}
                  <div className="space-y-2.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <div className="flex justify-between items-center">
                      <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Propina Sugerida</label>
                      <div className="flex gap-1">
                        {[10, 15, 20].map(pct => {
                          const tipAmt = (cartTotals.total * (pct / 100)).toFixed(2)
                          return (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setPropinaVal(tipAmt)}
                              className="px-2.5 py-0.5 bg-white hover:bg-indigo-600 hover:text-white text-slate-700 border border-slate-200 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer"
                            >
                              {pct}% (${tipAmt})
                            </button>
                          )
                        })}
                        <button
                          type="button"
                          onClick={() => setPropinaVal('')}
                          className="px-2 py-0.5 bg-white hover:bg-slate-200 text-slate-500 border border-slate-200 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                        >
                          0%
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">$</span>
                      <input
                        type="number"
                        step="0.01"
                        value={propinaVal}
                        onChange={e => setPropinaVal(e.target.value)}
                        onFocus={e => e.target.select()}
                        className="w-full bg-white border border-slate-200 pl-7 pr-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-xs font-bold"
                        placeholder="0.00"
                        min="0"
                      />
                    </div>
                  </div>

                  {/* Auto-print Ticket Checkbox */}
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoPrintTicket}
                        onChange={e => setAutoPrintTicket(e.target.checked)}
                        className="w-4 h-4 text-blue-600 rounded cursor-pointer accent-blue-600"
                      />
                      <span>Imprimir Ticket de Venta al Confirmar</span>
                    </label>
                    <span className="text-[10px] font-extrabold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">🖨️ Térmica</span>
                  </div>
                </div>


                {/* ── RIGHT COLUMN: CALCULADORA TÁCTIL (NUMPAD & CAMBIO DINÁMICO) ── */}
                <div className="lg:col-span-6 bg-slate-50 p-5 rounded-3xl border border-slate-200 flex flex-col justify-between space-y-4">
                  
                  {/* Dynamic Change / Balance Display Header */}
                  {(() => {
                    const rawEfectivo = parseFloat(pagoEfectivoInput) || 0
                    const dif = rawEfectivo - totalConPropina
                    const isEnough = rawEfectivo >= totalConPropina

                    if (pagoMetodo === 'tarjeta') {
                      return (
                        <div className="bg-blue-600 text-white p-4 rounded-2xl text-center shadow-sm">
                          <span className="text-[10px] font-black uppercase tracking-widest opacity-80 block">Cobro con Tarjeta Bancaria</span>
                          <span className="text-2xl font-black">${formatCurrency(totalConPropina)}</span>
                        </div>
                      )
                    }

                    if (isEnough && rawEfectivo > 0) {
                      return (
                        <div className="bg-emerald-600 text-white p-4 rounded-2xl text-center shadow-md animate-in fade-in duration-200">
                          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200 block">Cambio a Entregar</span>
                          <span className="text-3xl font-black tracking-tight">${formatCurrency(dif)}</span>
                        </div>
                      )
                    } else {
                      return (
                        <div className="bg-amber-500 text-white p-4 rounded-2xl text-center shadow-sm">
                          <span className="text-[10px] font-black uppercase tracking-widest text-amber-100 block">Efectivo Recibido / Faltante</span>
                          <span className="text-2xl font-black">${formatCurrency(rawEfectivo)} {dif < 0 && <span className="text-xs font-extrabold opacity-90">(Faltan ${formatCurrency(Math.abs(dif))})</span>}</span>
                        </div>
                      )
                    }
                  })()}

                  {/* Quick Billetes Shortcuts */}
                  {(pagoMetodo === 'efectivo' || pagoMetodo === 'mixto') && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Acceso Rápido Billetes</span>
                      
                      {/* Direct Billete Set */}
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {[50, 100, 200, 500, 1000].map(val => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setPagoEfectivoInput(val.toString())}
                            className="py-2.5 bg-white border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-slate-800 rounded-xl text-xs font-black transition-all cursor-pointer shadow-2xs hover:scale-105"
                          >
                            ${val}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => handleNumpadKey('EXACTO')}
                          className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase transition-all cursor-pointer shadow-sm"
                        >
                          EXACTO
                        </button>
                      </div>

                      {/* Cumulative Add Billetes */}
                      <div className="grid grid-cols-4 gap-1.5">
                        {['+50', '+100', '+200', '+500'].map(addKey => (
                          <button
                            key={addKey}
                            type="button"
                            onClick={() => handleNumpadKey(addKey)}
                            className="py-1.5 bg-slate-200/80 hover:bg-slate-300 text-slate-700 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer"
                          >
                            {addKey}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Integrated Touch Numpad Grid */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Teclado Táctil POS</span>
                    <div className="grid grid-cols-3 gap-2">
                      {['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', '⌫'].map(k => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleNumpadKey(k)}
                          className={`py-3.5 rounded-2xl font-black text-lg transition-all cursor-pointer shadow-2xs active:scale-95 ${
                            k === '⌫'
                              ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                              : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Confirm Bottom Action Bar */}
              <div className="flex gap-4 pt-4 mt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="flex-1 py-4 bg-slate-200 text-slate-700 rounded-2xl font-extrabold text-sm hover:bg-slate-300 transition-all cursor-pointer text-center"
                >
                  CANCELAR
                </button>
                <button
                  type="submit"
                  onClick={handleChargeOrder}
                  disabled={tarjetaPartesDifieren}
                  className="flex-[2] py-4 bg-blue-600 text-white rounded-2xl font-black text-base hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-6 h-6" /> CONFIRMAR Y COBRAR (${formatCurrency(totalConPropina)})
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── ADMINISTRATOR AUTHORIZATION MODAL ── */}
      {showAdminAuthModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[130] flex items-center justify-center animate-in no-print p-4">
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
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[120] flex items-center justify-center animate-in no-print p-4">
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
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[150] flex items-center justify-center animate-in no-print p-4 sm:p-6">
          <div className="bg-white rounded-3xl w-full max-w-4xl lg:max-w-5xl overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white px-8 py-5 flex justify-between items-center border-b border-slate-800">
              <h3 className="font-black text-lg sm:text-xl flex items-center gap-2.5 tracking-tight">
                <Utensils className="w-5 h-5 text-amber-400" /> Personalizar: {personalizingProduct.nombre}
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-black w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-800"
              >
                &times;
              </button>
            </div>
            
            <div className="p-8 space-y-8 max-h-[75vh] overflow-y-auto db-scroll">
              {/* EXTRAS */}
              {personalizingProduct.extras && personalizingProduct.extras.length > 0 && (
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Extras Disponibles</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                          className={`p-4 rounded-2xl border text-left text-sm transition-all flex justify-between items-center cursor-pointer ${
                            isSelected 
                              ? 'bg-amber-50 border-amber-400 text-amber-950 font-black shadow-md ring-2 ring-amber-200' 
                              : 'bg-slate-50/80 border-slate-200 text-slate-700 font-bold hover:border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          <span>{extra.nombre}</span>
                          <span className="font-black text-amber-700 ml-2">+${formatCurrency(extra.precio || 0)}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* CAMBIOS DE INGREDIENTES */}
              {personalizingProduct.cambios && personalizingProduct.cambios.length > 0 && (
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Cambios de Ingredientes</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                          className={`p-4 rounded-2xl border text-left text-sm font-bold transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-950 font-black shadow-md ring-2 ring-indigo-200' 
                              : 'bg-slate-50/80 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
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
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">Preferencia de Preparación</h4>
                  <div className="flex flex-wrap gap-3">
                    {personalizingProduct.preferencias.map((pref, idx) => {
                      const isSelected = selectedPreferencia === pref
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedPreferencia(pref)}
                          className={`px-5 py-3 rounded-2xl border text-sm font-bold transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-black shadow-md ring-2 ring-emerald-200' 
                              : 'bg-slate-50/80 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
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
              <div className="flex justify-between items-center border-t border-slate-100 pt-6">
                <span className="text-base font-extrabold text-slate-800">Cantidad de platillos</span>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setPersonalizeQty(q => Math.max(1, q - 1))}
                    className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center hover:bg-slate-200 cursor-pointer font-black text-xl shadow-xs"
                  >
                    -
                  </button>
                  <span className="font-black text-slate-900 text-xl w-10 text-center">{personalizeQty}</span>
                  <button
                    type="button"
                    onClick={() => setPersonalizeQty(q => q + 1)}
                    className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center hover:bg-slate-200 cursor-pointer font-black text-xl shadow-xs"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 px-8 py-5 flex items-center justify-between border-t border-slate-200">
              <div className="text-left">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total acumulado</p>
                <p className="font-black text-2xl text-slate-900">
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
                className="bg-amber-500 hover:bg-amber-600 text-white font-extrabold px-8 py-4 rounded-2xl text-sm transition-all shadow-lg shadow-amber-200 flex items-center gap-2 cursor-pointer active:scale-98"
              >
                AGREGAR AL CARRITO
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

      {/* MODAL PERSONALIZADO ABRIR CUENTA */}
      {showAbrirCuentaModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[160] flex items-center justify-center p-4 animate-in no-print">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white px-8 py-5 flex justify-between items-center border-b border-slate-800">
              <h3 className="font-black text-lg sm:text-xl flex items-center gap-2.5">
                <BookOpen className="w-6 h-6 text-amber-400" /> Abrir / Guardar Cuenta
              </h3>
              <button
                type="button"
                onClick={() => setShowAbrirCuentaModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-black w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-800"
              >
                &times;
              </button>
            </div>

            <div className="p-8 space-y-6">
              {/* Selector de Modo: Referencia Rápida | Directorio | Nuevo Cliente */}
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1.5 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setAccountClientMode('referencia')}
                  className={`py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    accountClientMode === 'referencia' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Utensils className="w-3.5 h-3.5 text-amber-400" /> Referencia Libre
                </button>

                <button
                  type="button"
                  onClick={() => setAccountClientMode('directorio')}
                  className={`py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    accountClientMode === 'directorio' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-blue-400" /> Directorio ({clientes.length})
                </button>

                <button
                  type="button"
                  onClick={() => setAccountClientMode('nuevo')}
                  className={`py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    accountClientMode === 'nuevo' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" /> Nuevo Cliente
                </button>
              </div>

              {/* MODO 1: REFERENCIA LIBRE */}
              {accountClientMode === 'referencia' && (
                <form onSubmit={handleConfirmAbrirCuenta} className="space-y-6">
                  <div>
                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest block mb-2">
                      Nombre o Referencia de la Cuenta
                    </label>
                    <input
                      type="text"
                      value={accountNameInput}
                      onChange={e => {
                        setAccountNameInput(e.target.value)
                        setSelectedClientObj(null)
                      }}
                      placeholder="Ej: Cuenta #1, Sofía, Mesa 4, Barra 2..."
                      className="w-full bg-slate-50 border-2 border-slate-200 px-5 py-4 rounded-2xl outline-none focus:border-amber-500 focus:bg-white font-extrabold text-base text-slate-800 transition-all shadow-inner"
                      autoFocus
                      required
                    />
                    <p className="text-xs text-slate-400 mt-2">
                      Referencia libre para consumo en local, mesa o rápida.
                    </p>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex justify-between items-center text-sm font-bold">
                    <span className="text-slate-500">Monto actual acumulado:</span>
                    <span className="text-xl font-black text-slate-900">${formatCurrency(cartTotals.total)}</span>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAbrirCuentaModal(false)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-4 rounded-2xl text-sm transition-all cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-2 bg-amber-500 hover:bg-amber-600 text-white font-black py-4 rounded-2xl text-sm transition-all shadow-lg shadow-amber-200 cursor-pointer active:scale-98"
                    >
                      GUARDAR Y VER EN CUENTAS
                    </button>
                  </div>
                </form>
              )}

              {/* MODO 2: SELECCIONAR CLIENTE DEL DIRECTORIO */}
              {accountClientMode === 'directorio' && (
                <form onSubmit={handleConfirmAbrirCuenta} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-widest block">
                      Buscar en Directorio de Clientes
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={clientSearchQuery}
                        onChange={e => setClientSearchQuery(e.target.value)}
                        placeholder="Buscar por nombre o teléfono..."
                        className="w-full bg-slate-50 border border-slate-200 pl-11 pr-4 py-3 rounded-2xl outline-none focus:ring-2 focus:ring-blue-100 text-sm font-bold text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="max-h-56 overflow-y-auto db-scroll space-y-2 border border-slate-100 p-2 rounded-2xl bg-slate-50/50">
                    {clientes.filter(c => (c.nombre || '').toLowerCase().includes(clientSearchQuery.toLowerCase()) || (c.telefono || '').includes(clientSearchQuery)).length === 0 ? (
                      <div className="text-center py-6 text-slate-400 text-xs font-medium">
                        No se encontraron clientes en el directorio.
                      </div>
                    ) : (
                      clientes
                        .filter(c => (c.nombre || '').toLowerCase().includes(clientSearchQuery.toLowerCase()) || (c.telefono || '').includes(clientSearchQuery))
                        .map(cli => {
                          const isSelected = selectedClientObj?.id === cli.id
                          return (
                            <div
                              key={cli.id}
                              onClick={() => {
                                setSelectedClientObj(cli)
                                setAccountNameInput(cli.nombre)
                              }}
                              className={`p-3 rounded-xl border transition-all cursor-pointer flex justify-between items-center ${
                                isSelected 
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-md font-bold' 
                                  : 'bg-white border-slate-200 text-slate-800 hover:border-blue-300'
                              }`}
                            >
                              <div>
                                <h5 className="font-extrabold text-sm">{cli.nombre}</h5>
                                <p className={`text-xs ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                                  {cli.telefono || cli.email || 'Sin teléfono'} {cli.direccion ? `• ${cli.direccion}` : ''}
                                </p>
                              </div>
                              {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-300" />}
                            </div>
                          )
                        })
                    )}
                  </div>

                  {selectedClientObj && (
                    <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-xs font-extrabold text-emerald-900 flex justify-between items-center">
                      <span>Cliente Seleccionado: <strong>{selectedClientObj.nombre}</strong></span>
                      <span className="bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded text-[10px]">Listo</span>
                    </div>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAbrirCuentaModal(false)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-4 rounded-2xl text-sm transition-all cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={!selectedClientObj}
                      className={`flex-2 font-black py-4 rounded-2xl text-sm transition-all shadow-lg cursor-pointer ${
                        selectedClientObj 
                          ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-200 active:scale-98' 
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      ASIGNAR CLIENTE Y GUARDAR
                    </button>
                  </div>
                </form>
              )}

              {/* MODO 3: REGISTRAR CLIENTE RÁPIDO */}
              {accountClientMode === 'nuevo' && (
                <form onSubmit={handleQuickAddClient} className="space-y-4">
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Nombre Completo *</label>
                      <input
                        type="text"
                        value={newClientForm.nombre}
                        onChange={e => setNewClientForm(prev => ({ ...prev, nombre: e.target.value }))}
                        placeholder="Ej: Sofía Ramírez"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-sm font-bold text-slate-800"
                        required
                        autoFocus
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Teléfono</label>
                        <input
                          type="text"
                          value={newClientForm.telefono}
                          onChange={e => setNewClientForm(prev => ({ ...prev, telefono: e.target.value }))}
                          placeholder="Ej: 555-123-4567"
                          className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-sm font-bold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Correo Electrónico</label>
                        <input
                          type="email"
                          value={newClientForm.email}
                          onChange={e => setNewClientForm(prev => ({ ...prev, email: e.target.value }))}
                          placeholder="ejemplo@email.com"
                          className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-sm font-bold text-slate-800"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Dirección / Notas de Entrega</label>
                      <input
                        type="text"
                        value={newClientForm.direccion}
                        onChange={e => setNewClientForm(prev => ({ ...prev, direccion: e.target.value }))}
                        placeholder="Ej: Av. Juárez #450 Int 3"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-sm font-bold text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setAccountClientMode('referencia')}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-4 rounded-2xl text-sm transition-all cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-4 rounded-2xl text-sm transition-all shadow-lg shadow-emerald-200 cursor-pointer active:scale-98"
                    >
                      REGISTRAR CLIENTE Y SELECCIONAR
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL PERSONALIZADO DOMICILIO */}
      {showDomicilioRefModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[160] flex items-center justify-center p-4 animate-in no-print">
          <div className="bg-white rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white px-8 py-5 flex justify-between items-center border-b border-slate-800">
              <h3 className="font-black text-lg sm:text-xl flex items-center gap-2.5">
                <Utensils className="w-6 h-6 text-emerald-400" /> Referencia para Envío a Domicilio
              </h3>
              <button
                type="button"
                onClick={() => setShowDomicilioRefModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-black w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-800"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleConfirmDomicilioRef} className="p-8 space-y-6">
              <div>
                <label className="text-xs font-black text-slate-500 uppercase tracking-widest block mb-2">
                  Nombre del Cliente, Dirección o Teléfono
                </label>
                <input
                  type="text"
                  value={domicilioRefInput}
                  onChange={e => setDomicilioRefInput(e.target.value)}
                  placeholder="Ej: Juan Pérez - Av. Hidalgo #123 (Cel: 555-123-4567)"
                  className="w-full bg-slate-50 border-2 border-slate-200 px-5 py-4 rounded-2xl outline-none focus:border-emerald-500 focus:bg-white font-extrabold text-base text-slate-800 transition-all shadow-inner"
                  autoFocus
                />
                <p className="text-xs text-slate-400 mt-2">
                  Esta información aparecerá en los tickets de comanda y producción para el repartidor.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setTipoServicio('Domicilio')
                    setShowDomicilioRefModal(false)
                  }}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-4 rounded-2xl text-sm transition-all cursor-pointer"
                >
                  Omitir Detalle
                </button>
                <button
                  type="submit"
                  className="flex-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-4 rounded-2xl text-sm transition-all shadow-lg shadow-emerald-200 cursor-pointer active:scale-98"
                >
                  GUARDAR REFERENCIA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PERSONALIZADO CONFIRMAR CANCELACIÓN */}
      {deletingAccount && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[160] flex items-center justify-center p-4 animate-in no-print">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="bg-rose-900 text-white px-8 py-5 flex justify-between items-center border-b border-rose-800">
              <h3 className="font-black text-lg sm:text-xl flex items-center gap-2.5">
                <AlertCircle className="w-6 h-6 text-rose-300" /> Cancelar Cuenta Abierta
              </h3>
              <button
                type="button"
                onClick={() => setDeletingAccount(null)}
                className="text-rose-300 hover:text-white transition-colors cursor-pointer text-2xl font-black w-8 h-8 flex items-center justify-center rounded-xl hover:bg-rose-800"
              >
                &times;
              </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-rose-900 space-y-2">
                <h4 className="font-black text-base flex items-center gap-2">
                  ¿Está seguro de cancelar la cuenta "{deletingAccount.nombreCuenta}"?
                </h4>
                <p className="text-xs text-rose-700">
                  Esta acción eliminará la cuenta abierta por un valor de <strong>${formatCurrency(deletingAccount.total || 0)}</strong>. No se puede deshacer.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingAccount(null)}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-4 rounded-2xl text-sm transition-all cursor-pointer"
                >
                  No, Conservar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteAccount}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-black py-4 rounded-2xl text-sm transition-all shadow-lg shadow-rose-200 cursor-pointer active:scale-98"
                >
                  SÍ, CANCELAR CUENTA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

