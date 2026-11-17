import React, { useEffect, useState, useMemo, useRef } from 'react'
import { useApp, getDisplayFolio } from '../../../context/AppContext'
import { formatCurrency, safeParseFloat } from '../../../utils/formatters'
import { printRequisicionDoc } from '../../../utils/printUtils'
import { canUserViewCosts } from '../../../utils/permissions'
import {
  ClipboardList, Trash2, Printer, Save, AlertCircle, ChefHat,
  Search, Folder, Layers, Calendar, ChevronDown, ChevronRight,
  CheckSquare, Square, FolderPlus, XCircle, Check, Plus, PlusCircle, X, Package, FileSpreadsheet, ArrowLeft
} from 'lucide-react'

export default function RequisicionesTab({ initialSelectedId = null }) {
  const {
    requisiciones, insumos, presentaciones, proveedores, areas,
    fetchRequisiciones, addRequisicion, updateRequisicion, deleteItem,
    showMessage, usuarioLogueado, perfilNegocio
  } = useApp()

  const isAdmin = canUserViewCosts(usuarioLogueado)

  const [selectedReqId, setSelectedReqId] = useState(initialSelectedId)
  const listPanelRef = useRef(null)
  const detailPanelRef = useRef(null)

  useEffect(() => {
    if (selectedReqId && typeof window !== 'undefined' && window.innerWidth < 1024) {
      setTimeout(() => {
        detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }, [selectedReqId])
  const [editingItems, setEditingItems] = useState([])
  const [editTitulo, setEditTitulo] = useState('')
  const [editGrupo, setEditGrupo] = useState('')
  const [editArea, setEditArea] = useState('Cocina')
  const [hasChanges, setHasChanges] = useState(false)
  const [sheetsModal, setSheetsModal] = useState({ open: false, title: '', tsv: '' })

  // Presentation search state for adding items to requisition
  const [addPresSearch, setAddPresSearch] = useState('')
  const [showAddPresDropdown, setShowAddPresDropdown] = useState(false)

  const allPresentacionesOptions = useMemo(() => {
    const list = []
    ;(presentaciones || []).forEach(pres => {
      list.push({
        id: pres.id,
        nombre: pres.nombre || 'Presentación sin nombre',
        unidad: pres.unidad || 'unidad',
        costo: pres.costo || 0,
        prov: pres.prov || 'Proveedor General',
        insumoId: pres.insumoId
      })
    })

    const coveredInsumoIds = new Set((presentaciones || []).map(p => String(p.insumoId || '').trim()))
    ;(insumos || []).forEach(ins => {
      if (!coveredInsumoIds.has(String(ins.id || '').trim())) {
        list.push({
          id: `ins_${ins.id}`,
          nombre: ins.nombre,
          unidad: ins.unidad || 'unidad',
          costo: ins.costoPromedio || ins.costoBase || ins.costo || 0,
          prov: ins.proveedorBase || 'General',
          insumoId: ins.id
        })
      }
    })

    return list
  }, [presentaciones, insumos])

  const filteredAddPresentaciones = useMemo(() => {
    if (!addPresSearch.trim()) return []
    const q = addPresSearch.toLowerCase().trim()
    return allPresentacionesOptions.filter(p =>
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.prov || '').toLowerCase().includes(q)
    )
  }, [allPresentacionesOptions, addPresSearch])

  const handleAddPresentationToReq = (pres) => {
    const newItem = {
      name: pres.nombre,
      unit: 'unidad',
      precio: pres.costo || 0,
      qty: 1,
      proveedor: pres.prov || 'Sin Proveedor'
    }

    setEditingItems(prev => [...prev, newItem])
    setHasChanges(true)
    showMessage(`Presentación "${pres.nombre}" agregada a la requisición.`)
  }

  // Sync initial selected ID if passed from parent
  useEffect(() => {
    if (initialSelectedId) {
      setSelectedReqId(initialSelectedId)
    }
  }, [initialSelectedId])



  // Grouping and Filtering state
  const [groupBy, setGroupBy] = useState('grupo') // 'ninguno' | 'grupo' | 'area' | 'fecha'
  const [searchTerm, setSearchTerm] = useState('')
  const [collapsedGroups, setCollapsedGroups] = useState({})

  // Manual selection state
  const [selectedCheckIds, setSelectedCheckIds] = useState([])
  const [bulkGrupoInput, setBulkGrupoInput] = useState('')

  useEffect(() => {
    fetchRequisiciones()
  }, [fetchRequisiciones])

  const reqList = useMemo(() => {
    return requisiciones
      .filter(r => r.origen === 'marketplace')
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
  }, [requisiciones])

  // Filtered by search term
  const filteredReqList = useMemo(() => {
    if (!searchTerm.trim()) return reqList
    const q = searchTerm.toLowerCase()
    return reqList.filter(r => {
      const matchId = (r.id || '').toLowerCase().includes(q)
      const matchTitulo = (r.titulo || '').toLowerCase().includes(q)
      const matchGrupo = (r.grupo || '').toLowerCase().includes(q)
      const matchArea = (r.area || '').toLowerCase().includes(q)
      const matchItems = (r.items || []).some(it =>
        (it.name || '').toLowerCase().includes(q) ||
        (it.proveedor || '').toLowerCase().includes(q)
      )
      const matchRecetas = (r.recetas || []).some(rec =>
        (rec.nombre || '').toLowerCase().includes(q)
      )
      return matchId || matchTitulo || matchGrupo || matchArea || matchItems || matchRecetas
    })
  }, [reqList, searchTerm])

  // Grouped structure
  const groupedRequisiciones = useMemo(() => {
    if (groupBy === 'ninguno') return null

    const groups = {}
    filteredReqList.forEach(req => {
      let key = 'Sin Categoría'
      if (groupBy === 'grupo') key = req.grupo?.trim() || 'General'
      else if (groupBy === 'area') key = req.area?.trim() || 'Sin Área'
      else if (groupBy === 'fecha') key = req.fecha || 'Sin Fecha'

      if (!groups[key]) {
        groups[key] = {
          name: key,
          items: [],
          total: 0
        }
      }
      groups[key].items.push(req)
      groups[key].total += (req.total || 0)
    })
    return groups
  }, [filteredReqList, groupBy])

  const selectedReq = reqList.find(r => r.id === selectedReqId)

  // Helper to sort items by supplier ASC, then area ASC, then name ASC
  const sortItemsByProveedor = (itemsList = []) => {
    return [...itemsList].map(it => {
      const { area, ...cleanIt } = it
      return cleanIt
    }).sort((a, b) => {
      const p1 = (a.proveedor || 'Sin Proveedor').trim().toLowerCase()
      const p2 = (b.proveedor || 'Sin Proveedor').trim().toLowerCase()
      if (p1 !== p2) return p1.localeCompare(p2)
      const n1 = (a.name || a.nombre || '').trim().toLowerCase()
      const n2 = (b.name || b.nombre || '').trim().toLowerCase()
      return n1.localeCompare(n2)
    })
  }

  // Initialize local editing state when selected requisition changes
  useEffect(() => {
    if (selectedReq) {
      setEditingItems(sortItemsByProveedor(selectedReq.items || []))
      setEditTitulo(selectedReq.titulo || selectedReq.nombre || '')
      setEditGrupo(selectedReq.grupo || 'General')
      setEditArea(selectedReq.area || 'Cocina')
      setHasChanges(false)
    } else {
      setEditingItems([])
      setEditTitulo('')
      setEditGrupo('')
      setEditArea('Cocina')
      setHasChanges(false)
    }
  }, [selectedReqId, selectedReq])

  // Sorted items with original indices preserved for editing/deleting
  const displayEditingItems = useMemo(() => {
    return editingItems
      .map((it, originalIndex) => ({ ...it, originalIndex }))
      .sort((a, b) => {
        const p1 = (a.proveedor || 'Sin Proveedor').trim().toLowerCase()
        const p2 = (b.proveedor || 'Sin Proveedor').trim().toLowerCase()
        if (p1 !== p2) return p1.localeCompare(p2)
        const n1 = (a.name || a.nombre || '').trim().toLowerCase()
        const n2 = (b.name || b.nombre || '').trim().toLowerCase()
        return n1.localeCompare(n2)
      })
  }, [editingItems])

  const toggleGroupCollapse = (groupName) => {
    setCollapsedGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }))
  }

  // Toggle single manual check
  const toggleCheckReq = (id) => {
    setSelectedCheckIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  // Toggle select all filtered requisitions
  const toggleSelectAllFiltered = () => {
    if (selectedCheckIds.length === filteredReqList.length) {
      setSelectedCheckIds([])
    } else {
      setSelectedCheckIds(filteredReqList.map(r => r.id))
    }
  }

  const handleBulkGroupAssign = async () => {
    const groupName = bulkGrupoInput.trim()
    if (!groupName) {
      showMessage('Ingresa un nombre para el nuevo grupo.', 'error')
      return
    }
    if (selectedCheckIds.length === 0) return

    for (const id of selectedCheckIds) {
      const target = reqList.find(r => r.id === id)
      if (target) {
        await updateRequisicion(id, { ...target, grupo: groupName })
      }
    }

    showMessage(`Se agruparon ${selectedCheckIds.length} requisición(es) bajo "${groupName}".`)
    setSelectedCheckIds([])
    setBulkGrupoInput('')
    setGroupBy('grupo') // Switch to Group view to see the result
  }

  const handleConsolidateRequisiciones = async () => {
    try {
      if (selectedCheckIds.length === 0) {
        showMessage('Selecciona al menos 1 requisición para unificar.', 'error')
        return
      }

      const selectedObjs = reqList.filter(r => selectedCheckIds.includes(r.id))
      if (selectedObjs.length < 1) {
        showMessage('No se encontraron las requisiciones seleccionadas.', 'error')
        return
      }

      const mergedMap = {}
      const mergedRecetasMap = {}

      const toSafeStr = (val, fallback = '') => {
        if (!val) return fallback
        if (typeof val === 'string') return val
        if (typeof val === 'object') {
          return String(val.name || val.nombre || val.label || val.title || fallback)
        }
        return String(val)
      }

      const toSafeArray = (val) => {
        if (!val) return []
        if (Array.isArray(val)) return val
        if (typeof val === 'object' && val !== null) return Object.values(val)
        if (typeof val === 'string') {
          try {
            const parsed = JSON.parse(val)
            return Array.isArray(parsed) ? parsed : (typeof parsed === 'object' && parsed !== null ? Object.values(parsed) : [])
          } catch (e) {
            return []
          }
        }
        return []
      }

      const areaSet = new Set()
      selectedObjs.forEach(req => {
        if (req && req.area) areaSet.add(req.area)
      })
      const areaList = Array.from(areaSet)
      const unifiedAreaText = areaList.length > 1
        ? `Múltiple (${areaList.join(', ')})`
        : (areaList[0] || 'Cocina')

      selectedObjs.forEach(req => {
        if (!req) return
        const reqDefaultArea = req.area || 'Cocina'

        // Process items safely
        toSafeArray(req.items).forEach(it => {
          if (!it) return
          const rawName = typeof it === 'string' ? it : (it.name || it.nombre || it.insumo)
          const rawUnit = typeof it === 'object' && it !== null ? (it.unit || it.unidad) : 'unids'
          const nameStr = toSafeStr(rawName, 'Insumo')
          const unitStr = toSafeStr(rawUnit, 'unids')
          const priceNum = typeof it === 'object' && it !== null ? (parseFloat(it.precio || it.costo || it.precioUnit) || 0) : 0
          const qtyNum = typeof it === 'object' && it !== null ? (parseFloat(it.qty || it.cantidad) || 0) : 1
          const provStr = typeof it === 'object' && it !== null ? toSafeStr(it.proveedor, 'Sin Proveedor') : 'Sin Proveedor'
          const itemArea = typeof it === 'object' && it !== null && it.area ? toSafeStr(it.area, reqDefaultArea) : reqDefaultArea

          const key = `${provStr.trim().toLowerCase()}__${itemArea.trim().toLowerCase()}__${nameStr.trim().toLowerCase()}__${unitStr.trim().toLowerCase()}`
          if (!mergedMap[key]) {
            mergedMap[key] = {
              name: nameStr,
              unit: unitStr,
              precio: priceNum,
              proveedor: provStr,
              area: itemArea,
              qty: 0
            }
          }
          mergedMap[key].qty += qtyNum
          if (!mergedMap[key].precio && priceNum) {
            mergedMap[key].precio = priceNum
          }
        })

        // Process recipes / dishes safely
        toSafeArray(req.recetas).forEach(rec => {
          if (!rec) return
          const recName = toSafeStr(rec.nombre || rec.name, 'Receta')
          const recType = toSafeStr(rec.type, 'prod')
          const recUnit = toSafeStr(rec.unit || rec.unidad, 'unids')
          const recQty = parseFloat(rec.qty || rec.cantidad) || 0

          const recKey = `${recName.trim().toLowerCase()}_${recType}`
          if (!mergedRecetasMap[recKey]) {
            mergedRecetasMap[recKey] = {
              nombre: recName,
              qty: 0,
              unit: recUnit,
              type: recType
            }
          }
          mergedRecetasMap[recKey].qty += recQty
        })
      })

      // Sort consolidated items by supplier ASC, then area ASC, then name ASC
      const consolidatedItems = Object.values(mergedMap).sort((a, b) => {
        const p1 = (a.proveedor || '').toLowerCase()
        const p2 = (b.proveedor || '').toLowerCase()
        if (p1 !== p2) return p1.localeCompare(p2)
        const ar1 = (a.area || '').toLowerCase()
        const ar2 = (b.area || '').toLowerCase()
        if (ar1 !== ar2) return ar1.localeCompare(ar2)
        return (a.name || '').localeCompare(b.name || '')
      })

      const consolidatedRecetas = Object.values(mergedRecetasMap)

      if (consolidatedItems.length === 0 && consolidatedRecetas.length === 0) {
        showMessage('Las requisiciones seleccionadas no contienen insumos.', 'error')
        return
      }

      const totalCalc = consolidatedItems.reduce((sum, it) => sum + (it.precio || 0) * (it.qty || 0), 0)

      const consolidatedTitle = bulkGrupoInput.trim() 
        ? bulkGrupoInput.trim()
        : `Lista Unificada (${selectedObjs.length} requisiciones)`

      const newReqData = {
        titulo: consolidatedTitle,
        grupo: 'General',
        chef: selectedObjs[0]?.chef || 'Sistema',
        area: unifiedAreaText,
        prov: 'Múltiple',
        status: 'Pendiente',
        origen: 'marketplace',
        fecha: new Date().toISOString().split('T')[0],
        total: totalCalc,
        items: consolidatedItems,
        recetas: consolidatedRecetas
      }

      // Delete selected individual requisitions to leave only the consolidated 1 list
      for (const id of selectedCheckIds) {
        deleteItem('requisicion', id, true)
      }

      const createdReq = await addRequisicion(newReqData)

      setSelectedCheckIds([])
      setBulkGrupoInput('')
      if (createdReq && createdReq.id) {
        setSelectedReqId(createdReq.id)
      }
      showMessage(`Se unificaron las ${selectedObjs.length} requisiciones en 1 sola lista de ${consolidatedItems.length} insumo(s).`)
    } catch (err) {
      console.error('Error al unificar requisiciones:', err)
      showMessage(`Error al unificar: ${err?.message || String(err)}`, 'error')
    }
  }

  const handleBulkDelete = () => {
    if (selectedCheckIds.length === 0) return
    if (window.confirm(`¿Estás seguro de eliminar las ${selectedCheckIds.length} requisiciones seleccionadas?`)) {
      selectedCheckIds.forEach(id => {
        deleteItem('requisicion', id, true)
      })
      if (selectedCheckIds.includes(selectedReqId)) {
        setSelectedReqId(null)
      }
      setSelectedCheckIds([])
      showMessage('Requisiciones seleccionadas eliminadas.')
    }
  }

  const handleAutoRequisicionFromStock = async () => {
    const lowStockInsumos = (insumos || []).filter(ins => {
      const stock = parseFloat(ins.stockActual || ins.stock || 0)
      const min = parseFloat(ins.stockMinimo || 0)
      return min > 0 && stock <= min
    })

    if (lowStockInsumos.length === 0) {
      showMessage('ℹ️ Todos los insumos tienen un nivel de stock saludable.', 'info')
      return
    }

    const items = lowStockInsumos.map(ins => {
      const stock = parseFloat(ins.stockActual || ins.stock || 0)
      const min = parseFloat(ins.stockMinimo || 0)
      const max = parseFloat(ins.stockMaximo || 0)
      const cantSugerida = max > stock ? (max - stock) : (min * 2 - stock)
      const qtyFinal = Math.max(1, Math.ceil(cantSugerida))
      const unitCost = ins.costoPromedio || ins.costo || 0

      const pres = (presentaciones || []).find(p => p.insumoId === ins.id)

      return {
        insumoId: ins.id,
        insumoNombre: ins.nombre,
        presentacionNombre: pres ? (pres.nombre || pres.nombrePresentacion) : ins.nombre,
        cantidad: qtyFinal,
        unidad: ins.unidad || 'u',
        costoUnitario: unitCost,
        costoTotal: Math.round((qtyFinal * unitCost) * 100) / 100,
        proveedorHabitual: pres?.prov || 'Proveedor General'
      }
    })

    const newReqData = {
      fecha: new Date().toISOString().split('T')[0],
      solicitante: usuarioLogueado?.nombre || 'Gerente de Compras',
      area: 'Cocina',
      titulo: `Requisición Automática por Stock Bajo (${items.length} insumos)`,
      grupo: 'Auto-Generada',
      estado: 'Pendiente',
      items,
      costoEstimadoTotal: items.reduce((s, i) => s + (i.costoTotal || 0), 0),
      notas: 'Generada automáticamente por el motor de Alertas de Stock Bajo.'
    }

    const created = await addRequisicion(newReqData)
    if (created && created.id) {
      setSelectedReqId(created.id)
    }
    showMessage(`⚡ ¡Requisición #${created.id} creada automáticamente con ${items.length} insumos de stock bajo!`)
  }



  const handlePrint = () => {
    if (!selectedReq) return
    printRequisicionDoc(selectedReq, editingItems, totalCalculado, perfilNegocio, usuarioLogueado, requisiciones)
  }

  const handleExportExcel = () => {
    if (!selectedReq) return

    const folioDisplay = getDisplayFolio(selectedReq.id, requisiciones)
    const sortedItems = sortItemsByProveedor(editingItems || [])

    let csvContent = '\uFEFF' // UTF-8 BOM for Microsoft Excel

    // Header metadata
    csvContent += `"REQUISICIÓN DE COMPRA - COSTMASTER PRO"\n`
    csvContent += `"Folio:","${folioDisplay}"\n`
    csvContent += `"Título:","${(editTitulo || selectedReq.titulo || '').replace(/"/g, '""')}"\n`
    csvContent += `"Fecha:","${selectedReq.fecha || ''}"\n`
    csvContent += `"Área:","${(editArea || selectedReq.area || '').replace(/"/g, '""')}"\n`
    csvContent += `"Grupo:","${(editGrupo || selectedReq.grupo || '').replace(/"/g, '""')}"\n`
    csvContent += `"Solicitante:","${(selectedReq.solicitante || '').replace(/"/g, '""')}"\n`
    csvContent += `"Estado:","${(selectedReq.estado || '').replace(/"/g, '""')}"\n\n`

    // Table header
    csvContent += `"Proveedor","Insumo / Artículo","Cantidad","Unidad","Precio Unitario","Total Importe"\n`

    // Rows
    sortedItems.forEach(it => {
      const prov = (it.proveedor || 'Sin Proveedor').replace(/"/g, '""')
      const name = (it.name || '').replace(/"/g, '""')
      const qty = it.qty || 0
      const unit = (it.unit || '').replace(/"/g, '""')
      const price = it.precio || 0
      const total = price * qty

      csvContent += `"${prov}","${name}",${qty},"${unit}",${price.toFixed(2)},${total.toFixed(2)}\n`
    })

    // Totals
    csvContent += `\n`
    csvContent += `,,,, "TOTAL ESTIMADO:",${totalCalculado.toFixed(2)}\n`

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `Requisicion_${folioDisplay}_${selectedReq.fecha || 'export'}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    showMessage(`📊 Excel de Requisición ${folioDisplay} descargado correctamente.`, 'success')
  }

  const handleOpenGoogleSheets = () => {
    if (!selectedReq) return

    const folioDisplay = getDisplayFolio(selectedReq.id, requisiciones)
    const sortedItems = sortItemsByProveedor(editingItems || [])

    let tsvContent = ""

    // Header metadata
    tsvContent += `REQUISICIÓN DE COMPRA - COSTMASTER PRO\n`
    tsvContent += `Folio:\t${folioDisplay}\n`
    tsvContent += `Título:\t${editTitulo || selectedReq.titulo || ''}\n`
    tsvContent += `Fecha:\t${selectedReq.fecha || ''}\n`
    tsvContent += `Área:\t${editArea || selectedReq.area || ''}\n`
    tsvContent += `Grupo:\t${editGrupo || selectedReq.grupo || ''}\n`
    tsvContent += `Solicitante:\t${selectedReq.solicitante || ''}\n`
    tsvContent += `Estado:\t${selectedReq.estado || ''}\n\n`

    // Table header
    tsvContent += `Proveedor\tInsumo / Artículo\tCantidad\tUnidad\tPrecio Unitario\tTotal Importe\n`

    // Rows
    sortedItems.forEach(it => {
      const prov = it.proveedor || 'Sin Proveedor'
      const name = it.name || ''
      const qty = it.qty || 0
      const unit = it.unit || ''
      const price = it.precio || 0
      const total = price * qty

      tsvContent += `${prov}\t${name}\t${qty}\t${unit}\t${price.toFixed(2)}\t${total.toFixed(2)}\n`
    })

    // Totals
    tsvContent += `\n`
    tsvContent += `\t\t\t\tTOTAL ESTIMADO:\t${totalCalculado.toFixed(2)}\n`

    // Auto download CSV as well for file import option
    handleExportExcel()

    // Try to copy to clipboard & open sheets.new
    navigator.clipboard.writeText(tsvContent).catch(() => {})
    window.open('https://sheets.new', '_blank')

    // Open modal with copy button & guide
    setSheetsModal({
      open: true,
      title: `Requisición ${folioDisplay}`,
      tsv: tsvContent
    })
  }

  const handleBulkPrint = () => {
    if (selectedCheckIds.length === 0) return

    const selectedObjs = reqList.filter(r => selectedCheckIds.includes(r.id))
    const printContainer = document.getElementById('print-container')
    if (!printContainer) return

    const totalBulk = selectedObjs.reduce((s, r) => s + (r.total || 0), 0)

    let reqsHtml = selectedObjs.map(req => {
      const sortedItems = sortItemsByProveedor(req.items || [])
      const itemsHtml = sortedItems.map(it => `
        <tr>
          <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-size: 11px;">${it.proveedor || 'Sin Proveedor'}</td>
          <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-size: 11px; font-weight: bold;">${it.name}</td>
          <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-size: 11px; text-align: center;">${it.qty}</td>
          <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-size: 11px;">${it.unit}</td>
          <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-size: 11px; text-align: right;">$${formatCurrency(it.precio || 0)}</td>
          <td style="padding: 6px 8px; border: 1px solid #e2e8f0; font-size: 11px; text-align: right; font-weight: bold;">$${formatCurrency((it.precio || 0) * (it.qty || 0))}</td>
        </tr>
      `).join('')

      return `
        <div style="margin-bottom: 25px; page-break-inside: avoid; border: 1px solid #e2e8f0; padding: 15px; border-radius: 10px; background-color: #ffffff;">
          <div style="display: flex; justify-content: space-between; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 8px; margin-bottom: 10px;">
            <div>
              <h3 style="font-size: 14px; font-weight: bold; margin: 0; color: #1e293b;">${req.titulo || req.nombre || 'Requisición de Compra'}</h3>
              <p style="font-size: 10px; color: #64748b; margin: 2px 0 0 0;">Folio: ${req.id} | Grupo: ${req.grupo || 'General'} | Área: ${req.area || 'Cocina'} | Fecha: ${req.fecha}</p>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 12px; font-weight: 900; color: #1e293b;">$${formatCurrency(req.total || 0)}</span>
            </div>
          </div>
          <table style="width: 100%; border-collapse: collapse; margin-top: 8px;">
            <thead>
              <tr style="background-color: #f8fafc; font-size: 10px; text-transform: uppercase; color: #64748b;">
                <th style="padding: 6px 8px; text-align: left;">Proveedor</th>
                <th style="padding: 6px 8px; text-align: left;">Artículo</th>
                <th style="padding: 6px 8px; text-align: center;">Cant</th>
                <th style="padding: 6px 8px; text-align: left;">Unidad</th>
                <th style="padding: 6px 8px; text-align: right;">P. Unit</th>
                <th style="padding: 6px 8px; text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>
        </div>
      `
    }).join('')

    printContainer.innerHTML = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1e293b; padding-bottom: 15px; margin-bottom: 20px;">
          <div>
            <h1 style="font-size: 22px; font-weight: 900; color: #1e293b; margin: 0;">Reporte Consolidado de Requisiciones Seleccionadas</h1>
            <p style="font-size: 12px; color: #64748b; margin: 4px 0 0 0;">Total de Requisiciones: <strong>${selectedObjs.length}</strong></p>
          </div>
          <div style="text-align: right;">
            <p style="font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin: 0;">Importe Total Consolidado</p>
            <p style="font-size: 18px; font-weight: 900; color: #2563eb; margin: 2px 0 0 0;">$${formatCurrency(totalBulk)}</p>
          </div>
        </div>
        ${reqsHtml}
      </div>`

    printContainer.style.display = 'block'
    setTimeout(() => {
      window.print()
      printContainer.innerHTML = ''
    }, 300)
  }

  const handleBulkExcel = () => {
    if (selectedCheckIds.length === 0) return

    const selectedObjs = reqList.filter(r => selectedCheckIds.includes(r.id))
    let csvContent = '\uFEFF' // UTF-8 BOM

    csvContent += `"REPORTE CONSOLIDADO DE REQUISICIONES - COSTMASTER PRO"\n\n`
    csvContent += `"Folio","Fecha","Título","Área","Grupo","Solicitante","Estado","Proveedor","Insumo / Artículo","Cantidad","Unidad","Precio Unitario","Total Importe"\n`

    selectedObjs.forEach(req => {
      const folioDisplay = getDisplayFolio(req.id, requisiciones)
      const sortedItems = sortItemsByProveedor(req.items || [])

      sortedItems.forEach(it => {
        const prov = (it.proveedor || 'Sin Proveedor').replace(/"/g, '""')
        const name = (it.name || '').replace(/"/g, '""')
        const qty = it.qty || 0
        const unit = (it.unit || '').replace(/"/g, '""')
        const price = it.precio || 0
        const total = price * qty

        csvContent += `"${folioDisplay}","${req.fecha || ''}","${(req.titulo || req.nombre || '').replace(/"/g, '""')}","${(req.area || '').replace(/"/g, '""')}","${(req.grupo || '').replace(/"/g, '""')}","${(req.solicitante || '').replace(/"/g, '""')}","${(req.estado || '').replace(/"/g, '""')}","${prov}","${name}",${qty},"${unit}",${price.toFixed(2)},${total.toFixed(2)}\n`
      })
    })

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `Requisiciones_Consolidado_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    showMessage(`📊 Excel consolidado de ${selectedCheckIds.length} requisición(es) descargado.`, 'success')
  }

  const handleBulkGoogleSheets = () => {
    if (selectedCheckIds.length === 0) return

    const selectedObjs = reqList.filter(r => selectedCheckIds.includes(r.id))
    let tsvContent = "REPORTE CONSOLIDADO DE REQUISICIONES - COSTMASTER PRO\n\n"
    tsvContent += "Folio\tFecha\tTítulo\tÁrea\tGrupo\tSolicitante\tEstado\tProveedor\tInsumo / Artículo\tCantidad\tUnidad\tPrecio Unitario\tTotal Importe\n"

    selectedObjs.forEach(req => {
      const folioDisplay = getDisplayFolio(req.id, requisiciones)
      const sortedItems = sortItemsByProveedor(req.items || [])

      sortedItems.forEach(it => {
        const prov = it.proveedor || 'Sin Proveedor'
        const name = it.name || ''
        const qty = it.qty || 0
        const unit = it.unit || ''
        const price = it.precio || 0
        const total = price * qty

        tsvContent += `${folioDisplay}\t${req.fecha || ''}\t${req.titulo || req.nombre || ''}\t${req.area || ''}\t${req.grupo || ''}\t${req.solicitante || ''}\t${req.estado || ''}\t${prov}\t${name}\t${qty}\t${unit}\t${price.toFixed(2)}\t${total.toFixed(2)}\n`
      })
    })

    // Auto download CSV as well for file import option
    handleBulkExcel()

    // Try to copy to clipboard & open sheets.new
    navigator.clipboard.writeText(tsvContent).catch(() => {})
    window.open('https://sheets.new', '_blank')

    // Open modal with copy button & guide
    setSheetsModal({
      open: true,
      title: `Consolidado de ${selectedCheckIds.length} requisiciones`,
      tsv: tsvContent
    })
  }

  const handleQtyChange = (index, value) => {
    setEditingItems(prev => {
      const next = [...prev]
      next[index] = { ...next[index], qty: value }
      return next
    })
    setHasChanges(true)
  }

  const handleRemoveItem = (index) => {
    setEditingItems(prev => prev.filter((_, i) => i !== index))
    setHasChanges(true)
  }

  const handleSaveChanges = async () => {
    if (!selectedReq) return
    const cleanedItems = editingItems.map(it => ({
      ...it,
      qty: safeParseFloat(it.qty)
    }))
    const sortedItemsToSave = sortItemsByProveedor(cleanedItems)
    const updatedTotal = sortedItemsToSave.reduce((sum, it) => sum + (safeParseFloat(it.precio)) * (safeParseFloat(it.qty)), 0)
    const updated = {
      ...selectedReq,
      titulo: editTitulo.trim() || selectedReq.titulo || 'Requisición de Compra',
      grupo: editGrupo.trim() || 'General',
      area: editArea,
      items: sortedItemsToSave,
      total: updatedTotal
    }
    await updateRequisicion(selectedReq.id, updated)
    setEditingItems(sortedItemsToSave)
    setHasChanges(false)
    showMessage('Requisición actualizada con éxito.')
  }

  const handleDeleteReq = (id) => {
    if (window.confirm('¿Estás seguro de eliminar esta requisición?')) {
      deleteItem('requisicion', id)
      if (selectedReqId === id) {
        setSelectedReqId(null)
      }
      showMessage('Requisición eliminada.')
    }
  }

  const totalCalculado = editingItems.reduce((sum, it) => sum + (it.precio || 0) * (it.qty || 0), 0)

  // Total sum of checked items
  const selectedCheckedTotal = useMemo(() => {
    return reqList
      .filter(r => selectedCheckIds.includes(r.id))
      .reduce((sum, r) => sum + (r.total || 0), 0)
  }, [reqList, selectedCheckIds])

  // Reusable Requisition Item Card component
  const renderReqCard = (req) => {
    const active = req.id === selectedReqId
    const isChecked = selectedCheckIds.includes(req.id)
    const itemQuantity = (req.items || []).length
    const titleDisplay = req.titulo || req.nombre || 'Requisición de Compra'

    return (
      <div
        key={req.id}
        onClick={() => setSelectedReqId(req.id)}
        className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between relative group ${
          active 
            ? 'bg-blue-50/60 border-blue-500 shadow-md ring-1 ring-blue-400' 
            : isChecked
            ? 'bg-indigo-50/40 border-indigo-300 ring-1 ring-indigo-300'
            : 'bg-white border-slate-100 hover:border-slate-300'
        }`}
      >
        <div className="flex justify-between items-start w-full gap-2">
          {/* Checkbox for manual multi-selection */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              toggleCheckReq(req.id)
            }}
            className="p-1 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer shrink-0 mt-0.5"
            title={isChecked ? "Deseleccionar" : "Seleccionar para agrupar"}
          >
            {isChecked ? (
              <CheckSquare className="w-4 h-4 text-blue-600 fill-blue-50" />
            ) : (
              <Square className="w-4 h-4 text-slate-300 hover:text-slate-500" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <h5 className="font-extrabold text-slate-800 text-sm leading-snug truncate" title={titleDisplay}>
              {titleDisplay}
            </h5>
            <div className="flex flex-wrap gap-1.5 items-center mt-1.5">
              <span className="text-[10px] text-slate-400 font-bold">{getDisplayFolio(req.id, requisiciones)}</span>
              <span className="text-slate-300">•</span>
              <span className="text-[10px] text-slate-400 font-bold uppercase">{req.fecha}</span>
            </div>
            <div className="flex gap-1.5 items-center mt-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-blue-50 text-blue-600 tracking-wider">
                {req.grupo || 'General'}
              </span>
              <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-indigo-50 text-indigo-600 tracking-wider">
                {req.area || 'Cocina'}
              </span>
            </div>
          </div>

          <span className="text-[9px] font-bold uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md shrink-0">
            {itemQuantity} {itemQuantity === 1 ? 'artículo' : 'artículos'}
          </span>
        </div>

        {usuarioLogueado?.rango === 'administrador' && (
          <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-slate-100/70 w-full">
            <span className="text-[10px] uppercase font-bold text-slate-400">Total</span>
            <span className="font-black text-slate-800 text-sm">${formatCurrency(req.total || 0)}</span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* ── LIST PANEL (LEFT) ── */}
      <div ref={listPanelRef} className="lg:col-span-1 space-y-4 scroll-mt-16">
        <button
          type="button"
          onClick={handleAutoRequisicionFromStock}
          className="w-full bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-extrabold py-3 px-4 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-wider cursor-pointer border border-amber-500/30"
        >
          <Package className="w-4 h-4 text-amber-200" /> Auto-Generar desde Stock Bajo
        </button>

        <div>
          <div className="flex justify-between items-center px-1 mb-2 gap-2 flex-wrap">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Historial</h3>
            {filteredReqList.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="text-[10px] font-bold text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
              >
                {selectedCheckIds.length === filteredReqList.length ? 'Deseleccionar' : 'Marcar todas'}
              </button>
            )}
          </div>
          
          {/* Search bar & Group Selector */}
          <div className="space-y-2 mb-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por título, grupo, folio..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full text-xs bg-white border border-slate-200 pl-9 pr-3 py-2 rounded-xl outline-none focus:border-blue-400"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold text-slate-600">
              <span className="text-[9px] uppercase tracking-wider text-slate-400 px-2">Agrupar:</span>
              <button
                type="button"
                onClick={() => setGroupBy('grupo')}
                className={`flex-1 py-1 px-1.5 text-center rounded-lg transition-all cursor-pointer ${
                  groupBy === 'grupo' ? 'bg-white shadow text-blue-700 font-extrabold' : 'hover:text-slate-900'
                }`}
              >
                Grupo
              </button>
              <button
                type="button"
                onClick={() => setGroupBy('area')}
                className={`flex-1 py-1 px-1.5 text-center rounded-lg transition-all cursor-pointer ${
                  groupBy === 'area' ? 'bg-white shadow text-blue-700 font-extrabold' : 'hover:text-slate-900'
                }`}
              >
                Área
              </button>
              <button
                type="button"
                onClick={() => setGroupBy('fecha')}
                className={`flex-1 py-1 px-1.5 text-center rounded-lg transition-all cursor-pointer ${
                  groupBy === 'fecha' ? 'bg-white shadow text-blue-700 font-extrabold' : 'hover:text-slate-900'
                }`}
              >
                Fecha
              </button>
              <button
                type="button"
                onClick={() => setGroupBy('ninguno')}
                className={`flex-1 py-1 px-1.5 text-center rounded-lg transition-all cursor-pointer ${
                  groupBy === 'ninguno' ? 'bg-white shadow text-blue-700 font-extrabold' : 'hover:text-slate-900'
                }`}
              >
                Todas
              </button>
            </div>
          </div>
        </div>

        {/* Floating / Top Banner for Manual Multi-Selection */}
        {selectedCheckIds.length > 0 && (
          <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-xl border border-slate-800 space-y-3 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-blue-400" />
                <span className="text-xs font-black">{selectedCheckIds.length} seleccionadas</span>
              </div>
              {isAdmin && <span className="text-xs font-black text-emerald-400">${formatCurrency(selectedCheckedTotal)}</span>}
            </div>

            <div className="space-y-2">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Unificar Seleccionadas en 1 Sola Lista:</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Título para la lista unificada (opcional)..."
                  value={bulkGrupoInput}
                  onChange={e => setBulkGrupoInput(e.target.value)}
                  className="flex-1 text-xs font-semibold px-3 py-2 bg-slate-800 text-white border border-slate-700 rounded-xl outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={handleConsolidateRequisiciones}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shrink-0 uppercase tracking-wider shadow-md shadow-emerald-900/50"
                  title="Combinar las requisiciones seleccionadas en 1 sola lista unificada de insumos"
                >
                  <Layers className="w-4 h-4 text-emerald-200" /> Unificar en 1 Lista
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
              <div className="flex gap-2 flex-wrap items-center">
                <button
                  type="button"
                  onClick={handleBulkGroupAssign}
                  className="text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700"
                  title="Solo cambiar el grupo/categoría"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-blue-400" /> Asignar Grupo
                </button>
                <button
                  type="button"
                  onClick={handleBulkPrint}
                  className="text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700"
                  title="Imprimir reporte de seleccionadas"
                >
                  <Printer className="w-3.5 h-3.5 text-blue-400" /> Imprimir
                </button>
                <button
                  type="button"
                  onClick={handleBulkGoogleSheets}
                  className="text-[11px] font-bold text-emerald-400 hover:text-emerald-200 flex items-center gap-1 cursor-pointer bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700"
                  title="Abrir seleccionadas en Google Sheets"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" /> Google Sheets
                </button>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="text-[11px] font-bold text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700"
                  title="Eliminar seleccionadas"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Eliminar
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCheckIds([])}
                className="text-[10px] text-slate-400 hover:text-white underline cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          </div>
        )}
        
        {filteredReqList.length === 0 ? (
          <div className="text-center py-10 bg-white border border-dashed border-slate-200 rounded-3xl text-slate-400 text-xs">
            <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-40" />
            No hay requisiciones generadas{searchTerm ? ' para la búsqueda' : ''}.
          </div>
        ) : groupBy === 'ninguno' ? (
          /* Continuous Flat List with manual checkboxes */
          <div className="space-y-3 max-h-[600px] overflow-y-auto db-scroll pr-1">
            {selectedCheckIds.length === 0 && (
              <p className="text-[11px] text-slate-400 italic px-1 mb-1">
                Tip: Haz clic en la casilla de cada tarjeta para seleccionar únicamente las requisiciones que desees agrupar o procesar juntas.
              </p>
            )}
            {filteredReqList.map(req => renderReqCard(req))}
          </div>
        ) : (
          /* Grouped Accordions */
          <div className="space-y-4 max-h-[600px] overflow-y-auto db-scroll pr-1">
            {Object.keys(groupedRequisiciones).map(groupName => {
              const grp = groupedRequisiciones[groupName]
              const isCollapsed = collapsedGroups[groupName]

              return (
                <div key={groupName} className="bg-slate-50/70 rounded-2xl border border-slate-200/80 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleGroupCollapse(groupName)}
                    className="w-full flex items-center justify-between p-3 bg-white hover:bg-slate-50 border-b border-slate-100 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                      <Folder className="w-4 h-4 text-blue-500" />
                      <span className="font-black text-slate-800 text-xs uppercase tracking-wider">{groupName}</span>
                      <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {grp.items.length}
                      </span>
                    </div>
                    {isAdmin && <span className="font-extrabold text-xs text-slate-700">${formatCurrency(grp.total)}</span>}
                  </button>

                  {!isCollapsed && (
                    <div className="p-2 space-y-2">
                      {grp.items.map(req => renderReqCard(req))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── DETAIL PANEL (RIGHT) ── */}
      <div ref={detailPanelRef} className="lg:col-span-2 scroll-mt-16">
        {!selectedReq ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-8 sm:p-12 text-center text-slate-400 shadow-sm flex flex-col items-center justify-center min-h-[260px] sm:min-h-[300px]">
            <ClipboardList className="w-12 h-12 text-slate-300 mb-3" />
            <h4 className="font-bold text-slate-700 text-sm">Detalle de Requisición</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">Selecciona una requisición de la lista para revisar, editar o imprimir.</p>
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-4 sm:p-6 shadow-lg border border-slate-100 space-y-5 sm:space-y-6">
            <button
              type="button"
              onClick={() => listPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Volver a la lista
            </button>
            {/* Header Controls & Editable Title/Group */}
            <div className="border-b border-slate-100 pb-4 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-3 sm:gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-blue-600 shrink-0" />
                    <input
                      type="text"
                      value={editTitulo}
                      onChange={e => {
                        setEditTitulo(e.target.value)
                        setHasChanges(true)
                      }}
                      placeholder="Título de la requisición..."
                      className="font-black text-slate-800 text-lg w-full bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-500 outline-none pb-0.5 transition-colors"
                      title="Haz clic para editar el título"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>Folio: <strong className="text-slate-600">{getDisplayFolio(selectedReq.id, requisiciones)}</strong></span>
                    <span>•</span>
                    <span>Fecha: <strong className="text-slate-600">{selectedReq.fecha}</strong></span>
                  </div>
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                    title="Imprimir Requisición"
                  >
                    <Printer className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenGoogleSheets}
                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-xl text-emerald-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Abrir en Google Sheets (Copiar y Pegar en 1 Clic)"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span>Google Sheets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteReq(selectedReq.id)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                    title="Eliminar Requisición"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Group & Area Metadata Edit row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-0.5">Grupo / Agrupador</label>
                  <input
                    type="text"
                    value={editGrupo}
                    onChange={e => {
                      setEditGrupo(e.target.value)
                      setHasChanges(true)
                    }}
                    placeholder="Ej: Barra, Eventos..."
                    className="w-full text-xs font-bold px-3 py-1.5 border border-slate-200 focus:border-blue-400 rounded-xl outline-none bg-white text-slate-700"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-0.5">Área Destino</label>
                  <select
                    value={editArea}
                    onChange={e => {
                      setEditArea(e.target.value)
                      setHasChanges(true)
                    }}
                    className="w-full text-xs font-bold px-3 py-1.5 border border-slate-200 focus:border-blue-400 rounded-xl outline-none bg-white text-slate-700"
                  >
                    {areas.map(a => (
                      <option key={a.id} value={a.nombre}>{a.nombre}</option>
                    ))}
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
              </div>
            </div>

            {/* Print Friendly Style */}
            <style>{`
              @media print {
                .print-only { display: inline-block !important; }
                .print-hide { display: none !important; }
                table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #f2f2f2; }
              }
            `}</style>

            {/* Platos y Sub-recetas seleccionados */}
            {selectedReq.recetas && selectedReq.recetas.length > 0 && (
              <div className="bg-slate-50/70 border border-slate-100 rounded-2xl p-4 space-y-3">
                <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  <ChefHat className="w-3.5 h-3.5 text-amber-500" /> Platillos y Sub-Recetas Base
                </h5>
                <div className="flex flex-wrap gap-2">
                  {selectedReq.recetas.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-150 shadow-sm text-xs">
                      <span className={`w-2 h-2 rounded-full ${r.type === 'prod' ? 'bg-amber-400' : 'bg-blue-400'}`} />
                      <span className="font-semibold text-slate-700">{r.nombre}</span>
                      <span className="font-black text-slate-550 bg-slate-100/80 px-1.5 py-0.5 rounded text-[10px]">
                        {r.qty} {r.unit || (r.type === 'prod' ? 'unids' : 'gr')}
                      </span>
                      <span className="text-[9px] font-extrabold uppercase text-slate-400">
                        {r.type === 'prod' ? 'Platillo' : 'Sub-Receta'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}



            {/* Buscador de Presentaciones para Agregar Directamente */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 relative">
              <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                🔍 Buscar y Agregar Presentación a esta Requisición:
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Escribe para filtrar presentaciones o insumos directamente (ej: cilantro, harina, costco)..."
                  value={addPresSearch}
                  onChange={e => {
                    setAddPresSearch(e.target.value)
                    setShowAddPresDropdown(true)
                  }}
                  onFocus={() => setShowAddPresDropdown(true)}
                  className="w-full text-xs font-semibold bg-white border border-slate-200 pl-10 pr-4 py-2.5 rounded-xl outline-none focus:border-blue-500 shadow-2xs"
                />
                {addPresSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddPresSearch('')
                      setShowAddPresDropdown(false)
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>

              {showAddPresDropdown && addPresSearch.trim() && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-2xl shadow-xl z-30 max-h-64 overflow-y-auto p-2 space-y-1">
                  {filteredAddPresentaciones.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-400 italic">
                      No se encontraron presentaciones para "<strong>{addPresSearch}</strong>".
                    </div>
                  ) : (
                    filteredAddPresentaciones.map(pres => (
                      <button
                        key={pres.id}
                        type="button"
                        onClick={() => {
                          handleAddPresentationToReq(pres)
                          setAddPresSearch('')
                          setShowAddPresDropdown(false)
                        }}
                        className="w-full text-left p-3 rounded-xl hover:bg-slate-50 transition-colors flex justify-between items-center cursor-pointer border border-transparent hover:border-slate-100"
                      >
                        <div className="space-y-0.5">
                          <p className="font-bold text-xs text-slate-800">{pres.nombre}</p>
                          <p className="text-[10px] text-slate-400">
                            Proveedor: <strong className="text-slate-600">{pres.prov || 'General'}</strong> &nbsp;•&nbsp; Unidad: <strong className="text-slate-600">{pres.unidad}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {isAdmin && (
                            <span className="font-black text-xs text-emerald-600">
                              ${formatCurrency(pres.costo || 0)} / {pres.unidad}
                            </span>
                          )}
                          <span className="bg-blue-600 text-white font-extrabold text-[10px] px-2.5 py-1 rounded-lg">
                            + Agregar
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Requisition Table Area */}
            <div id="requisicion-print-wrapper" className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                    <th className="px-4 py-3">Proveedor</th>
                    <th className="px-4 py-3">Artículo</th>
                    <th className="px-4 py-3 text-center">Cantidad</th>
                    <th className="px-4 py-3">Unidad</th>
                    {isAdmin && <th className="px-4 py-3 text-right">Precio Unit.</th>}
                    {isAdmin && <th className="px-4 py-3 text-right">Total</th>}
                    <th className="px-4 py-3 text-center print-hide"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {displayEditingItems.map((it, idx) => {
                    const lineTotal = (it.precio || 0) * (it.qty || 0)
                    const prevItem = idx > 0 ? displayEditingItems[idx - 1] : null
                    const isNewProv = !prevItem || (prevItem.proveedor || 'Sin Proveedor').trim().toLowerCase() !== (it.proveedor || 'Sin Proveedor').trim().toLowerCase()

                    return (
                      <React.Fragment key={it.originalIndex}>
                        {isNewProv && (
                          <tr className="bg-slate-100/90 font-black text-slate-800 text-[11px] border-t-2 border-slate-300">
                            <td colSpan={isAdmin ? 7 : 5} className="px-4 py-2 uppercase tracking-wider text-slate-800 bg-slate-100/90">
                              🛒 Proveedor: <span className="text-blue-700 font-extrabold">{it.proveedor || 'Sin Proveedor'}</span>
                            </td>
                          </tr>
                        )}
                        <tr className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-4 py-2.5 font-semibold text-slate-400 text-[11px] pl-6">{it.proveedor || 'Sin Proveedor'}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-800">
                            {it.name}
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            <span className="print-only hidden">{it.qty}</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={it.qty}
                              onChange={e => handleQtyChange(it.originalIndex, e.target.value)}
                              className="print-hide w-16 text-center border border-slate-200 rounded-lg px-1.5 py-1 bg-white outline-none focus:border-blue-400 font-bold text-slate-700"
                            />
                          </td>
                          <td className="px-4 py-2.5 text-slate-500">{it.unit}</td>
                          {isAdmin && <td className="px-4 py-2.5 text-right text-slate-500">${formatCurrency(it.precio || 0)}</td>}
                          {isAdmin && <td className="px-4 py-2.5 text-right font-black text-slate-800">${formatCurrency(lineTotal)}</td>}
                          <td className="px-4 py-2.5 text-center print-hide">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(it.originalIndex)}
                              className="text-slate-300 hover:text-red-500 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      </React.Fragment>
                    )
                  })}
                </tbody>
                {isAdmin && (
                  <tfoot>
                    <tr className="bg-slate-100/90 font-black text-slate-800 border-t-2 border-slate-300">
                      <td colSpan={4} className="px-4 py-3 text-right uppercase tracking-wider text-xs">
                        Total Estimado Requisición:
                      </td>
                      <td colSpan={2} className="px-4 py-3 text-right text-sm font-black text-blue-700">
                        ${formatCurrency(totalCalculado)}
                      </td>
                      <td className="print-hide"></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Bottom summary and action */}
            <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-1.5 text-[11px] text-amber-600 bg-amber-50 px-3 py-2 rounded-xl border border-amber-100">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Las requisiciones son únicamente documentales y no modifican existencias del Almacén.</span>
              </div>
              <div className="flex items-center gap-4 self-end">
                {isAdmin && (
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Estimado</p>
                    <p className="font-black text-xl text-blue-700">${formatCurrency(totalCalculado)}</p>
                  </div>
                )}
                {hasChanges && (
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md shadow-blue-100 transition-all flex items-center gap-1.5 cursor-pointer uppercase tracking-wider animate-in fade-in zoom-in-95 duration-200"
                  >
                    <Save className="w-4 h-4" /> Guardar Cambios
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Google Sheets Instruction Modal */}
      {sheetsModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4 text-center">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <FileSpreadsheet className="w-8 h-8" />
            </div>
            <div>
              <h3 className="font-black text-slate-800 text-lg">¡Google Sheets Abierto en Nueva Pestaña!</h3>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                Hemos preparado la información de <strong>{sheetsModal.title}</strong> y descargado tu archivo.
              </p>
            </div>

            <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/80 text-left space-y-2 text-xs text-slate-700">
              <div className="font-extrabold text-emerald-900 uppercase text-[10px] tracking-wider">Dos formas sencillas de ver tu contenido:</div>
              <div className="flex items-start gap-2">
                <span className="font-bold text-emerald-600 shrink-0">1.</span>
                <span><strong>Pegado directo (Recomendado):</strong> Ve a la pestaña en blanco de Google Sheets que se acaba de abrir y presiona <strong>Ctrl + V</strong> (o <strong>Cmd + V</strong>) en la primera celda.</span>
              </div>
              <div className="flex items-start gap-2 pt-1 border-t border-emerald-200/60">
                <span className="font-bold text-emerald-600 shrink-0">2.</span>
                <span><strong>Importar archivo:</strong> En Google Sheets ve a <strong>Archivo ➔ Importar ➔ Subir</strong> y selecciona el archivo <code>.csv</code> descargado en tu equipo.</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(sheetsModal.tsv)
                  showMessage('📋 ¡Tabla copiada al portapapeles! Presiona Ctrl+V en Google Sheets.', 'success')
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-md shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ClipboardList className="w-4 h-4" /> Copiar al Portapapeles de Nuevo
              </button>
              <button
                type="button"
                onClick={() => setSheetsModal({ open: false, title: '', tsv: '' })}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-xl text-xs cursor-pointer transition-colors"
              >
                Entendido, cerrar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
