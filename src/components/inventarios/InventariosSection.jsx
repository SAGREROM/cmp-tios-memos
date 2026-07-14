import { useState, useMemo, useEffect, Fragment } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES, GRUPOS } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import {
  Printer, FileSpreadsheet, Trash2, Pencil, ClipboardList,
  AlertTriangle, CheckCircle2, Settings2, Plus, ChevronDown,
  ChevronUp, Eye, Package, ArrowDownUp, Filter, Flame,
  TrendingDown, ShieldAlert, AlertOctagon, BarChart3, Search, Calendar, User, Soup
} from 'lucide-react'
import ProduccionesSection from '../producciones/ProduccionesSection'

// ── Location presets for grouping ────────────────────────────
const UBICACIONES_DEFAULT = [
  'Refrigerador Principal', 'Refrigerador Secundario', 'Congelador',
  'Rack Abarrotes', 'Rack Bebidas', 'Barra', 'Almacén Seco', 'Otro'
]

// ── Tolerance threshold for discrepancy alerts ───────────────
const TOLERANCIA_DEFAULT = 10 // percent

// ── Tipos de merma ──────────────────────────────────────────
const TIPOS_MERMA = [
  { value: 'operativa', label: 'Merma Operativa', desc: 'Recortes, limpieza, cáscaras, huesos' },
  { value: 'caducidad', label: 'Caducidad / Vencimiento', desc: 'Producto expirado no utilizado' },
  { value: 'error_cocina', label: 'Error en Cocina', desc: 'Platillo mal preparado, quemado' },
  { value: 'error_barra', label: 'Error en Barra', desc: 'Bebida mal preparada, derramada' },
  { value: 'robo', label: 'Robo / Extravío', desc: 'Faltante sin justificación' },
  { value: 'devolucion', label: 'Devolución Cliente', desc: 'Platillo devuelto por queja' },
  { value: 'otro', label: 'Otro', desc: 'Causa no clasificada' },
]

function getTipoLabel(value) {
  return TIPOS_MERMA.find(t => t.value === value)?.label || value
}

function getTipoBadgeClass(tipo) {
  switch (tipo) {
    case 'operativa': return 'bg-amber-100 text-amber-700 border border-amber-200'
    case 'caducidad': return 'bg-red-100 text-red-700 border border-red-200'
    case 'error_cocina': return 'bg-orange-100 text-orange-700 border border-orange-200'
    case 'error_barra': return 'bg-purple-100 text-purple-700 border border-purple-200'
    case 'robo': return 'bg-rose-100 text-rose-800 border border-rose-200'
    case 'devolucion': return 'bg-blue-100 text-blue-700 border border-blue-200'
    default: return 'bg-slate-100 text-slate-700 border border-slate-200'
  }
}

export default function InventariosSection() {
  const {
    insumos, presentaciones, compras, ventasLog, productos, subRecetas,
    inventarios, formatosInventario, mermas, configMermas, lotes, producciones,
    areas,
    addInventario, updateInventario,
    addFormatoInventario, updateFormatoInventario,
    addMerma, updateMerma, setConfigMermas,
    deleteItem, showMessage,
    fetchInventarios, fetchFormatosInventario, fetchCompras, fetchVentasLog, fetchMermas, fetchLotes, fetchProducciones
  } = useApp()

  // Load all on-demand data on mount
  useEffect(() => {
    fetchInventarios()
    fetchFormatosInventario()
    fetchCompras()
    fetchVentasLog()
    fetchMermas()
    fetchLotes()
    fetchProducciones()
  }, [fetchInventarios, fetchFormatosInventario, fetchCompras, fetchVentasLog, fetchMermas, fetchLotes, fetchProducciones])

  // ── Main Section Tabs ──────────────────────────────────────
  const [mainTab, setMainTab] = useState('teorico') // 'teorico' | 'fisico' | 'mermas'

  // ── Filters & Search ───────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedGrupo, setSelectedGrupo] = useState('')
  const [selectedArea, setSelectedArea] = useState('')
  const [dateFilter, setDateFilter] = useState(null)

  // ── Modals & Temporary States ──────────────────────────────
  const [deleteModal, setDeleteModal] = useState({ open: false, type: '', id: null })
  const [viewingAuditId, setViewingAuditId] = useState(null)
  const [showConfigMermas, setShowConfigMermas] = useState(false)
  const [showFormatosList, setShowFormatosList] = useState(false)
  const [expandedRows, setExpandedRows] = useState({})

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
        costoUnitario: ins.costoPromedio || ins.costoNeto || ins.costo || 0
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

    // Apply productions (adds to sub-recipe, consumes ingredients)
    producciones.forEach(prod => {
      const items = prod.items || [{
        subRecetaId: prod.subRecetaId,
        subRecetaNombre: prod.subRecetaNombre,
        cantidad: prod.cantidad,
        unidad: prod.unidad,
        costoUnitario: prod.costoUnitario,
        totalCosto: prod.totalCosto
      }]

      items.forEach(item => {
        if (item.subRecetaId && teorico[item.subRecetaId]) {
          // Find sub-recipe to get area and ingredients
          const sub = subRecetas.find(s => s.id === item.subRecetaId)
          const subArea = sub?.area || 'Cocina'

          if (!selectedArea || subArea === selectedArea) {
            // Increase produced sub-recipe stock in this area
            teorico[item.subRecetaId].cantidadTeorica += (item.cantidad || 0)
          }
          
          if (sub && sub.items && sub.rend > 0) {
            const ratio = (item.cantidad || 0) / sub.rend
            sub.items.forEach(ing => {
              const ingId = ing.id || ing.insumoId
              if (teorico[ingId]) {
                // If filtering by area, only deduct from ingredient stock in this area
                if (selectedArea && subArea !== selectedArea) return
                teorico[ingId].cantidadTeorica -= (ing.cantidad || 0) * ratio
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
              teorico[itemId].cantidadTeorica -= (item.cantidad || 0) * (ventaItem.cantidad || 1)
            }
          })
        }
      })

      // Subtract selected extras ingredients from this sale item
      if (venta.extras && Array.isArray(venta.extras)) {
        venta.extras.forEach(extra => {
          if (extra.insumoId && teorico[extra.insumoId]) {
            const extraArea = extra.area || 'Cocina'
            if (selectedArea && extraArea !== selectedArea) return
            teorico[extra.insumoId].cantidadTeorica -= (extra.cantidad || 0) * (venta.cantidad || 1)
          }
        })
      }
    })

    // Subtract registered mermas
    mermas.forEach(m => {
      const tItem = m.tipoItem || 'ins'
      if (tItem === 'prod') {
        const prod = productos.find(p => p.id === m.insumoId)
        if (prod && prod.items) {
          const prodArea = prod.area || 'Cocina'
          prod.items.forEach(item => {
            const itemId = item.id || item.insumoId
            if (teorico[itemId]) {
              if (selectedArea && prodArea !== selectedArea) return
              teorico[itemId].cantidadTeorica -= (item.cantidad || 0) * (m.cantidad || 0)
            }
          })
        }
      } else {
        if (m.insumoId && teorico[m.insumoId]) {
          const ins = insumos.find(i => i.id === m.insumoId)
          const insArea = ins?.area || 'Cocina'
          if (selectedArea && insArea !== selectedArea) return
          teorico[m.insumoId].cantidadTeorica -= (m.cantidad || 0)
        }
      }
    })

    return teorico
  }, [insumos, presentaciones, compras, lotes, ventasLog, productos, mermas, subRecetas, producciones, selectedArea])

  // Valuation of total theoretical inventory
  const capitalTeoricoTotal = useMemo(() => {
    return Object.values(inventarioTeorico).reduce((sum, item) => {
      const cant = Math.max(0, item.cantidadTeorica)
      return sum + (cant * item.costoUnitario)
    }, 0)
  }, [inventarioTeorico])

  // Filtered list for Theoretical Tab
  const filteredTeorico = useMemo(() => {
    return Object.values(inventarioTeorico).filter(item => {
      const ins = insumos.find(i => i.id === item.insumoId)
      const sub = subRecetas.find(s => s.id === item.insumoId)
      const matchesSearch = (item.nombre || '').toLowerCase().includes(searchQuery.toLowerCase())
      const matchesGrupo = selectedGrupo ? item.grupo === selectedGrupo : true
      
      let matchesArea = true
      if (selectedArea) {
        const isDefaultArea = ins ? (ins.area === selectedArea) : (sub ? (sub.area === selectedArea) : false)
        const hasStock = item.cantidadTeorica > 0
        const hasPurchaseInArea = compras.some(c => 
          c.area === selectedArea && 
          c.items && 
          c.items.some(it => {
            const pres = presentaciones.find(p => p.id === it.presentacionId)
            return pres && pres.insumoId === item.insumoId
          })
        )
        matchesArea = isDefaultArea || hasStock || hasPurchaseInArea
      }
      return matchesSearch && matchesGrupo && matchesArea
    }).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
  }, [inventarioTeorico, searchQuery, selectedGrupo, selectedArea, insumos, subRecetas, compras, presentaciones])


  // ══════════════════════════════════════════════════════════
  //  2. INVENTARIO FÍSICO (AUDIT) LOGIC
  // ══════════════════════════════════════════════════════════
  const [showConteoForm, setShowConteoForm] = useState(false)
  const [editingConteoId, setEditingConteoId] = useState(null)
  const [conteoFecha, setConteoFecha] = useState(new Date().toISOString().split('T')[0])
  const [conteoNombre, setConteoNombre] = useState('')
  const [conteoNotas, setConteoNotas] = useState('')
  const [conteoFormatoId, setConteoFormatoId] = useState('')
  const [conteoLineas, setConteoLineas] = useState([])
  const [conteoSearchInsumo, setConteoSearchInsumo] = useState('')
  const [conteoFilterGrupo, setConteoFilterGrupo] = useState('')
  const [conteoFilterUbicacion, setConteoFilterUbicacion] = useState('')

  // Formato helpers
  function getInsumosForFormat(formato) {
    let filtered = [...insumos]
    if (formato?.filtroGrupo) {
      filtered = filtered.filter(i => i.grupo === formato.filtroGrupo)
    }
    if (formato?.filtroProveedor) {
      const presIds = presentaciones
        .filter(p => (p.proveedor || '').toLowerCase().includes(formato.filtroProveedor.toLowerCase()))
        .map(p => p.insumoId)
      filtered = filtered.filter(i => presIds.includes(i.id))
    }
    if (formato?.ordenManual && formato.ordenManual.length > 0) {
      const orderMap = {}
      formato.ordenManual.forEach((id, idx) => { orderMap[id] = idx })
      filtered.sort((a, b) => {
        const oa = orderMap[a.id] !== undefined ? orderMap[a.id] : 9999
        const ob = orderMap[b.id] !== undefined ? orderMap[b.id] : 9999
        return oa - ob
      })
    } else {
      filtered.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
    }
    return filtered
  }

  function handleNewConteo() {
    setEditingConteoId(null)
    setConteoFecha(new Date().toISOString().split('T')[0])
    setConteoNombre(`Auditoría Física ${formatDateES(new Date().toISOString().split('T')[0])}`)
    setConteoNotas('')
    setConteoFormatoId('')
    setConteoLineas(insumos.map(ins => ({
      insumoId: ins.id,
      nombre: ins.nombre,
      grupo: ins.grupo,
      unidad: ins.unidad,
      ubicacion: '',
      cantidadFisicaSuela: '',
      conteoPresentaciones: {},
      cantidadFisica: '',
      cantidadTeorica: inventarioTeorico[ins.id]?.cantidadTeorica || 0
    })))
    setShowConteoForm(true)
  }

  function handleApplyFormat(formatoId) {
    setConteoFormatoId(formatoId)
    const fmt = formatosInventario.find(f => f.id === formatoId)
    if (!fmt) return
    const filteredInsumos = getInsumosForFormat(fmt)
    setConteoLineas(filteredInsumos.map(ins => ({
      insumoId: ins.id,
      nombre: ins.nombre,
      grupo: ins.grupo,
      unidad: ins.unidad,
      ubicacion: fmt.ubicaciones?.[0] || '',
      cantidadFisicaSuela: '',
      conteoPresentaciones: {},
      cantidadFisica: '',
      cantidadTeorica: inventarioTeorico[ins.id]?.cantidadTeorica || 0
    })))
  }

  function handleEditConteo(inv) {
    setEditingConteoId(inv.id)
    setConteoFecha(inv.fecha)
    setConteoNombre(inv.nombre || '')
    setConteoNotas(inv.notes || inv.notas || '')
    setConteoFormatoId(inv.formatoId || '')
    setConteoLineas((inv.lineas || []).map(l => ({
      ...l,
      cantidadFisicaSuela: l.cantidadFisicaSuela !== undefined ? l.cantidadFisicaSuela : l.cantidadFisica,
      conteoPresentaciones: l.conteoPresentaciones || {},
    })))
    setShowConteoForm(true)
  }

  function handleLineChange(idx, field, value) {
    setConteoLineas(prev => {
      const copy = [...prev]
      copy[idx] = { ...copy[idx], [field]: value }
      if (field === 'cantidadFisica') {
        copy[idx].cantidadFisicaSuela = value
        copy[idx].conteoPresentaciones = {}
      }
      return copy
    })
  }

  function handleLooseChange(idx, val) {
    setConteoLineas(prev => {
      const copy = [...prev]
      const line = { ...copy[idx] }
      line.cantidadFisicaSuela = val
      
      const loose = parseFloat(val) || 0
      let presTotal = 0
      const insPres = presentaciones.filter(p => p.insumoId === line.insumoId)
      insPres.forEach(p => {
        const count = parseFloat(line.conteoPresentaciones?.[p.id]) || 0
        const yieldVal = parseFloat(p.rend ?? p.rendimiento ?? 1)
        presTotal += count * yieldVal
      })
      
      line.cantidadFisica = val === '' && presTotal === 0 ? '' : (loose + presTotal).toString()
      copy[idx] = line
      return copy
    })
  }

  function handlePresCountChange(idx, presId, val) {
    setConteoLineas(prev => {
      const copy = [...prev]
      const line = { ...copy[idx] }
      const nextConteoPres = { ...line.conteoPresentaciones, [presId]: val }
      line.conteoPresentaciones = nextConteoPres
      
      const loose = parseFloat(line.cantidadFisicaSuela) || 0
      let presTotal = 0
      const insPres = presentaciones.filter(p => p.insumoId === line.insumoId)
      insPres.forEach(p => {
        const count = parseFloat(nextConteoPres[p.id]) || 0
        const yieldVal = parseFloat(p.rend ?? p.rendimiento ?? 1)
        presTotal += count * yieldVal
      })
      
      line.cantidadFisica = line.cantidadFisicaSuela === '' && val === '' && presTotal === 0 ? '' : (loose + presTotal).toString()
      copy[idx] = line
      return copy
    })
  }

  function handleSubmitConteo(e) {
    e.preventDefault()
    if (!conteoNombre.trim()) {
      showMessage('Ingrese un nombre para este conteo.')
      return
    }

    const lineasConDescuadre = conteoLineas.map(l => {
      const fisico = parseFloat(l.cantidadFisica)
      const teorico = l.cantidadTeorica || 0
      const diferencia = isNaN(fisico) ? 0 : fisico - teorico
      const porcentaje = teorico !== 0 ? ((diferencia / Math.abs(teorico)) * 100) : (fisico !== 0 ? 100 : 0)
      return {
        ...l,
        cantidadFisica: isNaN(fisico) ? 0 : fisico,
        cantidadFisicaSuela: l.cantidadFisicaSuela,
        conteoPresentaciones: l.conteoPresentaciones || {},
        diferencia,
        porcentajeDiferencia: Math.round(porcentaje * 100) / 100,
        alerta: isNaN(fisico) ? false : Math.abs(porcentaje) > TOLERANCIA_DEFAULT
      }
    })

    const alertasCount = lineasConDescuadre.filter(l => l.alerta).length
    const totalDiferenciaCosto = lineasConDescuadre.reduce((sum, l) => {
      const costo = inventarioTeorico[l.insumoId]?.costoUnitario || 0
      return sum + (l.diferencia * costo)
    }, 0)

    const data = {
      fecha: conteoFecha,
      nombre: conteoNombre,
      notes: conteoNotas,
      notas: conteoNotas,
      formatoId: conteoFormatoId,
      lineas: lineasConDescuadre,
      totalItems: lineasConDescuadre.length,
      alertas: alertasCount,
      diferenciaCostoTotal: Math.round(totalDiferenciaCosto * 100) / 100,
      estado: alertasCount > 0 ? 'Con Descuadres' : 'OK',
      creadoEn: new Date().toISOString()
    }

    if (editingConteoId) {
      updateInventario(editingConteoId, data)
    } else {
      addInventario(data)
    }

    if (alertasCount > 0) {
      showMessage(`⚠️ Auditoría Guardada: ${alertasCount} descuadres detectados. Diferencia: $${formatCurrency(Math.abs(totalDiferenciaCosto))}`)
    } else {
      showMessage('✅ Auditoría Guardada sin discrepancias.')
    }

    setShowConteoForm(false)
    setEditingConteoId(null)
  }

  function handlePrintBlankFormat() {
    const printContainer = document.getElementById('print-container')
    if (!printContainer) return

    const fmt = formatosInventario.find(f => f.id === conteoFormatoId)
    const formatName = fmt ? fmt.nombre : 'Inventario Completo'
    const todayStr = new Date().toLocaleDateString('es-MX', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    })

    let tableRowsHtml = ''
    conteoLineas.forEach((line, idx) => {
      const insPres = presentaciones.filter(p => p.insumoId === line.insumoId)
      let presColumnsHtml = ''
      if (insPres.length > 0) {
        presColumnsHtml = insPres.map(p => {
          const yieldVal = p.rend ?? p.rendimiento ?? 1
          return `<div style="margin-bottom: 5px; font-size: 11px;">
            <strong>${p.nombre || p.nombrePresentacion}</strong> (${yieldVal} ${line.unidad}): _________
          </div>`
        }).join('')
      } else {
        presColumnsHtml = `<span style="color: #94a3b8; font-style: italic; font-size: 11px;">Solo unidad base</span>`
      }

      tableRowsHtml += `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px; text-align: center; font-size: 12px; color: #64748b;">${idx + 1}</td>
          <td style="padding: 10px; font-size: 12px; font-weight: bold; color: #1e293b;">
            ${line.nombre}
            <div style="font-size: 10px; color: #94a3b8; font-weight: normal; margin-top: 2px;">${line.grupo}</div>
          </td>
          <td style="padding: 10px; text-align: center; font-size: 12px; color: #475569; font-weight: bold; text-transform: uppercase;">${line.unidad}</td>
          <td style="padding: 10px; font-size: 12px; color: #64748b;">
            <div style="border: 1px dashed #cbd5e1; height: 35px; border-radius: 6px; width: 100%;"></div>
          </td>
          <td style="padding: 10px; font-size: 11px; color: #334155;">
            ${presColumnsHtml}
          </td>
        </tr>
      `
    })

    printContainer.innerHTML = `
      <div style="font-family: 'Segoe UI', system-ui, sans-serif; padding: 30px; color: #1e293b; background-color: #fff;">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #4f46e5; padding-bottom: 15px; margin-bottom: 25px;">
          <div>
            <h1 style="font-size: 24px; font-weight: 800; margin: 0; color: #4f46e5; tracking-tight">HOJA DE INVENTARIO FÍSICO</h1>
            <p style="font-size: 12px; color: #64748b; margin: 5px 0 0 0; font-weight: bold;">Plantilla: <span style="color: #334155;">${formatName}</span></p>
          </div>
          <div style="text-align: right;">
            <p style="font-size: 11px; color: #64748b; margin: 0;">Fecha de Impresión</p>
            <p style="font-size: 12px; color: #334155; margin: 3px 0 0 0; font-weight: bold;">${todayStr}</p>
          </div>
        </div>

        <!-- Meta fields to fill out by hand -->
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 30px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 15px;">
          <div>
            <span style="font-size: 10px; color: #94a3b8; font-weight: bold; text-transform: uppercase; display: block;">Auditor / Responsable:</span>
            <div style="border-bottom: 1px solid #cbd5e1; margin-top: 15px; height: 15px;"></div>
          </div>
          <div>
            <span style="font-size: 10px; color: #94a3b8; font-weight: bold; text-transform: uppercase; display: block;">Fecha / Hora Real Conteo:</span>
            <div style="border-bottom: 1px solid #cbd5e1; margin-top: 15px; height: 15px;"></div>
          </div>
          <div>
            <span style="font-size: 10px; color: #94a3b8; font-weight: bold; text-transform: uppercase; display: block;">Firma de Aprobación:</span>
            <div style="border-bottom: 1px solid #cbd5e1; margin-top: 15px; height: 15px;"></div>
          </div>
        </div>

        <!-- Table -->
        <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
          <thead>
            <tr style="background-color: #f1f5f9; text-align: left; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 12px 10px; font-size: 10px; font-weight: 800; color: #475569; text-transform: uppercase; tracking-wider; width: 40px; text-align: center;">#</th>
              <th style="padding: 12px 10px; font-size: 10px; font-weight: 800; color: #475569; text-transform: uppercase; tracking-wider; width: 220px;">Insumo / Artículo</th>
              <th style="padding: 12px 10px; font-size: 10px; font-weight: 800; color: #475569; text-transform: uppercase; tracking-wider; width: 80px; text-align: center;">U. Base</th>
              <th style="padding: 12px 10px; font-size: 10px; font-weight: 800; color: #475569; text-transform: uppercase; tracking-wider; width: 140px;">Conteo Loose (Suelto)</th>
              <th style="padding: 12px 10px; font-size: 10px; font-weight: 800; color: #475569; text-transform: uppercase; tracking-wider;">Conteo Presentaciones (Cajas/Bultos)</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>

        <!-- Instructions Footer -->
        <div style="margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 15px; font-size: 10px; color: #94a3b8; text-align: center; font-style: italic;">
          Por favor anote las cantidades contadas y luego regístrelas en el sistema CostMaster Pro bajo la auditoría: "${formatName}".
        </div>
      </div>
    `

    printContainer.style.display = 'block'
    setTimeout(() => {
      window.print()
      printContainer.style.display = 'none'
    }, 300)
  }

  const filteredConteoLineas = useMemo(() => {
    return conteoLineas.filter(l => {
      const matchesSearch = (l.nombre || '').toLowerCase().includes(conteoSearchInsumo.toLowerCase())
      const matchesGrupo = conteoFilterGrupo ? l.grupo === conteoFilterGrupo : true
      const matchesUbicacion = conteoFilterUbicacion ? l.ubicacion === conteoFilterUbicacion : true
      return matchesSearch && matchesGrupo && matchesUbicacion
    })
  }, [conteoLineas, conteoSearchInsumo, conteoFilterGrupo, conteoFilterUbicacion])

  // Historial de auditorías físicas ordenadas por fecha
  const filteredAudits = useMemo(() => {
    let list = filterByDate(inventarios, 'fecha', dateFilter)
    if (searchQuery.trim() && mainTab === 'fisico') {
      const q = searchQuery.toLowerCase()
      list = list.filter(inv =>
        (inv.nombre || '').toLowerCase().includes(q) ||
        (inv.notas || '').toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  }, [inventarios, dateFilter, searchQuery, mainTab])

  // Formatos form states
  const [showFmtForm, setShowFmtForm] = useState(false)
  const [editingFmtId, setEditingFmtId] = useState(null)
  const [fmtNombre, setFmtNombre] = useState('')
  const [fmtFiltroGrupo, setFmtFiltroGrupo] = useState('')
  const [fmtFiltroProveedor, setFmtFiltroProveedor] = useState('')
  const [fmtUbicaciones, setFmtUbicaciones] = useState([])

  function handleNewFormat() {
    setEditingFmtId(null)
    setFmtNombre('')
    setFmtFiltroGrupo('')
    setFmtFiltroProveedor('')
    setFmtUbicaciones([])
    setShowFmtForm(true)
  }

  function handleEditFormat(fmt) {
    setEditingFmtId(fmt.id)
    setFmtNombre(fmt.nombre || '')
    setFmtFiltroGrupo(fmt.filtroGrupo || '')
    setFmtFiltroProveedor(fmt.filtroProveedor || '')
    setFmtUbicaciones(fmt.ubicaciones || [])
    setShowFmtForm(true)
  }

  function handleSubmitFormat(e) {
    e.preventDefault()
    if (!fmtNombre.trim()) {
      showMessage('Ingrese un nombre para el formato.')
      return
    }
    const data = {
      nombre: fmtNombre,
      filtroGrupo: fmtFiltroGrupo,
      filtroProveedor: fmtFiltroProveedor,
      ubicaciones: fmtUbicaciones,
      ordenManual: []
    }
    if (editingFmtId) {
      updateFormatoInventario(editingFmtId, data)
    } else {
      addFormatoInventario(data)
    }
    setShowFmtForm(false)
    setEditingFmtId(null)
  }


  // ══════════════════════════════════════════════════════════
  //  3. MERMAS (WASTE) LOGIC
  // ══════════════════════════════════════════════════════════
  const [showMermaForm, setShowMermaForm] = useState(false)
  const [editingMermaId, setEditingMermaId] = useState(null)
  const [mermaFecha, setMermaFecha] = useState(new Date().toISOString().split('T')[0])
  const [mermaTipo, setMermaTipo] = useState('operativa')
  const [mermaInsumoSearch, setMermaInsumoSearch] = useState('')
  const [mermaInsumoId, setMermaInsumoId] = useState('')
  const [showMermaInsumoDropdown, setShowMermaInsumoDropdown] = useState(false)
  const [mermaItemType, setMermaItemType] = useState('ins') // 'ins' | 'sub' | 'prod'
  const [mermaCantidad, setMermaCantidad] = useState('')
  const [mermaUnidad, setMermaUnidad] = useState('')
  const [mermaCostoUnit, setMermaCostoUnit] = useState(0)
  const [mermaResponsable, setMermaResponsable] = useState('')
  const [mermaNotas, setMermaNotas] = useState('')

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
        (m.notas || '').toLowerCase().includes(q)
      )
    }
    if (selectedGrupo && mainTab === 'mermas') {
      const insIds = insumos.filter(i => i.grupo === selectedGrupo).map(i => i.id)
      list = list.filter(m => insIds.includes(m.insumoId))
    }
    return [...list].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  }, [mermas, dateFilter, searchQuery, selectedGrupo, mainTab, insumos])

  const mermasCostoTotal = useMemo(() => {
    return filteredMermas.reduce((sum, m) => sum + (m.costoTotal || 0), 0)
  }, [filteredMermas])

  const mermasPorcentaje = useMemo(() => {
    const base = cfgBaseCalculo === 'ventas' ? mermasVentasPeriodo : mermasComprasPeriodo
    if (base === 0) return 0
    return (mermasCostoTotal / base) * 100
  }, [mermasCostoTotal, mermasVentasPeriodo, mermasComprasPeriodo, cfgBaseCalculo])

  const mermasExcedeLimite = mermasPorcentaje > cfgLimitePct

  const dropdownMermasFiltrados = useMemo(() => {
    const q = mermaInsumoSearch.toLowerCase()
    if (mermaItemType === 'ins') {
      return insumos.filter(i =>
        (i.nombre || '').toLowerCase().includes(q)
      ).map(i => ({
        id: i.id,
        nombre: i.nombre,
        unidad: i.unidad || 'kg',
        costo: i.costoPromedio || i.costoNeto || i.costo || 0
      }))
    } else if (mermaItemType === 'sub') {
      return subRecetas.filter(s =>
        (s.nombre || '').toLowerCase().includes(q)
      ).map(s => ({
        id: s.id,
        nombre: s.nombre,
        unidad: s.unidad || 'L',
        costo: s.costoUnitario || 0
      }))
    } else {
      return productos.filter(p =>
        (p.nombre || '').toLowerCase().includes(q)
      ).map(p => ({
        id: p.id,
        nombre: p.nombre,
        unidad: 'unids',
        costo: p.costoReceta || 0
      }))
    }
  }, [mermaItemType, insumos, subRecetas, productos, mermaInsumoSearch])

  function handleNewMerma() {
    setEditingMermaId(null)
    setMermaFecha(new Date().toISOString().split('T')[0])
    setMermaTipo('operativa')
    setMermaInsumoSearch('')
    setMermaInsumoId('')
    setMermaItemType('ins')
    setMermaCantidad('')
    setMermaUnidad('')
    setMermaCostoUnit(0)
    setMermaResponsable('')
    setMermaNotas('')
    setShowMermaForm(true)
  }

  function handleEditMerma(m) {
    setEditingMermaId(m.id)
    setMermaFecha(m.fecha)
    setMermaTipo(m.tipo)
    setMermaInsumoSearch(m.insumoNombre || '')
    setMermaInsumoId(m.insumoId || '')
    setMermaItemType(m.tipoItem || 'ins')
    setMermaCantidad(m.cantidad || '')
    setMermaUnidad(m.unidad || '')
    setMermaCostoUnit(m.costoUnitario || 0)
    setMermaResponsable(m.responsable || '')
    setMermaNotas(m.notas || '')
    setShowMermaForm(true)
  }

  function handleSelectMermaInsumo(item) {
    setMermaInsumoSearch(item.nombre)
    setMermaInsumoId(item.id)
    setMermaUnidad(item.unidad)
    setMermaCostoUnit(item.costo)
    setShowMermaInsumoDropdown(false)
  }

  function handleSubmitMerma(e) {
    e.preventDefault()
    if (!mermaInsumoId) {
      showMessage('Seleccione un artículo de la lista.')
      return
    }
    const qty = parseFloat(mermaCantidad) || 0
    if (qty <= 0) {
      showMessage('La cantidad debe ser mayor que cero.')
      return
    }
    const totalCost = qty * mermaCostoUnit

    const data = {
      fecha: mermaFecha,
      tipo: mermaTipo,
      insumoId: mermaInsumoId,
      insumoNombre: mermaInsumoSearch,
      cantidad: qty,
      unidad: mermaUnidad,
      costoUnitario: mermaCostoUnit,
      costoTotal: Math.round(totalCost * 100) / 100,
      responsable: mermaResponsable,
      notes: mermaNotas,
      notas: mermaNotas,
      tipoItem: mermaItemType,
      creadoEn: editingMermaId ? undefined : new Date().toISOString()
    }

    if (editingMermaId) {
      updateMerma(editingMermaId, data)
      showMessage('Merma modificada.')
    } else {
      addMerma(data)
      showMessage('Merma registrada con éxito.')
    }

    setShowMermaForm(false)
    setEditingMermaId(null)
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

  // ── Generic Delete Actions ─────────────────────────────────
  function triggerDelete(type, id) {
    setDeleteModal({ open: true, type, id })
  }

  function confirmDelete() {
    deleteItem(deleteModal.type, deleteModal.id)
    setDeleteModal({ open: false, type: '', id: null })
  }

  return (
    <div className="space-y-6">
      {/* ── Sub-navigation Tabs ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-2 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
          {[
            { key: 'teorico', label: 'Inventario Teórico', icon: Package, color: 'text-emerald-600' },
            { key: 'fisico', label: 'Inventario Físico', icon: ClipboardList, color: 'text-indigo-600' },
            { key: 'mermas', label: 'Mermas', icon: Flame, color: 'text-rose-600' },
            { key: 'producciones', label: 'Registro de Producciones', icon: Soup, color: 'text-blue-600' }
          ].map(t => (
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

        {/* Global Date Filter for physical counts & waste tab */}
        {mainTab !== 'teorico' && mainTab !== 'producciones' && (
          <div className="w-full sm:w-auto">
            <DateFilter onChange={setDateFilter} />
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB 1: INVENTARIO TEÓRICO                               */}
      {/* ════════════════════════════════════════════════════════ */}
      {mainTab === 'teorico' && (
        <div className="space-y-6 animate-in">
          {/* Top Info Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-card rounded-2xl p-5 border-l-4 border-emerald-500 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <Package className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Capital en Existencias</p>
                <p className="font-black text-slate-800 text-2xl">${formatCurrency(capitalTeoricoTotal)}</p>
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5 border-l-4 border-indigo-500 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
                <ClipboardList className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Insumos Catalogados</p>
                <p className="font-black text-slate-800 text-2xl">{insumos.length}</p>
              </div>
            </div>
            <div className="glass-card rounded-2xl p-5 border-l-4 border-slate-500 shadow-sm flex items-center gap-4">
              <div className="p-3 bg-slate-50 rounded-xl text-slate-600">
                <ArrowDownUp className="w-8 h-8" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Existencias Totales</p>
                <p className="font-black text-slate-800 text-2xl">
                  {Object.values(inventarioTeorico).filter(i => i.cantidadTeorica > 0).length} Activos
                </p>
              </div>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="glass-card rounded-2xl p-4 shadow-sm bg-white flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto items-center">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="text"
                  placeholder="Buscar insumo..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm"
                />
              </div>
              <select
                value={selectedGrupo}
                onChange={e => setSelectedGrupo(e.target.value)}
                className="w-full sm:w-48 bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm font-semibold text-slate-600"
              >
                <option value="">Todos los grupos</option>
                {GRUPOS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
              <select
                value={selectedArea}
                onChange={e => setSelectedArea(e.target.value)}
                className="w-full sm:w-48 bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 text-sm font-semibold text-slate-600"
              >
                <option value="">Todas las áreas</option>
                {areas.map(a => <option key={a.id} value={a.nombre}>{a.nombre}</option>)}
                {areas.length === 0 && (
                  <>
                    <option value="Cocina">Cocina</option>
                    <option value="Barra">Barra</option>
                    <option value="Cafetería">Cafetería</option>
                    <option value="Repostería">Repostería</option>
                  </>
                )}
              </select>
            </div>

            <div className="flex gap-2 w-full md:w-auto">
              <button
                onClick={() => printDataTable('tabla-teorico', 'Inventario Teórico')}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Imprimir
              </button>
              <button
                onClick={() => exportTableToExcel('tabla-teorico', 'inventario_teorico')}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" /> Excel
              </button>
            </div>
          </div>

          {/* Theoretical Inventory Table */}
          <div className="glass-card rounded-3xl overflow-hidden shadow-md">
            <div className="overflow-x-auto db-scroll">
              <table id="tabla-teorico" className="w-full text-left text-sm border-collapse">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4">Insumo</th>
                    <th className="px-6 py-4">Categoría</th>
                    <th className="px-6 py-4 text-right">Existencia Teórica</th>
                    <th className="px-6 py-4">Unidad</th>
                    <th className="px-6 py-4 text-right">Costo Unitario</th>
                    <th className="px-6 py-4 text-right">Valorización</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredTeorico.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-400 italic">
                        No se encontraron insumos con los criterios de búsqueda.
                      </td>
                    </tr>
                  ) : (
                     filteredTeorico.map(item => {
                      const qty = item.cantidadTeorica
                      const val = Math.max(0, qty) * item.costoUnitario
                      return (
                        <tr key={item.insumoId} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-3.5 font-bold text-slate-700">{item.nombre}</td>
                          <td className="px-6 py-3.5 text-xs font-semibold text-slate-500">{item.grupo}</td>
                          <td className={`px-6 py-3.5 text-right font-black ${
                            qty > 0 ? 'text-slate-800' : 
                            qty < 0 ? 'text-red-600 bg-red-50/50' : 
                            'text-slate-300'
                          }`}>
                            {qty.toFixed(2)}
                          </td>
                          <td className="px-6 py-3.5 text-xs text-slate-400 font-bold uppercase">{item.unidad}</td>
                          <td className="px-6 py-3.5 text-right font-bold text-slate-500">${formatCurrency(item.costoUnitario)}</td>
                          <td className="px-6 py-3.5 text-right font-black text-emerald-600 bg-emerald-50/20">${formatCurrency(val)}</td>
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

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB 2: INVENTARIO FÍSICO (AUDITS)                       */}
      {/* ════════════════════════════════════════════════════════ */}
      {mainTab === 'fisico' && (
        <div className="space-y-6 animate-in">
          {/* Conteo Form Mode */}
          {showConteoForm ? (
            <div className="glass-card rounded-3xl border-t-4 border-indigo-600 shadow-xl overflow-hidden bg-white">
              <form onSubmit={handleSubmitConteo}>
                <div className="p-6 sm:p-8 border-b border-slate-100 bg-white">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="font-black text-xl text-slate-800">
                      {editingConteoId ? 'Editar Auditoría Física' : 'Nueva Auditoría Física (Conteo)'}
                    </h3>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handlePrintBlankFormat}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-2 cursor-pointer transition-colors"
                        title="Imprimir formato en blanco para llenar a mano"
                      >
                        <Printer className="w-4 h-4" /> Imprimir Formato Blanco
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFormatosList(!showFormatosList)}
                        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Settings2 className="w-4 h-4" /> Plantillas de Conteo
                      </button>
                    </div>
                  </div>

                  {/* Formatos Panel dropdown */}
                  {showFormatosList && (
                    <div className="mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-200 animate-in">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="font-bold text-xs text-indigo-800 uppercase tracking-wider">Seleccionar Plantilla de Conteo</h4>
                        <button
                          type="button"
                          onClick={() => { setShowFormatosList(false); handleNewFormat() }}
                          className="bg-indigo-600 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg hover:bg-indigo-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Crear Nueva Plantilla
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <button
                          type="button"
                          onClick={() => { handleApplyFormat(''); setShowFormatosList(false) }}
                          className={`p-3 rounded-xl border text-left font-bold text-xs transition-all cursor-pointer ${
                            !conteoFormatoId ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Todos los insumos
                        </button>
                        {formatosInventario.map(fmt => (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => { handleApplyFormat(fmt.id); setShowFormatosList(false) }}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              conteoFormatoId === fmt.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <span className="font-bold text-xs">{fmt.nombre}</span>
                            <span className="text-[9px] opacity-80 mt-1 block">
                              {fmt.filtroGrupo ? `Categoría: ${fmt.filtroGrupo}` : 'Grupo Libre'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha de Auditoría</label>
                      <input
                        type="date"
                        value={conteoFecha}
                        onChange={e => setConteoFecha(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm font-semibold"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre / Identificador</label>
                      <input
                        type="text"
                        value={conteoNombre}
                        onChange={e => setConteoNombre(e.target.value)}
                        placeholder="Ej. Auditoría de Fin de Mes"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm"
                        required
                      />
                    </div>
                    <div className="lg:col-span-2">
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas / Observaciones</label>
                      <input
                        type="text"
                        value={conteoNotas}
                        onChange={e => setConteoNotas(e.target.value)}
                        placeholder="Escriba aquí aclaraciones sobre esta auditoría..."
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Filters within Count Form */}
                <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
                  <input
                    type="text"
                    value={conteoSearchInsumo}
                    onChange={e => setConteoSearchInsumo(e.target.value)}
                    placeholder="Buscar insumo en conteo..."
                    className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-200 w-full sm:w-48"
                  />
                  <select
                    value={conteoFilterGrupo}
                    onChange={e => setConteoFilterGrupo(e.target.value)}
                    className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-200"
                  >
                    <option value="">Todos los grupos</option>
                    {GRUPOS.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                  <select
                    value={conteoFilterUbicacion}
                    onChange={e => setConteoFilterUbicacion(e.target.value)}
                    className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-200"
                  >
                    <option value="">Todas las ubicaciones</option>
                    {UBICACIONES_DEFAULT.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <div className="text-xs text-slate-400 font-bold ml-auto">
                    Mostrando {filteredConteoLineas.length} de {conteoLineas.length} insumos
                  </div>
                </div>

                {/* Audit Grid */}
                <div className="db-scroll max-h-[50vh] overflow-y-auto">
                  <table className="w-full text-left text-sm border-collapse min-w-[800px]">
                    <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase sticky top-0 border-b border-slate-200 z-10">
                      <tr>
                        <th className="px-6 py-3 w-8">#</th>
                        <th className="px-6 py-3">Insumo</th>
                        <th className="px-6 py-3">Ubicación sugerida</th>
                        <th className="px-6 py-3 text-right">Existencia Teórica</th>
                        <th className="px-6 py-3 text-center" style={{ width: 140 }}>Conteo Real</th>
                        <th className="px-6 py-3 text-right">Diferencia</th>
                        <th className="px-6 py-3 text-center">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredConteoLineas.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-8 text-center text-slate-400 italic">
                            Ningún insumo coincide con los filtros.
                          </td>
                        </tr>
                      ) : (
                        filteredConteoLineas.map((linea, idx) => {
                          const realIdx = conteoLineas.findIndex(l => l.insumoId === linea.insumoId)
                          const fisico = parseFloat(linea.cantidadFisica)
                          const teorico = linea.cantidadTeorica || 0
                          const isCalculated = !isNaN(fisico)
                          const diff = isCalculated ? fisico - teorico : 0
                          const pct = isCalculated && teorico !== 0 ? (diff / Math.abs(teorico)) * 100 : 0
                          const hasAlert = isCalculated && Math.abs(pct) > TOLERANCIA_DEFAULT
                          const insPres = presentaciones.filter(p => p.insumoId === linea.insumoId)
                          const hasPres = insPres.length > 0

                          return (
                            <Fragment key={linea.insumoId}>
                              <tr className={`transition-colors ${hasAlert ? 'bg-red-50/50' : 'hover:bg-slate-50/50'}`}>
                                <td className="px-6 py-2.5 text-slate-400 text-xs">{idx + 1}</td>
                                <td className="px-6 py-2.5">
                                  <div className="flex items-center flex-wrap gap-1">
                                    <span className="font-bold text-slate-700 block">{linea.nombre}</span>
                                    {hasPres && (
                                      <button
                                        type="button"
                                        onClick={() => setExpandedRows(prev => ({ ...prev, [linea.insumoId]: !prev[linea.insumoId] }))}
                                        className="text-indigo-600 hover:text-indigo-800 p-1 hover:bg-indigo-50 rounded text-[10px] font-black uppercase flex items-center gap-0.5 cursor-pointer ml-1"
                                        title="Desglosar conteo por presentación"
                                      >
                                        {expandedRows[linea.insumoId] ? <ChevronUp className="w-3 h-3 inline" /> : <ChevronDown className="w-3 h-3 inline" />}
                                        Desglose
                                      </button>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-slate-400 font-semibold">{linea.grupo}</span>
                                </td>
                                <td className="px-6 py-2.5">
                                  <select
                                    value={linea.ubicacion || ''}
                                    onChange={e => handleLineChange(realIdx, 'ubicacion', e.target.value)}
                                    className="bg-slate-50 border border-slate-200 px-2 py-1.5 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-200 w-full"
                                  >
                                    <option value="">Seleccionar...</option>
                                    {UBICACIONES_DEFAULT.map(u => <option key={u} value={u}>{u}</option>)}
                                  </select>
                                </td>
                                <td className="px-6 py-2.5 text-right font-medium text-slate-500">
                                  {teorico.toFixed(2)} <span className="text-[10px] text-slate-400 font-bold uppercase">{linea.unidad}</span>
                                </td>
                                <td className="px-6 py-2.5 text-center">
                                  <div className="flex items-center gap-1 justify-center">
                                    <input
                                      type="number"
                                      step="0.01"
                                      placeholder="0.00"
                                      value={linea.cantidadFisica}
                                      onChange={e => handleLineChange(realIdx, 'cantidadFisica', e.target.value)}
                                      className={`w-24 text-center font-bold px-2 py-1.5 rounded-lg border outline-none focus:ring-2 focus:ring-indigo-200 text-xs ${
                                        hasAlert
                                          ? 'bg-red-50 border-red-300 text-red-700'
                                          : 'bg-white border-slate-200 text-slate-800'
                                      }`}
                                    />
                                  </div>
                                </td>
                                <td className={`px-6 py-2.5 text-right font-bold text-xs ${
                                  !isCalculated ? 'text-slate-300' :
                                  diff > 0 ? 'text-emerald-600' :
                                  diff < 0 ? 'text-red-600' : 'text-slate-500'
                                }`}>
                                  {!isCalculated ? '—' : (
                                    <>
                                      {diff > 0 ? '+' : ''}{diff.toFixed(2)}
                                      <span className="text-[9px] ml-1 font-normal block">
                                        ({pct > 0 ? '+' : ''}{pct.toFixed(1)}%)
                                      </span>
                                    </>
                                  )}
                                </td>
                                <td className="px-6 py-2.5 text-center">
                                  {!isCalculated ? (
                                    <span className="text-slate-300 text-[10px] uppercase font-bold">Pendiente</span>
                                  ) : hasAlert ? (
                                    <span className="inline-flex items-center gap-1 text-red-600 text-[10px] font-black bg-red-100 px-2 py-1 rounded-full border border-red-200">
                                      <AlertTriangle className="w-3 h-3" /> DESCUADRE
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-emerald-600 text-[10px] font-black bg-emerald-100 px-2 py-1 rounded-full border border-emerald-200">
                                      <CheckCircle2 className="w-3 h-3" /> CORRECTO
                                    </span>
                                  )}
                                </td>
                              </tr>
                              {expandedRows[linea.insumoId] && hasPres && (
                                <tr className="bg-indigo-50/20">
                                  <td colSpan={7} className="px-10 py-3 border-b border-indigo-100/50">
                                    <div className="flex flex-wrap gap-4 items-center">
                                      <span className="text-[10px] font-black text-indigo-700/80 uppercase tracking-widest">Desglose de Conteo:</span>
                                      <div className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-sm">
                                        <label className="text-xs font-bold text-slate-500">Suelto ({linea.unidad}):</label>
                                        <input
                                          type="number"
                                          step="0.01"
                                          value={linea.cantidadFisicaSuela || ''}
                                          onChange={e => handleLooseChange(realIdx, e.target.value)}
                                          placeholder="0.00"
                                          className="w-16 text-center font-bold text-xs bg-slate-50 rounded outline-none border-none p-1"
                                        />
                                      </div>
                                      {insPres.map(p => {
                                        const yieldVal = parseFloat(p.rend ?? p.rendimiento ?? 1)
                                        return (
                                          <div key={p.id} className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-sm">
                                            <label className="text-xs font-bold text-slate-500">{p.nombre || p.nombrePresentacion} ({yieldVal} {linea.unidad}):</label>
                                            <input
                                              type="number"
                                              step="0.01"
                                              value={linea.conteoPresentaciones?.[p.id] || ''}
                                              onChange={e => handlePresCountChange(realIdx, p.id, e.target.value)}
                                              placeholder="0.00"
                                              className="w-16 text-center font-bold text-xs bg-slate-50 rounded outline-none border-none p-1"
                                            />
                                          </div>
                                        )
                                      })}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="p-6 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                  <div className="text-xs text-slate-500 font-bold">
                    Insumos contados: {conteoLineas.filter(l => l.cantidadFisica !== '').length} de {conteoLineas.length}
                  </div>
                  <div className="flex gap-3 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => { setShowConteoForm(false); setEditingConteoId(null) }}
                      className="flex-1 sm:flex-initial bg-white border border-slate-200 text-slate-600 font-bold px-6 py-3 rounded-xl hover:bg-slate-50 transition-all cursor-pointer text-sm"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="flex-1 sm:flex-initial bg-indigo-600 text-white font-bold px-8 py-3 rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all cursor-pointer text-sm"
                    >
                      Guardar Auditoría
                    </button>
                  </div>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Plantilla Editor Form (Inline modal-style panel) */}
              {showFmtForm && (
                <div className="glass-card p-6 rounded-3xl border-t-4 border-indigo-600 shadow-xl bg-white animate-in max-w-xl mx-auto">
                  <h4 className="font-black text-slate-800 text-lg mb-4">
                    {editingFmtId ? 'Editar Plantilla de Conteo' : 'Nueva Plantilla de Conteo'}
                  </h4>
                  <form onSubmit={handleSubmitFormat} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre de la Plantilla</label>
                      <input
                        type="text"
                        value={fmtNombre}
                        onChange={e => setFmtNombre(e.target.value)}
                        placeholder="Ej. Insumos Fríos / Bitácora"
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Filtrar por Categoría</label>
                        <select
                          value={fmtFiltroGrupo}
                          onChange={e => setFmtFiltroGrupo(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm text-slate-600 font-semibold"
                        >
                          <option value="">Todas las categorías</option>
                          {GRUPOS.map(g => <option key={g} value={g}>{g}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Filtrar por Proveedor</label>
                        <input
                          type="text"
                          value={fmtFiltroProveedor}
                          onChange={e => setFmtFiltroProveedor(e.target.value)}
                          placeholder="Nombre proveedor..."
                          className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Ubicaciones del Formato</label>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {fmtUbicaciones.length === 0 ? (
                          <span className="text-xs text-slate-400 italic">Ninguna seleccionada</span>
                        ) : fmtUbicaciones.map(ub => (
                          <span key={ub} className="bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border border-indigo-100">
                            {ub}
                            <button
                              type="button"
                              onClick={() => setFmtUbicaciones(prev => prev.filter(u => u !== ub))}
                              className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
                            >
                              &times;
                            </button>
                          </span>
                        ))}
                      </div>
                      <select
                        onChange={e => {
                          const val = e.target.value
                          if (val && !fmtUbicaciones.includes(val)) {
                            setFmtUbicaciones(prev => [...prev, val])
                          }
                          e.target.value = ''
                        }}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm text-slate-600"
                        defaultValue=""
                      >
                        <option value="" disabled>Agregar ubicación...</option>
                        {UBICACIONES_DEFAULT.filter(u => !fmtUbicaciones.includes(u)).map(u => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => { setShowFmtForm(false); setEditingFmtId(null) }}
                        className="w-1/2 bg-slate-100 text-slate-600 font-bold py-3 rounded-xl hover:bg-slate-200 transition-all cursor-pointer text-xs"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="w-1/2 bg-indigo-600 text-white font-bold py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg cursor-pointer text-xs"
                      >
                        Guardar Plantilla
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Physical Audit Main Panel */}
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-lg text-slate-800">Historial de Auditorías Físicas</h3>
                <button
                  onClick={handleNewConteo}
                  className="bg-indigo-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 flex items-center gap-2 cursor-pointer text-sm"
                >
                  <Plus className="w-5 h-5" /> Nueva Auditoría Física
                </button>
              </div>

              {/* Search in Historial */}
              <div className="glass-card p-4 rounded-2xl bg-white shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    placeholder="Buscar auditorías..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200 text-sm"
                  />
                </div>
                <div className="text-xs text-slate-400 font-bold">
                  Mostrando {filteredAudits.length} conteos de auditoría
                </div>
              </div>

              {/* Audits Table */}
              <div className="glass-card rounded-3xl overflow-hidden shadow-md">
                <div className="overflow-x-auto db-scroll">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-4">Fecha</th>
                        <th className="px-6 py-4">Nombre / Auditoría</th>
                        <th className="px-6 py-4 text-center">Items Auditados</th>
                        <th className="px-6 py-4 text-center">Alertas Descuadre</th>
                        <th className="px-6 py-4 text-right">Diferencia Costo</th>
                        <th className="px-6 py-4 text-center">Estado</th>
                        <th className="px-6 py-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredAudits.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-slate-400 italic">
                            No se han registrado auditorías físicas en este periodo.
                          </td>
                        </tr>
                      ) : (
                        filteredAudits.map(inv => (
                          <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-4 font-bold text-slate-500">{formatDateES(inv.fecha)}</td>
                            <td className="px-6 py-4">
                              <span className="font-bold text-slate-800 block">{inv.nombre}</span>
                              {inv.notas && <span className="text-xs text-slate-400 mt-1 block italic">{inv.notas}</span>}
                            </td>
                            <td className="px-6 py-4 text-center font-bold text-slate-600">{inv.totalItems || (inv.lineas || []).length}</td>
                            <td className={`px-6 py-4 text-center font-black ${inv.alertas > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                              {inv.alertas || 0}
                            </td>
                            <td className={`px-6 py-4 text-right font-black ${
                              inv.diferenciaCostoTotal < 0 ? 'text-red-600 bg-red-50/30' :
                              inv.diferenciaCostoTotal > 0 ? 'text-emerald-600 bg-emerald-50/30' : 'text-slate-500'
                            }`}>
                              ${formatCurrency(inv.diferenciaCostoTotal || 0)}
                            </td>
                            <td className="px-6 py-4 text-center">
                              {inv.estado === 'OK' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 text-[10px] font-black bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200 uppercase">
                                  Completo OK
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-600 text-[10px] font-black bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200 uppercase">
                                  Con Descuadre
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2.5">
                                <button
                                  onClick={() => setViewingAuditId(viewingAuditId === inv.id ? null : inv.id)}
                                  className="text-indigo-600 hover:text-indigo-800 transition-colors p-1.5 hover:bg-indigo-50 rounded-lg cursor-pointer"
                                  title="Ver detalle"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleEditConteo(inv)}
                                  className="text-slate-500 hover:text-slate-700 transition-colors p-1.5 hover:bg-slate-100 rounded-lg cursor-pointer"
                                  title="Editar"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => triggerDelete('inventario', inv.id)}
                                  className="text-slate-400 hover:text-red-500 transition-colors p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                                  title="Eliminar"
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

              {/* Sub-view: Audit Details Drawer */}
              {viewingAuditId && (
                <div className="glass-card p-6 bg-slate-900 text-white rounded-3xl animate-in shadow-xl relative border border-slate-800">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h4 className="font-black text-lg text-amber-400">Detalles de Auditoría</h4>
                      <p className="text-xs text-slate-400">Items y diferencias valoradas en esa fecha.</p>
                    </div>
                    <button
                      onClick={() => setViewingAuditId(null)}
                      className="text-slate-400 hover:text-white font-bold p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      Cerrar Vista
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto db-scroll pr-1.5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          <th className="py-2">Insumo</th>
                          <th className="py-2 text-right">Teórico</th>
                          <th className="py-2 text-right">Físico</th>
                          <th className="py-2 text-right">Diferencia</th>
                          <th className="py-2 text-center">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {(inventarios.find(i => i.id === viewingAuditId)?.lineas || []).map(linea => {
                          const diff = (linea.cantidadFisica || 0) - (linea.cantidadTeorica || 0)
                          const insPres = presentaciones.filter(p => p.insumoId === linea.insumoId)
                          const breakdownParts = []
                          const suelaValue = parseFloat(linea.cantidadFisicaSuela)
                          if (!isNaN(suelaValue) && suelaValue > 0) {
                            breakdownParts.push(`${suelaValue} ${linea.unidad}`)
                          }
                          Object.entries(linea.conteoPresentaciones || {}).forEach(([presId, count]) => {
                            const countNum = parseFloat(count)
                            if (!isNaN(countNum) && countNum > 0) {
                              const p = insPres.find(x => x.id === presId) || presentaciones.find(x => x.id === presId)
                              if (p) {
                                breakdownParts.push(`${countNum} × ${p.nombre || p.nombrePresentacion || 'Pres.'}`)
                              }
                            }
                          })
                          const breakdownStr = breakdownParts.join(' + ')

                          return (
                            <tr key={linea.insumoId} className="hover:bg-slate-800/40">
                              <td className="py-2.5 font-bold">{linea.nombre}</td>
                              <td className="py-2.5 text-right text-slate-400">{(linea.cantidadTeorica || 0).toFixed(2)}</td>
                              <td className="py-2.5 text-right font-bold">
                                {(linea.cantidadFisica || 0).toFixed(2)}
                                {breakdownStr && (
                                  <span className="text-[10px] text-slate-400 font-normal block">({breakdownStr})</span>
                                )}
                              </td>
                              <td className={`py-2.5 text-right font-black ${
                                diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-red-400' : 'text-slate-500'
                              }`}>
                                {diff > 0 ? '+' : ''}{diff.toFixed(2)}
                              </td>
                              <td className="py-2.5 text-center">
                                {linea.alerta ? (
                                  <span className="text-[9px] font-bold text-red-400 bg-red-950/40 px-2 py-0.5 rounded border border-red-900/60 uppercase">DIF</span>
                                ) : (
                                  <span className="text-[9px] font-bold text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-900/60 uppercase">OK</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/*  TAB 3: MERMAS (WASTE)                                   */}
      {/* ════════════════════════════════════════════════════════ */}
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

          {/* waste dashboard cards */}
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
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Registros de Merma</p>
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

          {/* Action Row */}
          <div className="flex justify-between items-center gap-4">
            <h3 className="font-bold text-lg text-slate-800">Bitácora de Mermas</h3>
            <div className="flex gap-2">
              <button
                onClick={() => setShowConfigMermas(!showConfigMermas)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 cursor-pointer transition-all"
              >
                <Settings2 className="w-4 h-4" /> Configuración Límite
              </button>
              <button
                onClick={handleNewMerma}
                className="bg-rose-600 text-white font-bold px-6 py-2.5 rounded-xl hover:bg-rose-700 transition-all shadow-lg shadow-rose-200 flex items-center gap-2 cursor-pointer text-sm"
              >
                <Plus className="w-5 h-5" /> Registrar Merma
              </button>
            </div>
          </div>

          {/* Config Mermas Drawer */}
          {showConfigMermas && (
            <div className="glass-card p-6 bg-slate-50 rounded-3xl border border-slate-200 animate-in max-w-xl mx-auto">
              <h4 className="font-black text-slate-800 text-sm uppercase tracking-wider mb-4">Configurar Umbrales de Mermas</h4>
              <form onSubmit={handleSaveConfigMermas} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Límite Permitido (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={cfgLimitePct}
                      onChange={e => setCfgLimitePct(e.target.value)}
                      className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-bold text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Base de Cálculo</label>
                    <select
                      value={cfgBaseCalculo}
                      onChange={e => setCfgBaseCalculo(e.target.value)}
                      className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm text-slate-600 font-semibold"
                    >
                      <option value="ventas">Ventas del Período</option>
                      <option value="compras">Compras del Período</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <input
                    type="checkbox"
                    id="cfgAlertaEmail"
                    checked={cfgAlertaEmail}
                    onChange={e => setCfgAlertaEmail(e.target.checked)}
                    className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300"
                  />
                  <label htmlFor="cfgAlertaEmail" className="text-xs text-slate-600 font-bold uppercase cursor-pointer">
                    Enviar alertas automáticas por correo
                  </label>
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

          {/* New Merma Registration form */}
          {showMermaForm && (
            <div className="glass-card p-6 sm:p-8 rounded-3xl border-t-4 border-rose-600 shadow-xl bg-white animate-in max-w-2xl mx-auto">
              <h4 className="font-black text-slate-800 text-lg mb-6">
                {editingMermaId ? 'Editar Registro de Merma' : 'Registrar Nueva Merma / Desperdicio'}
              </h4>
              <form onSubmit={handleSubmitMerma} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha</label>
                    <input
                      type="date"
                      value={mermaFecha}
                      onChange={e => setMermaFecha(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-semibold"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Causa / Tipo de Merma</label>
                    <select
                      value={mermaTipo}
                      onChange={e => setMermaTipo(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm text-slate-600 font-semibold"
                    >
                      {TIPOS_MERMA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                </div>

                {/* Tipo de Artículo */}
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1 font-semibold">Tipo de Artículo</label>
                  <div className="flex p-1 bg-slate-100 rounded-xl max-w-md">
                    {[
                      { value: 'ins', label: 'Insumo Base' },
                      { value: 'sub', label: 'Sub-Receta' },
                      { value: 'prod', label: 'Platillo / Menú' }
                    ].map(t => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => {
                          setMermaItemType(t.value)
                          setMermaInsumoSearch('')
                          setMermaInsumoId('')
                          setMermaUnidad('')
                          setMermaCostoUnit(0)
                        }}
                        className={`flex-1 text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          mermaItemType === t.value ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Article Selector */}
                <div className="relative">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                    {mermaItemType === 'ins' && 'Seleccionar Insumo del Catálogo'}
                    {mermaItemType === 'sub' && 'Seleccionar Sub-receta'}
                    {mermaItemType === 'prod' && 'Seleccionar Platillo / Menú'}
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                    <input
                      type="text"
                      placeholder={`Escriba para buscar un ${
                        mermaItemType === 'ins' ? 'insumo' :
                        mermaItemType === 'sub' ? 'sub-receta' : 'platillo'
                      }...`}
                      value={mermaInsumoSearch}
                      onChange={e => {
                        setMermaInsumoSearch(e.target.value)
                        setMermaInsumoId('')
                        setShowMermaInsumoDropdown(true)
                      }}
                      onFocus={() => setShowMermaInsumoDropdown(true)}
                      onBlur={() => setTimeout(() => setShowMermaInsumoDropdown(false), 200)}
                      className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-semibold"
                      required
                    />
                  </div>

                  {/* Dropdown search results */}
                  {showMermaInsumoDropdown && dropdownMermasFiltrados.length > 0 && (
                    <div className="absolute left-0 right-0 top-16 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-48 overflow-y-auto db-scroll">
                      {dropdownMermasFiltrados.map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onMouseDown={() => handleSelectMermaInsumo(item)}
                          className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 transition-colors font-bold text-slate-700 block border-b border-slate-50"
                        >
                          {item.nombre} <span className="text-[10px] text-slate-400 font-semibold uppercase ml-2">({item.unidad})</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Cantidad Desperdiciada</label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={mermaCantidad}
                        onChange={e => setMermaCantidad(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm font-bold text-center"
                        required
                      />
                      <span className="bg-slate-100 px-3.5 py-3 rounded-xl text-xs font-black uppercase text-slate-500 border border-slate-200 flex items-center justify-center">
                        {mermaUnidad || '—'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Costo Unitario Ref.</label>
                    <div className="bg-slate-100 border border-slate-200 px-4 py-3 rounded-xl text-sm font-bold text-slate-500">
                      ${formatCurrency(mermaCostoUnit)}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Costo de Pérdida Estimado</label>
                    <div className="bg-rose-50 border border-rose-100 px-4 py-3 rounded-xl text-sm font-black text-rose-600">
                      ${formatCurrency((parseFloat(mermaCantidad) || 0) * mermaCostoUnit)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Responsable / Reportado Por</label>
                    <input
                      type="text"
                      value={mermaResponsable}
                      onChange={e => setMermaResponsable(e.target.value)}
                      placeholder="Nombre del cocinero/empleado..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas / Detalles adicionales</label>
                    <input
                      type="text"
                      value={mermaNotas}
                      onChange={e => setMermaNotas(e.target.value)}
                      placeholder="Ej. Se quemó la salsa en estufa 2"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => { setShowMermaForm(false); setEditingMermaId(null) }}
                    className="w-1/3 bg-slate-100 text-slate-600 font-bold py-3.5 rounded-xl hover:bg-slate-200 transition-colors text-sm cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="w-2/3 bg-rose-600 text-white font-bold py-3.5 rounded-xl hover:bg-rose-700 transition-colors text-sm cursor-pointer shadow-lg shadow-rose-100"
                  >
                    {editingMermaId ? 'Actualizar Registro' : 'Registrar Merma'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Filter / Search for Mermas */}
          <div className="glass-card p-4 rounded-2xl bg-white shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
              <input
                type="text"
                placeholder="Buscar mermas por insumo/responsable..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-rose-200 text-sm"
              />
            </div>
            <div className="text-xs text-slate-400 font-bold">
              Mostrando {filteredMermas.length} registros de pérdidas
            </div>
          </div>

          {/* Mermas log list */}
          <div className="glass-card rounded-3xl overflow-hidden shadow-md">
            <div className="overflow-x-auto db-scroll">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4">Fecha</th>
                    <th className="px-6 py-4">Insumo</th>
                    <th className="px-6 py-4">Tipo</th>
                    <th className="px-6 py-4 text-right">Cantidad</th>
                    <th className="px-6 py-4 text-right">Costo Unitario</th>
                    <th className="px-6 py-4 text-right">Costo Total</th>
                    <th className="px-6 py-4">Responsable</th>
                    <th className="px-6 py-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredMermas.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-12 text-center text-slate-400 italic">
                        No hay mermas registradas en este periodo.
                      </td>
                    </tr>
                  ) : (
                    filteredMermas.map(m => (
                      <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-500">{formatDateES(m.fecha)}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">{m.insumoNombre}</span>
                            {m.tipoItem && m.tipoItem !== 'ins' && (
                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                                m.tipoItem === 'sub' ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-amber-100 text-amber-700 border border-amber-200'
                              }`}>
                                {m.tipoItem === 'sub' ? 'Sub-Receta' : 'Platillo'}
                              </span>
                            )}
                          </div>
                          {m.notas && <span className="text-xs text-slate-400 block italic">{m.notas}</span>}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-1 rounded text-[9px] font-bold uppercase ${getTipoBadgeClass(m.tipo)}`}>
                            {getTipoLabel(m.tipo)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-bold text-slate-700">
                          {m.cantidad} <span className="text-[10px] text-slate-400 font-bold uppercase">{m.unidad}</span>
                        </td>
                        <td className="px-6 py-4 text-right font-medium text-slate-500">${formatCurrency(m.costoUnitario || 0)}</td>
                        <td className="px-6 py-4 text-right font-black text-rose-600 bg-rose-50/20">${formatCurrency(m.costoTotal || 0)}</td>
                        <td className="px-6 py-4 font-medium text-slate-700">👤 {m.responsable || '—'}</td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleEditMerma(m)}
                              className="text-slate-500 hover:text-slate-700 transition-colors p-1.5 hover:bg-slate-100 rounded-lg cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => triggerDelete('merma', m.id)}
                              className="text-slate-400 hover:text-red-500 transition-colors p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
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

      {/* ── TAB 4: REGISTRO DE PRODUCCIONES ── */}
      {mainTab === 'producciones' && (
        <div className="animate-in">
          <ProduccionesSection />
        </div>
      )}

      {/* ── Global Delete Modal ── */}
      <DeleteModal
        open={deleteModal.open}
        text={`¿Está seguro de que desea eliminar este registro de ${deleteModal.type === 'inventario' ? 'auditoría' : 'merma'}? Esta acción no se puede deshacer.`}
        onCancel={() => setDeleteModal({ open: false, type: '', id: null })}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
