import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../context/AppContext'
import { formatCurrency, safeParseFloat } from '../../utils/formatters'
import { printDataTable, exportTableToExcel, printRecetarioProductos } from '../../utils/printUtils'
import { canUserViewCosts } from '../../utils/permissions'
import DeleteModal from '../common/DeleteModal'
import PriceHistoryModal from '../common/PriceHistoryModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Copy, Eye, Utensils, BarChart2, Image as ImageIcon, Upload, X, BookOpen, DollarSign, ChefHat, FileText, Layers } from 'lucide-react'

export default function ProductosSection({ actionsPortalTarget } = {}) {
  const {
    productos = [],
    insumos = [],
    subRecetas = [],
    areas = [],
    addProducto,
    updateProducto,
    deleteItem,
    showMessage,
    perfilNegocio = {},
    usuarioLogueado,
    canViewCosts: appCanViewCosts
  } = useApp()

  const canViewCosts = appCanViewCosts ?? canUserViewCosts(usuarioLogueado)

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)
  const [showPrintRecetarioModal, setShowPrintRecetarioModal] = useState(false)
  const [printCostMode, setPrintCostMode] = useState(canViewCosts) // true: Con costos, false: Sin costos
  const [printOnePerPage, setPrintOnePerPage] = useState(false) // false: Ahorro continuo, true: 1 por pagina
  const [formTab, setFormTab] = useState(canViewCosts ? 'comercial' : 'receta') // 'comercial' or 'receta'

  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [imagen, setImagen] = useState('')
  const [area, setArea] = useState('Cocina')
  const [precio, setPrecio] = useState('0')
  const [iva, setIva] = useState(16)
  const [procedimiento, setProcedimiento] = useState('')
  const [items, setItems] = useState([]) // Array of { id, tipo: 'ins'|'sub', cantidad }
  const [compuesto, setCompuesto] = useState(false)
  const [extras, setExtras] = useState([]) // [{ nombre: '', precio: 0 }]
  const [cambios, setCambios] = useState([]) // ['']
  const [preferencias, setPreferencias] = useState([]) // ['']

  // Image Upload handler (converts file to Base64)
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 3 * 1024 * 1024) {
        showMessage('La imagen es demasiado grande. Seleccione un archivo menor a 3MB.')
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagen(reader.result)
      }
      reader.readAsDataURL(file)
    }
  }

  // Modal search states
  const [showSearchModal, setShowSearchModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Filter list
  const [search, setSearch] = useState('')
  const [filterArea, setFilterArea] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  // Price history chart modal state
  const [priceChartModal, setPriceChartModal] = useState({ open: false, producto: null })

  // Calculations
  const parsedPrecio = safeParseFloat(precio)
  const parsedIva = safeParseFloat(iva)

  function findRecipeInsumo(item) {
    if (!item || !insumos || insumos.length === 0) return null
    const targetId = item.id || item.insumoId
    let ins = insumos.find(i => String(i.id).trim() === String(targetId).trim())
    if (!ins) {
      const candidates = [item.nombre, item.name, item.id, item.insumoId].filter(Boolean)
      for (const cand of candidates) {
        const candLower = String(cand).trim().toLowerCase()
        if (!candLower) continue
        ins = insumos.find(i => {
          const iName = (i.nombre || '').trim().toLowerCase()
          return iName && (iName === candLower || iName.includes(candLower) || candLower.includes(iName))
        })
        if (ins) break
      }
    }
    return ins || null
  }

  function findRecipeSubReceta(item) {
    if (!item || !subRecetas || subRecetas.length === 0) return null
    const targetId = item.id || item.subRecetaId
    let sub = subRecetas.find(s => String(s.id).trim() === String(targetId).trim())
    if (!sub) {
      const candidates = [item.nombre, item.name, item.id, item.subRecetaId].filter(Boolean)
      for (const cand of candidates) {
        const candLower = String(cand).trim().toLowerCase()
        if (!candLower) continue
        sub = subRecetas.find(s => {
          const sName = (s.nombre || '').trim().toLowerCase()
          return sName && (sName === candLower || sName.includes(candLower) || candLower.includes(sName))
        })
        if (sub) break
      }
    }
    return sub || null
  }

  const getInsumoUnitCost = (ins) => {
    if (!ins) return 0
    const base = safeParseFloat(ins.costoBase)
    const prom = safeParseFloat(ins.costoPromedio)
    const ult = safeParseFloat(ins.costoUltimo)
    const net = safeParseFloat(ins.costoNeto || ins.costo)

    let candidate = prom || base || ult || net || 0
    if (base > 0 && candidate > base * 2.5) {
      const mermaF = safeParseFloat(ins.merma) >= 100 ? 0.99 : (safeParseFloat(ins.merma) / 100)
      candidate = base / (1 - mermaF)
    }
    return candidate
  }

  function resolveRecipeItem(item) {
    if (!item) return { realId: null, realName: 'Eliminado', unit: '', costo: 0, tipo: 'ins', isSub: false, obj: null, isOrphan: true }

    // 1. Try SubReceta first
    const sub = findRecipeSubReceta(item)
    if (sub) {
      return {
        realId: sub.id,
        realName: sub.nombre,
        unit: sub.unidad || 'PZ',
        costo: safeParseFloat(sub.costoUnitario),
        tipo: 'sub',
        isSub: true,
        obj: sub,
        isOrphan: false
      }
    }

    // 2. Try Insumo
    const ins = findRecipeInsumo(item)
    if (ins) {
      return {
        realId: ins.id,
        realName: ins.nombre,
        unit: ins.unidad || 'kg',
        costo: getInsumoUnitCost(ins),
        tipo: 'ins',
        isSub: false,
        obj: ins,
        isOrphan: false
      }
    }

    // 3. Fallback to inline name if present
    const fallbackName = item.nombre || item.name
    if (fallbackName) {
      const isSub = item.tipo === 'sub' || item.tipo === 'subreceta' || Boolean(item.subRecetaId)
      return {
        realId: item.id || item.subRecetaId || item.insumoId,
        realName: fallbackName,
        unit: item.unidad || '',
        costo: safeParseFloat(item.costo || item.costoUnitario),
        tipo: isSub ? 'sub' : 'ins',
        isSub,
        obj: null,
        isOrphan: false
      }
    }

    // 4. Orphaned item
    return {
      realId: item.id || item.subRecetaId || item.insumoId,
      realName: 'Eliminado',
      unit: '',
      costo: 0,
      tipo: item.tipo || 'ins',
      isSub: item.tipo === 'sub' || Boolean(item.subRecetaId),
      obj: null,
      isOrphan: true
    }
  }

  const costoReceta = (items || []).reduce((sum, item) => {
    if (!item) return sum
    const qty = safeParseFloat(item.cantidad)
    const res = resolveRecipeItem(item)
    return sum + (res.costo * qty)
  }, 0)

  const precioSinIva = parsedPrecio > 0 ? (parsedPrecio / (1 + parsedIva / 100)) : 0
  const rawFoodCost = precioSinIva > 0 ? (costoReceta / precioSinIva) * 100 : 0
  const foodCost = isNaN(rawFoodCost) || !isFinite(rawFoodCost) ? 0 : rawFoodCost
  const margen = Math.max(0, 100 - foodCost)
  const margenDinero = Math.max(0, precioSinIva - costoReceta)

  // SVG circle calculations
  const radius = 90
  const circumference = 2 * Math.PI * radius
  const rawDashOffset = circumference - (circumference * Math.max(0, Math.min(100, foodCost))) / 100
  const strokeDashoffset = isNaN(rawDashOffset) || !isFinite(rawDashOffset) ? circumference : rawDashOffset
  const isHighCost = foodCost > 35
  const circleColor = isHighCost ? '#ef4444' : '#f59e0b'

  // Filtered ingredients in modal (both insumos and sub-recipes)
  const combinedModalItems = [
    ...insumos.filter(ins => ins.nombre.toLowerCase().includes(searchQuery.toLowerCase())).map(ins => ({ ...ins, tipo: 'ins' })),
    ...subRecetas.filter(sub => sub.nombre.toLowerCase().includes(searchQuery.toLowerCase())).map(sub => ({ ...sub, tipo: 'sub' }))
  ].sort((a, b) => a.nombre.localeCompare(b.nombre))

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    document.body.scrollTop = 0
    document.documentElement.scrollTop = 0
    const mainEl = document.querySelector('main')
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setDescripcion('')
    setImagen('')
    setArea(areas[0]?.nombre || 'Cocina')
    setPrecio('0')
    setIva(16)
    setProcedimiento('')
    setItems([])
    setCompuesto(false)
    setExtras([])
    setCambios([])
    setPreferencias([])
    setFormTab(canViewCosts ? 'comercial' : 'receta')
    setShowForm(true)
    setTimeout(scrollToTop, 50)
  }

  function handleEditProduct(prod, isViewOnly = false) {
    setEditingId(prod.id)
    setViewOnly(isViewOnly)
    setNombre(prod.nombre || '')
    setDescripcion(prod.descripcion || prod.desc || '')
    setImagen(prod.imagen || '')
    setArea(prod.area || 'Cocina')
    setPrecio(prod.precio !== undefined ? prod.precio : '0')
    setIva(prod.iva !== undefined && prod.iva !== null && prod.iva !== '' ? prod.iva : 16)
    setProcedimiento(prod.procedimiento || '')
    setItems(Array.isArray(prod.items) ? prod.items : [])
    setCompuesto(prod.compuesto || false)
    setExtras(Array.isArray(prod.extras) ? prod.extras : [])
    setCambios(Array.isArray(prod.cambios) ? prod.cambios : [])
    setPreferencias(Array.isArray(prod.preferencias) ? prod.preferencias : [])
    setFormTab(canViewCosts ? 'comercial' : 'receta')
    setShowForm(true)
    setTimeout(scrollToTop, 50)
  }

  function handleView(prod) {
    handleEditProduct(prod, true)
  }

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setViewOnly(false)
    setDescripcion('')
    setImagen('')
    setCompuesto(false)
    setExtras([])
    setCambios([])
    setPreferencias([])
  }

  function handleDuplicate(prod) {
    const duplicated = {
      ...prod,
      id: undefined,
      nombre: `${prod.nombre} (Copia)`,
      ventas: 0
    }
    addProducto(duplicated)
  }

  function handleAddIngredient(item) {
    const resolved = resolveRecipeItem(item)
    const isSub = resolved.isSub
    const realId = resolved.realId || item.id
    const realName = resolved.realName !== 'Eliminado' ? resolved.realName : item.nombre

    const newItemObj = {
      id: realId,
      tipo: isSub ? 'sub' : 'ins',
      cantidad: 1,
      nombre: realName
    }
    if (isSub) {
      newItemObj.subRecetaId = realId
    } else {
      newItemObj.insumoId = realId
    }

    // Replace if item matches or if an orphaned row exists
    const existingIdx = items.findIndex(it => {
      const res = resolveRecipeItem(it)
      if (res.isOrphan) return true // replace orphaned row
      if (String(res.realId).trim() === String(realId).trim()) return true
      if (realName && res.realName && res.realName.trim().toLowerCase() === realName.trim().toLowerCase()) return true
      return false
    })

    if (existingIdx >= 0) {
      setItems(prev => {
        const next = [...prev]
        next[existingIdx] = newItemObj
        return next
      })
    } else {
      setItems(prev => [...prev, newItemObj])
    }

    setShowSearchModal(false)
    setSearchQuery('')
  }

  function handleAddItem(id, tipo) {
    const isSub = tipo === 'sub'
    const targetObj = isSub ? subRecetas.find(s => s.id === id) : insumos.find(i => i.id === id)
    if (targetObj) {
      handleAddIngredient({ ...targetObj, tipo })
    }
  }

  function handleRemoveItem(idxToRemove) {
    setItems(prev => prev.filter((_, idx) => idx !== idxToRemove))
  }

  function handleQtyChange(idxToChange, qtyVal) {
    setItems(prev => prev.map((item, idx) =>
      idx === idxToChange ? { ...item, cantidad: qtyVal } : item
    ))
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Complete el nombre del producto.')
      return
    }
    if (items.length === 0) {
      showMessage('Debe agregar al menos un ingrediente a la receta.')
      return
    }
    if (parsedPrecio <= 0) {
      showMessage('Ingrese un precio de venta válido.')
      return
    }

    const currentProd = editingId ? productos.find(p => p.id === editingId) : null
    
    // Resolve and sanitize all items before saving to Firestore (without undefined keys)
    const cleanItems = items.map(it => {
      const res = resolveRecipeItem(it)
      const cleanObj = {
        id: res.realId || it.id || 'item_' + Date.now(),
        tipo: res.isSub ? 'sub' : 'ins',
        cantidad: safeParseFloat(it.cantidad),
        nombre: res.realName !== 'Eliminado' ? res.realName : (it.nombre || 'Eliminado')
      }
      if (res.isSub) {
        cleanObj.subRecetaId = res.realId || it.subRecetaId || it.id
      } else {
        cleanObj.insumoId = res.realId || it.insumoId || it.id
      }
      return cleanObj
    }).filter(it => it.id && (it.nombre !== 'Eliminado' || it.cantidad > 0))

    if (cleanItems.length === 0) {
      showMessage('Debe tener al menos un ingrediente válido en la receta.')
      return
    }

    const cleanExtras = (extras || []).map(ex => ({
      ...ex,
      cantidad: safeParseFloat(ex.cantidad),
      precio: safeParseFloat(ex.precio)
    }))

    const data = {
      nombre,
      descripcion,
      imagen,
      precio: parsedPrecio,
      iva: parsedIva,
      area,
      procedimiento,
      precioSinIva,
      costoReceta,
      foodCost,
      margen,
      utilidadLimpia: margenDinero,
      ventas: currentProd ? (currentProd.ventas || 0) : 0,
      items: cleanItems,
      compuesto,
      extras: cleanExtras,
      cambios,
      preferencias
    }

    if (editingId) {
      updateProducto(editingId, data)
    } else {
      addProducto(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteProd(prod) {
    setDeleteModal({ open: true, id: prod.id, name: prod.nombre })
  }

  function handleDeleteConfirm() {
    deleteItem('producto', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  function handlePrintProd() {
    const printContainer = document.getElementById('print-container')
    if (!printContainer) return

    const rows = items.map(item => {
      const res = resolveRecipeItem(item)
      const name = res.realName
      const unit = res.unit
      const costo = res.costo
      const typeLabel = res.isSub ? 'Sub-Receta' : 'Insumo'
      const cant = safeParseFloat(item.cantidad)
      const subtotal = costo * cant

      return `<tr>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:left;">
          <strong>${name}</strong> <span style="font-size: 10px; color: #777;">(${typeLabel})</span>
        </td>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:center;">${cant.toFixed(2)} ${unit}</td>
        ${canViewCosts ? `<td style="padding:10px; border-bottom:1px solid #ddd; text-align:right;">$${formatCurrency(costo)}</td>` : ''}
        ${canViewCosts ? `<td style="padding:10px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold;">$${formatCurrency(subtotal)}</td>` : ''}
      </tr>`
    }).join('')

    printContainer.innerHTML = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; padding: 15px;">
        <h1 style="font-size: 20px; font-weight: bold; text-transform: uppercase; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 5px;">Receta de Menú (Plato Final)</h1>
        <h2 style="font-size: 24px; font-weight: bold; color: #000; margin-bottom: 20px;">${nombre}</h2>
        
        ${canViewCosts ? `
        <table style="width: 100%; margin-bottom: 30px; font-size: 13px; border-collapse: collapse;">
          <tr>
            <td style="width: 50%; vertical-align: top; padding-right: 15px;">
              <div style="border: 1px solid #ccc; padding: 15px; height: 100%;">
                <p><strong>Precio Venta:</strong> $${formatCurrency(parsedPrecio)} <span style="font-size:10px; color:#666;">(con ${iva}% IVA)</span></p>
                <p><strong>Precio Base:</strong> $${formatCurrency(precioSinIva)} <span style="font-size:10px; color:#666;">(sin IVA)</span></p>
                <p><strong>Costo Receta:</strong> $${formatCurrency(costoReceta)}</p>
                <p><strong>Área productiva:</strong> ${area}</p>
              </div>
            </td>
            <td style="width: 50%; vertical-align: top; padding-left: 15px;">
              <div style="border: 1px solid #ccc; padding: 15px; height: 100%; text-align: center; background: ${isHighCost ? '#fef2f2' : '#f0fdf4'}">
                <p style="margin: 0; font-size: 11px; text-transform: uppercase; color: ${isHighCost ? '#dc2626' : '#16a34a'}; font-weight: bold;">Food Cost Actual</p>
                <p style="margin: 5px 0 0 0; font-size: 32px; font-weight: 900; color: ${isHighCost ? '#dc2626' : '#16a34a'};">${foodCost.toFixed(1)}%</p>
                <p style="margin: 5px 0 0 0; font-size: 11px; color: #666;">Margen del menú: <strong>${margen.toFixed(1)}%</strong> ($${formatCurrency(margenDinero)})</p>
              </div>
            </td>
          </tr>
        </table>
        ` : `
        <div style="margin-bottom: 20px; font-size: 13px;">
          <p><strong>Área productiva:</strong> ${area}</p>
        </div>
        `}

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 13px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: left; font-weight: bold; text-transform: uppercase;">Ingrediente</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: center; font-weight: bold; text-transform: uppercase; width: 15%;">Cantidad</th>
              ${canViewCosts ? `<th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Costo Unit.</th>` : ''}
              ${canViewCosts ? `<th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Subtotal</th>` : ''}
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          ${canViewCosts ? `
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 14px; border-top: 2px solid #000;">COSTO INGREDIENTES:</td>
              <td style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 16px; border-top: 2px solid #000; color: #dc2626;">$${formatCurrency(costoReceta)}</td>
            </tr>
          </tfoot>
          ` : ''}
        </table>

        ${procedimiento ? `
        <div style="border: 1px solid #ccc; padding: 15px; margin-top: 20px;">
          <h3 style="margin: 0 0 10px 0; font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #ccc; padding-bottom: 5px; color: #555;">Procedimiento de Elaboración</h3>
          <p style="margin: 0; white-space: pre-wrap; font-size: 12px; line-height: 1.6; color: #333;">${procedimiento}</p>
        </div>` : ''}

        <div style="margin-top: 60px; padding-top: 15px; border-top: 1px solid #ccc; text-align: center; color: #555; font-size: 11px;">
          <p>CostMaster Pro - Ficha Técnica de Menú</p>
        </div>
      </div>
    `
    printContainer.style.display = 'block'
    setTimeout(() => {
      window.print()
      printContainer.style.display = 'none'
    }, 500)
  }

  // Filter products
  const filteredProductos = productos.filter(p => {
    const matchesSearch = p.nombre.toLowerCase().includes(search.toLowerCase())
    const matchesArea = !filterArea || p.area === filterArea
    return matchesSearch && matchesArea
  })

  const actionButtons = (
    <>
      <button
        onClick={() => {
          if (!canViewCosts) setPrintCostMode(false)
          setShowPrintRecetarioModal(true)
        }}
        className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-4 py-2.5 rounded-xl transition-all shadow-md shadow-indigo-100 flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
        title="Imprimir Recetario Completo de Menú"
      >
        <Printer className="w-4 h-4" /> IMPRIMIR RECETARIO
      </button>
      {canViewCosts && (
        <button
          onClick={handleNew}
          className="bg-slate-900 text-white font-bold px-5 py-2.5 rounded-xl hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider"
        >
          <span>+</span> NUEVO PRODUCTO
        </button>
      )}
    </>
  )

  return (
    <div className="space-y-6">
      {actionsPortalTarget
        ? createPortal(actionButtons, actionsPortalTarget)
        : <div className="flex justify-end gap-3 flex-wrap">{actionButtons}</div>
      }

      {/* Form Panel */}
      {showForm && (
        <div className="animate-in">
          <header className="mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-200/80 pb-5">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold shadow-xs">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-xl text-slate-800 tracking-tight">
                  {editingId ? (viewOnly ? 'Ficha Técnica de Plato' : 'Editar Plato') : 'Nuevo Plato'}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {viewOnly ? 'Consulta y parámetros del platillo' : 'Configura precio, ingredientes y procedimiento'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
              {viewOnly && (
                <div className="flex items-center gap-2 bg-slate-100/70 p-1.5 rounded-2xl border border-slate-200/60 shadow-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const currentProd = productos.find(p => p.id === editingId)
                      if (currentProd) setPriceChartModal({ open: true, producto: currentProd })
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Ver Gráfica de Variación de Costo"
                  >
                    <BarChart2 className="w-3.5 h-3.5 text-emerald-600" /> Historial
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintProd}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Imprimir Ficha de Plato"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-300" /> Imprimir Receta
                  </button>

                  <button
                    type="button"
                    onClick={handleEdit}
                    className="px-3.5 py-1.5 rounded-xl bg-white text-amber-700 hover:bg-amber-50 border border-amber-200/80 text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                    title="Habilitar Modo Edición"
                  >
                    <Pencil className="w-3.5 h-3.5 text-amber-600" /> Editar
                  </button>
                </div>
              )}

              <div className="flex p-1 bg-slate-200/80 rounded-2xl border border-slate-300/50">
                {canViewCosts && (
                  <button
                    type="button"
                    onClick={() => setFormTab('comercial')}
                    className={`px-6 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      formTab === 'comercial' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    COMERCIAL
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFormTab('receta')}
                  className={`px-6 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    formTab === 'receta' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  ESTRUCTURA DE RECETA
                </button>
                <button
                  type="button"
                  onClick={() => setFormTab('personalizacion')}
                  className={`px-6 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    formTab === 'personalizacion' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  PERSONALIZACIÓN
                </button>
              </div>
            </div>
          </header>

          <form onSubmit={handleSubmit}>
            {formTab === 'comercial' && (
              <div className="space-y-8 animate-in">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="glass-card p-10 rounded-[2rem] flex flex-col border-t-4 border-slate-900 shadow-xl">
                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-8">
                      Parámetros de Venta
                    </h4>
                    <div className="space-y-6 flex-1">
                      <div>
                        <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Nombre en Menú</label>
                        <input
                          type="text"
                          value={nombre}
                          onChange={e => setNombre(e.target.value)}
                          disabled={viewOnly}
                          className="w-full text-2xl font-bold border-b border-slate-200 bg-transparent py-2 outline-none focus:border-blue-500 transition-all disabled:text-slate-500 font-sans"
                          placeholder="Ej. Hamburguesa Angus"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase block">
                          Descripción Comercial (Para cotizaciones y menú)
                        </label>
                        <textarea
                          rows="2"
                          value={descripcion}
                          onChange={e => setDescripcion(e.target.value)}
                          disabled={viewOnly}
                          className="w-full text-xs text-slate-700 border border-slate-200 rounded-xl bg-slate-50/50 p-2.5 outline-none focus:border-blue-500 focus:bg-white transition-all disabled:text-slate-500 resize-none font-normal"
                          placeholder="Ej. Deliciosa preparación con guarnición selecta..."
                        />
                      </div>

                      {/* Imagen del Producto para el Comandero POS */}
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                        <label className="text-xs font-bold text-slate-600 uppercase flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <ImageIcon className="w-4 h-4 text-amber-500" /> Fotografía para Comandero POS
                          </span>
                          {imagen && !viewOnly && (
                            <button
                              type="button"
                              onClick={() => setImagen('')}
                              className="text-rose-500 text-[10px] font-extrabold hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3 h-3" /> Quitar
                            </button>
                          )}
                        </label>

                        <div className="flex flex-col sm:flex-row items-center gap-4">
                          {/* Preview Box */}
                          <div className="w-24 h-24 rounded-2xl bg-white border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0 relative shadow-sm">
                            {imagen ? (
                              <img src={imagen} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                              <div className="flex flex-col items-center justify-center text-slate-400 p-2 text-center">
                                <ImageIcon className="w-6 h-6 mb-1 opacity-50" />
                                <span className="text-[9px] font-bold leading-tight">Sin Foto</span>
                              </div>
                            )}
                          </div>

                          {/* Upload / URL Options */}
                          {!viewOnly && (
                            <div className="flex-1 space-y-2 w-full">
                              <label className="bg-white border border-slate-300 hover:border-amber-400 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all hover:bg-amber-50">
                                <Upload className="w-4 h-4 text-amber-600" />
                                <span>Subir Fotografía (JPG, PNG)...</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleImageUpload}
                                  className="hidden"
                                />
                              </label>
                              
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400 font-bold uppercase shrink-0">ó URL:</span>
                                <input
                                  type="url"
                                  value={imagen}
                                  onChange={e => setImagen(e.target.value)}
                                  placeholder="https://ejemplo.com/platillo.jpg"
                                  className="w-full text-xs px-3 py-1.5 bg-white border border-slate-200 rounded-lg outline-none focus:border-amber-400 font-mono"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-6">
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Área</label>
                          <select
                            value={area}
                            onChange={e => setArea(e.target.value)}
                            disabled={viewOnly}
                            className="w-full text-xl font-bold text-slate-700 bg-transparent outline-none border-b border-slate-200 focus:border-blue-500 transition-all py-1.5"
                          >
                            {areas.map(a => (
                              <option key={a.id} value={a.nombre}>{a.nombre}</option>
                            ))}
                            {areas.length === 0 && (
                              <>
                                <option value="Cocina">Cocina</option>
                                <option value="Barra">Barra</option>
                              </>
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Precio Final ($)</label>
                          <input
                            type="number"
                            step="any"
                            value={precio}
                            onChange={e => setPrecio(e.target.value)}
                            disabled={viewOnly}
                            className="w-full text-2xl font-black text-slate-900 bg-transparent outline-none border-b border-slate-200 focus:border-blue-500 transition-all py-1"
                            required
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500 uppercase block mb-1">IVA Incluido (%)</label>
                          <input
                            type="number"
                            step="1"
                            value={iva}
                            onChange={e => setIva(e.target.value)}
                            disabled={viewOnly}
                            className="w-full text-2xl font-bold text-slate-400 bg-transparent outline-none border-b border-slate-200 focus:border-blue-500 transition-all py-1"
                          />
                        </div>
                      </div>
                      <div className="pt-8 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Precio Base (Sin IVA)</p>
                          <p className="text-2xl font-black text-slate-800">${formatCurrency(precioSinIva)}</p>
                        </div>
                        <div className="text-left sm:text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Costo Insumos</p>
                          <p className="text-xl font-black text-red-600">${formatCurrency(costoReceta)}</p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-[10px] font-extrabold text-emerald-600 uppercase tracking-widest">Utilidad Limpia ($)</p>
                          <p className="text-2xl font-black text-emerald-600">${formatCurrency(margenDinero)}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="glass-card p-10 rounded-[2rem] flex flex-col items-center justify-center text-center shadow-xl">
                    <div className="relative w-56 h-56 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90">
                        <circle cx="112" cy="112" r={radius} stroke="#f1f5f9" strokeWidth="16" fill="transparent" />
                        <circle
                          cx="112"
                          cy="112"
                          r={radius}
                          stroke={circleColor}
                          strokeWidth="16"
                          fill="transparent"
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeDashoffset}
                          strokeLinecap="round"
                          style={{ transition: 'stroke-dashoffset 0.3s, stroke 0.3s' }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-5xl font-black text-slate-900">{foodCost.toFixed(0)}%</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                          Food Cost Actual
                        </span>
                      </div>
                    </div>
                    {items.length === 0 ? (
                      <p className="mt-8 text-sm text-slate-500 font-medium max-w-xs">
                        Vaya a "Estructura Receta" para agregar ingredientes y ver rentabilidad.
                      </p>
                    ) : (
                      <div className="mt-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center w-full max-w-xs shadow-sm">
                        <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest block">💰 Utilidad Limpia por Platillo</span>
                        <span className="text-3xl font-black text-emerald-600 block mt-1">${formatCurrency(margenDinero)}</span>
                        <p className="text-xs font-semibold text-slate-600 mt-2">
                          Margen: <strong className={isHighCost ? 'text-red-600' : 'text-emerald-700'}>{margen.toFixed(1)}%</strong> | Food Cost: <strong>{foodCost.toFixed(1)}%</strong>
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {formTab === 'personalizacion' && (
              <div className="space-y-8 animate-in pb-10">
                <div className="glass-card p-10 rounded-[2rem] shadow-xl border-t-4 border-amber-500 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                    <div>
                      <h3 className="font-bold text-xl text-slate-800">Parámetros de Personalización</h3>
                      <p className="text-xs text-slate-500 mt-1">Configure si el producto es compuesto (admite extras, cambios y preferencias).</p>
                    </div>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <span className="text-sm font-bold text-slate-700">¿Es Compuesto / Personalizable?</span>
                      <input
                        type="checkbox"
                        checked={compuesto}
                        disabled={viewOnly}
                        onChange={e => setCompuesto(e.target.checked)}
                        className="w-5 h-5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                      />
                    </label>
                  </div>

                  {compuesto && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {/* EXTRAS */}
                      <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200/60">
                          <h4 className="font-bold text-sm text-slate-800">Extras</h4>
                          {!viewOnly && (
                            <button
                              type="button"
                              onClick={() => setExtras(prev => [...prev, { nombre: '', precio: 0, insumoId: '', cantidad: 0, tipoItem: 'ins' }])}
                              className="text-xs bg-amber-500 text-white font-bold px-2 py-1 rounded-lg hover:bg-amber-600 transition-colors cursor-pointer"
                            >
                              + Añadir
                            </button>
                          )}
                        </div>
                        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                          {extras.length === 0 ? (
                            <p className="text-xs text-slate-400 italic text-center py-4">Sin extras definidos.</p>
                          ) : (
                            extras.map((extra, idx) => (
                              <ExtraRow
                                key={idx}
                                extra={extra}
                                idx={idx}
                                viewOnly={viewOnly}
                                insumos={insumos}
                                subRecetas={subRecetas}
                                onChange={updated => {
                                  const next = [...extras]
                                  next[idx] = updated
                                  setExtras(next)
                                }}
                                onDelete={() => setExtras(prev => prev.filter((_, i) => i !== idx))}
                              />
                            ))
                          )}
                        </div>
                      </div>

                      {/* CAMBIOS */}
                      <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200/60">
                          <h4 className="font-bold text-sm text-slate-800">Cambios de Ingredientes</h4>
                          {!viewOnly && (
                            <button
                              type="button"
                              onClick={() => setCambios(prev => [...prev, ''])}
                              className="text-xs bg-amber-500 text-white font-bold px-2 py-1 rounded-lg hover:bg-amber-600 transition-colors cursor-pointer"
                            >
                              + Añadir
                            </button>
                          )}
                        </div>
                        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                          {cambios.length === 0 ? (
                            <p className="text-xs text-slate-400 italic text-center py-4">Sin cambios definidos.</p>
                          ) : (
                            cambios.map((cambio, idx) => (
                              <div key={idx} className="flex gap-2 items-center">
                                <input
                                  type="text"
                                  value={cambio}
                                  disabled={viewOnly}
                                  onChange={e => {
                                    const next = [...cambios]
                                    next[idx] = e.target.value
                                    setCambios(next)
                                  }}
                                  placeholder="Ej. Sin Cebolla"
                                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs"
                                  required
                                />
                                {!viewOnly && (
                                  <button
                                    type="button"
                                    onClick={() => setCambios(prev => prev.filter((_, i) => i !== idx))}
                                    className="text-red-500 hover:text-red-700 font-bold text-sm cursor-pointer"
                                  >
                                    &times;
                                  </button>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* PREFERENCIAS */}
                      <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200/60">
                          <h4 className="font-bold text-sm text-slate-800">Preferencias</h4>
                          {!viewOnly && (
                            <button
                              type="button"
                              onClick={() => setPreferencias(prev => [...prev, ''])}
                              className="text-xs bg-amber-500 text-white font-bold px-2 py-1 rounded-lg hover:bg-amber-600 transition-colors cursor-pointer"
                            >
                              + Añadir
                            </button>
                          )}
                        </div>
                        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                          {preferencias.length === 0 ? (
                            <p className="text-xs text-slate-400 italic text-center py-4">Sin preferencias.</p>
                          ) : (
                            preferencias.map((pref, idx) => (
                              <div key={idx} className="flex gap-2 items-center">
                                <input
                                  type="text"
                                  value={pref}
                                  disabled={viewOnly}
                                  onChange={e => {
                                    const next = [...preferencias]
                                    next[idx] = e.target.value
                                    setPreferencias(next)
                                  }}
                                  placeholder="Ej. Frio, Caliente, Término Medio..."
                                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs"
                                  required
                                />
                                {!viewOnly && (
                                  <button
                                    type="button"
                                    onClick={() => setPreferencias(prev => prev.filter((_, i) => i !== idx))}
                                    className="text-red-500 hover:text-red-700 font-bold text-sm cursor-pointer"
                                  >
                                    &times;
                                  </button>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {formTab === 'receta' && (
              <div className="glass-card rounded-3xl overflow-hidden shadow-xl border-t-4 border-blue-500 animate-in">
                <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row justify-between items-end gap-6 bg-blue-50/30">
                  <div className="flex-1 w-full">
                    <h3 className="font-bold text-xl mb-2 text-slate-800">Composición del Plato</h3>
                    <p className="text-xs text-slate-500">Agregue insumos sueltos o sub-recetas creadas anteriormente.</p>
                  </div>
                  {canViewCosts && (
                    <div className="bg-white border border-blue-200 p-6 rounded-2xl text-center min-w-[200px] shadow-sm">
                      <p className="text-[10px] text-blue-600 font-bold uppercase mb-1 tracking-widest">
                        Costo Total Material
                      </p>
                      <p className="text-3xl font-black text-blue-600">${formatCurrency(costoReceta)}</p>
                    </div>
                  )}
                </div>
                <div className="p-0 overflow-x-auto">
                  <table className="w-full text-left min-w-[600px]">
                    <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                      <tr>
                        <th className="px-8 py-4">Ingrediente / Sub-receta</th>
                        <th className="px-8 py-4">Tipo</th>
                        <th className="px-8 py-4 text-center">Cantidad</th>
                        {canViewCosts && <th className="px-8 py-4 text-right">Costo Unit.</th>}
                        {canViewCosts && <th className="px-8 py-4 text-right">Subtotal</th>}
                        {!viewOnly && <th className="px-8 py-4 text-right">Acción</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={viewOnly ? (canViewCosts ? 5 : 3) : (canViewCosts ? 6 : 4)} className="px-8 py-10 text-center text-slate-400 italic">
                            No se han añadido ingredientes a esta receta. Utilice "+ Agregar Ingrediente" abajo.
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => {
                          const res = resolveRecipeItem(item)
                          const name = res.realName
                          const unit = res.unit
                          const costo = res.costo
                          const typeLabel = res.isSub ? 'Sub-Receta' : 'Insumo'
                          const badgeBg = res.isSub ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                          const cant = safeParseFloat(item.cantidad)
                          const subtotal = costo * cant

                          return (
                            <tr key={`${item.tipo || 'item'}_${item.id || idx}`} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-8 py-4 font-bold text-slate-700">{name}</td>
                              <td className="px-8 py-4">
                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${badgeBg}`}>
                                  {typeLabel}
                                </span>
                              </td>
                              <td className="px-8 py-4 text-center">
                                {viewOnly ? (
                                  <span className="font-bold text-slate-800">
                                    {cant} <span className="text-[10px] text-slate-400 uppercase font-normal">{unit}</span>
                                  </span>
                                ) : (
                                  <div className="flex items-center justify-center gap-1">
                                    <input
                                      type="number"
                                      step="any"
                                      value={item.cantidad}
                                      onChange={e => handleQtyChange(idx, e.target.value)}
                                      className="w-20 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg text-center outline-none focus:border-blue-400 font-bold"
                                      min="0"
                                      required
                                    />
                                    <span className="text-slate-400 font-semibold text-xs uppercase">{unit}</span>
                                  </div>
                                )}
                              </td>
                              {canViewCosts && (
                                <td className="px-8 py-4 text-slate-500 font-medium text-right">
                                  ${formatCurrency(costo)}
                                </td>
                              )}
                              {canViewCosts && (
                                <td className="px-8 py-4 font-bold text-slate-800 text-right">
                                  ${formatCurrency(subtotal)}
                                </td>
                              )}
                              {!viewOnly && (
                                <td className="px-8 py-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItem(idx)}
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
                  </table>
                </div>

                <div className="p-6 border-t border-slate-100">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Procedimiento (Paso a Paso)</label>
                  <textarea
                    value={procedimiento}
                    onChange={e => setProcedimiento(e.target.value)}
                    disabled={viewOnly}
                    rows="4"
                    placeholder="Describa el paso a paso de la elaboración..."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none resize-none"
                  />
                </div>

                <div className="p-6 bg-slate-50/50 flex flex-col md:flex-row justify-between items-center border-t border-slate-100 gap-4">
                  <div className="flex-1">
                    {!viewOnly && (
                      <button
                        type="button"
                        onClick={() => setShowSearchModal(true)}
                        className="text-blue-600 font-bold text-xs uppercase tracking-widest hover:underline cursor-pointer"
                      >
                        + Agregar Ingrediente
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-4 mt-6">
              <button
                type="button"
                onClick={handleCancel}
                className="px-8 bg-slate-200 text-slate-700 py-3.5 rounded-xl text-xs font-bold hover:bg-slate-300 transition-all cursor-pointer"
              >
                {viewOnly ? 'CERRAR PLATO' : 'CANCELAR'}
              </button>
              {viewOnly && (
                <button
                  type="button"
                  onClick={handleEdit}
                  className="bg-amber-500 text-white font-extrabold px-8 py-3.5 rounded-xl text-xs hover:bg-amber-600 transition-all shadow-lg cursor-pointer flex items-center gap-2"
                >
                  <Pencil className="w-4 h-4" /> EDITAR RECETA
                </button>
              )}
              {!viewOnly && (
                <button
                  type="submit"
                  className="bg-slate-900 text-white font-extrabold px-10 py-3.5 rounded-xl text-xs hover:bg-slate-800 transition-all shadow-lg cursor-pointer"
                >
                  GUARDAR PLATO
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Table Panel */}
      <div id="prod-table-panel" className="glass-card rounded-3xl overflow-hidden">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
            Catálogo de Menú
          </h4>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
            <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
              <button
                onClick={() => printDataTable('prod-table-panel', 'Catálogo de Menú', { perfilNegocio, subtitle: filterArea ? `Área: ${filterArea}` : 'Todas las Áreas' })}
                className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                title="Imprimir Tabla"
              >
                <Printer className="w-4 h-4" />
              </button>
              <button
                onClick={() => exportTableToExcel('prod-table-panel', 'Productos')}
                className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                title="Exportar a Excel"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>
            </div>
            <select
              value={filterArea}
              onChange={e => setFilterArea(e.target.value)}
              className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white"
            >
              <option value="">Todas las áreas</option>
              {areas.map(a => (
                <option key={a.id} value={a.nombre}>{a.nombre}</option>
              ))}
              {areas.length === 0 && (
                <>
                  <option value="Cocina">Cocina</option>
                  <option value="Barra">Barra</option>
                </>
              )}
            </select>
            <input
              type="text"
              placeholder="Buscar producto..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 w-full sm:w-auto"
            />
          </div>
        </div>
        <div className="db-scroll">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
              <tr>
                <th className="px-6 py-4 border-b">Plato</th>
                {canViewCosts && <th className="px-6 py-4 border-b">Precio Venta</th>}
                {canViewCosts && <th className="px-6 py-4 border-b">Costo Receta</th>}
                {canViewCosts && <th className="px-6 py-4 border-b">Food Cost</th>}
                {canViewCosts && <th className="px-6 py-4 border-b">Margen %</th>}
                {canViewCosts && <th className="px-6 py-4 border-b text-emerald-600 font-black">Utilidad Limpia ($)</th>}
                {canViewCosts && <th className="px-6 py-4 border-b">Ventas</th>}
                <th className="px-6 py-4 border-b text-right no-print">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProductos.length === 0 ? (
                <tr>
                  <td colSpan={canViewCosts ? 8 : 2} className="px-6 py-8 text-center text-slate-400 italic">
                    No hay platos registrados en el menú.
                  </td>
                </tr>
              ) : (
                filteredProductos.map(p => {
                  const currentDynamicCost = (p.items && p.items.length > 0)
                    ? p.items.reduce((sum, item) => {
                        const res = resolveRecipeItem(item)
                        return sum + (res.costo * safeParseFloat(item.cantidad))
                      }, 0)
                    : (p.costoReceta || 0)

                  const pIvaRate = p.iva !== undefined && p.iva !== null && p.iva !== '' ? parseFloat(p.iva) : 16
                  const pNetPrice = (p.precio || 0) / (1 + pIvaRate / 100)
                  const realTimeFoodCost = pNetPrice > 0 ? (currentDynamicCost / pNetPrice) * 100 : 0
                  const isHigh = realTimeFoodCost > 35
                  const fcColor = isHigh ? 'text-red-500 font-bold' : 'text-emerald-500 font-bold'
                  const bgTag = isHigh ? 'bg-red-50' : 'bg-emerald-50'
                  const realTimeMargen = Math.max(0, 100 - realTimeFoodCost)
                  const utilidadLimpiaVal = pNetPrice - currentDynamicCost

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-700">{p.nombre}</div>
                        <div className="mt-1">
                          <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-200 text-slate-600">
                            {p.area || 'Cocina'}
                          </span>
                        </div>
                      </td>
                      {canViewCosts && (
                        <td className="px-6 py-4 font-bold text-slate-900">
                          ${formatCurrency(p.precio)}
                        </td>
                      )}
                      {canViewCosts && (
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-800">${formatCurrency(currentDynamicCost)} <span className="text-[9px] text-emerald-600 font-bold uppercase no-print">(En Vivo)</span></div>
                          {p.costoReceta && Math.abs(p.costoReceta - currentDynamicCost) > 0.01 && (
                            <div className="text-[10px] text-slate-400 line-through no-print">${formatCurrency(p.costoReceta)} Anterior</div>
                          )}
                        </td>
                      )}
                      {canViewCosts && (
                        <td className={`px-6 py-4 ${fcColor}`}>
                          <span className={`px-2 py-1 rounded-lg ${bgTag}`}>
                            {realTimeFoodCost.toFixed(1)}%
                          </span>
                        </td>
                      )}
                      {canViewCosts && (
                        <td className="px-6 py-4 text-slate-500 font-bold">
                          {realTimeMargen.toFixed(1)}%
                        </td>
                      )}
                      {canViewCosts && (
                        <td className="px-6 py-4 font-black text-emerald-600 bg-emerald-50/40 text-sm">
                          ${formatCurrency(utilidadLimpiaVal)}
                        </td>
                      )}
                      {canViewCosts && (
                        <td className="px-6 py-4 font-bold text-slate-500">
                          {p.ventas || 0}
                        </td>
                      )}
                      <td className="px-4 py-3 text-center no-print align-middle">
                        <div className="flex flex-col items-center gap-1 w-[120px] mx-auto">
                          {canViewCosts && (
                            <button
                              onClick={() => setPriceChartModal({ open: true, producto: p })}
                              className="w-full h-7 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                              title="Ver Gráfica de Variación de Costo"
                            >
                              <BarChart2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Historial
                            </button>
                          )}
                          <div className="w-full h-7 grid grid-cols-3 gap-0.5 bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/80">
                            <button
                              onClick={() => handleView(p)}
                              className="h-full w-full flex items-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg transition-all cursor-pointer"
                              title="Visualizar Ficha Técnica"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDuplicate(p)}
                              className="h-full w-full flex items-center justify-center text-slate-500 hover:text-emerald-600 hover:bg-white rounded-lg transition-all cursor-pointer"
                              title="Copiar / Duplicar"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => confirmDeleteProd(p)}
                              className="h-full w-full flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg transition-all cursor-pointer"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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

      {/* Ingredient Selector Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[120] flex items-center justify-center animate-in no-print p-4">
          <div className="bg-white p-8 rounded-3xl w-full max-w-lg shadow-2xl m-4 flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-xl flex items-center gap-2">
                <Utensils className="w-5 h-5 text-blue-500" /> Agregar a Receta
              </h3>
              <button
                onClick={() => {
                  setShowSearchModal(false)
                  setSearchQuery('')
                }}
                className="text-slate-400 hover:text-slate-600 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="mb-4">
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar insumos o sub-recetas..."
                className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200"
                autoFocus
              />
            </div>
            <div className="overflow-y-auto flex-1 pr-2 space-y-2">
              {combinedModalItems.length === 0 ? (
                <div className="text-center py-6 text-slate-400 italic">No se encontraron resultados</div>
              ) : (
                combinedModalItems.map(item => {
                  const isSub = item.tipo === 'sub'
                  const badgeBg = isSub ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                  const typeLabel = isSub ? 'Mezcla' : 'Insumo'
                  const cost = isSub ? item.costoUnitario : item.costo

                  return (
                    <div
                      key={`${item.tipo}_${item.id}`}
                      onClick={() => handleAddIngredient(item)}
                      className="p-3 border border-slate-100 rounded-xl hover:bg-blue-50/50 hover:border-blue-200 cursor-pointer transition-all flex justify-between items-center"
                    >
                      <div>
                        <span className="font-bold text-slate-700">{item.nombre}</span>
                        <span className={`text-[10px] font-bold uppercase ml-2 px-2 py-0.5 rounded ${badgeBg}`}>
                          {typeLabel}
                        </span>
                      </div>
                      <span className="font-bold text-slate-500 text-xs">${formatCurrency(cost)} / {item.unidad}</span>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar el producto "${deleteModal.name}" del catálogo de menú? Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />

      {/* Price History Chart Modal for Productos */}
      <PriceHistoryModal
        open={priceChartModal.open}
        onClose={() => setPriceChartModal({ open: false, producto: null })}
        title={`Historial de Costo de Receta: ${priceChartModal.producto?.nombre || ''}`}
        subtitle={`Evolución del costo teórico por porción/platillo del menú`}
        historyData={[]}
        unit={'porción'}
        currentPrice={parseFloat(priceChartModal.producto?.costoReceta || 0)}
        avgPrice={parseFloat(priceChartModal.producto?.costoRecetaPromedio || priceChartModal.producto?.costoReceta || 0)}
      />

      {/* Modal Modalidad Impresión de Recetario */}
      {showPrintRecetarioModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200 no-print">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-lg">Imprimir Recetario de Menú</h3>
                  <p className="text-xs text-slate-500 font-medium">Configura los parámetros para ({productos.length} productos)</p>
                </div>
              </div>
              <button
                onClick={() => setShowPrintRecetarioModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5">
              {/* Option 1: Información de Costos */}
              {canViewCosts && (
                <div>
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                    1. Información Monetaria y Costos
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPrintCostMode(true)}
                      className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                        printCostMode
                          ? 'border-emerald-500 bg-emerald-50/60 text-emerald-900 shadow-xs'
                          : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-emerald-600" /> Con Costos
                        </span>
                        {printCostMode && <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></span>}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-tight">Precios, costos, food cost % e ingredientes con montos.</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintCostMode(false)}
                      className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                        !printCostMode
                          ? 'border-blue-500 bg-blue-50/60 text-blue-900 shadow-xs'
                          : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                          <ChefHat className="w-4 h-4 text-blue-600" /> Sin Costos
                        </span>
                        {!printCostMode && <span className="w-2.5 h-2.5 bg-blue-500 rounded-full"></span>}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-tight">Ficha de cocina: Solo recetas, cantidades y procedimientos.</p>
                    </button>
                  </div>
                </div>
              )}

              {/* Option 2: Distribución de Páginas */}
              <div>
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block mb-2">
                  2. Formato y Distribución de Páginas
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPrintOnePerPage(false)}
                    className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                      !printOnePerPage
                        ? 'border-indigo-500 bg-indigo-50/60 text-indigo-900 shadow-xs'
                        : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-indigo-600" /> Ahorro Papel
                      </span>
                      {!printOnePerPage && <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full"></span>}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-tight">Continuo: acomoda varias recetas de forma fluida.</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrintOnePerPage(true)}
                    className={`p-3.5 rounded-2xl border-2 transition-all text-left cursor-pointer flex flex-col justify-between ${
                      printOnePerPage
                        ? 'border-purple-500 bg-purple-50/60 text-purple-900 shadow-xs'
                        : 'border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-purple-600" /> 1 por Página
                      </span>
                      {printOnePerPage && <span className="w-2.5 h-2.5 bg-purple-500 rounded-full"></span>}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-tight">Fuerza salto de página por cada platillo individual.</p>
                  </button>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPrintRecetarioModal(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPrintRecetarioModal(false)
                  printRecetarioProductos(productos, insumos, subRecetas, printCostMode, printOnePerPage, perfilNegocio)
                }}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md shadow-indigo-100 transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
              >
                <Printer className="w-4 h-4" /> Generar e Imprimir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ExtraRow({ extra, idx, viewOnly, insumos, subRecetas, onChange, onDelete }) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Sync search state with extra.nombre when selected
  useEffect(() => {
    if (extra.insumoId) {
      setSearch(extra.nombre || '')
    } else {
      setSearch('')
    }
  }, [extra.insumoId, extra.nombre])

  // Filter items matching search input
  const filteredItems = [
    ...insumos.map(i => ({ id: i.id, nombre: i.nombre, unidad: i.unidad || 'kg', tipo: 'ins' })),
    ...subRecetas.map(s => ({ id: s.id, nombre: s.nombre, unidad: s.unidad || 'L', tipo: 'sub' }))
  ].filter(item => item.nombre.toLowerCase().includes(search.toLowerCase()))
   .sort((a, b) => a.nombre.localeCompare(b.nombre))

  // Find the selected item's unit
  let unit = ''
  if (extra.insumoId) {
    if (extra.tipoItem === 'ins') {
      const ins = insumos.find(i => i.id === extra.insumoId)
      unit = ins ? ins.unidad || 'kg' : 'kg'
    } else if (extra.tipoItem === 'sub') {
      const sub = subRecetas.find(s => s.id === extra.insumoId)
      unit = sub ? sub.unidad || 'L' : 'L'
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2 relative shadow-sm hover:shadow-md transition-shadow">
      {/* Botón Eliminar en la esquina superior derecha */}
      {!viewOnly && (
        <button
          type="button"
          onClick={onDelete}
          className="absolute top-2 right-2 text-slate-400 hover:text-red-500 font-bold text-lg cursor-pointer transition-colors z-10"
          title="Eliminar extra"
        >
          &times;
        </button>
      )}

      {/* Buscador de Insumo o Sub-receta */}
      <div className="relative pr-6">
        <label className="text-[10px] text-slate-400 font-bold block mb-0.5">Buscar Insumo / Sub-receta:</label>
        <input
          type="text"
          value={search}
          disabled={viewOnly}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 200)}
          onChange={e => {
            setSearch(e.target.value)
            setIsOpen(true)
            if (e.target.value === '') {
              onChange({
                ...extra,
                insumoId: '',
                tipoItem: 'ins',
                nombre: '',
                cantidad: 0,
                precio: 0
              })
            }
          }}
          placeholder="Escriba para buscar..."
          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-semibold outline-none focus:border-amber-500 transition-colors"
        />

        {/* Lista desplegable filtrada */}
        {isOpen && !viewOnly && (
          <div className="absolute left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg z-50 divide-y divide-slate-50">
            {filteredItems.length === 0 ? (
              <div className="p-2 text-xs text-slate-400 italic text-center">No hay coincidencias</div>
            ) : (
              filteredItems.map(item => (
                <button
                  key={`${item.tipo}_${item.id}`}
                  type="button"
                  onClick={() => {
                    onChange({
                      ...extra,
                      insumoId: item.id,
                      tipoItem: item.tipo,
                      nombre: item.nombre
                    })
                    setSearch(item.nombre)
                    setIsOpen(false)
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-amber-50 transition-colors flex justify-between items-center cursor-pointer"
                >
                  <span className="font-semibold text-slate-700">{item.nombre}</span>
                  <span className="text-[9px] bg-slate-100 text-slate-500 font-bold px-1.5 py-0.5 rounded uppercase">
                    {item.tipo === 'ins' ? 'Insumo' : 'Subreceta'}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Grid de Cantidad y Precio al Cliente */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] text-slate-400 font-bold block mb-0.5">Cantidad:</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              step="any"
              min="0"
              disabled={viewOnly || !extra.insumoId}
              value={extra.cantidad ?? ''}
              onChange={e => {
                onChange({
                  ...extra,
                  cantidad: e.target.value
                })
              }}
              placeholder="0.000"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-1 text-[10px] text-right font-semibold"
            />
            {unit && (
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded whitespace-nowrap">
                {unit}
              </span>
            )}
          </div>
        </div>

        <div>
          <label className="text-[10px] text-slate-400 font-bold block mb-0.5">Precio (+$):</label>
          <input
            type="number"
            value={extra.precio ?? ''}
            disabled={viewOnly || !extra.insumoId}
            onChange={e => {
              onChange({
                ...extra,
                precio: e.target.value
              })
            }}
            placeholder="$0"
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs text-right font-semibold text-slate-700"
            min="0"
            step="any"
          />
        </div>
      </div>
    </div>
  )
}
