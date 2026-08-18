import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { GRUPOS, UNIDADES, formatCurrency, formatDateES, TIPOS_EVENTO } from '../../utils/formatters'
import { printCotizacion, printListaCompras } from '../../utils/printUtils'
import { calcEventoNeeded, calcEventoTotals } from '../../utils/calculations'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, ShoppingCart, DollarSign, Copy, Boxes, Users, TrendingUp, Sparkles, CheckCircle2, Layers } from 'lucide-react'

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
    deleteItem,
    showMessage
  } = useApp()

  // Navigation / Views states
  const [showDetail, setShowDetail] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)
  const [detailTab, setDetailTab] = useState('cot') // 'cot' or 'calc'

  // Form states
  const [nombre, setNombre] = useState('')
  const [folio, setFolio] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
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

  // Quick Duplicate Quotation / Event
  function handleDuplicate(ev) {
    const folioNum = Math.floor(100000 + Math.random() * 900000)
    setEditingId(null)
    setViewOnly(false)
    setNombre(`${ev.nombre || 'Cotización'} (Copia)`)
    setFolio(`COT-${folioNum}`)
    setFecha(new Date().toISOString().split('T')[0])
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
      setItems(prev => [
        ...prev,
        { prodId: selectedItemId, qty, itemType: selectedItemType, descuento: 0, id: 'evit_' + Date.now() }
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
    const qty = parseFloat(val) || 0
    setItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, qty } : item
    ))
  }

  function handleItemDiscountChange(itemId, val) {
    const descuento = Math.min(100, Math.max(0, parseFloat(val) || 0))
    setItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, descuento } : item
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

    const data = {
      nombre,
      folio,
      fecha,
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

  // Calculations for consolidated events list
  const consolidatedEvents = eventos.filter(ev => selectedEventIds.includes(ev.id))
  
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

    eventos.forEach(ev => {
      const t = calcEventoTotals(ev.items || [], productos, servicios, ev.descuento || 0, ev.impuesto || 0, ev.servicio || 0)
      totalCotizado += t.totalGeneral || 0
      const evPax = parseInt(ev.pax) || 0
      totalPax += evPax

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

    return {
      totalCotizado,
      totalPax,
      totalConfirmedCount,
      avgPaxPrice,
      avgProfitPct
    }
  }, [eventos, productos, servicios, subRecetas, insumos])

  // Filters with Pipeline Workflow Tab
  const filteredEventos = eventos.filter(ev => {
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
  
  const pendingCount = eventos.filter(ev => {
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
                <h2 className="text-3xl font-bold">Bandeja de Eventos y Banquetes</h2>
                <span className="bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                  {pendingCount} Pendiente{pendingCount !== 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-slate-500">Cotizaciones activas, cálculo de mercaderías e inyecciones de caja.</p>
            </div>
            <div className="flex gap-2">
              {selectedEventIds.length > 0 && (
                <button
                  onClick={() => setShowConsolidated(true)}
                  className="bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-emerald-700 transition-all shadow-lg flex items-center gap-2 cursor-pointer text-xs"
                >
                  <ShoppingCart className="w-4 h-4" /> INFORME CONSOLIDADO ({selectedEventIds.length})
                </button>
              )}
              <button
                onClick={handleNew}
                className="bg-purple-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-purple-700 transition-all shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <span>+</span> CREAR EVENTO
              </button>
            </div>
          </div>

          {/* Executive KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white p-5 rounded-3xl shadow-md border border-indigo-700/40 relative overflow-hidden">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-indigo-300">Total Cotizado</span>
                  <h3 className="text-2xl font-black mt-1">${formatCurrency(executiveMetrics.totalCotizado)}</h3>
                </div>
                <div className="p-3 bg-indigo-600/50 rounded-2xl text-indigo-200">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-slate-300 mt-2 font-medium">Acumulado global de presupuestos</p>
            </div>

            <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-200/80 flex justify-between items-start">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Eventos Confirmados</span>
                <h3 className="text-2xl font-black text-slate-800 mt-1">{executiveMetrics.totalConfirmedCount}</h3>
                <p className="text-[11px] text-emerald-600 font-bold mt-1">Con anticipo o pagado 100%</p>
              </div>
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-200/80 flex justify-between items-start">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Promedio por Persona</span>
                <h3 className="text-2xl font-black text-slate-800 mt-1">${formatCurrency(executiveMetrics.avgPaxPrice)}</h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-1">Ticket medio por PAX</p>
              </div>
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-200/80 flex justify-between items-start">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Margen Promedio</span>
                <h3 className="text-2xl font-black text-emerald-600 mt-1">{executiveMetrics.avgProfitPct.toFixed(1)}%</h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-1">Utilidad bruta estimada</p>
              </div>
              <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
          </div>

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
                  Todas ({eventos.length})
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

                      const evDesc = evSubtotal * ((ev.descuento || 0) / 100)
                      const evSubDesc = evSubtotal - evDesc
                      const evTax = evSubDesc * ((ev.impuesto || 0) / 100)
                      const evServ = evSubDesc * ((ev.servicio || 0) / 100)
                      const evTotal = evSubDesc + evTax + evServ

                      // Status dot styling
                      const statusDotColor = isPast ? 'bg-slate-400' : 'bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]'

                      // Payment badge styling
                      let badgeClass = 'bg-slate-100 text-slate-600'
                      if (ev.estadoPago === 'Anticipo') badgeClass = 'bg-amber-100 text-amber-600'
                      else if (ev.estadoPago === 'Pagado 100%') badgeClass = 'bg-emerald-100 text-emerald-600'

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
                            {ev.fecha ? formatDateES(ev.fecha) : '-'}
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
                      onClick={() => printCotizacion(editingId ? eventos.find(e => e.id === editingId) : null, productos, servicios, perfilNegocio)}
                      className="text-xs bg-slate-900 text-white px-4 py-2 rounded-xl font-bold hover:bg-slate-800 transition-colors shadow flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> PREVIEW COTIZACION OFICIAL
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
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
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

                            if (item.itemType === 'serv') {
                              const s = servicios.find(x => x.id === item.prodId)
                              if (s) {
                                name = s.nombre
                                price = s.precio
                                isServ = true
                              }
                            } else {
                              const p = productos.find(x => x.id === item.prodId)
                              if (p) {
                                name = p.nombre
                                price = p.precio
                              }
                            }

                            const itemDesc = item.descuento || 0
                            const subtotalOriginal = price * item.qty
                            const subtotal = subtotalOriginal * (1 - itemDesc / 100)

                            return (
                              <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-8 py-4">
                                  <span className="font-bold text-slate-700">{name}</span>
                                  {isServ && (
                                    <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-teal-100 text-teal-700 ml-2">
                                      Servicio
                                    </span>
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
                        <tr>
                          <td colSpan="4" className="px-8 py-4 text-right font-bold text-slate-500 uppercase tracking-widest text-xs">
                            Acomulado Inicial:
                          </td>
                          <td className="px-8 py-4 text-right font-bold text-lg text-slate-700">
                            ${formatCurrency(totals.subtotal)}
                          </td>
                          {!viewOnly && <td></td>}
                        </tr>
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
                                  onChange={e => setDescuentoPct(parseFloat(e.target.value) || 0)}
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
                                  onChange={e => setImpuestoPct(parseFloat(e.target.value) || 0)}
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
                                  onChange={e => setServicioPct(parseFloat(e.target.value) || 0)}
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

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar la cotización de "${deleteModal.name}"? Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}
