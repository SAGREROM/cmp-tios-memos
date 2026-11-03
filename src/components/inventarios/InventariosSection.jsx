import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { UNIDADES, formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import ProduccionesSection from '../producciones/ProduccionesSection'
import { hasPermission } from '../../utils/permissions'
import {
  Printer, FileSpreadsheet, Trash2, Search, Plus, AlertCircle,
  Package, ClipboardList, TrendingDown, Flame, BarChart3,
  ShieldAlert, Settings2, AlertOctagon, Soup, User, Eye, Layers, Check, Sparkles, AlertTriangle
} from 'lucide-react'

// Tipos / Causas de merma
const TIPOS_MERMA = [
  { value: 'operativa', label: 'Merma Operativa (Preparación / Cocina)' },
  { value: 'caducidad', label: 'Caducidad / Vencimiento' },
  { value: 'caida', label: 'Caída / Accidente en Almacén o Servicio' },
  { value: 'calidad', label: 'Dañado / Defecto de Calidad' },
  { value: 'mal_manejo', label: 'Mal Manejo / Almacenamiento Incorrecto' },
  { value: 'otro', label: 'Otro / Motivo Específico' }
]

function getTipoLabel(tipo) {
  const found = TIPOS_MERMA.find(t => t.value === tipo)
  return found ? found.label : tipo
}

function getTipoBadgeClass(tipo) {
  switch (tipo) {
    case 'operativa': return 'bg-amber-100 text-amber-800 border border-amber-300'
    case 'caducidad': return 'bg-red-100 text-red-800 border border-red-300'
    case 'caida': return 'bg-purple-100 text-purple-800 border border-purple-300'
    case 'calidad': return 'bg-rose-100 text-rose-800 border border-rose-300'
    default: return 'bg-slate-100 text-slate-700 border border-slate-300'
  }
}

const filterByDate = (list, dateKey, dateFilter) => {
  if (!dateFilter || !dateFilter.startDate || !dateFilter.endDate) return list
  const start = new Date(dateFilter.startDate)
  const end = new Date(dateFilter.endDate)
  end.setHours(23, 59, 59, 999)

  return list.filter(item => {
    if (!item[dateKey]) return false
    const d = new Date(item[dateKey])
    return d >= start && d <= end
  })
}

const generateTempId = () => Date.now() + Math.random().toString(36).substr(2, 9)

export default function InventariosSection() {
  const {
    insumos, presentaciones, compras, ventasLog, productos, subRecetas,
    inventarios, formatosInventario, mermas, configMermas, lotes, producciones,
    areas, empleados = [],
    addInventario, updateInventario,
    addFormatoInventario, updateFormatoInventario,
    addMerma, updateMerma, setConfigMermas, addRequisicion,
    deleteItem, showMessage,
    fetchInventarios, fetchFormatosInventario, fetchCompras, fetchVentasLog, fetchMermas, fetchLotes, fetchProducciones,
    usuarioLogueado,
    canViewCosts
  } = useApp()

  const isAdmin = usuarioLogueado?.rango === 'administrador'
  const activeUserName = usuarioLogueado?.nombre || usuarioLogueado?.name || (empleados.length > 0 ? (empleados[0].nombre || empleados[0].name) : '')

  useEffect(() => {
    fetchInventarios()
    fetchFormatosInventario()
    fetchCompras()
    fetchVentasLog()
    fetchMermas()
    fetchLotes()
    fetchProducciones()
  }, [fetchInventarios, fetchFormatosInventario, fetchCompras, fetchVentasLog, fetchMermas, fetchLotes, fetchProducciones])

  // Main Section Tabs
  const [mainTab, setMainTab] = useState('teorico') // 'teorico' | 'fisico' | 'mermas' | 'producciones'

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedGrupo, setSelectedGrupo] = useState('')
  const [selectedArea, setSelectedArea] = useState('')
  const [dateFilter, setDateFilter] = useState(null)

  // Modals & Temporary States
  const [deleteModal, setDeleteModal] = useState({ open: false, type: '', id: null })
  const [showConfigMermas, setShowConfigMermas] = useState(false)

  // Viewing waste sheet modal
  const [showViewingMermaModal, setShowViewingMermaModal] = useState(false)
  const [viewingMerma, setViewingMerma] = useState(null)

  // ══════════════════════════════════════════════════════════
  //  1. INVENTARIO TEÓRICO CALCULATIONS
  // ══════════════════════════════════════════════════════════
  const inventarioTeorico = useMemo(() => {
    const teorico = {}

    // Initialize all catalog insumos
    insumos.forEach(ins => {
      teorico[ins.id] = {
        insumoId: ins.id,
        nombre: ins.nombre,
        grupo: ins.grupo,
        unidad: ins.unidad,
        cantidadTeorica: 0,
        costoUnitario: ins.costoPromedio || ins.costoNeto || ins.costo || 0,
        stockMinimo: parseFloat(ins.stockMinimo) || 0,
        stockMaximo: parseFloat(ins.stockMaximo) || 0
      }
    })

    // Initialize all sub-recipes in stock
    subRecetas.forEach(sub => {
      teorico[sub.id] = {
        insumoId: sub.id,
        nombre: sub.nombre,
        grupo: 'Sub-recetas',
        unidad: sub.unidad || 'L',
        cantidadTeorica: 0,
        costoUnitario: sub.costoUnitario || 0,
        isSubReceta: true
      }
    })

    // Add purchases in base units
    presentaciones.forEach(pres => {
      if (pres.insumoId && teorico[pres.insumoId]) {
        const comprasDeEstaPres = compras.filter(c =>
          c.items && c.items.some(item => item.presentacionId === pres.id)
        )
        comprasDeEstaPres.forEach(c => {
          const compArea = c.area || 'Cocina'
          if (selectedArea && compArea !== selectedArea) return

          const item = c.items.find(item => item.presentacionId === pres.id)
          if (item) {
            const contentFactor = parseFloat(pres.contenido ?? pres.rendimiento ?? pres.rend ?? 1) || 1
            const cantBase = (item.cantidad || 0) * contentFactor
            teorico[pres.insumoId].cantidadTeorica += cantBase
          }
        })
      }
    })

    // Add lotes (received purchase orders) in base units
    lotes.forEach(l => {
      if (l.insumoId && teorico[l.insumoId]) {
        const lotArea = l.area || 'Cocina'
        if (selectedArea && lotArea !== selectedArea) return
        teorico[l.insumoId].cantidadTeorica += (l.qty || 0)
      }
    })

    // Apply productions (adds to sub-recipe, consumes ingredients per sub-recipe item status)
    producciones.forEach(prod => {
      const items = prod.items || [{
        subRecetaId: prod.subRecetaId,
        subRecetaNombre: prod.subRecetaNombre,
        cantidad: prod.cantidad,
        cantidadReal: prod.cantidadReal,
        estado: prod.estado,
        unidad: prod.unidad,
        costoUnitario: prod.costoUnitario,
        totalCosto: prod.totalCosto
      }]

      items.forEach(item => {
        const itemStatus = (item.estado || prod.estado || '').toLowerCase()
        if (itemStatus === 'pendiente' || itemStatus === 'no realizada' || itemStatus === 'no_realizada') {
          return
        }

        const qtyActual = item.cantidadReal !== undefined && item.cantidadReal !== null
          ? parseFloat(item.cantidadReal)
          : (parseFloat(item.cantidad) || 0)

        if (qtyActual <= 0) return

        if (item.subRecetaId && teorico[item.subRecetaId]) {
          const sub = subRecetas.find(s => s.id === item.subRecetaId)
          const subArea = sub?.area || 'Cocina'

          if (!selectedArea || subArea === selectedArea) {
            teorico[item.subRecetaId].cantidadTeorica += qtyActual
          }
          
          if (sub && sub.items && sub.rend > 0) {
            const ratio = qtyActual / sub.rend
            sub.items.forEach(ing => {
              const ingId = ing.id || ing.insumoId
              if (teorico[ingId]) {
                if (selectedArea && subArea !== selectedArea) return
                teorico[ingId].cantidadTeorica -= (parseFloat(ing.cantidad) || 0) * ratio
              }
            })
          }
        }
      })
    })

    // Subtract recipe ingredients from sales
    ventasLog.forEach(venta => {
      const items = venta.items || [{ productoId: venta.prodId || venta.productoId, cantidad: venta.cantidad || 1 }]
      items.forEach(ventaItem => {
        const prod = productos.find(p => p.id === ventaItem.productoId)
        if (prod && prod.items) {
          const prodArea = prod.area || 'Cocina'
          prod.items.forEach(item => {
            const itemId = item.id || item.insumoId
            if (teorico[itemId]) {
              if (selectedArea && prodArea !== selectedArea) return
              teorico[itemId].cantidadTeorica -= (parseFloat(item.cantidad) || 0) * (parseFloat(ventaItem.cantidad) || 1)
            }
          })
        }
      })
    })

    // Subtract registered mermas (handles both waste sheets with items and legacy mermas)
    mermas.forEach(m => {
      const items = m.items || [m]
      items.forEach(item => {
        const tItem = item.tipoItem || item.tipo || 'ins'
        const qty = parseFloat(item.cantidad) || 0
        if (qty <= 0) return

        if (tItem === 'prod') {
          // Platillo completo: deduct recipe ingredients
          const prod = productos.find(p => p.id === (item.insumoId || item.productoId))
          if (prod && prod.items) {
            const prodArea = prod.area || 'Cocina'
            if (selectedArea && prodArea !== selectedArea) return
            prod.items.forEach(ing => {
              const ingId = ing.id || ing.insumoId
              if (teorico[ingId]) {
                teorico[ingId].cantidadTeorica -= (parseFloat(ing.cantidad) || 0) * qty
              }
            })
          }
        } else if (tItem === 'sub') {
          // Sub-receta: deduct sub-recipe stock or ingredients
          const subId = item.insumoId || item.subRecetaId
          const sub = subRecetas.find(s => s.id === subId)
          const subArea = sub?.area || 'Cocina'
          if (selectedArea && subArea !== selectedArea) return

          if (teorico[subId]) {
            teorico[subId].cantidadTeorica -= qty
          } else if (sub && sub.items && sub.rend > 0) {
            const ratio = qty / sub.rend
            sub.items.forEach(ing => {
              const ingId = ing.id || ing.insumoId
              if (teorico[ingId]) {
                teorico[ingId].cantidadTeorica -= (parseFloat(ing.cantidad) || 0) * ratio
              }
            })
          }
        } else if (tItem === 'pres') {
          // Presentación: deduct (cantidad * contentFactor) from insumoId stock
          const presId = item.insumoId || item.presentacionId
          const pres = presentaciones.find(p => p.id === presId)
          if (pres && pres.insumoId && teorico[pres.insumoId]) {
            const contentFactor = parseFloat(pres.contenido ?? pres.rendimiento ?? pres.rend ?? item.contentFactor ?? 1) || 1
            const cantBase = qty * contentFactor
            teorico[pres.insumoId].cantidadTeorica -= cantBase
          } else if (item.insumoId && teorico[item.insumoId]) {
            teorico[item.insumoId].cantidadTeorica -= qty
          }
        } else {
          // Insumo directo: deduct qty from insumo stock
          const insId = item.insumoId
          if (insId && teorico[insId]) {
            const ins = insumos.find(i => i.id === insId)
            const insArea = ins?.area || 'Cocina'
            if (selectedArea && insArea !== selectedArea) return
            teorico[insId].cantidadTeorica -= qty
          }
        }
      })
    })

    return teorico
  }, [insumos, presentaciones, compras, lotes, ventasLog, productos, mermas, subRecetas, producciones, selectedArea])

  // Valuation of total theoretical inventory (preserves exact inventory transformation balance)
  const capitalTeoricoTotal = useMemo(() => {
    return Object.values(inventarioTeorico).reduce((sum, item) => {
      const cant = item.cantidadTeorica || 0
      return sum + (cant * (item.costoUnitario || 0))
    }, 0)
  }, [inventarioTeorico])

  // Filtered list for Theoretical Tab
  const filteredTeorico = useMemo(() => {
    return Object.values(inventarioTeorico).filter(item => {
      const matchesSearch = (item.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
      const matchesGrupo = selectedGrupo ? item.grupo === selectedGrupo : true
      return matchesSearch && matchesGrupo
    })
  }, [inventarioTeorico, searchQuery, selectedGrupo])

  const handleAutoGenerarRequisicion = async () => {
    const lowStockItems = Object.values(inventarioTeorico).filter(item => {
      const cant = parseFloat(item.cantidadTeorica || 0)
      const min = parseFloat(item.stockMinimo || 0)
      return min > 0 && cant <= min
    })

    if (lowStockItems.length === 0) {
      if (showMessage) showMessage('ℹ️ Todos los insumos tienen stock saludable. No hay ítems en stock bajo.')
      return
    }

    const items = lowStockItems.map(item => {
      const cant = parseFloat(item.cantidadTeorica || 0)
      const min = parseFloat(item.stockMinimo || 0)
      const max = parseFloat(item.stockMaximo || 0)
      const cantSugerida = max > cant ? (max - cant) : (min * 2 - cant)
      const qtyFinal = Math.max(1, Math.ceil(cantSugerida))
      const unitCost = item.costoUnitario || 0

      const pres = (presentaciones || []).find(p => p.insumoId === item.insumoId)

      return {
        insumoId: item.insumoId,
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
      solicitante: activeUserName || 'Gerente de Almacén',
      area: 'Cocina',
      titulo: `Requisición Sugerida por Stock Bajo (${items.length} insumos)`,
      grupo: 'Auto-Generada',
      estado: 'Pendiente',
      items,
      costoEstimadoTotal: items.reduce((s, i) => s + (i.costoTotal || 0), 0),
      notas: 'Generada automáticamente por el motor de Alertas de Stock Bajo (CostMaster Pro Engine).'
    }

    const created = await addRequisicion(newReqData)
    if (showMessage) showMessage(`⚡ ¡Requisición #${created.id} creada automáticamente con ${items.length} insumos de stock bajo!`)
  }

  // ══════════════════════════════════════════════════════════
  //  2. MERMAS (WASTE SHEET BATCH LOGIC)
  // ══════════════════════════════════════════════════════════
  const [mermaFecha, setMermaFecha] = useState(new Date().toISOString().split('T')[0])
  const [mermaResponsable, setMermaResponsable] = useState(activeUserName)
  const [mermaNotas, setMermaNotas] = useState('')

  // Queue item states
  const [mermaItemType, setMermaItemType] = useState('ins') // 'pres' | 'ins' | 'sub' | 'prod'
  const [mermaInsumoSearch, setMermaInsumoSearch] = useState('')
  const [mermaInsumoId, setMermaInsumoId] = useState('')
  const [showMermaInsumoDropdown, setShowMermaInsumoDropdown] = useState(false)
  const [mermaCantidad, setMermaCantidad] = useState('')
  const [mermaUnidad, setMermaUnidad] = useState('')
  const [mermaCostoUnit, setMermaCostoUnit] = useState(0)
  const [mermaTipo, setMermaTipo] = useState('operativa')
  const [mermaMotivoItem, setMermaMotivoItem] = useState('')
  const [mermaContentFactor, setMermaContentFactor] = useState(1)

  const [tempMermaList, setTempMermaList] = useState([])

  // ══════════════════════════════════════════════════════════
  //  INVENTARIO FÍSICO STATES & HANDLERS
  // ══════════════════════════════════════════════════════════
  const [showFisicoForm, setShowFisicoForm] = useState(false)
  const [fisicoFecha, setFisicoFecha] = useState(new Date().toISOString().split('T')[0])
  const [fisicoAuditor, setFisicoAuditor] = useState(activeUserName)
  const [fisicoNotas, setFisicoNotas] = useState('')
  const [fisicoCounts, setFisicoCounts] = useState({})
  const [fisicoPresCounts, setFisicoPresCounts] = useState({})
  const [fisicoBaseCounts, setFisicoBaseCounts] = useState({})
  const [showViewingFisicoModal, setShowViewingFisicoModal] = useState(false)
  const [viewingFisico, setViewingFisico] = useState(null)

  // ── PRINTABLE FORMAT STATES ──
  const [showPrintFormatModal, setShowPrintFormatModal] = useState(false)
  const [formatAreaFilter, setFormatAreaFilter] = useState('')
  const [formatGrupoFilter, setFormatGrupoFilter] = useState('')
  const [formatSortBy, setFormatSortBy] = useState('nombre')
  const [formatIncludePresentaciones, setFormatIncludePresentaciones] = useState(true)

  const gruposUnicos = useMemo(() => {
    const set = new Set()
    insumos.forEach(i => { if (i.grupo) set.add(i.grupo) })
    subRecetas.forEach(s => set.add('Sub-recetas'))
    return Array.from(set).sort()
  }, [insumos, subRecetas])

  const itemsFormatoFiltrados = useMemo(() => {
    return Object.values(inventarioTeorico).filter(item => {
      // Filter by Area
      if (formatAreaFilter) {
        const ins = insumos.find(i => i.id === item.insumoId)
        const sub = subRecetas.find(s => s.id === item.insumoId)
        const itemArea = ins?.area || sub?.area || 'Cocina'
        if (itemArea !== formatAreaFilter) return false
      }

      // Filter by Grupo
      if (formatGrupoFilter) {
        if (item.grupo !== formatGrupoFilter) return false
      }

      return true
    }).sort((a, b) => {
      if (formatSortBy === 'grupo') {
        const gComp = (a.grupo || '').localeCompare(b.grupo || '')
        if (gComp !== 0) return gComp
      }
      return (a.nombre || '').localeCompare(b.nombre || '')
    })
  }, [inventarioTeorico, insumos, subRecetas, formatAreaFilter, formatGrupoFilter, formatSortBy])

  useEffect(() => {
    if (!fisicoAuditor && activeUserName) {
      setFisicoAuditor(activeUserName)
    }
  }, [activeUserName, fisicoAuditor])

  const handleStartNewAuditFisico = () => {
    const initialCounts = {}
    const initialPres = {}
    const initialBase = {}

    Object.values(inventarioTeorico).forEach(item => {
      const cantTeorica = item.cantidadTeorica ? parseFloat(item.cantidadTeorica.toFixed(2)) : 0
      initialCounts[item.insumoId] = cantTeorica

      const presList = presentaciones.filter(p => p.insumoId === item.insumoId)
      if (presList.length > 0) {
        presList.forEach(p => {
          initialPres[`${item.insumoId}_${p.id}`] = ''
        })
        initialBase[item.insumoId] = ''
      }
    })

    setFisicoCounts(initialCounts)
    setFisicoPresCounts(initialPres)
    setFisicoBaseCounts(initialBase)
    setFisicoFecha(new Date().toISOString().split('T')[0])
    setFisicoNotas('')
    setShowFisicoForm(true)
  }

  const handleSaveAuditFisico = async (e) => {
    e.preventDefault()
    const itemsCaptured = []
    let totalValorFisico = 0
    let totalVariacionCosto = 0

    Object.values(inventarioTeorico).forEach(item => {
      const cantTeorica = parseFloat(item.cantidadTeorica || 0)
      const presList = presentaciones.filter(p => p.insumoId === item.insumoId)

      let cantFisica = 0
      let presBreakdown = []

      if (presList.length > 0) {
        let presTotalBase = 0
        presList.forEach(p => {
          const key = `${item.insumoId}_${p.id}`
          const pQty = parseFloat(fisicoPresCounts[key] || 0)
          const contentFactor = parseFloat(p.contenido ?? p.rendimiento ?? p.rend ?? 1) || 1
          if (pQty > 0) {
            presTotalBase += pQty * contentFactor
            presBreakdown.push({
              presentacionId: p.id,
              nombre: p.nombre,
              cantidadPres: pQty,
              contentFactor
            })
          }
        })
        const suelto = parseFloat(fisicoBaseCounts[item.insumoId] || 0)
        cantFisica = presTotalBase + suelto
      } else {
        cantFisica = parseFloat(fisicoCounts[item.insumoId] ?? cantTeorica)
      }

      const diff = cantFisica - cantTeorica
      const costoUnit = parseFloat(item.costoUnitario || 0)
      const valFisico = cantFisica * costoUnit
      const varCosto = diff * costoUnit

      totalValorFisico += valFisico
      totalVariacionCosto += varCosto

      itemsCaptured.push({
        insumoId: item.insumoId,
        nombre: item.nombre,
        grupo: item.grupo,
        unidad: item.unidad,
        cantidadTeorica: Math.round(cantTeorica * 100) / 100,
        cantidadFisica: Math.round(cantFisica * 100) / 100,
        variacion: Math.round(diff * 100) / 100,
        costoUnitario: costoUnit,
        valorFisico: Math.round(valFisico * 100) / 100,
        variacionCosto: Math.round(varCosto * 100) / 100,
        isSubReceta: !!item.isSubReceta,
        presBreakdown
      })
    })

    const data = {
      fecha: fisicoFecha,
      auditor: fisicoAuditor || activeUserName || 'Usuario Activo',
      notas: fisicoNotas,
      items: itemsCaptured,
      valorTotal: Math.round(totalValorFisico * 100) / 100,
      variacionTotal: Math.round(totalVariacionCosto * 100) / 100,
      totalArticulos: itemsCaptured.length,
      creadoEn: new Date().toISOString()
    }

    await addInventario(data)
    setShowFisicoForm(false)
    showMessage('Auditoría de inventario físico registrada exitosamente.')
  }

  // Config mermas defaults
  const [cfgLimitePct, setCfgLimitePct] = useState(configMermas.limitePorcentaje || 3)
  const [cfgBaseCalculo, setCfgBaseCalculo] = useState(configMermas.baseCalculo || 'ventas')
  const [cfgAlertaEmail, setCfgAlertaEmail] = useState(configMermas.alertaEmail || false)

  useEffect(() => {
    if (configMermas) {
      setCfgLimitePct(configMermas.limitePorcentaje || 3)
      setCfgBaseCalculo(configMermas.baseCalculo || 'ventas')
      setCfgAlertaEmail(configMermas.alertaEmail || false)
    }
  }, [configMermas])

  // Total sales/purchases for limits comparison
  const mermasVentasPeriodo = useMemo(() => {
    const filtered = filterByDate(ventasLog, 'fecha', dateFilter)
    return filtered.reduce((sum, v) => sum + (v.total || v.monto || 0), 0)
  }, [ventasLog, dateFilter])

  const mermasComprasPeriodo = useMemo(() => {
    const filtered = filterByDate(compras, 'fecha', dateFilter)
    return filtered.reduce((sum, c) => sum + (c.total || 0), 0)
  }, [compras, dateFilter])

  const filteredMermas = useMemo(() => {
    let list = filterByDate(mermas, 'fecha', dateFilter)
    if (searchQuery.trim() && mainTab === 'mermas') {
      const q = searchQuery.toLowerCase()
      list = list.filter(m =>
        (m.insumoNombre || '').toLowerCase().includes(q) ||
        (m.responsable || '').toLowerCase().includes(q) ||
        (m.notas || '').toLowerCase().includes(q) ||
        (m.items && m.items.some(i => (i.insumoNombre || '').toLowerCase().includes(q)))
      )
    }
    return [...list].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  }, [mermas, dateFilter, searchQuery, mainTab])

  const mermasCostoTotal = useMemo(() => {
    return filteredMermas.reduce((sum, m) => sum + (m.costoTotal || 0), 0)
  }, [filteredMermas])

  const mermasPorcentaje = useMemo(() => {
    const base = cfgBaseCalculo === 'ventas' ? mermasVentasPeriodo : mermasComprasPeriodo
    if (base === 0) return 0
    return (mermasCostoTotal / base) * 100
  }, [mermasCostoTotal, mermasVentasPeriodo, mermasComprasPeriodo, cfgBaseCalculo])

  const mermasExcedeLimite = mermasPorcentaje > cfgLimitePct

  // Unified autocomplete search (searches across Presentaciones, Insumos, Sub-Recetas and Platillos at OUR COST!)
  const dropdownMermasFiltrados = useMemo(() => {
    const q = mermaInsumoSearch.trim().toLowerCase()
    if (!q) return []

    const list = []

    // 1. Presentaciones
    presentaciones.forEach(p => {
      if ((p.nombre || '').toLowerCase().includes(q)) {
        const ins = insumos.find(i => i.id === p.insumoId)
        const contentFactor = parseFloat(p.contenido ?? p.rendimiento ?? p.rend ?? 1) || 1
        const insCost = ins ? parseFloat(ins.costoPromedio || ins.costoNeto || ins.costo || 0) : 0
        const presCost = parseFloat(p.costo || p.precioCompra || (insCost * contentFactor)) || 0
        const presUnit = p.unidadPresentacion || p.unidad || (ins ? `pres (${contentFactor} ${ins.unidad})` : 'pres')
        list.push({
          id: p.id,
          insumoId: p.insumoId || p.id,
          tipoItem: 'pres',
          tipoLabel: 'Presentación',
          nombre: `${p.nombre} (${contentFactor} ${ins?.unidad || ''})`,
          unidad: presUnit,
          contentFactor,
          costo: presCost
        })
      }
    })

    // 2. Insumos Base
    insumos.forEach(i => {
      if ((i.nombre || '').toLowerCase().includes(q)) {
        list.push({
          id: i.id,
          insumoId: i.id,
          tipoItem: 'ins',
          tipoLabel: 'Insumo Base',
          nombre: i.nombre,
          unidad: i.unidad || 'kg',
          contentFactor: 1,
          costo: parseFloat(i.costoPromedio || i.costoNeto || i.costo || 0)
        })
      }
    })

    // 3. Sub-Recetas
    subRecetas.forEach(s => {
      if ((s.nombre || '').toLowerCase().includes(q)) {
        list.push({
          id: s.id,
          insumoId: s.id,
          tipoItem: 'sub',
          tipoLabel: 'Sub-Receta',
          nombre: s.nombre,
          unidad: s.unidad || 'L',
          contentFactor: 1,
          costo: parseFloat(s.costoUnitario || 0)
        })
      }
    })

    // 4. Platillos Completos (strictly OUR COST, NEVER sale price p.precio!)
    productos.forEach(p => {
      if ((p.nombre || '').toLowerCase().includes(q)) {
        let recipeCost = parseFloat(p.costoReceta || p.costo || 0)
        if (!recipeCost && p.items && Array.isArray(p.items)) {
          recipeCost = p.items.reduce((sum, item) => {
            const ingId = item.id || item.insumoId
            const ins = insumos.find(i => i.id === ingId)
            const sub = subRecetas.find(s => s.id === ingId)
            const itemCost = ins ? parseFloat(ins.costoPromedio || ins.costoNeto || ins.costo || 0) : (sub ? parseFloat(sub.costoUnitario || 0) : 0)
            return sum + (itemCost * (parseFloat(item.cantidad) || 0))
          }, 0)
        }
        list.push({
          id: p.id,
          insumoId: p.id,
          tipoItem: 'prod',
          tipoLabel: 'Platillo',
          nombre: p.nombre,
          unidad: p.unidad || 'porción',
          contentFactor: 1,
          costo: recipeCost
        })
      }
    })

    return list.slice(0, 30)
  }, [insumos, presentaciones, subRecetas, productos, mermaInsumoSearch])

  function handleSelectMermaInsumo(item) {
    setMermaInsumoSearch(item.nombre)
    setMermaInsumoId(item.insumoId || item.id)
    setMermaItemType(item.tipoItem)
    setMermaUnidad(item.unidad)
    setMermaCostoUnit(item.costo || 0)
    setMermaContentFactor(item.contentFactor || 1)
    setShowMermaInsumoDropdown(false)
  }

  function handleAddTempMermaItem(e) {
    e.preventDefault()
    if (!mermaInsumoId && !mermaInsumoSearch) {
      showMessage('Seleccione un artículo de la lista.')
      return
    }
    const qty = parseFloat(mermaCantidad) || 0
    if (qty <= 0) {
      showMessage('La cantidad mermada debe ser mayor a cero.')
      return
    }

    const itemCostTotal = qty * mermaCostoUnit

    const newItem = {
      idTemp: generateTempId(),
      tipoItem: mermaItemType,
      insumoId: mermaInsumoId,
      insumoNombre: mermaInsumoSearch,
      cantidad: qty,
      unidad: mermaUnidad || 'u',
      costoUnitario: mermaCostoUnit,
      costoTotal: Math.round(itemCostTotal * 100) / 100,
      tipo: mermaTipo,
      motivo: mermaMotivoItem,
      contentFactor: mermaContentFactor
    }

    setTempMermaList(prev => [...prev, newItem])
    
    // Reset item input fields
    setMermaInsumoId('')
    setMermaInsumoSearch('')
    setMermaCantidad('')
    setMermaMotivoItem('')
    showMessage(`" ${newItem.insumoNombre} " agregado a la hoja de mermas.`)
  }

  function handleRemoveTempMermaItem(idTemp) {
    setTempMermaList(prev => prev.filter(x => x.idTemp !== idTemp))
  }

  const handleRegisterAllMerma = async () => {
    if (tempMermaList.length === 0) return

    const items = tempMermaList.map(item => {
      const parsedQty = parseFloat(item.cantidad) || 0
      const unitCost = parseFloat(item.costoUnitario) || 0
      return {
        tipoItem: item.tipoItem,
        insumoId: item.insumoId,
        insumoNombre: item.insumoNombre,
        cantidad: parsedQty,
        unidad: item.unidad,
        costoUnitario: unitCost,
        costoTotal: Math.round((parsedQty * unitCost) * 100) / 100,
        tipo: item.tipo,
        motivo: item.motivo || '',
        contentFactor: item.contentFactor || 1
      }
    }).filter(item => item.cantidad > 0)

    if (items.length === 0) {
      showMessage('Ingrese una cantidad válida para registrar las mermas.')
      return
    }

    const totalCostHoja = items.reduce((sum, i) => sum + (i.costoTotal || 0), 0)

    const data = {
      fecha: mermaFecha,
      responsable: mermaResponsable || activeUserName || 'Usuario Activo',
      notas: mermaNotas,
      items,
      costoTotal: Math.round(totalCostHoja * 100) / 100,
      tipoItem: items[0]?.tipoItem || 'ins',
      insumoNombre: items.length === 1 ? items[0].insumoNombre : `Hoja de Merma (${items.length} ítems)`,
      cantidad: items.length === 1 ? items[0].cantidad : items.length,
      unidad: items.length === 1 ? items[0].unidad : 'ítems',
      tipo: items[0]?.tipo || 'operativa',
      creadoEn: new Date().toISOString()
    }

    await addMerma(data)
    setTempMermaList([])
    setMermaNotas('')
    showMessage('Hoja de mermas registrada exitosamente y descontada del inventario.')
  }

  function handleSaveConfigMermas(e) {
    e.preventDefault()
    setConfigMermas({
      limitePorcentaje: parseFloat(cfgLimitePct) || 3,
      baseCalculo: cfgBaseCalculo,
      alertaEmail: cfgAlertaEmail
    })
    setShowConfigMermas(false)
  }

  // Generic Delete Actions
  function triggerDelete(type, id) {
    setDeleteModal({ open: true, type, id })
  }

  function confirmDelete() {
    deleteItem(deleteModal.type, deleteModal.id)
    setDeleteModal({ open: false, type: '', id: null })
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-2 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto overflow-x-auto db-scroll">
          {[
            { key: 'teorico', subKey: 'almacen_existencias', label: 'Inventario Teórico', icon: Package, color: 'text-emerald-600' },
            { key: 'fisico', subKey: 'almacen_auditoria', label: 'Inventario Físico', icon: ClipboardList, color: 'text-indigo-600' },
            { key: 'mermas', subKey: 'almacen_mermas', label: 'Mermas', icon: Flame, color: 'text-rose-600' },
            { key: 'producciones', subKey: 'almacen_produccion', label: 'Registro de Producciones', icon: Soup, color: 'text-blue-600' }
          ].filter(t => hasPermission(usuarioLogueado, t.subKey)).map(t => (
            <button
              key={t.key}
              onClick={() => {
                setMainTab(t.key)
                setSearchQuery('')
                setSelectedGrupo('')
              }}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                mainTab === t.key
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
              }`}
            >
              <t.icon className={`w-4 h-4 ${t.color}`} />
              {t.label}
            </button>
          ))}
        </div>

        {mainTab === 'teorico' && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Buscar insumo..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-2 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-xs font-semibold"
              />
            </div>
          </div>
        )}
      </div>

      {/* ── TAB 1: INVENTARIO TEÓRICO ── */}
      {mainTab === 'teorico' && (
        <div className="space-y-6 animate-in">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card rounded-2xl p-5 border-l-4 border-emerald-500 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <Package className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Valor Teórico en Almacén</p>
                {canViewCosts ? (
                  <p className="font-black text-slate-800 text-2xl">${formatCurrency(capitalTeoricoTotal)}</p>
                ) : (
                  <p className="font-black text-slate-400 text-2xl tracking-wider select-none" title="Costos restringidos">••••••</p>
                )}
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5 shadow-sm flex items-center gap-4 bg-white">
              <div className="p-3 bg-slate-50 rounded-xl text-slate-600">
                <ClipboardList className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Total de Artículos en Almacén</p>
                <p className="font-black text-slate-800 text-2xl">{Object.keys(inventarioTeorico).length}</p>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5 border-l-4 border-amber-500 shadow-sm flex items-center justify-between gap-3 bg-amber-50/40">
              <div>
                <p className="text-[10px] font-bold text-amber-900 uppercase tracking-widest leading-none mb-1">Stock Bajo (Reorden)</p>
                <p className="font-black text-amber-950 text-2xl">
                  {Object.values(inventarioTeorico).filter(i => (parseFloat(i.stockMinimo || 0) > 0) && (parseFloat(i.cantidadTeorica || 0) <= parseFloat(i.stockMinimo || 0))).length} Ítems
                </p>
              </div>
              <button
                type="button"
                onClick={handleAutoGenerarRequisicion}
                className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold px-3.5 py-2.5 rounded-xl shadow-md transition-all cursor-pointer text-xs flex items-center gap-1.5 shrink-0"
                title="Generar Requisición Automática con insumos en Stock Bajo"
              >
                <Sparkles className="w-4 h-4 text-amber-200" /> Auto-Requisición
              </button>
            </div>
          </div>

          <div className="glass-card rounded-3xl overflow-hidden shadow-md bg-white border border-slate-100">
            <div className="overflow-x-auto db-scroll">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-4">Artículo / Insumo</th>
                    <th className="px-4 py-4">Grupo</th>
                    <th className="px-4 py-4 text-right">Stock Mínimo</th>
                    <th className="px-4 py-4 text-right">Stock Máximo</th>
                    <th className="px-5 py-4 text-right">Existencia Teórica</th>
                    <th className="px-4 py-4 text-center">Estado Alerta</th>
                    {canViewCosts && (
                      <>
                        <th className="px-5 py-4 text-right">Costo Unitario</th>
                        <th className="px-6 py-4 text-right">Valor Estimado Total</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTeorico.length === 0 ? (
                    <tr>
                      <td colSpan={canViewCosts ? "8" : "6"} className="px-6 py-12 text-center text-slate-400 italic">
                        No hay insumos ni sub-recetas en el catálogo.
                      </td>
                    </tr>
                  ) : (
                    filteredTeorico.map(item => {
                      const cant = parseFloat(item.cantidadTeorica || 0)
                      const min = parseFloat(item.stockMinimo || 0)
                      const max = parseFloat(item.stockMaximo || 0)
                      const totalVal = cant * (item.costoUnitario || 0)

                      let statusBadge = null
                      if (min > 0 && cant <= min) {
                        statusBadge = (
                          <span className="bg-rose-100 text-rose-800 text-[10px] font-black px-2.5 py-0.5 rounded-full border border-rose-300">
                            🔴 Stock Bajo
                          </span>
                        )
                      } else if (max > 0 && cant > max) {
                        statusBadge = (
                          <span className="bg-amber-100 text-amber-800 text-[10px] font-black px-2.5 py-0.5 rounded-full border border-amber-300">
                            🟡 Sobre-Stock
                          </span>
                        )
                      } else {
                        statusBadge = (
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2.5 py-0.5 rounded-full border border-emerald-300">
                            🟢 Óptimo
                          </span>
                        )
                      }

                      return (
                        <tr key={item.insumoId} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-4 font-bold text-slate-800 flex items-center gap-2">
                            {item.nombre}
                            {item.isSubReceta && (
                              <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded text-[9px] font-black uppercase border border-blue-200">
                                Sub-Receta
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 font-semibold text-slate-500">{item.grupo || 'General'}</td>
                          <td className="px-4 py-4 text-right font-bold text-rose-700">
                            {min > 0 ? `${min.toFixed(2)} ${item.unidad}` : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="px-4 py-4 text-right font-bold text-amber-700">
                            {max > 0 ? `${max.toFixed(2)} ${item.unidad}` : <span className="text-slate-300">-</span>}
                          </td>
                          <td className="px-5 py-4 text-right font-black text-slate-900 text-sm">
                            {cant.toFixed(2)} <span className="text-[10px] text-slate-400 font-bold uppercase">{item.unidad}</span>
                          </td>
                          <td className="px-4 py-4 text-center font-bold">
                            {statusBadge}
                          </td>
                          {canViewCosts && (
                            <>
                              <td className="px-5 py-4 text-right font-semibold text-slate-600">
                                ${formatCurrency(item.costoUnitario || 0)}
                              </td>
                              <td className="px-6 py-4 text-right font-black text-emerald-700 bg-emerald-50/30">
                                ${formatCurrency(totalVal)}
                              </td>
                            </>
                          )}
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

      {/* ── TAB 2: INVENTARIO FÍSICO (AUDITORÍAS) ── */}
      {mainTab === 'fisico' && (
        <div className="space-y-6 animate-in">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card rounded-2xl p-5 border-l-4 border-indigo-500 shadow-sm flex items-center gap-4 bg-white">
              <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
                <ClipboardList className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Total Auditorías Realizadas</p>
                <p className="font-black text-slate-800 text-2xl">{inventarios.length}</p>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5 shadow-sm flex items-center gap-4 bg-white">
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <Package className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Última Valuación Físico</p>
                {canViewCosts ? (
                  <p className="font-black text-emerald-600 text-2xl">
                    ${formatCurrency(inventarios[0]?.valorTotal || capitalTeoricoTotal)}
                  </p>
                ) : (
                  <p className="font-black text-slate-400 text-2xl select-none" title="Costos restringidos">••••••</p>
                )}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5 shadow-sm flex items-center gap-4 bg-white">
              <div className="p-3 bg-slate-50 rounded-xl text-slate-600">
                <TrendingDown className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Variación Última Auditoría</p>
                {canViewCosts ? (
                  <p className={`font-black text-2xl ${(inventarios[0]?.variacionTotal || 0) < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                    ${formatCurrency(inventarios[0]?.variacionTotal || 0)}
                  </p>
                ) : (
                  <p className="font-black text-slate-400 text-2xl select-none" title="Costos restringidos">••••••</p>
                )}
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-bold text-lg text-slate-800">Auditorías de Inventario Físico</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowPrintFormatModal(true)}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                <Printer className="w-4 h-4 text-indigo-600" /> Imprimir Formatos de Conteo
              </button>
              <button
                type="button"
                onClick={handleStartNewAuditFisico}
                className="bg-indigo-600 text-white font-bold px-6 py-2.5 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
              >
                <Plus className="w-4 h-4" /> Nueva Auditoría Físico
              </button>
            </div>
          </div>

          {/* New Audit Form */}
          {showFisicoForm && (
            <form onSubmit={handleSaveAuditFisico} className="glass-card p-6 sm:p-8 rounded-3xl border-t-4 border-indigo-600 shadow-xl bg-white animate-in space-y-6">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <h4 className="font-black text-slate-800 text-lg">Levantamiento de Inventario Físico</h4>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFisicoForm(false)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-2 rounded-xl text-xs shadow-md shadow-indigo-100 cursor-pointer uppercase tracking-wider"
                  >
                    Guardar Auditoría
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fecha Auditoría *</label>
                  <input
                    type="date"
                    value={fisicoFecha}
                    onChange={e => setFisicoFecha(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Auditor / Responsable *</label>
                  <select
                    value={fisicoAuditor}
                    onChange={e => setFisicoAuditor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm font-semibold"
                    required
                  >
                    {usuarioLogueado && <option value={usuarioLogueado.nombre || usuarioLogueado.name}>{usuarioLogueado.nombre || usuarioLogueado.name} (Usuario Activo)</option>}
                    {empleados.map(emp => (
                      <option key={emp.id || emp.nombre} value={emp.nombre || emp.name}>{emp.nombre || emp.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Notas / Observaciones</label>
                  <input
                    type="text"
                    placeholder="Ej. Cierre de mes julio..."
                    value={fisicoNotas}
                    onChange={e => setFisicoNotas(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm"
                  />
                </div>
              </div>

              {/* Items Capture Table */}
              <div className="overflow-x-auto db-scroll border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Artículo / Insumo</th>
                      <th className="px-6 py-4 text-right">Existencia Teórica</th>
                      <th className="px-6 py-4 text-right">Conteo Físico Real</th>
                      <th className="px-6 py-4 text-right">Diferencia</th>
                      <th className="px-6 py-4 text-right">Costo Unitario</th>
                      <th className="px-6 py-4 text-right">Valor Físico</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {Object.values(inventarioTeorico).map(item => {
                      const presList = presentaciones.filter(p => p.insumoId === item.insumoId)
                      const cantTeorica = parseFloat(item.cantidadTeorica || 0)

                      let cantFisica = 0
                      if (presList.length > 0) {
                        let presTotalBase = 0
                        presList.forEach(p => {
                          const pQty = parseFloat(fisicoPresCounts[`${item.insumoId}_${p.id}`] || 0)
                          const contentFactor = parseFloat(p.contenido ?? p.rendimiento ?? p.rend ?? 1) || 1
                          presTotalBase += pQty * contentFactor
                        })
                        const suelto = parseFloat(fisicoBaseCounts[item.insumoId] || 0)
                        cantFisica = presTotalBase + suelto
                      } else {
                        cantFisica = parseFloat(fisicoCounts[item.insumoId] ?? cantTeorica)
                      }

                      const diff = cantFisica - cantTeorica
                      const costoUnit = parseFloat(item.costoUnitario || 0)
                      const valFisico = cantFisica * costoUnit

                      return (
                        <tr key={item.insumoId} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-800">
                            <div>{item.nombre}</div>
                            <span className="text-[10px] text-slate-400 block font-normal">{item.grupo || 'General'}</span>

                            {/* Presentaciones registradas */}
                            {presList.length > 0 && (
                              <div className="mt-2 space-y-1 bg-slate-50 p-2 rounded-xl border border-slate-200/60 max-w-sm">
                                <span className="text-[9px] font-black text-indigo-700 uppercase tracking-widest block mb-1">
                                  Conteo por Presentación:
                                </span>
                                {presList.map(p => {
                                  const contentFactor = parseFloat(p.contenido ?? p.rendimiento ?? p.rend ?? 1) || 1
                                  return (
                                    <div key={p.id} className="flex items-center justify-between text-[11px] gap-2">
                                      <span className="text-slate-600 font-semibold truncate" title={p.nombre}>
                                        {p.nombre} <span className="text-[9px] text-slate-400">({contentFactor} {item.unidad})</span>:
                                      </span>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <input
                                          type="number"
                                          step="any"
                                          min="0"
                                          placeholder="0"
                                          value={fisicoPresCounts[`${item.insumoId}_${p.id}`] ?? ''}
                                          onChange={e => {
                                            const val = e.target.value
                                            setFisicoPresCounts(prev => ({ ...prev, [`${item.insumoId}_${p.id}`]: val }))
                                          }}
                                          className="w-16 text-right bg-white border border-slate-300 px-2 py-1 rounded-lg outline-none focus:ring-2 focus:ring-indigo-300 font-extrabold text-slate-800 text-xs shadow-sm"
                                        />
                                        <span className="text-[9px] text-slate-400 font-bold uppercase">Empaques</span>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </td>

                          <td className="px-6 py-4 text-right font-semibold text-slate-500 align-top">
                            {cantTeorica.toFixed(2)} <span className="text-[9px] uppercase">{item.unidad}</span>
                          </td>

                          <td className="px-6 py-4 text-right align-top">
                            {presList.length > 0 ? (
                              <div className="space-y-1">
                                <div className="flex items-center justify-end gap-1.5">
                                  <span className="text-[10px] text-slate-400 font-bold">Suelto ({item.unidad}):</span>
                                  <input
                                    type="number"
                                    step="any"
                                    placeholder="0.00"
                                    value={fisicoBaseCounts[item.insumoId] ?? ''}
                                    onChange={e => {
                                      const val = e.target.value
                                      setFisicoBaseCounts(prev => ({ ...prev, [item.insumoId]: val }))
                                    }}
                                    className="w-20 text-right bg-white border border-slate-300 px-2.5 py-1 rounded-lg outline-none focus:ring-2 focus:ring-indigo-300 font-bold text-slate-800 text-xs shadow-sm"
                                  />
                                </div>
                                <div className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md text-right">
                                  Total: {cantFisica.toFixed(2)} <span className="text-[9px] uppercase">{item.unidad}</span>
                                </div>
                              </div>
                            ) : (
                              <input
                                type="number"
                                step="any"
                                value={fisicoCounts[item.insumoId] ?? cantTeorica}
                                onChange={e => {
                                  const val = e.target.value
                                  setFisicoCounts(prev => ({ ...prev, [item.insumoId]: val }))
                                }}
                                className="w-28 text-right bg-slate-50 border border-slate-300 px-3 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-indigo-300 font-bold text-slate-800 text-xs"
                              />
                            )}
                          </td>

                          <td className={`px-6 py-4 text-right font-extrabold align-top ${diff < 0 ? 'text-rose-600' : diff > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                            {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} <span className="text-[9px] uppercase">{item.unidad}</span>
                          </td>
                          <td className="px-6 py-4 text-right font-medium text-slate-600 align-top">
                            ${formatCurrency(costoUnit)}
                          </td>
                          <td className="px-6 py-4 text-right font-black text-indigo-700 bg-indigo-50/20 align-top">
                            ${formatCurrency(valFisico)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </form>
          )}

          {/* Registered Audits Table */}
          <div className="glass-card rounded-3xl overflow-hidden shadow-md bg-white border border-slate-100">
            <div className="overflow-x-auto db-scroll">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4">Fecha / Auditor</th>
                    <th className="px-6 py-4">Notas / Observaciones</th>
                    <th className="px-6 py-4 text-right">Artículos Auditados</th>
                    {canViewCosts && (
                      <>
                        <th className="px-6 py-4 text-right">Valor Total Físico</th>
                        <th className="px-6 py-4 text-right">Variación Total</th>
                      </>
                    )}
                    <th className="px-6 py-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {inventarios.length === 0 ? (
                    <tr>
                      <td colSpan={canViewCosts ? "6" : "4"} className="px-6 py-12 text-center text-slate-400 italic">
                        No hay auditorías físicas registradas. Haz clic en "Nueva Auditoría Físico" para comenzar.
                      </td>
                    </tr>
                  ) : (
                    inventarios.map(inv => (
                      <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-extrabold text-slate-800">{formatDateES(inv.fecha)}</p>
                          <span className="text-[10px] text-indigo-600 font-bold">👤 {inv.auditor || 'Auditor'}</span>
                        </td>
                        <td className="px-6 py-4 text-slate-500 font-medium italic">
                          {inv.notas || 'Sin notas'}
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-slate-700">
                          {inv.totalArticulos || (inv.items ? inv.items.length : 0)} ítems
                        </td>
                        {canViewCosts && (
                          <>
                            <td className="px-6 py-4 text-right font-black text-indigo-700 bg-indigo-50/20">
                              ${formatCurrency(inv.valorTotal || 0)}
                            </td>
                            <td className={`px-6 py-4 text-right font-black ${(inv.variacionTotal || 0) < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              ${formatCurrency(inv.variacionTotal || 0)}
                            </td>
                          </>
                        )}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => {
                                setViewingFisico(inv)
                                setShowViewingFisicoModal(true)
                              }}
                              className="text-slate-400 hover:text-indigo-600 p-1.5 rounded-lg hover:bg-indigo-50 transition-colors cursor-pointer"
                              title="Visualizar e Imprimir Auditoría"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => triggerDelete('inventario', inv.id)}
                              className="text-slate-300 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                              title="Eliminar Auditoría"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: MERMAS (WASTE SHEET BATCH REGISTRATION) ── */}
      {mainTab === 'mermas' && (
        <div className="space-y-6 animate-in">
          {/* Critical limit banner */}
          {mermasExcedeLimite && (
            <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-5 flex items-start gap-4 animate-pulse">
              <AlertOctagon className="w-8 h-8 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-black text-red-800 text-lg">ALERTA DE MERMAS: Límite Excedido</h3>
                <p className="text-red-700 text-sm mt-1">
                  La merma registrada de este período representa el <span className="font-black">{mermasPorcentaje.toFixed(1)}%</span> del
                  costo de las {cfgBaseCalculo === 'ventas' ? 'ventas' : 'compras'} (${formatCurrency(cfgBaseCalculo === 'ventas' ? mermasVentasPeriodo : mermasComprasPeriodo)}).
                  El límite permitido configurado es de <span className="font-black">{cfgLimitePct}%</span>.
                </p>
              </div>
            </div>
          )}

          {/* Waste dashboard cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="glass-card rounded-2xl p-5 border-l-4 border-rose-500 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-rose-50 rounded-xl text-rose-600">
                <Flame className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Costo Total Merma</p>
                <p className="font-black text-rose-600 text-2xl">${formatCurrency(mermasCostoTotal)}</p>
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5 shadow-sm flex items-center gap-4 bg-white">
              <div className="p-3 bg-slate-50 rounded-xl text-slate-600">
                <BarChart3 className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">% Merma / {cfgBaseCalculo === 'ventas' ? 'Ventas' : 'Compras'}</p>
                <p className={`font-black text-2xl ${mermasExcedeLimite ? 'text-red-600' : 'text-slate-800'}`}>
                  {mermasPorcentaje.toFixed(1)}%
                </p>
                <p className="text-[9px] text-slate-400 mt-1 font-bold">Límite: {cfgLimitePct}%</p>
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5 shadow-sm flex items-center gap-4 bg-white">
              <div className="p-3 bg-slate-50 rounded-xl text-slate-600">
                <TrendingDown className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Hojas de Merma</p>
                <p className="font-black text-slate-800 text-2xl">{filteredMermas.length}</p>
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5 shadow-sm flex items-center gap-4 bg-white">
              <div className="p-3 bg-slate-50 rounded-xl text-slate-600">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Margen Disponible</p>
                <p className={`font-black text-2xl ${mermasExcedeLimite ? 'text-red-500' : 'text-emerald-600'}`}>
                  {mermasExcedeLimite ? '$0.00' : `$${formatCurrency(Math.max(0, (((cfgBaseCalculo === 'ventas' ? mermasVentasPeriodo : mermasComprasPeriodo) * cfgLimitePct / 100) - mermasCostoTotal)))}`}
                </p>
              </div>
            </div>
          </div>

          {/* ── HOJA DE MERMAS REGISTRATION FORM & QUEUE ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Form: Sheet Header & Add Items */}
            <div className="lg:col-span-6">
              <div className="glass-card p-6 rounded-3xl border-t-4 border-rose-600 bg-white shadow-lg space-y-5">
                <h3 className="font-black text-slate-800 text-base">Registrar Hoja de Mermas (Entrega de Empleado)</h3>

                <form onSubmit={handleAddTempMermaItem} className="space-y-4">
                  {/* Sheet Date & Responsable */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fecha de Merma *</label>
                      <input
                        type="date"
                        value={mermaFecha}
                        onChange={e => setMermaFecha(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-semibold text-slate-700"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Responsable (Empleado) *</label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <select
                          value={mermaResponsable}
                          onChange={e => setMermaResponsable(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-semibold text-slate-700"
                          required
                        >
                          <option value="">-- Seleccionar Empleado --</option>
                          {usuarioLogueado && (
                            <option value={usuarioLogueado.nombre || usuarioLogueado.name}>
                              {usuarioLogueado.nombre || usuarioLogueado.name} (Usuario Activo)
                            </option>
                          )}
                          {empleados.map(emp => {
                            const empName = emp.nombre || emp.name
                            if (usuarioLogueado && empName === (usuarioLogueado.nombre || usuarioLogueado.name)) return null
                            return (
                              <option key={emp.id || empName} value={empName}>
                                {empName} {emp.rol ? `(${emp.rol})` : ''}
                              </option>
                            )
                          })}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Autocomplete Search Item (Unified across Presentaciones, Insumos, Sub-recetas, and Platillos) */}
                  <div className="relative">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                      Buscar Insumo, Sub-Receta, Platillo o Presentación *
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Escribe el nombre del artículo a mermar..."
                        value={mermaInsumoSearch}
                        onChange={e => {
                          setMermaInsumoSearch(e.target.value)
                          setMermaInsumoId('')
                          setShowMermaInsumoDropdown(true)
                        }}
                        onFocus={() => setShowMermaInsumoDropdown(true)}
                        onBlur={() => setTimeout(() => setShowMermaInsumoDropdown(false), 200)}
                        className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-semibold text-slate-800"
                        required
                      />
                    </div>

                    {showMermaInsumoDropdown && (
                      <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto">
                        {dropdownMermasFiltrados.length === 0 ? (
                          <div className="px-4 py-3 text-xs text-slate-500 italic">
                            {mermaInsumoSearch.trim() ? 'No se encontraron resultados' : 'Escribe para buscar cualquier insumo, sub-receta o platillo...'}
                          </div>
                        ) : (
                          dropdownMermasFiltrados.map(item => (
                            <div
                              key={`${item.tipoItem}-${item.id}`}
                              onMouseDown={() => handleSelectMermaInsumo(item)}
                              className="px-4 py-2.5 hover:bg-rose-50 cursor-pointer text-slate-700 border-b border-slate-100 font-semibold flex justify-between items-center text-xs transition-colors"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-800">{item.nombre}</span>
                                <span className="bg-rose-100 text-rose-800 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-rose-200">
                                  {item.tipoLabel}
                                </span>
                              </div>
                              <span className="text-[10px] font-black text-rose-600">
                                ${formatCurrency(item.costo)} <span className="text-[9px] text-slate-400 font-bold uppercase">/ {item.unidad}</span>
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quantity, Unit & Motive */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Cantidad Mermada *</label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="0.00"
                          value={mermaCantidad}
                          onChange={e => setMermaCantidad(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-bold text-slate-800"
                          required
                        />
                        <div className="bg-slate-100 border border-slate-200 px-3.5 py-3 rounded-xl font-extrabold text-xs uppercase text-slate-600 flex items-center justify-center whitespace-nowrap min-w-[70px] shadow-sm">
                          {mermaUnidad || 'u'}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Causa de Merma *</label>
                      <select
                        value={mermaTipo}
                        onChange={e => setMermaTipo(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-xs font-semibold text-slate-700"
                      >
                        {TIPOS_MERMA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Cost preview badge (OUR COST) */}
                  {mermaInsumoId && (
                    <div className="bg-rose-50 border border-rose-100 rounded-xl p-3 flex justify-between items-center text-xs">
                      <span className="font-bold text-rose-900">Costo Unitario de Producción/Insumo (NUESTRO COSTO):</span>
                      <span className="font-black text-rose-700 text-sm">${formatCurrency(mermaCostoUnit)}</span>
                    </div>
                  )}

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Notas / Motivo del Ítem</label>
                    <input
                      type="text"
                      placeholder="Ej. Se derramó al preparar el lote..."
                      value={mermaMotivoItem}
                      onChange={e => setMermaMotivoItem(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-xs font-medium"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3.5 rounded-xl shadow-md shadow-rose-100 flex items-center justify-center gap-2 cursor-pointer text-sm uppercase tracking-wide"
                  >
                    <Plus className="w-5 h-5" /> Agregar a la Hoja de Merma
                  </button>
                </form>
              </div>
            </div>

            {/* Right Panel: Waste Sheet Queue (Cola de Mermas) */}
            <div className="lg:col-span-6">
              <div className="glass-card p-6 rounded-3xl shadow-sm border border-slate-100 bg-white space-y-4 min-h-[460px] flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <h4 className="font-bold text-xs text-slate-400 uppercase tracking-widest">Cola de Merma (Ítems en esta Hoja)</h4>
                    {tempMermaList.length > 0 && (
                      <button
                        onClick={handleRegisterAllMerma}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] px-3.5 py-2 rounded-lg shadow-sm transition-all cursor-pointer uppercase tracking-wider flex items-center gap-1 animate-in fade-in"
                      >
                        Registrar Hoja ({tempMermaList.length} Ítems)
                      </button>
                    )}
                  </div>
                  
                  {tempMermaList.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-20 text-center">No hay ítems agregados a la hoja de merma.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto pr-1">
                      {tempMermaList.map((item, idx) => (
                        <div key={item.idTemp || idx} className="flex justify-between items-center py-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-800 text-sm">{item.insumoNombre}</span>
                              <span className="bg-rose-100 text-rose-800 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-rose-200">
                                {item.tipoItem === 'pres' ? 'Presentación' : item.tipoItem === 'sub' ? 'Sub-Receta' : item.tipoItem === 'prod' ? 'Platillo' : 'Insumo'}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2 text-[9px] font-extrabold uppercase items-center">
                              <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                {item.cantidad} {item.unidad}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded ${getTipoBadgeClass(item.tipo)}`}>
                                {getTipoLabel(item.tipo)}
                              </span>
                              {item.motivo && (
                                <span className="bg-slate-50 text-slate-500 px-1.5 py-0.5 rounded normal-case font-semibold italic text-[10px]">
                                  {item.motivo}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="font-black text-rose-600 text-xs">${formatCurrency(item.costoTotal)}</p>
                              <p className="text-[9px] text-slate-400 font-bold">${formatCurrency(item.costoUnitario)} / {item.unidad}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveTempMermaItem(item.idTemp)}
                              className="text-slate-300 hover:text-red-500 p-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4.5 h-4.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {tempMermaList.length > 0 && (
                  <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex justify-between items-center">
                    <span className="font-extrabold text-xs text-rose-900 uppercase tracking-widest">Costo Total de Pérdida en Hoja:</span>
                    <span className="font-black text-rose-700 text-lg">
                      ${formatCurrency(tempMermaList.reduce((sum, i) => sum + (i.costoTotal || 0), 0))}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Search & Header for Registered Waste Sheets */}
          <div className="glass-card p-4 rounded-2xl bg-white shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="text"
                placeholder="Buscar por insumo, responsable, causa..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowConfigMermas(!showConfigMermas)}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                <Settings2 className="w-4 h-4" /> Límites & Alertas
              </button>
              <div className="text-xs text-slate-400 font-bold ml-2">
                Mostrando {filteredMermas.length} hojas de pérdida
              </div>
            </div>
          </div>

          {/* Config Mermas Inline Panel */}
          {showConfigMermas && (
            <div className="glass-card p-6 rounded-3xl border-t-4 border-slate-800 shadow-xl bg-white animate-in max-w-xl mx-auto">
              <h4 className="font-black text-slate-800 text-lg mb-4">Configurar Límite Operativo de Mermas</h4>
              <form onSubmit={handleSaveConfigMermas} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Límite Máximo Permitido (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={cfgLimitePct}
                    onChange={e => setCfgLimitePct(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Base de Cálculo</label>
                  <select
                    value={cfgBaseCalculo}
                    onChange={e => setCfgBaseCalculo(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm text-slate-600 font-semibold"
                  >
                    <option value="ventas">Ventas Totales ($)</option>
                    <option value="compras">Compras Totales ($)</option>
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowConfigMermas(false)}
                    className="w-1/2 bg-white border border-slate-200 text-slate-600 font-bold py-2.5 rounded-xl hover:bg-slate-50 transition-all cursor-pointer text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 bg-rose-600 text-white font-bold py-2.5 rounded-xl hover:bg-rose-700 transition-all shadow-lg cursor-pointer text-xs"
                  >
                    Guardar Configuración
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Mermas History Table */}
          <div className="glass-card rounded-3xl overflow-hidden shadow-md bg-white border border-slate-100">
            <div className="overflow-x-auto db-scroll">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4">Fecha / Responsable</th>
                    <th className="px-6 py-4">Detalle de Ítems Mermados</th>
                    <th className="px-6 py-4 text-right">Costo Total Pérdida</th>
                    <th className="px-6 py-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredMermas.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-6 py-12 text-center text-slate-400 italic">
                        No hay mermas registradas en este periodo.
                      </td>
                    </tr>
                  ) : (
                    filteredMermas.map(m => {
                      const itemList = m.items || [{
                        insumoNombre: m.insumoNombre,
                        cantidad: m.cantidad,
                        unidad: m.unidad,
                        costoUnitario: m.costoUnitario,
                        costoTotal: m.costoTotal,
                        tipo: m.tipo,
                        tipoItem: m.tipoItem
                      }]

                      return (
                        <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                          {/* Fecha / Responsable */}
                          <td className="px-6 py-4 align-middle whitespace-nowrap">
                            <div className="space-y-1">
                              <p className="font-extrabold text-slate-700 text-xs">{formatDateES(m.fecha)}</p>
                              <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                                <User className="w-3 h-3 text-emerald-600 shrink-0" /> {m.responsable || 'Empleado'}
                              </div>
                            </div>
                          </td>

                          {/* Detalle de ítems */}
                          <td className="px-6 py-4 align-middle">
                            <div className="space-y-1.5 divide-y divide-slate-100">
                              {itemList.map((item, idx) => (
                                <div key={idx} className={`${idx > 0 ? 'pt-1.5' : ''} flex flex-wrap items-center gap-x-3 gap-y-1`}>
                                  <span className="font-extrabold text-slate-800 text-xs">{item.insumoNombre}</span>
                                  
                                  <span className="bg-rose-100 text-rose-800 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-rose-200">
                                    {item.tipoItem === 'pres' ? 'Presentación' : item.tipoItem === 'sub' ? 'Sub-Receta' : item.tipoItem === 'prod' ? 'Platillo' : 'Insumo'}
                                  </span>

                                  <span className="bg-slate-100 text-slate-700 font-bold text-[10px] px-2 py-0.5 rounded">
                                    {item.cantidad} {item.unidad}
                                  </span>

                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${getTipoBadgeClass(item.tipo)}`}>
                                    {getTipoLabel(item.tipo)}
                                  </span>

                                  <span className="font-extrabold text-slate-700 text-[11px]">
                                    ${formatCurrency(item.costoTotal || 0)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>

                          {/* Costo Total Pérdida */}
                          <td className="px-6 py-4 text-right font-black text-rose-600 bg-rose-50/20 align-middle text-sm">
                            ${formatCurrency(m.costoTotal || 0)}
                          </td>

                          {/* Acciones */}
                          <td className="px-6 py-4 text-right align-middle">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => {
                                  setViewingMerma(m)
                                  setShowViewingMermaModal(true)
                                }}
                                className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer"
                                title="Visualizar e Imprimir Hoja de Merma"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => triggerDelete('merma', m.id)}
                                className="text-slate-300 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                                title="Anular Hoja de Merma"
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

      {/* ── TAB 4: REGISTRO DE PRODUCCIONES ── */}
      {mainTab === 'producciones' && (
        <div className="animate-in">
          <ProduccionesSection />
        </div>
      )}

      {/* MODAL DE VISUALIZACIÓN E IMPRESIÓN DE AUDITORÍA FÍSICA */}
      {showViewingFisicoModal && viewingFisico && (() => {
        const handlePrintFisicoSheet = () => {
          const printContainer = document.getElementById('print-container')
          if (!printContainer) return
          const content = document.getElementById('print-fisico-modal-content').innerHTML
          printContainer.innerHTML = content
          printContainer.style.display = 'block'
          setTimeout(() => {
            window.print()
            printContainer.style.display = 'none'
          }, 300)
        }

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center animate-in no-print p-4 sm:p-6">
            <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden">
              <div className="bg-slate-900 text-white px-8 py-5 flex justify-between items-center border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <ClipboardList className="w-6 h-6 text-indigo-400" />
                  <div>
                    <h3 className="font-extrabold text-lg text-white">Auditoría de Inventario Físico</h3>
                    <p className="text-xs text-slate-400">Comprobante oficial de conteo físico vs teórico.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingFisicoModal(false)
                    setViewingFisico(null)
                  }}
                  className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-bold font-mono"
                >
                  &times;
                </button>
              </div>

              <div id="print-fisico-modal-content" className="flex-1 overflow-y-auto p-8 space-y-6 db-scroll bg-slate-50/50">
                <div style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '3px solid #6366f1', paddingBottom: '16px', marginBottom: '24px', backgroundColor: '#ffffff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                    <div>
                      <h2 style={{ fontSize: '22px', fontWeight: '900', margin: '0', color: '#0f172a', letterSpacing: '-0.02em' }}>ACTA DE AUDITORÍA FÍSICA DE ALMACÉN</h2>
                      <p style={{ fontSize: '13px', color: '#64748b', margin: '6px 0 0 0', fontWeight: '500' }}>Levantamiento físico de existencias y concilación de variaciones.</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ fontSize: '11px', color: '#64748b', margin: '0', fontWeight: '800', textTransform: 'uppercase' }}>FECHA</p>
                      <p style={{ fontSize: '15px', color: '#1e293b', margin: '3px 0 6px 0', fontWeight: '900' }}>{formatDateES(viewingFisico.fecha)}</p>
                      <div style={{ display: 'inline-block', backgroundColor: '#e0e7ff', color: '#3730a3', border: '1px solid #c7d2fe', padding: '3px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '800' }}>
                        👤 Auditor: {viewingFisico.auditor || 'Auditor'}
                      </div>
                    </div>
                  </div>

                  <div style={{ border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', backgroundColor: '#fff', marginBottom: '20px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                          <th style={{ padding: '10px 14px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase' }}>Artículo / Insumo</th>
                          <th style={{ padding: '10px 14px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Teórico</th>
                          <th style={{ padding: '10px 14px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Físico Real</th>
                          <th style={{ padding: '10px 14px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Diferencia</th>
                          <th style={{ padding: '10px 14px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Costo Unit.</th>
                          <th style={{ padding: '10px 14px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Valor Físico</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(viewingFisico.items || []).map((item, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                            <td style={{ padding: '8px 14px', color: '#1e293b', fontWeight: '700' }}>{item.nombre}</td>
                            <td style={{ padding: '8px 14px', color: '#64748b', textAlign: 'right' }}>{item.cantidadTeorica} {item.unidad}</td>
                            <td style={{ padding: '8px 14px', color: '#0f172a', fontWeight: '900', textAlign: 'right' }}>{item.cantidadFisica} {item.unidad}</td>
                            <td style={{ padding: '8px 14px', color: (item.variacion || 0) < 0 ? '#e11d48' : '#059669', fontWeight: '900', textAlign: 'right' }}>
                              {(item.variacion || 0) > 0 ? `+${item.variacion}` : item.variacion} {item.unidad}
                            </td>
                            <td style={{ padding: '8px 14px', color: '#475569', textAlign: 'right' }}>${formatCurrency(item.costoUnitario || 0)}</td>
                            <td style={{ padding: '8px 14px', color: '#4338ca', fontWeight: '900', textAlign: 'right' }}>${formatCurrency(item.valorFisico || 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#e0e7ff', border: '1px solid #c7d2fe', padding: '16px', borderRadius: '14px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#3730a3', textTransform: 'uppercase' }}>VALUACIÓN TOTAL FÍSICA EN ALMACÉN:</span>
                    <span style={{ fontSize: '20px', fontWeight: '900', color: '#312e81' }}>${formatCurrency(viewingFisico.valorTotal || 0)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 px-8 py-5 flex justify-between items-center rounded-b-3xl border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingFisicoModal(false)
                    setViewingFisico(null)
                  }}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs px-6 py-3 rounded-xl transition-all cursor-pointer uppercase tracking-wider"
                >
                  CERRAR
                </button>
                <button
                  type="button"
                  onClick={handlePrintFisicoSheet}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-7 py-3 rounded-xl shadow-md shadow-indigo-100 transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
                >
                  <Printer className="w-4.5 h-4.5" /> IMPRIMIR AUDITORÍA FÍSICA
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* MODAL PARA CONFIGURAR E IMPRIMIR FORMATOS DE CONTEO (POR ÁREAS O GRUPOS) */}
      {showPrintFormatModal && (() => {
        const handlePrintFormatSheet = () => {
          const printContainer = document.getElementById('print-container')
          if (!printContainer) return
          const content = document.getElementById('print-format-modal-content').innerHTML
          printContainer.innerHTML = content
          printContainer.style.display = 'block'
          setTimeout(() => {
            window.print()
            printContainer.style.display = 'none'
          }, 300)
        }

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center animate-in no-print p-2 sm:p-4">
            <div className="bg-white rounded-3xl w-full max-w-[96%] lg:max-w-6xl shadow-2xl flex flex-col max-h-[96vh] border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden">
              {/* Modal Header */}
              <div className="bg-slate-900 text-white px-8 py-5 flex justify-between items-center border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <Printer className="w-6 h-6 text-indigo-400" />
                  <div>
                    <h3 className="font-extrabold text-lg text-white">Generar Formatos de Conteo para Imprimir</h3>
                    <p className="text-xs text-slate-400">Imprime hojas físicas de conteo divididas por área o agrupación.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPrintFormatModal(false)}
                  className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-bold font-mono"
                >
                  &times;
                </button>
              </div>

              {/* Filters Configuration Row */}
              <div className="p-6 bg-slate-50 border-b border-slate-200 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Filtrar por Área / Depto</label>
                    <select
                      value={formatAreaFilter}
                      onChange={e => setFormatAreaFilter(e.target.value)}
                      className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-xs font-semibold text-slate-700"
                    >
                      <option value="">-- Todas las Áreas --</option>
                      {areas.map(a => (
                        <option key={a.id || a.nombre} value={a.nombre}>{a.nombre}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Filtrar por Agrupación / Categoría</label>
                    <select
                      value={formatGrupoFilter}
                      onChange={e => setFormatGrupoFilter(e.target.value)}
                      className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-xs font-semibold text-slate-700"
                    >
                      <option value="">-- Todas las Categorías --</option>
                      {gruposUnicos.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Ordenar Por</label>
                    <select
                      value={formatSortBy}
                      onChange={e => setFormatSortBy(e.target.value)}
                      className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-xs font-semibold text-slate-700"
                    >
                      <option value="nombre">Nombre del Insumo (A-Z)</option>
                      <option value="grupo">Agrupación / Categoría</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formatIncludePresentaciones}
                      onChange={e => setFormatIncludePresentaciones(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    Incluir casillas de Presentaciones de Empaque (Cajas, Bultos, Bidones)
                  </label>
                  <span className="text-xs text-slate-400 font-bold">
                    Se imprimirán {itemsFormatoFiltrados.length} artículos
                  </span>
                </div>
              </div>

              {/* Printable Content Preview */}
              <div id="print-format-modal-content" className="flex-1 overflow-y-auto p-8 db-scroll bg-white">
                <div style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
                  {/* Header */}
                  <div style={{ borderBottom: '3px solid #4f46e5', paddingBottom: '14px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <h2 style={{ fontSize: '22px', fontWeight: '900', margin: 0, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '-0.02em' }}>
                        HOJA DE CONTEO Y AUDITORÍA DE INVENTARIO FÍSICO
                      </h2>
                      <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0 0', fontWeight: '500' }}>
                        Formato impreso de levantamiento físico para colaboradores.
                      </p>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '12px', color: '#475569', fontWeight: '700' }}>
                      <p style={{ margin: 0 }}>ÁREA: <span style={{ color: '#4f46e5', fontWeight: '900' }}>{formatAreaFilter || 'TODAS LAS ÁREAS'}</span></p>
                      <p style={{ margin: '2px 0 0 0' }}>AGRUPACIÓN: <span style={{ color: '#4f46e5', fontWeight: '900' }}>{formatGrupoFilter || 'TODAS LAS CATEGORÍAS'}</span></p>
                    </div>
                  </div>

                  {/* Metadata Fields */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', backgroundColor: '#f8fafc', padding: '14px 18px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '24px', fontSize: '12px', fontWeight: '700', color: '#334155' }}>
                    <div>FECHA: ___________________</div>
                    <div>RESPONSABLE: ___________________</div>
                    <div>TURNO / HORA: ___________________</div>
                  </div>

                  {/* Items Table for Print */}
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                        <th style={{ padding: '10px 12px', color: '#334155', fontWeight: '900', width: '35px' }}>#</th>
                        <th style={{ padding: '10px 12px', color: '#334155', fontWeight: '900' }}>Insumo / Artículo</th>
                        <th style={{ padding: '10px 12px', color: '#334155', fontWeight: '900', width: '130px' }}>Categoría</th>
                        {formatIncludePresentaciones && (
                          <th style={{ padding: '10px 12px', color: '#334155', fontWeight: '900', width: '220px' }}>Empaques (Cajas / Bultos)</th>
                        )}
                        <th style={{ padding: '10px 12px', color: '#334155', fontWeight: '900', width: '80px', textAlign: 'center' }}>Unidad</th>
                        <th style={{ padding: '10px 12px', color: '#334155', fontWeight: '900', width: '140px', textAlign: 'center' }}>CONTEO FÍSICO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itemsFormatoFiltrados.map((item, idx) => {
                        const presList = presentaciones.filter(p => p.insumoId === item.insumoId)
                        return (
                          <tr key={item.insumoId} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                            <td style={{ padding: '10px 12px', color: '#94a3b8', fontWeight: '700' }}>{idx + 1}</td>
                            <td style={{ padding: '10px 12px', color: '#0f172a', fontWeight: '800' }}>
                              {item.nombre}
                              {item.isSubReceta && <span style={{ marginLeft: '6px', fontSize: '10px', color: '#2563eb', fontWeight: '900' }}>(SUB-RECETA)</span>}
                            </td>
                            <td style={{ padding: '10px 12px', color: '#64748b', fontWeight: '600' }}>{item.grupo || 'General'}</td>
                            
                            {formatIncludePresentaciones && (
                              <td style={{ padding: '10px 12px', color: '#475569' }}>
                                {presList.length > 0 ? (
                                  presList.map(p => {
                                    const contentFactor = parseFloat(p.contenido ?? p.rendimiento ?? p.rend ?? 1) || 1
                                    return (
                                      <div key={p.id} style={{ fontSize: '11px', lineHeight: '1.5' }}>
                                        [ &nbsp; &nbsp; &nbsp; ] {p.nombre} ({contentFactor} {item.unidad})
                                      </div>
                                    )
                                  })
                                ) : (
                                  <span style={{ color: '#cbd5e1', fontStyle: 'italic' }}>Directo</span>
                                )}
                              </td>
                            )}

                            <td style={{ padding: '10px 12px', color: '#334155', fontWeight: '800', textAlign: 'center', textTransform: 'uppercase' }}>
                              {item.unidad}
                            </td>
                            
                            <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                              <div style={{ border: '1.5px solid #94a3b8', borderRadius: '6px', height: '30px', backgroundColor: '#fff' }}></div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>

                  {/* Signatures Section at the Bottom */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '40px', marginTop: '45px', paddingTop: '20px' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ borderBottom: '2px solid #0f172a', height: '40px', width: '80%', margin: '0 auto 8px auto' }}></div>
                      <p style={{ fontSize: '11px', fontWeight: '800', color: '#334155', margin: 0, textTransform: 'uppercase' }}>FIRMA DEL AUDITOR / COLABORADOR</p>
                      <p style={{ fontSize: '10px', color: '#64748b', margin: '2px 0 0 0' }}>Nombre y Firma</p>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ borderBottom: '2px solid #0f172a', height: '40px', width: '80%', margin: '0 auto 8px auto' }}></div>
                      <p style={{ fontSize: '11px', fontWeight: '800', color: '#334155', margin: 0, textTransform: 'uppercase' }}>FIRMA DEL ENCARGADO DE ÁREA / GERENTE</p>
                      <p style={{ fontSize: '10px', color: '#64748b', margin: '2px 0 0 0' }}>Revisión y Conformidad</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="bg-slate-50 px-8 py-5 flex justify-between items-center rounded-b-3xl border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPrintFormatModal(false)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs px-6 py-3 rounded-xl transition-all cursor-pointer uppercase tracking-wider"
                >
                  CERRAR
                </button>
                <button
                  type="button"
                  onClick={handlePrintFormatSheet}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs px-7 py-3 rounded-xl shadow-md shadow-indigo-100 transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
                >
                  <Printer className="w-4.5 h-4.5" /> IMPRIMIR HOJA DE CONTEO
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* MODAL DE VISUALIZACIÓN E IMPRESIÓN DE HOJA DE MERMA */}
      {showViewingMermaModal && viewingMerma && (() => {
        const items = viewingMerma.items || [{
          insumoNombre: viewingMerma.insumoNombre,
          cantidad: viewingMerma.cantidad,
          unidad: viewingMerma.unidad,
          costoUnitario: viewingMerma.costoUnitario,
          costoTotal: viewingMerma.costoTotal,
          tipo: viewingMerma.tipo,
          motivo: viewingMerma.motivo
        }]

        const handlePrintMermaSheet = () => {
          const printContainer = document.getElementById('print-container')
          if (!printContainer) return
          const content = document.getElementById('print-merma-modal-content').innerHTML
          printContainer.innerHTML = content
          printContainer.style.display = 'block'
          setTimeout(() => {
            window.print()
            printContainer.style.display = 'none'
          }, 300)
        }

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center animate-in no-print p-4 sm:p-6">
            <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden">
              {/* Header */}
              <div className="bg-slate-900 text-white px-8 py-5 flex justify-between items-center border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <Flame className="w-6 h-6 text-rose-400" />
                  <div>
                    <h3 className="font-extrabold text-lg text-white">Hoja de Mermas y Pérdidas de Almacén</h3>
                    <p className="text-xs text-slate-400">Comprobante oficial de baja en inventario.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingMermaModal(false)
                    setViewingMerma(null)
                  }}
                  className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-bold font-mono"
                >
                  &times;
                </button>
              </div>

              {/* Printable Body */}
              <div id="print-merma-modal-content" className="flex-1 overflow-y-auto p-8 space-y-6 db-scroll bg-slate-50/50">
                <div style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '3px solid #e11d48', paddingBottom: '16px', marginBottom: '24px', backgroundColor: '#ffffff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                    <div>
                      <h2 style={{ fontSize: '22px', fontWeight: '900', margin: '0', color: '#0f172a', letterSpacing: '-0.02em' }}>COMPROBANTE DE MERMAS Y DESPERDICIOS</h2>
                      <p style={{ fontSize: '13px', color: '#64748b', margin: '6px 0 0 0', fontWeight: '500' }}>Registro oficial de deducción física y teórica de insumos en almacén.</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ fontSize: '11px', color: '#64748b', margin: '0', fontWeight: '800', textTransform: 'uppercase' }}>FECHA</p>
                      <p style={{ fontSize: '15px', color: '#1e293b', margin: '3px 0 6px 0', fontWeight: '900' }}>{formatDateES(viewingMerma.fecha)}</p>
                      <div style={{ display: 'inline-block', backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '3px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '800' }}>
                        👤 Entregado Por: {viewingMerma.responsable || 'Empleado'}
                      </div>
                    </div>
                  </div>

                  <div style={{ border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', backgroundColor: '#fff', marginBottom: '20px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #cbd5e1', textAlign: 'left' }}>
                          <th style={{ padding: '10px 16px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase' }}>Artículo Mermado</th>
                          <th style={{ padding: '10px 16px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase' }}>Causa / Tipo</th>
                          <th style={{ padding: '10px 16px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Cantidad</th>
                          <th style={{ padding: '10px 16px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Costo Unitario (Costo Real)</th>
                          <th style={{ padding: '10px 16px', color: '#334155', fontWeight: '900', fontSize: '11px', textTransform: 'uppercase', textAlign: 'right' }}>Costo Pérdida</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                            <td style={{ padding: '10px 16px', color: '#1e293b', fontWeight: '700' }}>
                              {item.insumoNombre}
                              {item.motivo && <span style={{ display: 'block', fontSize: '11px', color: '#64748b', fontStyle: 'italic', fontWeight: 'normal' }}>{item.motivo}</span>}
                            </td>
                            <td style={{ padding: '10px 16px', color: '#475569', fontWeight: '600' }}>
                              {getTipoLabel(item.tipo)}
                            </td>
                            <td style={{ padding: '10px 16px', color: '#0f172a', fontWeight: '900', textAlign: 'right' }}>
                              {item.cantidad} {item.unidad}
                            </td>
                            <td style={{ padding: '10px 16px', color: '#475569', fontWeight: '700', textAlign: 'right' }}>
                              ${formatCurrency(item.costoUnitario || 0)}
                            </td>
                            <td style={{ padding: '10px 16px', color: '#e11d48', fontWeight: '900', textAlign: 'right' }}>
                              ${formatCurrency(item.costoTotal || 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff1f2', border: '1px solid #fecdd3', padding: '16px', borderRadius: '14px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#9f1239', textTransform: 'uppercase' }}>COSTO TOTAL DE PÉRDIDA EN ESTA HOJA:</span>
                    <span style={{ fontSize: '20px', fontWeight: '900', color: '#be123c' }}>${formatCurrency(viewingMerma.costoTotal || 0)}</span>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="bg-slate-50 px-8 py-5 flex justify-between items-center rounded-b-3xl border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingMermaModal(false)
                    setViewingMerma(null)
                  }}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs px-6 py-3 rounded-xl transition-all cursor-pointer uppercase tracking-wider"
                >
                  CERRAR
                </button>
                <button
                  type="button"
                  onClick={handlePrintMermaSheet}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-black text-xs px-7 py-3 rounded-xl shadow-md shadow-rose-100 transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
                >
                  <Printer className="w-4.5 h-4.5" /> IMPRIMIR HOJA DE MERMAS
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Global Delete Modal */}
      <DeleteModal
        open={deleteModal.open}
        text={`¿Está seguro de que desea eliminar este registro de ${deleteModal.type === 'inventario' ? 'auditoría' : 'merma'}? Esta acción no se puede deshacer.`}
        onCancel={() => setDeleteModal({ open: false, type: '', id: null })}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
