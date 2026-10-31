import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { GRUPOS, UNIDADES, formatCurrency, formatDateES, TIPOS_EVENTO, ALERGENOS, safeParseFloat } from '../../utils/formatters'
import { printCotizacion, printListaCompras, printCotizacionCliente, printPrepListCocina } from '../../utils/printUtils'
import { calcEventoNeeded, calcEventoTotals, calcEventoPrepList } from '../../utils/calculations'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, ShoppingCart, DollarSign, Copy, Boxes, Users, TrendingUp, Sparkles, CheckCircle2, Layers, AlertTriangle, TrendingDown, LayoutGrid, List, FileText, Check, Clock, Upload, Paperclip, Eye, CreditCard, Wallet, ArrowRight, X, ChefHat, UtensilsCrossed, AlertOctagon, AlignLeft } from 'lucide-react'

export default function EventosSection() {
  const {
    eventos,
    productos,
    servicios,
    insumos,
    subRecetas,
    clientes,
    addCliente,
    perfilNegocio,
    addVenta,
    addEvento,
    updateEvento,
    addRequisicion,
    addProduccion,
    deleteItem,
    showMessage
  } = useApp()

  // Navigation / Views states
  const [showDetail, setShowDetail] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)
  const [viewMode, setViewMode] = useState('table') // 'table' or 'kanban'
  const [detailTab, setDetailTab] = useState('cot') // 'cot' or 'calc'

  // Form states
  const [nombre, setNombre] = useState('')
  const [folio, setFolio] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [hora, setHora] = useState('')
  const [tipo, setTipo] = useState('')
  const [pax, setPax] = useState('')
  const [cliente, setCliente] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [montoPagado, setMontoPagado] = useState('')
  const [showClienteDropdown, setShowClienteDropdown] = useState(false)
  const [tel, setTel] = useState('')
  const [email, setEmail] = useState('')
  const [direccion, setDireccion] = useState('')
  const [estadoPago, setEstadoPago] = useState('Pendiente')
  const [metodoPago, setMetodoPago] = useState('efectivo')
  const [servicioPct, setServicioPct] = useState(0)
  const [impuestoPct, setImpuestoPct] = useState(0)
  const [descuentoPct, setDescuentoPct] = useState(0)
  const [items, setItems] = useState([]) // Array of { prodId, qty, itemType: 'prod'|'serv', id }
  const [ventasGeneradas, setVentasGeneradas] = useState(false)

  // Item selector states
  const [searchItemQuery, setSearchItemQuery] = useState('')
  const [showItemDropdown, setShowItemDropdown] = useState(false)
  const [selectedItemId, setSelectedItemId] = useState('')
  const [selectedItemType, setSelectedItemType] = useState('prod')
  const [addItemQty, setAddItemQty] = useState('1')

  // Search/Filters in List View
  const [search, setSearch] = useState('')

  // Pipeline tab filter: 'all' | 'pendiente' | 'confirmado' | 'completado'
  const [pipelineTab, setPipelineTab] = useState('all')

  // Anticipo Modal states
  const [showAnticipoModal, setShowAnticipoModal] = useState(false)
  const [anticipoEvento, setAnticipoEvento] = useState(null)
  const [anticipoMonto, setAnticipoMonto] = useState('')
  const [anticipoMetodo, setAnticipoMetodo] = useState('transferencia')
  const [anticipoComprobante, setAnticipoComprobante] = useState(null)
  const [anticipoComprobanteNombre, setAnticipoComprobanteNombre] = useState('')
  const [anticipoNotas, setAnticipoNotas] = useState('')

  // Proof Viewer Modal state
  const [viewProofModal, setViewProofModal] = useState({ open: false, url: null, name: '' })

  // Prep-List Modal states
  const [showPrepListModal, setShowPrepListModal] = useState(false)
  const [prepListEvento, setPrepListEvento] = useState(null)
  const [checkedPrepItems, setCheckedPrepItems] = useState({})

  // Print Quote Modal State
  const [printModal, setPrintModal] = useState({
    open: false,
    evento: null,
    docType: 'cliente', // 'cliente' | 'interna'
    showDescriptions: true
  })

  const [showDescriptionsPref, setShowDescriptionsPref] = useState(() => {
    try {
      const saved = localStorage.getItem('costmaster_print_quote_show_desc')
      return saved !== null ? saved === 'true' : true
    } catch {
      return true
    }
  })

  function handleOpenPrintModal(ev, defaultDocType = 'cliente') {
    if (!ev) return
    setPrintModal({
      open: true,
      evento: ev,
      docType: defaultDocType,
      showDescriptions: showDescriptionsPref
    })
  }

  function handleExecutePrint() {
    if (!printModal.evento) return
    const ev = printModal.evento
    const opts = { showDescriptions: printModal.showDescriptions }

    try {
      localStorage.setItem('costmaster_print_quote_show_desc', String(printModal.showDescriptions))
    } catch (e) {
      console.warn('Could not save print preference:', e)
    }
    setShowDescriptionsPref(printModal.showDescriptions)

    if (printModal.docType === 'interna') {
      printCotizacion(ev, productos, servicios, perfilNegocio, opts)
    } else {
      const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
      printCotizacionCliente(ev, perfilNegocio, t, productos, servicios, opts)
    }
    setPrintModal(prev => ({ ...prev, open: false }))
  }

  function handleOpenPrepList(ev) {
    setPrepListEvento(ev)
    setCheckedPrepItems({})
    setShowPrepListModal(true)
  }

  function togglePrepItem(id) {
    setCheckedPrepItems(prev => ({ ...prev, [id]: !prev[id] }))
  }

  async function handleInjectProduccionOrders(evento) {
    const { subRecetasNeeded: subRecetaTotals } = calcEventoPrepList(evento?.items || [], productos, subRecetas, insumos)

    const srKeys = Object.keys(subRecetaTotals)
    if (srKeys.length === 0) {
      showMessage('No hay sub-recetas registradas en este evento para enviar a Producción.')
      return
    }

    let createdCount = 0
    for (const srId of srKeys) {
      const sr = subRecetas.find(s => s.id === srId)
      if (sr) {
        const cant = subRecetaTotals[srId]
        await addProduccion({
          fecha: new Date().toISOString().split('T')[0],
          subRecetaId: sr.id,
          subRecetaNombre: sr.nombre,
          cantidad: cant,
          unidadMedida: sr.unidadMedida || 'lt',
          costoTotal: (sr.costoUnitario || 0) * cant,
          observaciones: `Orden generada desde Evento: ${evento.nombre} (${evento.folio || 'COT-' + evento.id})`,
          estado: 'Pendiente'
        })
        createdCount++
      }
    }

    showMessage(`👨‍🍳 Se generaron ${createdCount} órdenes de producción en el Módulo de Producciones.`, 'success')
  }

  function handleOpenAnticipoModal(ev) {
    const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
    const defMonto = ev.montoAnticipo || ev.montoPagado || (t.totalGeneral * 0.5)
    setAnticipoEvento(ev)
    setAnticipoMonto(defMonto ? defMonto.toString() : '')
    setAnticipoMetodo(ev.metodoPago || 'transferencia')
    setAnticipoComprobante(ev.comprobantePago || null)
    setAnticipoComprobanteNombre(ev.comprobanteNombre || '')
    setAnticipoNotas(ev.notasAnticipo || '')
    setShowAnticipoModal(true)
  }

  async function handleSaveAnticipo() {
    if (!anticipoEvento) return
    const montoNum = parseFloat(anticipoMonto) || 0
    const t = calcEventoTotals(anticipoEvento.items || [], productos, servicios, anticipoEvento.descuento || 0, anticipoEvento.impuesto || 0, anticipoEvento.servicio || 0)
    const pct = t.totalGeneral > 0 ? (montoNum / t.totalGeneral) * 100 : 0
    const nuevoEstado = pct >= 100 ? 'Pagado 100%' : 'Anticipo'

    const updatedData = {
      ...anticipoEvento,
      estadoPago: nuevoEstado,
      montoPagado: montoNum,
      montoAnticipo: montoNum,
      porcentajeAnticipo: pct,
      metodoPago: anticipoMetodo,
      comprobantePago: anticipoComprobante,
      comprobanteNombre: anticipoComprobanteNombre,
      notasAnticipo: anticipoNotas,
      fechaAnticipo: new Date().toISOString()
    }

    await updateEvento(anticipoEvento.id, updatedData)
    setShowAnticipoModal(false)
    showMessage(`✅ Anticipo de $${formatCurrency(montoNum)} (${pct.toFixed(1)}%) registrado correctamente.`, 'success')
  }

  // Quick Duplicate Quotation / Event
  function handleDuplicate(ev) {
    const folioNum = Math.floor(100000 + Math.random() * 900000)
    setEditingId(null)
    setViewOnly(false)
    setNombre(`${ev.nombre || 'Cotización'} (Copia)`)
    setFolio(`COT-${folioNum}`)
    setFecha(new Date().toISOString().split('T')[0])
    setHora(ev.hora || '')
    setTipo(ev.tipo || '')
    setPax(ev.pax ? ev.pax.toString() : '')
    setCliente(ev.cliente || '')
    setClienteId(ev.clienteId || '')
    setMontoPagado('0')
    setTel(ev.tel || '')
    setEmail(ev.email || '')
    setDireccion(ev.direccion || '')
    setEstadoPago('Pendiente')
    setMetodoPago(ev.metodoPago || 'efectivo')
    setServicioPct(ev.servicio || 0)
    setImpuestoPct(ev.impuesto || 0)
    setDescuentoPct(ev.descuento || 0)
    setItems(ev.items ? JSON.parse(JSON.stringify(ev.items)) : [])
    setVentasGeneradas(false)
    setDetailTab('cot')
    setShowDetail(true)
    showMessage(`📋 Cotización duplicada como "${ev.nombre} (Copia)".`, 'success')
  }

  // Export ingredient explosion directly to Warehouse Requisition
  async function handleExportToRequisicion() {
    const ingKeys = Object.keys(neededIngredients)
    if (ingKeys.length === 0) {
      showMessage('No hay insumos requeridos en este evento para exportar.')
      return
    }

    const reqItems = ingKeys.map(insId => {
      const ins = insumos.find(i => i.id === insId)
      return {
        insumoId: insId,
        nombre: ins?.nombre || 'Insumo',
        unidad: ins?.unidad || ins?.unidadBase || 'unidad',
        cantidad: neededIngredients[insId],
        costoUnitario: ins?.costo || 0,
        subtotal: (ins?.costo || 0) * neededIngredients[insId]
      }
    })

    const newReqData = {
      folio: `REQ-${Math.floor(100000 + Math.random() * 900000)}`,
      fecha: new Date().toISOString().split('T')[0],
      solicitante: 'Cotizador Banquete',
      area: 'Cocina',
      items: reqItems,
      estado: 'Pendiente',
      origen: `Cotización ${folio || nombre}`,
      notas: `Insumos calculados para evento "${nombre}" (${pax || 0} PAX)`
    }

    if (addRequisicion) {
      await addRequisicion(newReqData)
      showMessage(`📦 Requisición ${newReqData.folio} creada en Almacén con ${reqItems.length} insumos del banquete.`, 'success')
    }
  }

  // Multi-selection states for consolidation
  const [selectedEventIds, setSelectedEventIds] = useState([])
  const [showConsolidated, setShowConsolidated] = useState(false)

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  // Fusion confirmation modal state
  const [showFusionModal, setShowFusionModal] = useState(false)

  // Calculations for current event
  const totals = calcEventoTotals(items, productos, servicios, descuentoPct, impuestoPct, servicioPct)
  const neededIngredients = calcEventoNeeded(items, productos, subRecetas, insumos, servicios)
  const totalIngredientsCost = Object.keys(neededIngredients).reduce((sum, insId) => {
    const ins = insumos.find(i => i.id === insId)
    const cost = ins ? ins.costo : 0
    return sum + neededIngredients[insId] * cost
  }, 0)

  // Autocomplete filter for items (combines products & services)
  const combinedItemsDropdown = [
    ...productos.filter(p => p.nombre.toLowerCase().includes(searchItemQuery.toLowerCase())).map(p => ({ ...p, itemType: 'prod' })),
    ...servicios.filter(s => s.nombre.toLowerCase().includes(searchItemQuery.toLowerCase())).map(s => ({ ...s, itemType: 'serv' }))
  ].sort((a, b) => a.nombre.localeCompare(b.nombre))

  function handleNew() {
    const folioNum = Math.floor(100000 + Math.random() * 900000)
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setFolio(`COT-${folioNum}`)
    setFecha(new Date().toISOString().split('T')[0])
    setHora('')
    setTipo('')
    setPax('')
    setCliente('')
    setClienteId('')
    setMontoPagado('')
    setTel('')
    setEmail('')
    setDireccion('')
    setEstadoPago('Pendiente')
    setMetodoPago('efectivo')
    setServicioPct(0)
    setImpuestoPct(0)
    setDescuentoPct(0)
    setItems([])
    setVentasGeneradas(false)
    setDetailTab('cot')
    setShowDetail(true)
  }

  function handleView(ev) {
    setEditingId(ev.id)
    setViewOnly(true)
    setNombre(ev.nombre || '')
    setFolio(ev.folio || '')
    setFecha(ev.fecha || '')
    setHora(ev.hora || '')
    setTipo(ev.tipo || '')
    setPax(ev.pax || '')
    setCliente(ev.cliente || '')
    setClienteId(ev.clienteId || '')
    setMontoPagado(ev.montoPagado !== undefined ? ev.montoPagado.toString() : '')
    setTel(ev.tel || '')
    setEmail(ev.email || '')
    setDireccion(ev.direccion || '')
    setEstadoPago(ev.estadoPago || 'Pendiente')
    setMetodoPago(ev.metodoPago || 'efectivo')
    setServicioPct(ev.servicio || 0)
    setImpuestoPct(ev.impuesto || 0)
    setDescuentoPct(ev.descuento || 0)
    setItems(ev.items || [])
    setVentasGeneradas(ev.ventasGeneradas || false)
    setDetailTab('cot')
    setShowDetail(true)
  }

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setShowDetail(false)
    setEditingId(null)
    setViewOnly(false)
  }

  function handleItemSelect(item) {
    setSelectedItemId(item.id)
    setSelectedItemType(item.itemType)
    setSearchItemQuery(item.nombre)
    setShowItemDropdown(false)
  }

  function handleAddItem() {
    if (!selectedItemId) {
      showMessage('Seleccione un producto o servicio de la lista.')
      return
    }
    const qty = parseFloat(addItemQty)
    if (isNaN(qty) || qty <= 0) {
      showMessage('Ingrese una cantidad válida mayor a cero.')
      return
    }

    const existsIndex = items.findIndex(i => i.prodId === selectedItemId && i.itemType === selectedItemType)
    if (existsIndex > -1) {
      setItems(prev => {
        const copy = [...prev]
        copy[existsIndex].qty += qty
        return copy
      })
    } else {
      let initialDesc = ''
      if (selectedItemType === 'serv') {
        const s = servicios.find(x => x.id === selectedItemId)
        if (s) initialDesc = s.desc || s.descripcion || ''
      } else {
        const p = productos.find(x => x.id === selectedItemId)
        if (p) initialDesc = p.descripcion || p.desc || ''
      }
      setItems(prev => [
        ...prev,
        {
          prodId: selectedItemId,
          qty,
          itemType: selectedItemType,
          descuento: 0,
          descripcion: initialDesc,
          id: 'evit_' + Date.now()
        }
      ])
    }

    setSelectedItemId('')
    setSearchItemQuery('')
    setAddItemQty('1')
  }

  function handleRemoveItem(itemId) {
    setItems(prev => prev.filter(i => i.id !== itemId))
  }

  function handleItemQtyChange(itemId, val) {
    setItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, qty: val } : item
    ))
  }

  function handleItemDiscountChange(itemId, val) {
    setItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, descuento: val } : item
    ))
  }

  function handleItemDescChange(itemId, val) {
    setItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, descripcion: val } : item
    ))
  }

  function handleSave(skipFusionCheck = false) {
    if (!nombre.trim()) {
      showMessage('Ingrese el nombre del evento.')
      return
    }
    if (items.length === 0) {
      showMessage('Debe agregar al menos un producto o servicio a la cotización.')
      return
    }

    // Check for sales fusion integration
    if (!skipFusionCheck && estadoPago === 'Pagado 100%' && !ventasGeneradas) {
      setShowFusionModal(true)
      return
    }

    const cleanItems = items.map(i => ({
      ...i,
      qty: safeParseFloat(i.qty),
      descuento: Math.min(100, Math.max(0, safeParseFloat(i.descuento))),
      descripcion: (i.descripcion !== undefined ? i.descripcion : '').trim()
    }))

    const data = {
      nombre,
      folio,
      fecha,
      hora,
      tipo,
      pax: parseInt(pax) || '',
      cliente,
      clienteId,
      tel,
      email,
      direccion,
      estadoPago,
      metodoPago,
      montoPagado: estadoPago === 'Anticipo' ? (safeParseFloat(montoPagado)) : (estadoPago === 'Pagado 100%' ? totals.totalGeneral : 0),
      servicio: safeParseFloat(servicioPct),
      impuesto: safeParseFloat(impuestoPct),
      descuento: safeParseFloat(descuentoPct),
      items: cleanItems,
      ventasGeneradas
    }

    if (editingId) {
      updateEvento(editingId, data)
    } else {
      addEvento(data)
    }

    setShowDetail(false)
    setEditingId(null)
  }

  function executeFusion() {
    // Inject all items of type 'prod' in the event as real sales (ventasLog)
    items.forEach(item => {
      if (item.itemType !== 'prod') return
      const prod = productos.find(p => p.id === item.prodId)
      if (prod) {
        const itemDesc = item.descuento || 0
        const itemSubtotalOriginal = prod.precio * item.qty
        const itemSubtotalConDesc = itemSubtotalOriginal * (1 - itemDesc / 100)
        addVenta({
          fecha,
          prodId: item.prodId,
          prodNombre: prod.nombre,
          cantidad: item.qty,
          precioUnitario: prod.precio * (1 - itemDesc / 100),
          costoUnitario: prod.costoReceta || 0,
          iva: prod.iva || 0,
          total: itemSubtotalConDesc,
          metodoPago: metodoPago,
          pagoTarjeta: metodoPago === 'tarjeta' ? itemSubtotalConDesc : 0,
          pagoEfectivo: metodoPago === 'efectivo' ? itemSubtotalConDesc : 0
        })
      }
    })

    setVentasGeneradas(true)
    setShowFusionModal(false)
    showMessage('Fusión analítica completada. Ventas inyectadas.')
    
    // Continue saving with ventasGeneradas = true
    const data = {
      nombre,
      folio,
      fecha,
      hora,
      tipo,
      pax: parseInt(pax) || '',
      cliente,
      clienteId,
      tel,
      email,
      direccion,
      estadoPago,
      metodoPago,
      montoPagado: estadoPago === 'Anticipo' ? (parseFloat(montoPagado) || 0) : (estadoPago === 'Pagado 100%' ? totals.totalGeneral : 0),
      servicio: servicioPct,
      impuesto: impuestoPct,
      descuento: descuentoPct,
      items,
      ventasGeneradas: true
    }

    if (editingId) {
      updateEvento(editingId, data)
    } else {
      addEvento(data)
    }

    setShowDetail(false)
    setEditingId(null)
  }

  function confirmDeleteEvento(ev) {
    setDeleteModal({ open: true, id: ev.id, name: ev.nombre })
  }

  function handleDeleteConfirm() {
    deleteItem('evento', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Multi-select toggle
  function handleSelectToggle(evId) {
    setSelectedEventIds(prev =>
      prev.includes(evId) ? prev.filter(id => id !== evId) : [...prev, evId]
    )
  }

  function handleSelectAll(e) {
    if (e.target.checked) {
      setSelectedEventIds(filteredEventos.map(ev => ev.id))
    } else {
      setSelectedEventIds([])
    }
  }

  // Active (non-deleted) eventos helper
  const activeEventos = (eventos || []).filter(ev => !ev.eliminado && !ev.eliminada && ev.estado !== 'eliminado')

  // Calculations for consolidated events list
  const consolidatedEvents = activeEventos.filter(ev => selectedEventIds.includes(ev.id))
  
  const consolidatedIngredients = consolidatedEvents.reduce((acc, ev) => {
    const needed = calcEventoNeeded(ev.items, productos, subRecetas, insumos, servicios)
    Object.keys(needed).forEach(insId => {
      acc[insId] = (acc[insId] || 0) + needed[insId]
    })
    return acc
  }, {})

  const consolidatedTotalCost = Object.keys(consolidatedIngredients).reduce((sum, insId) => {
    const ins = insumos.find(i => i.id === insId)
    const cost = ins ? ins.costo : 0
    return sum + consolidatedIngredients[insId] * cost
  }, 0)

  // Executive KPI Summary Metrics
  const executiveMetrics = useMemo(() => {
    let totalCotizado = 0
    let totalPax = 0
    let totalConfirmedCount = 0
    let totalProfitSum = 0
    let totalAnticiposCobrados = 0

    activeEventos.forEach(ev => {
      const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
      const evTotal = t.totalGeneral || 0
      totalCotizado += evTotal
      const evPax = parseInt(ev.pax) || 0
      totalPax += evPax

      const montoCobrado = parseFloat(ev.montoPagado || ev.montoAnticipo || 0)
      if (ev.estadoPago === 'Pagado 100%') {
        totalAnticiposCobrados += evTotal
      } else {
        totalAnticiposCobrados += montoCobrado
      }

      if (ev.estadoPago === 'Pagado 100%' || ev.estadoPago === 'Anticipo') {
        totalConfirmedCount++
      }

      const ing = calcEventoNeeded(ev.items || [], productos, subRecetas, insumos, servicios)
      const ingCost = Object.keys(ing).reduce((sum, insId) => {
        const itemIns = insumos.find(i => i.id === insId)
        return sum + (ing[insId] * (itemIns?.costo || 0))
      }, 0)

      const evProfit = (t.subtotalNeto || 0) - ingCost
      totalProfitSum += evProfit
    })

    const avgPaxPrice = totalPax > 0 ? (totalCotizado / totalPax) : 0
    const avgProfitPct = totalCotizado > 0 ? (totalProfitSum / totalCotizado) * 100 : 0
    const totalSaldoPendiente = Math.max(0, totalCotizado - totalAnticiposCobrados)

    return {
      totalCotizado,
      totalPax,
      totalConfirmedCount,
      avgPaxPrice,
      avgProfitPct,
      totalAnticiposCobrados,
      totalSaldoPendiente
    }
  }, [activeEventos, productos, servicios, subRecetas, insumos])

  // Filters with Pipeline Workflow Tab
  const filteredEventos = activeEventos.filter(ev => {
    const matchesSearch = (ev.nombre || '').toLowerCase().includes(search.toLowerCase()) ||
      (ev.cliente || '').toLowerCase().includes(search.toLowerCase()) ||
      (ev.folio || '').toLowerCase().includes(search.toLowerCase())

    if (!matchesSearch) return false

    if (pipelineTab === 'pendiente') {
      return ev.estadoPago === 'Pendiente' || !ev.estadoPago
    } else if (pipelineTab === 'confirmado') {
      return ev.estadoPago === 'Anticipo' || ev.estadoPago === 'Pagado 100%'
    } else if (pipelineTab === 'completado') {
      return ev.ventasGeneradas || ev.estadoPago === 'Pagado 100%'
    }
    return true
  })

  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  
  const pendingCount = activeEventos.filter(ev => {
    const evDate = ev.fecha ? new Date(ev.fecha) : new Date()
    evDate.setHours(0, 0, 0, 0)
    return evDate >= hoy && ev.estadoPago !== 'Pagado 100%'
  }).length

  return (
    <div className="space-y-6">
      {/* Table List View */}
      {!showDetail && !showConsolidated && (
        <div className="space-y-6 animate-in">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-3xl font-bold text-slate-800">Centro de Cotizaciones & Eventos</h2>
                <span className="bg-amber-500 text-white text-xs font-black px-3 py-1 rounded-full shadow-xs">
                  {pendingCount} Pendiente{pendingCount !== 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-slate-500 text-sm mt-1">Gestión de presupuestos, simulador de banquetes y seguimiento de anticipos.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* View Mode Switcher */}
              <div className="flex p-1 bg-slate-200/80 rounded-2xl border border-slate-300/50">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                    viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="w-3.5 h-3.5" /> Lista
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('kanban')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                    viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> Tablero Kanban
                </button>
              </div>

              {selectedEventIds.length > 0 && (
                <button
                  onClick={() => setShowConsolidated(true)}
                  className="bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl hover:bg-emerald-700 transition-all shadow-sm flex items-center gap-2 cursor-pointer text-xs"
                >
                  <ShoppingCart className="w-4 h-4" /> Consolidado ({selectedEventIds.length})
                </button>
              )}
              
              <button
                onClick={handleNew}
                className="bg-indigo-600 text-white font-extrabold px-5 py-2.5 rounded-xl hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
              >
                <span>+</span> CREAR EVENTO
              </button>
            </div>
          </div>

          {/* Executive KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Cotizado */}
            <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 text-white p-5 rounded-3xl shadow-md border border-indigo-700/40 relative overflow-hidden flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-indigo-300">Total Cotizado</span>
                  <h3 className="text-2xl font-black mt-1 tracking-tight">${formatCurrency(executiveMetrics.totalCotizado)}</h3>
                </div>
                <div className="p-3 bg-indigo-500/30 text-indigo-200 rounded-2xl border border-indigo-400/20">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-indigo-800/60 flex items-center justify-between text-[11px] text-indigo-200 font-medium">
                <span>Anticipos cobrados:</span>
                <strong className="text-emerald-400 font-extrabold">${formatCurrency(executiveMetrics.totalAnticiposCobrados)}</strong>
              </div>
            </div>

            {/* Card 2: Eventos Confirmados */}
            <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-200/80 flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Eventos Confirmados</span>
                  <h3 className="text-2xl font-black text-slate-800 mt-1">{executiveMetrics.totalConfirmedCount} Eventos</h3>
                </div>
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-semibold">Saldo por cobrar:</span>
                <strong className="text-amber-600 font-extrabold">${formatCurrency(executiveMetrics.totalSaldoPendiente)}</strong>
              </div>
            </div>

            {/* Card 3: Promedio por Persona */}
            <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-200/80 flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ticket Medio / PAX</span>
                  <h3 className="text-2xl font-black text-slate-800 mt-1">${formatCurrency(executiveMetrics.avgPaxPrice)}</h3>
                </div>
                <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                  <Users className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>Total Asistentes:</span>
                <strong className="text-slate-800 font-extrabold">{executiveMetrics.totalPax} PAX</strong>
              </div>
            </div>

            {/* Card 4: Margen Promedio con Salud Financiera */}
            {(() => {
              const profit = executiveMetrics.avgProfitPct
              const isHealthy = profit >= 30
              const isModerate = profit >= 0 && profit < 30

              const textColor = isHealthy ? 'text-emerald-600' : isModerate ? 'text-amber-600' : 'text-rose-600'
              const bgColor = isHealthy ? 'bg-emerald-50 text-emerald-600' : isModerate ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
              const label = isHealthy ? 'Rentabilidad Saludable' : isModerate ? 'Margen Aceptable' : 'Alerta: Margen Negativo'
              const IconComponent = isHealthy ? TrendingUp : isModerate ? AlertTriangle : TrendingDown

              return (
                <div className="bg-white p-5 rounded-3xl shadow-xs border border-slate-200/80 flex flex-col justify-between">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Margen Promedio</span>
                      <h3 className={`text-2xl font-black mt-1 ${textColor}`}>
                        {profit.toFixed(1)}%
                      </h3>
                    </div>
                    <div className={`p-3 rounded-2xl ${bgColor}`}>
                      <IconComponent className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 font-semibold">Salud Financiera:</span>
                    <strong className={`font-extrabold ${textColor}`}>{label}</strong>
                  </div>
                </div>
              )
            })()}
          </div>
          {/* Render View Mode: Kanban Board or Table Panel */}
          {viewMode === 'kanban' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in">
              {/* Column 1: Pendientes / En Negociación */}
              <div className="bg-slate-100/90 rounded-3xl p-4 border border-slate-200/80 flex flex-col space-y-3">
                <div className="flex items-center justify-between px-2">
                  <span className="font-extrabold text-xs uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" /> Cotizaciones ({activeEventos.filter(e => e.estadoPago === 'Pendiente' || !e.estadoPago).length})
                  </span>
                  <span className="text-[10px] bg-amber-200/60 text-amber-900 font-extrabold px-2 py-0.5 rounded-full">Borrador</span>
                </div>
                
                <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh] pr-1">
                  {activeEventos.filter(e => e.estadoPago === 'Pendiente' || !e.estadoPago).length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs italic bg-white/50 rounded-2xl border border-dashed border-slate-200">
                      Sin cotizaciones pendientes
                    </div>
                  ) : (
                    activeEventos.filter(e => e.estadoPago === 'Pendiente' || !e.estadoPago).map(ev => {
                      const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
                      return (
                        <div key={ev.id} className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all space-y-3 group">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <span className="text-[10px] font-black text-slate-400 font-mono">{ev.folio || 'COT-' + ev.id}</span>
                              <h4 className="font-extrabold text-slate-800 text-sm leading-tight group-hover:text-indigo-600 transition-colors">{ev.nombre}</h4>
                              <p className="text-xs text-slate-500 font-medium mt-0.5">👤 {ev.cliente || 'Cliente General'}</p>
                            </div>
                            <span className="px-2 py-1 bg-amber-50 text-amber-700 font-bold text-[10px] rounded-lg shrink-0">
                              👥 {ev.pax || 1} PAX
                            </span>
                          </div>

                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 flex justify-between items-center">
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Total Cotizado</span>
                            <span className="font-black text-slate-900 text-base">${formatCurrency(t.totalGeneral)}</span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenPrintModal(ev, 'cliente')}
                              className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-indigo-200/60"
                              title="Imprimir Propuesta Comercial"
                            >
                              <FileText className="w-3.5 h-3.5" /> PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => handleView(ev)}
                              className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-slate-200"
                              title="Ver / Editar Ficha"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Ficha
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPrepList(ev)}
                              className="py-1.5 px-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-sky-200/60"
                              title="Hoja Prep-List de Cocina"
                            >
                              <ChefHat className="w-3.5 h-3.5" /> Prep
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenAnticipoModal(ev)}
                            className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                            title="Registrar Anticipo y Confirmar Evento"
                          >
                            <Check className="w-4 h-4" /> Confirmar con Anticipo
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Column 2: Confirmados con Anticipo */}
              <div className="bg-slate-100/90 rounded-3xl p-4 border border-slate-200/80 flex flex-col space-y-3">
                <div className="flex items-center justify-between px-2">
                  <span className="font-extrabold text-xs uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Confirmados ({activeEventos.filter(e => e.estadoPago === 'Anticipo').length})
                  </span>
                  <span className="text-[10px] bg-emerald-200/60 text-emerald-900 font-extrabold px-2 py-0.5 rounded-full">Anticipo Recibido</span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh] pr-1">
                  {activeEventos.filter(e => e.estadoPago === 'Anticipo').length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs italic bg-white/50 rounded-2xl border border-dashed border-slate-200">
                      Sin eventos confirmados
                    </div>
                  ) : (
                    activeEventos.filter(e => e.estadoPago === 'Anticipo').map(ev => {
                      const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
                      const montoAnt = ev.montoAnticipo || ev.montoPagado || 0
                      const pctAnt = ev.porcentajeAnticipo || (t.totalGeneral > 0 ? (montoAnt / t.totalGeneral) * 100 : 0)

                      return (
                        <div key={ev.id} className="bg-white p-4 rounded-2xl border border-emerald-200/80 shadow-2xs hover:shadow-md transition-all space-y-3 group">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <span className="text-[10px] font-black text-slate-400 font-mono">{ev.folio || 'COT-' + ev.id}</span>
                              <h4 className="font-extrabold text-slate-800 text-sm leading-tight group-hover:text-emerald-600 transition-colors">{ev.nombre}</h4>
                              <p className="text-xs text-slate-500 font-medium mt-0.5">👤 {ev.cliente || 'Cliente General'}</p>
                            </div>
                            <span className="px-2 py-1 bg-emerald-50 text-emerald-700 font-bold text-[10px] rounded-lg shrink-0">
                              📅 {ev.fecha ? formatDateES(ev.fecha) : 'Próximo'}{ev.hora ? ` 🕒 ${ev.hora} hrs` : ''}
                            </span>
                          </div>

                          {/* Deposit Info Box */}
                          <div className="bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200/80 space-y-1">
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-[10px] text-emerald-800 font-bold uppercase">Anticipo Recibido</span>
                              <strong className="font-black text-emerald-950">${formatCurrency(montoAnt)} ({pctAnt.toFixed(1)}%)</strong>
                            </div>
                            <div className="flex justify-between items-center text-[11px] pt-1 border-t border-emerald-200/60">
                              <span className="text-slate-500 font-medium">Método: <strong className="text-slate-700 uppercase font-bold">{ev.metodoPago || 'Efectivo'}</strong></span>
                              {ev.comprobantePago && (
                                <button
                                  type="button"
                                  onClick={() => setViewProofModal({ open: true, url: ev.comprobantePago, name: ev.comprobanteNombre || 'Comprobante' })}
                                  className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer transition-all"
                                  title="Ver Comprobante Adjunto"
                                >
                                  <Paperclip className="w-3 h-3" /> Comprobante
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenPrintModal(ev, 'cliente')}
                              className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-indigo-200/60"
                              title="Imprimir Propuesta Comercial"
                            >
                              <FileText className="w-3.5 h-3.5" /> PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => handleView(ev)}
                              className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-slate-200"
                              title="Ver / Editar Ficha"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Ficha
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPrepList(ev)}
                              className="py-1.5 px-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl text-[11px] font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-sky-200/60"
                              title="Hoja Prep-List de Cocina"
                            >
                              <ChefHat className="w-3.5 h-3.5" /> Prep
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenAnticipoModal(ev)}
                            className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                            title="Editar Pago / Anticipo"
                          >
                            <DollarSign className="w-4 h-4" /> Registrar Pago / Anticipo
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Column 3: Pagados 100% */}
              <div className="bg-slate-100/90 rounded-3xl p-4 border border-slate-200/80 flex flex-col space-y-3">
                <div className="flex items-center justify-between px-2">
                  <span className="font-extrabold text-xs uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                    <DollarSign className="w-4 h-4 text-indigo-600" /> Liquidados ({activeEventos.filter(e => e.estadoPago === 'Pagado 100%' && !e.ventasGeneradas).length})
                  </span>
                  <span className="text-[10px] bg-indigo-200/60 text-indigo-900 font-extrabold px-2 py-0.5 rounded-full">Listo p/ Evento</span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh] pr-1">
                  {activeEventos.filter(e => e.estadoPago === 'Pagado 100%' && !e.ventasGeneradas).length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs italic bg-white/50 rounded-2xl border border-dashed border-slate-200">
                      Sin eventos liquidados
                    </div>
                  ) : (
                    activeEventos.filter(e => e.estadoPago === 'Pagado 100%' && !e.ventasGeneradas).map(ev => {
                      const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
                      return (
                        <div key={ev.id} className="bg-white p-4 rounded-2xl border border-indigo-200/80 shadow-2xs hover:shadow-md transition-all space-y-3 group">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <span className="text-[10px] font-black text-slate-400 font-mono">{ev.folio || 'COT-' + ev.id}</span>
                              <h4 className="font-extrabold text-slate-800 text-sm leading-tight group-hover:text-indigo-600 transition-colors">{ev.nombre}</h4>
                              <p className="text-xs text-slate-500 font-medium mt-0.5">👤 {ev.cliente || 'Cliente General'}</p>
                            </div>
                            <span className="px-2 py-1 bg-indigo-50 text-indigo-700 font-bold text-[10px] rounded-lg shrink-0">
                              👥 {ev.pax || 1} PAX
                            </span>
                          </div>

                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 flex justify-between items-center">
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Total Pagado</span>
                            <span className="font-black text-indigo-700 text-base">${formatCurrency(t.totalGeneral)}</span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenPrintModal(ev, 'cliente')}
                              className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-indigo-200/60"
                              title="Imprimir Propuesta Comercial"
                            >
                              <FileText className="w-3.5 h-3.5" /> PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => handleView(ev)}
                              className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-slate-200"
                              title="Ver Ficha Técnica"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Ficha
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(ev)}
                              className="py-1.5 px-2 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-purple-200/60"
                              title="Duplicar Evento"
                            >
                              <Copy className="w-3.5 h-3.5" /> Copiar
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Column 4: Completados & Inyectados a Caja */}
              <div className="bg-slate-100/90 rounded-3xl p-4 border border-slate-200/80 flex flex-col space-y-3">
                <div className="flex items-center justify-between px-2">
                  <span className="font-extrabold text-xs uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-purple-600" /> Inyectados a Caja ({activeEventos.filter(e => e.ventasGeneradas).length})
                  </span>
                  <span className="text-[10px] bg-purple-200/60 text-purple-900 font-extrabold px-2 py-0.5 rounded-full">Finalizados</span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh] pr-1">
                  {activeEventos.filter(e => e.ventasGeneradas).length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs italic bg-white/50 rounded-2xl border border-dashed border-slate-200">
                      Sin eventos finalizados
                    </div>
                  ) : (
                    activeEventos.filter(e => e.ventasGeneradas).map(ev => {
                      const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
                      return (
                        <div key={ev.id} className="bg-white p-4 rounded-2xl border border-purple-200/80 shadow-2xs hover:shadow-md transition-all space-y-3 group opacity-90">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <span className="text-[10px] font-black text-slate-400 font-mono">{ev.folio || 'COT-' + ev.id}</span>
                              <h4 className="font-extrabold text-slate-800 text-sm leading-tight">{ev.nombre}</h4>
                              <p className="text-xs text-slate-500 font-medium mt-0.5">👤 {ev.cliente || 'Cliente General'}</p>
                            </div>
                            <span className="px-2 py-1 bg-purple-50 text-purple-700 font-bold text-[10px] rounded-lg shrink-0">
                              ⚡ Venta Cerrada
                            </span>
                          </div>

                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 flex justify-between items-center">
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Ingreso Venta</span>
                            <span className="font-black text-purple-800 text-base">${formatCurrency(t.totalGeneral)}</span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenPrintModal(ev, 'cliente')}
                              className="py-1.5 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-indigo-200/60"
                              title="Imprimir Propuesta Comercial"
                            >
                              <FileText className="w-3.5 h-3.5" /> PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => handleView(ev)}
                              className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-slate-200"
                              title="Ver Ficha"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Ficha
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(ev)}
                              className="py-1.5 px-2 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1 cursor-pointer border border-purple-200/60"
                              title="Duplicar Evento"
                            >
                              <Copy className="w-3.5 h-3.5" /> Copiar
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div id="evento-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
              {/* Pipeline Tabs Bar */}
              <div className="bg-slate-100 p-2 border-b border-slate-200 flex flex-wrap gap-2 items-center justify-between">
                <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setPipelineTab('all')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      pipelineTab === 'all' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Todas ({activeEventos.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPipelineTab('pendiente')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      pipelineTab === 'pendiente' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ⏳ Pendientes / Por Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setPipelineTab('confirmado')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      pipelineTab === 'confirmado' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ✅ Confirmadas / Anticipo
                  </button>
                  <button
                    type="button"
                    onClick={() => setPipelineTab('completado')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      pipelineTab === 'completado' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ⚡ Inyectadas a Caja
                  </button>
                </div>

                <div className="flex items-center gap-2 pr-2">
                  <div className="flex items-center gap-1 border-r border-slate-300 pr-2">
                    <button
                      onClick={() => printDataTable('evento-table-panel', 'Historial de Eventos')}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      title="Imprimir Tabla"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => exportTableToExcel('evento-table-panel', 'Cotizaciones')}
                      className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                      title="Exportar a Excel"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Buscar evento, folio o cliente..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="text-xs px-4 py-2 rounded-xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-purple-300 font-semibold w-full sm:w-64"
                  />
                </div>
              </div>
              <div className="db-scroll">
                <table className="w-full text-left border-collapse text-xs min-w-[750px]">
                  <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                    <tr>
                      <th className="px-4 py-4 text-center w-12">
                        <input
                          type="checkbox"
                          onChange={handleSelectAll}
                          checked={filteredEventos.length > 0 && selectedEventIds.length === filteredEventos.length}
                          className="w-4 h-4 cursor-pointer accent-purple-600"
                        />
                      </th>
                      <th className="px-6 py-4 border-b">Evento / Estatus</th>
                      <th className="px-6 py-4 border-b">Fecha</th>
                      <th className="px-6 py-4 border-b">Cliente</th>
                      <th className="px-6 py-4 border-b">Folio</th>
                      <th className="px-6 py-4 border-b text-right">Monto Total</th>
                      <th className="px-6 py-4 border-b text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEventos.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-8 text-center text-slate-400 italic">
                          No hay eventos registrados.
                        </td>
                      </tr>
                    ) : (
                      filteredEventos.map(ev => {
                        const evDate = ev.fecha ? new Date(ev.fecha) : new Date()
                        evDate.setHours(0, 0, 0, 0)
                        const isPast = evDate < hoy

                        // Total Final of the event
                        let evSubtotal = 0
                        ;(ev.items || []).forEach(item => {
                          let price = 0
                          if (item.itemType === 'serv') {
                            const s = servicios.find(x => x.id === item.prodId)
                            if (s) price = s.precio || 0
                          } else {
                            const p = productos.find(x => x.id === item.prodId)
                            if (p) price = p.precio || 0
                          }
                          const itemDesc = item.descuento || 0
                          evSubtotal += (price * item.qty) * (1 - itemDesc / 100)
                        })

                        const evServicio = evSubtotal * ((ev.servicio || 0) / 100)
                        const evDescuento = evSubtotal * ((ev.descuento || 0) / 100)
                        const evNeto = evSubtotal + evServicio - evDescuento
                        const evImpuesto = evNeto * ((ev.impuesto || 0) / 100)
                        const evTotal = evNeto + evImpuesto

                        let badgeClass = 'bg-amber-100 text-amber-800'
                        let statusDotColor = 'bg-amber-500'

                        if (ev.estadoPago === 'Pagado 100%') {
                          badgeClass = 'bg-emerald-100 text-emerald-800'
                          statusDotColor = 'bg-emerald-500'
                        } else if (ev.estadoPago === 'Anticipo') {
                          badgeClass = 'bg-blue-100 text-blue-800'
                          statusDotColor = 'bg-blue-500'
                        }

                        if (ev.ventasGeneradas) {
                          badgeClass = 'bg-purple-100 text-purple-800'
                          statusDotColor = 'bg-purple-500'
                        }

                        return (
                          <tr key={ev.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-4 py-4 text-center">
                              <input
                                type="checkbox"
                                checked={selectedEventIds.includes(ev.id)}
                                onChange={() => handleSelectToggle(ev.id)}
                                className="w-4 h-4 cursor-pointer accent-purple-600"
                              />
                            </td>
                            <td className="px-6 py-4 font-semibold">
                              <div className="flex items-center gap-2">
                                <span className={`inline-block w-2.5 h-2.5 rounded-full ${statusDotColor}`}></span>
                                <span className="text-slate-800 text-sm font-bold">{ev.nombre}</span>
                              </div>
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${badgeClass} inline-block`}>
                                  {ev.estadoPago || 'Pendiente'}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 text-slate-600 inline-block">
                                  {ev.metodoPago === 'efectivo' ? '💵 Efectivo' : ev.metodoPago === 'tarjeta' ? '💳 Tarjeta' : '🔄 Transferencia'}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-slate-500 font-bold">
                              {ev.fecha ? formatDateES(ev.fecha) : '-'}{ev.hora ? ` (${ev.hora} hrs)` : ''}
                            </td>
                            <td className="px-6 py-4 text-slate-600 font-medium">
                              {ev.cliente || '-'}
                            </td>
                            <td className="px-6 py-4 font-mono text-xs text-slate-500 font-bold">
                              {ev.folio || '-'}
                            </td>
                            <td className="px-6 py-4 font-black text-slate-800 text-right text-sm">
                              ${formatCurrency(evTotal)}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleOpenPrintModal(ev, 'cliente')}
                                  className="bg-blue-50 text-blue-700 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1"
                                  title="Imprimir Propuesta Comercial para Cliente"
                                >
                                  <FileText className="w-3.5 h-3.5" /> Cotización Cliente
                                </button>
                                <button
                                  onClick={() => handleDuplicate(ev)}
                                  className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1"
                                  title="Duplicar esta cotización con un nuevo folio"
                                >
                                  <Copy className="w-3.5 h-3.5" /> Duplicar
                                </button>
                                <button
                                  onClick={() => handleView(ev)}
                                  className="bg-purple-50 text-purple-700 hover:bg-purple-100 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer"
                                >
                                  VER / EDITAR
                                </button>
                                <button
                                  onClick={() => confirmDeleteEvento(ev)}
                                  className="text-slate-400 hover:text-red-500 transition-colors p-1.5 cursor-pointer inline-flex items-center"
                                  title="Eliminar Evento"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Event Details Panel */}
      {showDetail && (
        <div className="animate-in">
          <header className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center gap-4">
              <h3 className="font-bold text-xl text-slate-800">
                {editingId ? (viewOnly ? 'Detalles de la Cotización' : 'Editar Cotización') : 'Crear Cotización'}
              </h3>
              <div className="flex gap-2">
                {viewOnly && (
                  <>
                     <button
                      onClick={() => {
                        const currentEv = editingId ? eventos.find(e => e.id === editingId) : null
                        if (currentEv) handleOpenPrintModal(currentEv, 'interna')
                      }}
                      className="text-xs bg-slate-900 text-white px-4 py-2 rounded-xl font-bold hover:bg-slate-800 transition-colors shadow flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> HOJA INTERNA
                    </button>
                    <button
                      onClick={() => {
                        const currentEv = editingId ? eventos.find(e => e.id === editingId) : null
                        if (currentEv) handleOpenPrintModal(currentEv, 'cliente')
                      }}
                      className="text-xs bg-indigo-600 text-white px-4 py-2 rounded-xl font-extrabold hover:bg-indigo-700 transition-colors shadow flex items-center gap-1.5 cursor-pointer"
                      title="Imprimir Propuesta Comercial para Cliente"
                    >
                      <FileText className="w-3.5 h-3.5" /> PROPUESTA CLIENTE
                    </button>
                    <button
                      onClick={handleEdit}
                      className="text-xs bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-bold hover:bg-slate-300 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> EDITAR
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="flex p-1.5 bg-slate-200 rounded-2xl">
              <button
                type="button"
                onClick={() => setDetailTab('cot')}
                className={`px-8 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  detailTab === 'cot' ? 'bg-white shadow text-slate-900' : 'text-slate-500'
                }`}
              >
                COTIZACIÓN
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('calc')}
                className={`px-8 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  detailTab === 'calc' ? 'bg-white shadow text-slate-900' : 'text-slate-500'
                }`}
              >
                CÁLCULO INSUMOS
              </button>
            </div>
          </header>

          <form onSubmit={e => { e.preventDefault(); handleSave() }}>
            {detailTab === 'cot' && (
              <div className="space-y-6 animate-in">
                {/* Event Fields */}
                <div className="glass-card p-8 rounded-3xl">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-6">
                    <h4 className="font-bold text-sm text-slate-500 uppercase tracking-widest">
                      Datos del Evento / Banquete
                    </h4>
                    {pax && parseInt(pax) > 0 && totals.totalGeneral > 0 && (
                      <span className="bg-purple-100 text-purple-700 text-xs font-extrabold px-3 py-1 rounded-full border border-purple-200">
                        👥 Ticket PAX: ${formatCurrency(totals.totalGeneral / parseInt(pax))} / persona
                      </span>
                    )}
                  </div>

                  {/* Real-time Financial PAX & Margin Indicators */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Costo por Persona (PAX)</span>
                      <span className="text-xl font-black text-slate-800">${formatCurrency((parseInt(pax) || 0) > 0 ? (totals.totalGeneral / parseInt(pax)) : 0)}</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Basado en {pax || 0} invitados</span>
                    </div>

                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Food Cost Banquete</span>
                      <span className={`text-xl font-black ${totals.subtotalNeto > 0 && (totalIngredientsCost / totals.subtotalNeto * 100) > 35 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {totals.subtotalNeto > 0 ? ((totalIngredientsCost / totals.subtotalNeto) * 100).toFixed(1) : '0.0'}%
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Inversión insumos vs Ventas</span>
                    </div>

                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Utilidad Proyectada</span>
                      <span className="text-xl font-black text-emerald-600">${formatCurrency(Math.max(0, totals.subtotalNeto - totalIngredientsCost))}</span>
                      <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">Margen Bruto de Ganancia</span>
                    </div>

                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col justify-center">
                      <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Diagnóstico Rentabilidad</span>
                      {(() => {
                        const margin = totals.subtotalNeto > 0 ? ((totals.subtotalNeto - totalIngredientsCost) / totals.subtotalNeto * 100) : 0
                        let badgeClass = 'bg-emerald-100 text-emerald-700 border-emerald-300'
                        let badgeText = '🟢 Excelente Rentabilidad'
                        if (margin < 40) {
                          badgeClass = 'bg-rose-100 text-rose-700 border-rose-300'
                          badgeText = '🔴 Reconsiderar Precio'
                        } else if (margin < 60) {
                          badgeClass = 'bg-amber-100 text-amber-700 border-amber-300'
                          badgeText = '🟡 Margen Moderado'
                        }
                        return (
                          <span className={`px-2.5 py-1 rounded-xl text-xs font-black border uppercase tracking-wider inline-block text-center ${badgeClass}`}>
                            {badgeText}
                          </span>
                        )
                      })()}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre Evento</label>
                      <input
                        type="text"
                        value={nombre}
                        onChange={e => setNombre(e.target.value)}
                        disabled={viewOnly}
                        placeholder="Ej. Boda Civil Familia Gómez"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha</label>
                      <input
                        type="date"
                        value={fecha}
                        onChange={e => setFecha(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Hora Evento</label>
                      <input
                        type="time"
                        value={hora}
                        onChange={e => setHora(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Tipo de Evento</label>
                      <select
                        value={tipo}
                        onChange={e => setTipo(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      >
                        {TIPOS_EVENTO.map(t => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">PAX (Invitados)</label>
                      <input
                        type="number"
                        value={pax}
                        onChange={e => setPax(e.target.value)}
                        disabled={viewOnly}
                        placeholder="100"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      />
                    </div>
                    <div className="relative">
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Cliente</label>
                      <input
                        type="text"
                        value={cliente}
                        onChange={e => {
                          setCliente(e.target.value)
                          setClienteId('')
                          setShowClienteDropdown(true)
                        }}
                        onFocus={() => setShowClienteDropdown(true)}
                        onBlur={() => setTimeout(() => setShowClienteDropdown(false), 200)}
                        disabled={viewOnly}
                        placeholder="Nombre completo"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      />
                      {showClienteDropdown && !viewOnly && (
                        <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                          {clientes.filter(c => c.nombre.toLowerCase().includes(cliente.toLowerCase())).length === 0 ? (
                            <div className="px-4 py-3 text-xs text-slate-500 italic flex justify-between items-center">
                              <span>No registrado</span>
                              {cliente.trim() && (
                                <button
                                  type="button"
                                  onMouseDown={async () => {
                                    const newCli = await addCliente({
                                      nombre: cliente,
                                      telefono: tel,
                                      correo: email,
                                      direccion: direccion,
                                      rfc: ''
                                    })
                                    if (newCli) {
                                      setClienteId(newCli.id)
                                    }
                                  }}
                                  className="text-[10px] bg-amber-500 text-white font-bold px-2 py-1 rounded hover:bg-amber-600 cursor-pointer"
                                >
                                  REGISTRAR
                                </button>
                              )}
                            </div>
                          ) : (
                            clientes
                              .filter(c => c.nombre.toLowerCase().includes(cliente.toLowerCase()))
                              .map(c => (
                                <div
                                  key={c.id}
                                  onMouseDown={() => {
                                    setCliente(c.nombre)
                                    setClienteId(c.id)
                                    setTel(c.telefono || '')
                                    setEmail(c.correo || '')
                                    setDireccion(c.direccion || '')
                                    setShowClienteDropdown(false)
                                  }}
                                  className="px-4 py-2.5 hover:bg-amber-50 cursor-pointer text-xs font-semibold text-slate-700 border-b border-slate-50 flex justify-between"
                                >
                                  <span>{c.nombre}</span>
                                  {c.rfc && <span className="text-[10px] text-slate-400 font-normal">{c.rfc}</span>}
                                </div>
                              ))
                          )}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Teléfono</label>
                      <input
                        type="tel"
                        value={tel}
                        onChange={e => setTel(e.target.value)}
                        disabled={viewOnly}
                        placeholder="Número de contacto"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Email</label>
                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        disabled={viewOnly}
                        placeholder="ejemplo@correo.com"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
                    <div className="md:col-span-2">
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Lugar / Dirección</label>
                      <input
                        type="text"
                        value={direccion}
                        onChange={e => setDireccion(e.target.value)}
                        disabled={viewOnly}
                        placeholder="Dirección del banquete..."
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Estatus Pago</label>
                      <select
                        value={estadoPago}
                        onChange={e => {
                          const val = e.target.value
                          setEstadoPago(val)
                          if (val === 'Pagado 100%') {
                            setMontoPagado(totals.totalGeneral.toFixed(2))
                          } else if (val === 'Pendiente') {
                            setMontoPagado('0')
                          }
                        }}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      >
                        <option value="Pendiente">Pendiente</option>
                        <option value="Anticipo">Anticipo (Cobro Parcial)</option>
                        <option value="Pagado 100%">Pagado 100% (Liquidado)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Método de Pago</label>
                      <select
                        value={metodoPago}
                        onChange={e => setMetodoPago(e.target.value)}
                        disabled={viewOnly}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none font-bold text-slate-700"
                      >
                        <option value="efectivo">💵 Efectivo</option>
                        <option value="tarjeta">💳 Tarjeta</option>
                        <option value="transferencia">🔄 Transferencia Bancaria</option>
                      </select>
                    </div>
                    {estadoPago === 'Anticipo' && (
                      <div className="animate-in">
                        <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Monto Cobrado (Anticipo)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={montoPagado}
                          onChange={e => setMontoPagado(e.target.value)}
                          disabled={viewOnly}
                          placeholder="Monto abonado"
                          className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none font-bold text-amber-600"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Items Selector */}
                {!viewOnly && (
                  <div className="glass-card p-6 rounded-3xl bg-purple-50/20 border border-purple-100 flex flex-col md:flex-row items-end gap-4" id="evento-add-product-row">
                    <div className="flex-1 relative w-full">
                      <label className="text-xs font-bold text-purple-700 uppercase block mb-1">
                        Cargar Plato o Servicio
                      </label>
                      <input
                        type="text"
                        value={searchItemQuery}
                        onChange={e => {
                          setSearchItemQuery(e.target.value)
                          setSelectedItemId('')
                          setShowItemDropdown(true)
                        }}
                        onFocus={() => setShowItemDropdown(true)}
                        onBlur={() => setTimeout(() => setShowItemDropdown(false), 200)}
                        placeholder="Buscar producto o servicio de catálogo..."
                        className="w-full bg-white border border-purple-200 px-4 py-3 rounded-xl font-semibold outline-none focus:ring-2 focus:ring-purple-200 text-sm"
                      />
                      {showItemDropdown && (
                        <div className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                          {combinedItemsDropdown.length === 0 ? (
                            <div className="px-4 py-3 text-xs text-slate-500 italic">No se encontraron resultados</div>
                          ) : (
                            combinedItemsDropdown.map(item => {
                              const isServ = item.itemType === 'serv'
                              return (
                                <div
                                  key={`${item.itemType}_${item.id}`}
                                  onMouseDown={() => handleItemSelect(item)}
                                  className={`px-4 py-2.5 hover:bg-purple-50 cursor-pointer text-xs font-medium text-slate-700 border-b border-slate-50 flex justify-between items-center`}
                                >
                                  <span>
                                    {item.nombre}
                                    <span className={`text-[9px] font-bold uppercase ml-2 px-1.5 py-0.5 rounded ${
                                      isServ ? 'bg-teal-100 text-teal-700' : 'bg-purple-100 text-purple-700'
                                    }`}>
                                      {isServ ? 'Servicio' : 'Plato'}
                                    </span>
                                  </span>
                                  <span className="font-bold text-slate-900">${formatCurrency(item.precio)}</span>
                                </div>
                              )
                            })
                          )}
                        </div>
                      )}
                    </div>
                    <div className="w-32">
                      <label className="text-xs font-bold text-purple-700 uppercase block mb-1">Cantidad</label>
                      <input
                        type="number"
                        step="0.01"
                        value={addItemQty}
                        onChange={e => setAddItemQty(e.target.value)}
                        className="w-full bg-white border border-purple-200 px-4 py-3 rounded-xl outline-none font-bold text-center text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="bg-purple-600 text-white font-bold px-8 py-3 rounded-xl hover:bg-purple-700 transition-all shadow-md cursor-pointer text-xs"
                    >
                      INYECTAR LÍNEA
                    </button>
                  </div>
                )}

                {/* Quote details matrix */}
                <div className="glass-card rounded-3xl overflow-hidden shadow-xl border-t-4 border-purple-600">
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                    <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
                      Matriz de Cobro al Cliente
                    </h4>
                  </div>
                  <div className="p-0 overflow-x-auto">
                    <table className="w-full text-left min-w-[700px] text-xs">
                      <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                        <tr>
                          <th className="px-8 py-4">Ítem Comercial</th>
                          <th className="px-8 py-4 text-center w-36">Cuota Multiplicador</th>
                          <th className="px-8 py-4 text-right">Precio Base Cata.</th>
                          <th className="px-8 py-4 text-center w-28">Descuento %</th>
                          <th className="px-8 py-4 text-right">Neto Carga</th>
                          {!viewOnly && <th className="px-8 py-4 text-right">Remover</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.length === 0 ? (
                          <tr>
                            <td colSpan={viewOnly ? 5 : 6} className="px-8 py-10 text-center text-slate-400 italic">
                              No se han añadido productos a la cotización.
                            </td>
                          </tr>
                        ) : (
                          items.map(item => {
                            let name = 'Eliminado'
                            let price = 0
                            let isServ = false
                            let sObj = null
                            let pObj = null

                            if (item.itemType === 'serv') {
                              sObj = servicios.find(x => x.id === item.prodId)
                              if (sObj) {
                                name = sObj.nombre
                                price = sObj.precio
                                isServ = true
                              }
                            } else {
                              pObj = productos.find(x => x.id === item.prodId)
                              if (pObj) {
                                name = pObj.nombre
                                price = pObj.precio
                              }
                            }

                            const itemDesc = item.descuento || 0
                            const subtotalOriginal = price * item.qty
                            const subtotal = subtotalOriginal * (1 - itemDesc / 100)
                            const defaultDesc = isServ ? (sObj?.desc || sObj?.descripcion || '') : (pObj?.descripcion || pObj?.desc || '')
                            const currentDesc = item.descripcion !== undefined ? item.descripcion : defaultDesc

                            return (
                              <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-8 py-4 max-w-sm">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-700">{name}</span>
                                    {isServ && (
                                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-teal-100 text-teal-700">
                                        Servicio
                                      </span>
                                    )}
                                  </div>
                                  {viewOnly ? (
                                    currentDesc ? (
                                      <p className="text-[11px] text-slate-500 font-normal mt-0.5 leading-tight line-clamp-2 italic">
                                        {currentDesc}
                                      </p>
                                    ) : null
                                  ) : (
                                    <input
                                      type="text"
                                      value={currentDesc}
                                      onChange={e => handleItemDescChange(item.id, e.target.value)}
                                      placeholder="Descripción / detalle del concepto (opcional, para cotización)..."
                                      className="w-full mt-0.5 text-[11px] text-slate-600 bg-slate-50 border border-slate-200/90 rounded-lg px-2 py-0.5 outline-none focus:border-purple-400 focus:bg-white placeholder:text-slate-400 font-normal transition-all"
                                    />
                                  )}
                                </td>
                                <td className="px-8 py-4 text-center">
                                  {viewOnly ? (
                                    <span className="font-bold text-slate-700">{item.qty}</span>
                                  ) : (
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.qty}
                                      onChange={e => handleItemQtyChange(item.id, e.target.value)}
                                      className="w-20 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg text-center font-bold outline-none focus:border-purple-400 mx-auto block"
                                      min="0.01"
                                      required
                                    />
                                  )}
                                </td>
                                <td className="px-8 py-4 text-slate-500 font-medium text-right">
                                  ${formatCurrency(price)}
                                </td>
                                <td className="px-8 py-4 text-center">
                                  {viewOnly ? (
                                    <span className={`font-bold ${itemDesc > 0 ? 'text-red-500' : 'text-slate-700'}`}>{itemDesc}%</span>
                                  ) : (
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      value={itemDesc}
                                      onChange={e => handleItemDiscountChange(item.id, e.target.value)}
                                      className="w-16 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg text-center font-bold outline-none focus:border-purple-400 mx-auto block text-red-500"
                                    />
                                  )}
                                </td>
                                <td className="px-8 py-4 font-bold text-slate-755 text-right">
                                  {itemDesc > 0 && (
                                    <span className="text-xs text-slate-400 line-through mr-2 font-normal">
                                      ${formatCurrency(subtotalOriginal)}
                                    </span>
                                  )}
                                  ${formatCurrency(subtotal)}
                                </td>
                                {!viewOnly && (
                                  <td className="px-8 py-4 text-right">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveItem(item.id)}
                                      className="text-slate-400 hover:text-red-500 transition-colors font-bold cursor-pointer"
                                    >
                                      ✕
                                    </button>
                                  </td>
                                )}
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                      <tfoot className="bg-slate-50">
                        {totals.descuentoItemsMonto > 0 ? (
                          <>
                            <tr>
                              <td colSpan="4" className="px-8 py-3 text-right font-bold text-slate-500 uppercase tracking-widest text-xs">
                                Subtotal Precio Lista:
                              </td>
                              <td className="px-8 py-3 text-right font-bold text-base text-slate-400 line-through">
                                ${formatCurrency(totals.subtotalBruto)}
                              </td>
                              {!viewOnly && <td></td>}
                            </tr>
                            <tr>
                              <td colSpan="4" className="px-8 py-3 text-right font-bold text-red-500 uppercase tracking-widest text-xs">
                                Descuento Aplicado en Ítems:
                              </td>
                              <td className="px-8 py-3 text-right font-bold text-base text-red-500">
                                -${formatCurrency(totals.descuentoItemsMonto)}
                              </td>
                              {!viewOnly && <td></td>}
                            </tr>
                            <tr>
                              <td colSpan="4" className="px-8 py-3 text-right font-bold text-slate-700 uppercase tracking-widest text-xs">
                                Subtotal Neto Ítems:
                              </td>
                              <td className="px-8 py-3 text-right font-bold text-lg text-slate-800">
                                ${formatCurrency(totals.subtotal)}
                              </td>
                              {!viewOnly && <td></td>}
                            </tr>
                          </>
                        ) : (
                          <tr>
                            <td colSpan="4" className="px-8 py-4 text-right font-bold text-slate-500 uppercase tracking-widest text-xs">
                              Acumulado Inicial:
                            </td>
                            <td className="px-8 py-4 text-right font-bold text-lg text-slate-700">
                              ${formatCurrency(totals.subtotal)}
                            </td>
                            {!viewOnly && <td></td>}
                          </tr>
                        )}
                        <tr>
                          <td colSpan="4" className="px-8 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-xs font-bold text-red-500 uppercase tracking-widest mr-2">
                                Cortesía o Negociación Comercial %:
                              </span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  value={descuentoPct}
                                  onChange={e => setDescuentoPct(e.target.value)}
                                  disabled={viewOnly}
                                  placeholder="0"
                                  className="w-16 px-2 py-1 text-xs text-right border border-slate-300 rounded outline-none focus:border-purple-500 text-red-500 font-bold"
                                />
                                <span className="text-xs font-bold text-slate-500">%</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-8 py-4 text-right font-bold text-lg text-red-500">
                            -${formatCurrency(totals.descuentoMonto)}
                          </td>
                          {!viewOnly && <td></td>}
                        </tr>
                        <tr>
                          <td colSpan="4" className="px-8 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest mr-2">
                                Base Impositiva Aplicable IVA %:
                              </span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  value={impuestoPct}
                                  onChange={e => setImpuestoPct(e.target.value)}
                                  disabled={viewOnly}
                                  placeholder="16"
                                  className="w-16 px-2 py-1 text-xs text-right border border-slate-300 rounded outline-none focus:border-purple-500 text-slate-700 font-bold"
                                />
                                <span className="text-xs font-bold text-slate-500">%</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-8 py-4 text-right font-bold text-lg text-slate-700">
                            ${formatCurrency(totals.impuestoMonto)}
                          </td>
                          {!viewOnly && <td></td>}
                        </tr>
                        <tr>
                          <td colSpan="4" className="px-8 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest mr-2">
                                Honorarios Servicio de Meseros %:
                              </span>
                              {!viewOnly && (
                                <div className="flex gap-1.5 mr-2">
                                  <button type="button" onClick={() => setServicioPct(0)} className="px-2 py-1 rounded text-[10px] font-bold bg-slate-200 text-slate-600 hover:bg-slate-300 transition-colors">0%</button>
                                  <button type="button" onClick={() => setServicioPct(10)} className="px-2 py-1 rounded text-[10px] font-bold bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors">10%</button>
                                  <button type="button" onClick={() => setServicioPct(15)} className="px-2 py-1 rounded text-[10px] font-bold bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors">15%</button>
                                  <button type="button" onClick={() => setServicioPct(20)} className="px-2 py-1 rounded text-[10px] font-bold bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors">20%</button>
                                </div>
                              )}
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  value={servicioPct}
                                  onChange={e => setServicioPct(e.target.value)}
                                  disabled={viewOnly}
                                  placeholder="0"
                                  className="w-16 px-2 py-1 text-xs text-right border border-slate-300 rounded outline-none focus:border-purple-500 text-slate-700 font-bold"
                                />
                                <span className="text-xs font-bold text-slate-500">%</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-8 py-4 text-right font-bold text-lg text-slate-700">
                            ${formatCurrency(totals.servicioMonto)}
                          </td>
                          {!viewOnly && <td></td>}
                        </tr>
                        <tr className="border-t border-slate-200">
                          <td colSpan="4" className="px-8 py-6 text-right font-bold text-slate-500 uppercase tracking-widest text-xs">
                            Impacto Total Final Balance:
                          </td>
                          <td className="px-8 py-6 text-right font-black text-2xl text-purple-600">
                            ${formatCurrency(totals.totalGeneral)}
                          </td>
                          {!viewOnly && <td></td>}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'calc' && (
              <div className="space-y-6 animate-in">
                <div className="glass-card p-8 rounded-3xl border-l-4 border-emerald-500 bg-emerald-50/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <h3 className="font-bold text-lg text-emerald-900 flex items-center gap-2 mb-2">
                      <ShoppingCart className="w-5 h-5 text-emerald-800" /> Inteligencia De Compras Proyectadas
                    </h3>
                    <p className="text-xs text-emerald-700 max-w-2xl font-medium leading-relaxed">
                      CostMaster extrae los ingredientes primitivos de todas las recetas incluidas en este banquete y
                      calcula la cantidad exacta y el costo estimado que requiere para abastecer el evento sin desperdicios.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportToRequisicion}
                      className="bg-indigo-600 text-white text-xs font-extrabold px-5 py-3 rounded-xl hover:bg-indigo-700 transition-colors shadow flex-shrink-0 flex items-center gap-2 cursor-pointer"
                      title="Crear una Requisición de Almacén automáticamente con estos insumos"
                    >
                      <Boxes className="w-4 h-4" /> MANDAR A REQUISICIÓN DE ALMACÉN
                    </button>
                    <button
                      type="button"
                      onClick={() => printListaCompras(neededIngredients, totalIngredientsCost, 'LISTA DE COMPRAS', `Evento: <strong>${nombre}</strong> | Folio: ${folio}`, insumos, perfilNegocio)}
                      className="bg-emerald-600 text-white text-xs font-bold px-5 py-3 rounded-xl hover:bg-emerald-700 transition-colors shadow flex-shrink-0 flex items-center gap-2 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" /> BAJAR LISTA PAPEL
                    </button>
                  </div>
                </div>

                <div className="glass-card rounded-3xl overflow-hidden shadow-xl">
                  <div className="p-0 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[600px] text-xs">
                      <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                        <tr>
                          <th className="px-6 py-4 border-b">Especie Insumo Base</th>
                          <th className="px-6 py-4 border-b">Requeridos Totales</th>
                          <th className="px-6 py-4 border-b">Costeo Catálogo</th>
                          <th className="px-6 py-4 border-b text-right">Inversión Proyectada</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {Object.keys(neededIngredients).length === 0 ? (
                          <tr>
                            <td colSpan="4" className="px-6 py-8 text-center text-slate-400 italic">
                              Agregue productos en la pestaña "Cotización" para calcular insumos.
                            </td>
                          </tr>
                        ) : (
                          Object.keys(neededIngredients)
                            .sort((a, b) => {
                              const nameA = insumos.find(i => i.id === a)?.nombre || ''
                              const nameB = insumos.find(i => i.id === b)?.nombre || ''
                              return nameA.localeCompare(nameB)
                            })
                            .map(insId => {
                              const ins = insumos.find(i => i.id === insId)
                              if (!ins) return null
                              const qty = neededIngredients[insId]
                              const cost = ins.costo || 0
                              const subtotal = cost * qty

                              return (
                                <tr key={insId} className="hover:bg-slate-50/50 transition-colors">
                                  <td className="px-6 py-4 font-semibold text-slate-700">{ins.nombre}</td>
                                  <td className="px-6 py-4 font-bold text-slate-900">
                                    {qty.toFixed(2)}{' '}
                                    <span className="text-[10px] text-slate-400 font-normal uppercase ml-1">
                                      {ins.unidad}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4 text-slate-500 font-medium">
                                    ${formatCurrency(cost)}{' '}
                                    <span className="text-[10px] text-slate-400 font-normal">/ {ins.unidad}</span>
                                  </td>
                                  <td className="px-6 py-4 font-bold text-red-500 text-right">
                                    ${formatCurrency(subtotal)}
                                  </td>
                                </tr>
                              )
                            })
                        )}
                      </tbody>
                      <tfoot className="bg-slate-50">
                        <tr>
                          <td colSpan="3" className="px-6 py-6 text-right font-bold text-slate-500 uppercase tracking-widest text-xs">
                            Costo Inversión Compras Calculado Estimado:
                          </td>
                          <td className="px-6 py-6 text-right font-black text-xl text-red-500">
                            ${formatCurrency(totalIngredientsCost)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom buttons (Cancel / Save) */}
            {!viewOnly && (
              <div className="flex justify-end gap-4 mt-6" id="evento-actions-bottom">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-10 bg-slate-200 text-slate-700 py-4 rounded-xl font-bold hover:bg-slate-300 transition-all cursor-pointer"
                >
                  DESCARTAR
                </button>
                <button
                  type="submit"
                  className="bg-purple-600 text-white font-bold px-10 py-4 rounded-xl hover:bg-purple-700 transition-all shadow-lg shadow-purple-200 cursor-pointer"
                >
                  ASIGNAR MATRIZ EVENTO
                </button>
              </div>
            )}
            {viewOnly && (
              <div className="flex justify-end gap-4 mt-6">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-10 bg-slate-200 text-slate-700 py-4 rounded-xl font-bold hover:bg-slate-300 transition-all cursor-pointer"
                >
                  CERRAR BANQUETE
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Consolidated List View */}
      {showConsolidated && (
        <div className="space-y-6 animate-in">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-3xl font-bold text-emerald-800 flex items-center gap-2">
                <ShoppingCart className="w-6 h-6 text-emerald-700" /> Inteligencia Consolidada
              </h2>
              <p className="text-slate-500">
                Resumen consolidado de ingredientes requeridos para los {selectedEventIds.length} eventos seleccionados.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => printListaCompras(consolidatedIngredients, consolidatedTotalCost, 'LISTA DE COMPRAS CONSOLIDADA', `Eventos incluidos: <strong>${consolidatedEvents.map(e => e.nombre).join(', ')}</strong>`, insumos, perfilNegocio)}
                className="bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-emerald-700 transition-colors shadow flex items-center gap-2 cursor-pointer text-xs"
              >
                <Printer className="w-4 h-4" /> BAJAR MERGE PDF
              </button>
              <button
                onClick={() => setShowConsolidated(false)}
                className="bg-slate-200 text-slate-700 font-bold px-6 py-3 rounded-xl hover:bg-slate-300 transition-all cursor-pointer text-xs"
              >
                VOLVER A LA LISTA
              </button>
            </div>
          </div>

          <div className="glass-card rounded-3xl overflow-hidden shadow-xl">
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px] text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-4 border-b">Insumo Requerido Fusión</th>
                    <th className="px-6 py-4 border-b">Carga Absoluta Neta</th>
                    <th className="px-6 py-4 border-b">Base Ponderada</th>
                    <th className="px-6 py-4 border-b text-right">Inyección Liquidez Riesgo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.keys(consolidatedIngredients).length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay ingredientes calculables para los eventos seleccionados.
                      </td>
                    </tr>
                  ) : (
                    Object.keys(consolidatedIngredients)
                      .sort((a, b) => {
                        const nameA = insumos.find(i => i.id === a)?.nombre || ''
                        const nameB = insumos.find(i => i.id === b)?.nombre || ''
                        return nameA.localeCompare(nameB)
                      })
                      .map(insId => {
                        const ins = insumos.find(i => i.id === insId)
                        if (!ins) return null
                        const qty = consolidatedIngredients[insId]
                        const cost = ins.costo || 0
                        const subtotal = cost * qty

                        return (
                          <tr key={insId} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4 font-semibold text-slate-700">{ins.nombre}</td>
                            <td className="px-6 py-4 font-bold text-slate-900">
                              {qty.toFixed(2)}{' '}
                              <span className="text-[10px] text-slate-400 font-normal uppercase ml-1">
                                {ins.unidad}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-slate-500 font-medium">
                              ${formatCurrency(cost)}{' '}
                              <span className="text-[10px] text-slate-400 font-normal">/ {ins.unidad}</span>
                            </td>
                            <td className="px-6 py-4 font-bold text-red-500 text-right">
                              ${formatCurrency(subtotal)}
                            </td>
                          </tr>
                        )
                      })
                  )}
                </tbody>
                <tfoot className="bg-slate-50">
                  <tr>
                    <td colSpan="3" className="px-6 py-6 text-right font-bold text-slate-500 uppercase tracking-widest text-xs">
                      Costo Inversión Compras Calculado Estimado:
                    </td>
                    <td className="px-6 py-6 text-right font-black text-xl text-red-500">
                      ${formatCurrency(consolidatedTotalCost)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Fusion / Payment Confirmation Modal */}
      {showFusionModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[110] flex items-center justify-center animate-in no-print">
          <div className="bg-white p-8 rounded-3xl w-full max-w-sm shadow-2xl m-4 text-center border-t-4 border-emerald-500 flex flex-col items-center">
            <div className="text-emerald-500 mb-4 bg-emerald-50 p-3 rounded-full">
              <DollarSign className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-xl mb-2">Cobro Exitoso Traspaso a BCG</h3>
            <p className="text-sm text-slate-500 mb-6 font-semibold leading-relaxed">
              Si procesas y guardas con "Pagado 100%", todo el desglose de productos inyectará directo a tu Módulo Central de Ventas y alterará al instante su Matriz Analítica Financiera.
            </p>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => {
                  setShowFusionModal(false)
                  // Save normally without fusioning sales
                  handleSave(true)
                }}
                className="flex-1 bg-slate-100 text-slate-700 font-bold py-3 rounded-xl hover:bg-slate-200 transition-all cursor-pointer text-xs"
              >
                Frenar
              </button>
              <button
                type="button"
                onClick={executeFusion}
                className="flex-1 bg-emerald-500 text-white font-bold py-3 rounded-xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-200 cursor-pointer text-xs"
              >
                Adelante Fusión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Registrar Anticipo & Confirmar Evento */}
      {showAnticipoModal && anticipoEvento && (() => {
        const t = calcEventoTotals(anticipoEvento.items || [], productos, servicios, anticipoEvento.descuento || 0, anticipoEvento.impuesto || 0, anticipoEvento.servicio || 0)
        const totalGeneral = t.totalGeneral || 0
        const montoNum = parseFloat(anticipoMonto) || 0
        const pct = totalGeneral > 0 ? (montoNum / totalGeneral) * 100 : 0
        const saldo = Math.max(0, totalGeneral - montoNum)

        let pctBadgeBg = 'bg-amber-50 text-amber-800 border-amber-200'
        let pctMsg = `⚠️ Anticipo menor al 50% recomendado ($${formatCurrency(totalGeneral * 0.5)})`
        if (pct >= 100) {
          pctBadgeBg = 'bg-indigo-50 text-indigo-800 border-indigo-200'
          pctMsg = '🎉 Liquidación Total (100% Cobertura Completa)'
        } else if (pct >= 50) {
          pctBadgeBg = 'bg-emerald-50 text-emerald-800 border-emerald-200'
          pctMsg = '✅ Anticipo Estándar (50% o superior)'
        } else if (pct > 0) {
          pctBadgeBg = 'bg-amber-50 text-amber-800 border-amber-200'
          pctMsg = `⚠️ Anticipo Parcial (${pct.toFixed(1)}% — Falta $${formatCurrency(totalGeneral * 0.5 - montoNum)} para el 50%)`
        }

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4 animate-in no-print">
            <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-6 text-white flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      CONFIRMAR EVENTO
                    </span>
                    <span className="text-xs font-mono text-slate-400">{anticipoEvento.folio || 'COT-' + anticipoEvento.id}</span>
                  </div>
                  <h3 className="font-extrabold text-lg mt-1 text-white">{anticipoEvento.nombre}</h3>
                  <p className="text-xs text-slate-300">👤 {anticipoEvento.cliente || 'Cliente General'} • 👥 {anticipoEvento.pax || 1} PAX</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAnticipoModal(false)}
                  className="text-slate-400 hover:text-white p-2 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-5 overflow-y-auto flex-1">
                {/* Total Summary Box */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Total Cotización</span>
                    <span className="text-2xl font-black text-slate-900">${formatCurrency(totalGeneral)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Saldo Restante</span>
                    <span className="text-lg font-black text-rose-600">${formatCurrency(saldo)}</span>
                  </div>
                </div>

                {/* Amount Input & Preset Buttons */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-slate-800 flex justify-between items-center">
                    <span>Monto de Anticipo Recibido ($)</span>
                    <span className="text-[11px] font-mono text-indigo-600 font-black">
                      {pct.toFixed(1)}% del Total
                    </span>
                  </label>

                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-400 text-lg">$</span>
                    <input
                      type="number"
                      step="any"
                      placeholder="0.00"
                      value={anticipoMonto}
                      onChange={e => setAnticipoMonto(e.target.value)}
                      className="w-full text-xl font-black text-slate-900 pl-9 pr-4 py-3 bg-white border-2 border-indigo-100 focus:border-indigo-600 rounded-2xl outline-none transition-all shadow-xs"
                    />
                  </div>

                  {/* Percentage Presets */}
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {[25, 50, 75, 100].map(p => {
                      const calcVal = (totalGeneral * (p / 100)).toFixed(2)
                      const isSel = Math.abs(montoNum - parseFloat(calcVal)) < 1
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setAnticipoMonto(calcVal)}
                          className={`py-1.5 px-2 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                            isSel
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {p}% (${formatCurrency(totalGeneral * (p / 100))})
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Percentage Indicator Badge */}
                <div className={`p-3.5 rounded-2xl border ${pctBadgeBg} flex items-center gap-2 text-xs font-bold`}>
                  <span>{pctMsg}</span>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-slate-800 block">Forma de Pago del Anticipo</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setAnticipoMetodo('efectivo')}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                        anticipoMetodo === 'efectivo'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      💵 Efectivo
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnticipoMetodo('tarjeta')}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                        anticipoMetodo === 'tarjeta'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      💳 Tarjeta
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnticipoMetodo('transferencia')}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                        anticipoMetodo === 'transferencia'
                          ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      🔄 Transferencia
                    </button>
                  </div>
                </div>

                {/* Proof Uploader */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-slate-800 flex items-center justify-between">
                    <span>Comprobante de Pago (Foto / PDF)</span>
                    <span className="text-[10px] text-slate-400 font-semibold">Opcional para Transferencias</span>
                  </label>

                  {anticipoComprobante ? (
                    <div className="bg-indigo-50 border border-indigo-200 p-3.5 rounded-2xl flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-600 text-white rounded-xl">
                          <Paperclip className="w-4 h-4" />
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-xs font-black text-indigo-950 truncate max-w-[200px]">
                            {anticipoComprobanteNombre || 'Comprobante_Pago'}
                          </p>
                          <span className="text-[10px] text-indigo-600 font-bold">Comprobante Cargado</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewProofModal({ open: true, url: anticipoComprobante, name: anticipoComprobanteNombre || 'Comprobante' })}
                          className="p-2 text-indigo-600 hover:bg-indigo-100 rounded-xl transition-colors cursor-pointer"
                          title="Ver Comprobante"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAnticipoComprobante(null)
                            setAnticipoComprobanteNombre('')
                          }}
                          className="p-2 text-rose-500 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer"
                          title="Eliminar Comprobante"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        id="comprobante-file-input"
                        className="hidden"
                        onChange={e => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          if (file.size > 8 * 1024 * 1024) {
                            showMessage('El archivo supera los 8MB permitidos.', 'error')
                            return
                          }
                          const reader = new FileReader()
                          reader.onload = (evt) => {
                            setAnticipoComprobante(evt.target.result)
                            setAnticipoComprobanteNombre(file.name)
                          }
                          reader.readAsDataURL(file)
                        }}
                      />
                      <label
                        htmlFor="comprobante-file-input"
                        className="border-2 border-dashed border-slate-300 hover:border-indigo-500 bg-slate-50 hover:bg-indigo-50/50 p-4 rounded-2xl cursor-pointer flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
                      >
                        <Upload className="w-6 h-6 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                        <span className="text-xs font-extrabold text-slate-700 group-hover:text-indigo-900">
                          Haz clic para adjuntar comprobante
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          Admite fotos JPG, PNG o documentos PDF (Máx 8MB)
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Optional Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-800 block">Observaciones / Referencia del Depósito</label>
                  <textarea
                    rows="2"
                    placeholder="Ej. Transferencia Santander ref. 98401 realizada por Juan..."
                    value={anticipoNotas}
                    onChange={e => setAnticipoNotas(e.target.value)}
                    className="w-full text-xs p-3 rounded-2xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-indigo-400 font-medium"
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowAnticipoModal(false)}
                  className="flex-1 py-3 bg-white border border-slate-200 text-slate-700 font-bold rounded-2xl hover:bg-slate-100 transition-all text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveAnticipo}
                  className="flex-2 py-3 bg-emerald-600 text-white font-extrabold rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 text-xs cursor-pointer flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" /> Guardar Anticipo y Confirmar Evento
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Proof Viewer Modal */}
      {viewProofModal.open && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[130] flex items-center justify-center p-4 animate-in no-print">
          <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-emerald-400" />
                <span className="font-extrabold text-sm truncate max-w-xs">{viewProofModal.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setViewProofModal({ open: false, url: null, name: '' })}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center bg-slate-100 min-h-[350px]">
              {viewProofModal.url && viewProofModal.url.startsWith('data:application/pdf') ? (
                <iframe src={viewProofModal.url} className="w-full h-[500px] rounded-2xl border border-slate-300" title="Comprobante PDF" />
              ) : (
                <img src={viewProofModal.url} alt="Comprobante de Pago" className="max-w-full max-h-[500px] object-contain rounded-2xl shadow-md" />
              )}
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 text-right">
              <a
                href={viewProofModal.url}
                download={viewProofModal.name || 'Comprobante_Pago'}
                className="px-4 py-2 bg-indigo-600 text-white font-extrabold rounded-xl text-xs hover:bg-indigo-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 rotate-180" /> Descargar Archivo
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Prep-List de Cocina / Hoja de Producción */}
      {showPrepListModal && prepListEvento && (() => {
        const ev = prepListEvento
        const { subRecetasNeeded: subRecetaTotals, insumosNeeded: ingredientTotals } = calcEventoPrepList(ev?.items || [], productos, subRecetas, insumos)

        const srKeys = Object.keys(subRecetaTotals)
        const ingKeys = Object.keys(ingredientTotals)
        const totalItemsCount = srKeys.length + ingKeys.length
        const completedCount = Object.values(checkedPrepItems).filter(Boolean).length
        const pctDone = totalItemsCount > 0 ? (completedCount / totalItemsCount) * 100 : 0

        return (
          <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[120] flex items-center justify-center p-4 animate-in no-print">
            <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[92vh]">
              {/* Header */}
              <div className="bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 p-6 text-white flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30">
                      HOJA DE TRABAJO Y PREP-LIST DE COCINA 👨‍🍳
                    </span>
                    <span className="text-xs font-mono text-slate-300">{ev.folio || 'COT-' + ev.id}</span>
                  </div>
                  <h3 className="font-extrabold text-xl mt-1 text-white">{ev.nombre}</h3>
                  <p className="text-xs text-slate-300">👤 {ev.cliente || 'Cliente General'} • 👥 <strong className="text-white font-extrabold">{ev.pax || 1} PAX</strong></p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPrepListModal(false)}
                  className="text-slate-400 hover:text-white p-2 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Progress Bar */}
              <div className="bg-sky-50 px-6 py-3 border-b border-sky-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 w-full max-w-xs">
                  <span className="text-xs font-black text-sky-950 shrink-0">Avance Prep-List:</span>
                  <div className="flex-1 bg-sky-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-sky-600 h-full transition-all duration-300" style={{ width: `${pctDone}%` }}></div>
                  </div>
                  <span className="text-xs font-mono font-bold text-sky-800 shrink-0">{completedCount}/{totalItemsCount} ({pctDone.toFixed(0)}%)</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleInjectProduccionOrders(ev)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                    title="Crear órdenes en el módulo de producciones"
                  >
                    <Boxes className="w-3.5 h-3.5" /> Enviar a Producciones
                  </button>
                  <button
                    type="button"
                    onClick={() => printPrepListCocina(ev, productos, subRecetas, insumos, perfilNegocio)}
                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    <Printer className="w-3.5 h-3.5" /> Imprimir Prep-List
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="p-6 space-y-6 overflow-y-auto flex-1">
                {/* Sub-recipes section */}
                <div>
                  <h4 className="text-xs font-black text-sky-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <UtensilsCrossed className="w-4 h-4 text-sky-600" /> 1. Sub-Recetas a Preparar (Bases, Salsas, Adobos)
                  </h4>
                  {srKeys.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-xs italic bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      No requiere preparación previa de sub-recetas
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {srKeys.map(srId => {
                        const sr = subRecetas.find(s => String(s.id) === String(srId))
                        const cant = subRecetaTotals[srId] || 0
                        const isDone = !!checkedPrepItems[`sr_${srId}`]

                        return (
                          <div
                            key={srId}
                            onClick={() => togglePrepItem(`sr_${srId}`)}
                            className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                              isDone ? 'bg-emerald-50 border-emerald-200 text-emerald-950 line-through opacity-75' : 'bg-white border-slate-200 hover:border-sky-300 shadow-2xs'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={isDone}
                                readOnly
                                className="w-4 h-4 accent-emerald-600 cursor-pointer"
                              />
                              <div>
                                <h5 className="font-extrabold text-sm text-slate-800">{sr?.nombre || 'Sub-Receta'}</h5>
                                <p className="text-[10px] text-slate-400 font-medium">Preparar con anticipación en cocina fría / caliente</p>
                              </div>
                            </div>
                            <span className="font-black text-sky-700 bg-sky-50 px-3 py-1 rounded-xl text-xs border border-sky-100">
                              {cant.toFixed(2)} {sr?.unidadMedida || 'lt'}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Direct Ingredients Misenplace */}
                <div>
                  <h4 className="text-xs font-black text-emerald-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-emerald-600" /> 2. Misenplace e Insumos Directos de Cocina
                  </h4>
                  {ingKeys.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-xs italic bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      Sin insumos directos registrados
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ingKeys.map(insId => {
                        const ins = insumos.find(i => String(i.id) === String(insId))
                        const cant = ingredientTotals[insId] || 0
                        const isDone = !!checkedPrepItems[`ins_${insId}`]

                        return (
                          <div
                            key={insId}
                            onClick={() => togglePrepItem(`ins_${insId}`)}
                            className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                              isDone ? 'bg-emerald-50 border-emerald-200 text-emerald-950 line-through opacity-75' : 'bg-white border-slate-200 hover:border-emerald-300 shadow-2xs'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={isDone}
                                readOnly
                                className="w-4 h-4 accent-emerald-600 cursor-pointer"
                              />
                              <div>
                                <h5 className="font-bold text-xs text-slate-800">{ins?.nombre || 'Insumo'}</h5>
                                <span className="text-[9px] text-slate-400 font-semibold">{ins?.grupo || 'Abarrotes'}</span>
                              </div>
                            </div>
                            <span className="font-extrabold text-emerald-700 text-xs">
                              {cant.toFixed(2)} {ins?.unidad || 'kg'}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 text-right">
                <button
                  type="button"
                  onClick={() => setShowPrepListModal(false)}
                  className="px-6 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-extrabold rounded-2xl text-xs transition-all cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Modal Opciones de Impresión de Cotización */}
      {printModal.open && printModal.evento && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200 no-print">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                  <Printer className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-lg">Imprimir Cotización</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {printModal.evento.folio || 'Sin Folio'} • {printModal.evento.cliente || 'Cliente General'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrintModal(prev => ({ ...prev, open: false }))}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              {/* Opción 1: Incluir Descripción de Conceptos */}
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  1. Detalle de Conceptos / Descripción
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintModal(prev => ({ ...prev, showDescriptions: true }))
                      setShowDescriptionsPref(true)
                      try { localStorage.setItem('costmaster_print_quote_show_desc', 'true') } catch {}
                    }}
                    className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                      printModal.showDescriptions
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-xs'
                        : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <AlignLeft className="w-4 h-4 text-indigo-600" /> Con Descripción
                      </span>
                      {printModal.showDescriptions && <span className="w-2.5 h-2.5 bg-indigo-600 rounded-full"></span>}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-tight">
                      Muestra el nombre del platillo o servicio junto con su descripción o notas.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPrintModal(prev => ({ ...prev, showDescriptions: false }))
                      setShowDescriptionsPref(false)
                      try { localStorage.setItem('costmaster_print_quote_show_desc', 'false') } catch {}
                    }}
                    className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                      !printModal.showDescriptions
                        ? 'border-slate-800 bg-slate-100 text-slate-900 shadow-xs'
                        : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <List className="w-4 h-4 text-slate-700" /> Sin Descripción
                      </span>
                      {!printModal.showDescriptions && <span className="w-2.5 h-2.5 bg-slate-800 rounded-full"></span>}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-tight">
                      Diseño compacto: solo muestra los nombres y subtotales de cada concepto.
                    </p>
                  </button>
                </div>
              </div>

              {/* Opción 2: Formato de Documento */}
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  2. Tipo de Formato de Impresión
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPrintModal(prev => ({ ...prev, docType: 'cliente' }))}
                    className={`p-3 rounded-2xl border-2 transition-all text-left cursor-pointer flex items-center justify-between ${
                      printModal.docType === 'cliente'
                        ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                      <div>
                        <span className="font-black text-xs block">Propuesta Cliente</span>
                        <span className="text-[10px] text-slate-400">PDF formal con firmas</span>
                      </div>
                    </div>
                    {printModal.docType === 'cliente' && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintModal(prev => ({ ...prev, docType: 'interna' }))}
                    className={`p-3 rounded-2xl border-2 transition-all text-left cursor-pointer flex items-center justify-between ${
                      printModal.docType === 'interna'
                        ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Printer className="w-4 h-4 text-slate-600 shrink-0" />
                      <div>
                        <span className="font-black text-xs block">Hoja Interna</span>
                        <span className="text-[10px] text-slate-400">Control operativo</span>
                      </div>
                    </div>
                    {printModal.docType === 'interna' && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                  </button>
                </div>
              </div>

              {/* Resumen Informativo */}
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Conceptos incluidos en cotización:</span>
                <span className="font-extrabold text-slate-800 bg-white px-2.5 py-0.5 rounded-lg border border-slate-200">
                  {printModal.evento.items?.length || 0} ítems
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPrintModal(prev => ({ ...prev, open: false }))}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExecutePrint}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md shadow-indigo-100 transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
              >
                <Printer className="w-4 h-4" /> Generar e Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar la cotización de "${deleteModal.name}"? Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}
