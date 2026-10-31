import { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../../context/AppContext'
import { formatCurrency, formatDateES, CATEGORIAS_GASTO, safeParseFloat } from '../../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../../utils/printUtils'
import DateFilter, { filterByDate } from '../../common/DateFilter'
import DeleteModal from '../../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Eye, Receipt, X, Upload, FileText, Image as ImageIcon, Paperclip, Loader2, Sparkles, CheckCircle2, Lock, Plus, PlusCircle, Package } from 'lucide-react'
import { db } from '../../../firebase'
import { doc, setDoc } from 'firebase/firestore'

export default function TicketsTab() {
  const { 
    usuarioLogueado,
    insumos, 
    presentaciones, 
    compras, 
    gastos,
    proveedores, 
    areas,
    addCompra, 
    updateCompra, 
    addGasto,
    updateGasto,
    deleteItem, 
    showMessage, 
    fetchCompras,
    fetchGastos,
    syncInsumoPriceHistory,
    cleanDuplicateComprasAndHistory
  } = useApp()

  const isAdmin = usuarioLogueado?.rango === 'administrador'

  useEffect(() => { 
    fetchCompras() 
    fetchGastos()
    if (cleanDuplicateComprasAndHistory) {
      cleanDuplicateComprasAndHistory(true)
    }
  }, [fetchCompras, fetchGastos, cleanDuplicateComprasAndHistory])

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center max-w-xl mx-auto my-8 shadow-sm">
        <Lock className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h3 className="text-lg font-black text-slate-800">Acceso Restringido</h3>
        <p className="text-xs text-slate-500 mt-2">
          Únicamente los usuarios con perfil de <strong>Administrador</strong> tienen autorización para registrar facturas, gastos y tickets en el sistema.
        </p>
      </div>
    )
  }

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editingType, setEditingType] = useState('compra') // 'compra' | 'gasto'
  const [historyFilter, setHistoryFilter] = useState('todos') // 'todos' | 'compras' | 'gastos' | 'cxp'
  
  // Form states
  const [tipoRegistro, setTipoRegistro] = useState('compra') // 'compra' | 'gasto'
  const [tipoGasto, setTipoGasto] = useState('Fijo') // 'Fijo' | 'Variable'
  const [subcategoriaGasto, setSubcategoriaGasto] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [provSearch, setProvSearch] = useState('')
  const [showProvDropdown, setShowProvDropdown] = useState(false)
  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [iva, setIva] = useState(0)
  const [notas, setNotas] = useState('')
  const [evidencia, setEvidencia] = useState(null)
  const [previewFile, setPreviewFile] = useState(null)
  const [extractedItems, setExtractedItems] = useState([])
  const [condicionPago, setCondicionPago] = useState('Contado') // 'Contado' | 'Crédito'
  const [area, setArea] = useState('Cocina')
  const [activeRowIdx, setActiveRowIdx] = useState(null)
  
  const [dateFilter, setDateFilter] = useState(null)
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, type: 'compra' })
  const [confirmQuickRegModal, setConfirmQuickRegModal] = useState({ open: false, items: [] })
  const [viewModal, setViewModal] = useState({ open: false, doc: null })
  
  // AI Flow & Submission State
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [aiProgressText, setAiProgressText] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Keyboard navigation & Click outside state for autocompletes
  const [provHighlightIdx, setProvHighlightIdx] = useState(0)
  const [rowHighlightIdx, setRowHighlightIdx] = useState(0)

  const provContainerRef = useRef(null)
  const itemsContainerRef = useRef(null)

  useEffect(() => {
    function handleClickOutside(event) {
      if (provContainerRef.current && !provContainerRef.current.contains(event.target)) {
        setShowProvDropdown(false)
      }
      if (itemsContainerRef.current && !itemsContainerRef.current.contains(event.target)) {
        setActiveRowIdx(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const parsedMonto = parseFloat(monto) || 0
  const parsedIva = parseFloat(iva) || 0
  const ivaCalculado = parsedMonto * (parsedIva / 100)
  const totalCalculado = parsedMonto + ivaCalculado

  const filteredProvDropdown = proveedores.filter(p =>
    (p.nombre || '').toLowerCase().includes(provSearch.toLowerCase())
  )

  function handleEdit(item) {
    const type = item.tipoRegistro || (item.id && item.id.startsWith('gasto_') ? 'gasto' : 'compra')
    setEditingId(item.id)
    setEditingType(type)
    setTipoRegistro(type)
    setFecha(item.fecha)
    setConcepto(item.concepto || '')
    setMonto(item.monto || '')
    setIva(item.iva !== undefined ? item.iva : 0)
    setNotas(item.notas || '')
    setEvidencia(item.evidencia || null)
    setArea(item.area || 'Cocina')

    if (type === 'gasto') {
      setProvSearch('')
      const tGasto = item.tipo || 'Fijo'
      setTipoGasto(tGasto)
      setSubcategoriaGasto(item.subcategoria || item.categoriaGasto || (CATEGORIAS_GASTO[tGasto] ? CATEGORIAS_GASTO[tGasto][0] : ''))
      setExtractedItems([])
      setCondicionPago('Contado')
    } else {
      setProvSearch(item.prov || '')
      setSubcategoriaGasto('')
      setExtractedItems(item.extractedItems || [])
      setCondicionPago(item.estadoPago === 'Pendiente' ? 'Crédito' : 'Contado')
    }
    setShowForm(true)
  }

  function handleView(item) {
    setViewModal({ open: true, doc: item })
  }

  function handleCancel() { 
    setShowForm(false)
    setEditingId(null)
    setEvidencia(null)
    setExtractedItems([])
    setTipoRegistro('compra')
    setTipoGasto('Fijo')
    setSubcategoriaGasto('')
    setProvSearch('')
    setConcepto('')
    setMonto('')
    setIva(16)
    setNotas('')
    setCondicionPago('Contado')
    setArea(areas[0]?.nombre || 'Cocina')
  }

  function handleManualOpen() {
    setEditingId(null)
    setEditingType('compra')
    setTipoRegistro('compra')
    setTipoGasto('Fijo')
    setFecha(new Date().toISOString().split('T')[0])
    setProvSearch('')
    setConcepto('')
    setMonto('')
    setIva(16)
    setNotas('')
    setEvidencia(null)
    setExtractedItems([])
    setCondicionPago('Contado')
    setArea(areas[0]?.nombre || 'Cocina')
    setShowForm(true)
  }

  function handleAddManualItem() {
    setExtractedItems(prev => [
      ...prev,
      { qty: 1, unit: 'pz', name: '', precioUnitario: 0 }
    ])
  }

  const handleDecimalChange = (e, setValue) => {
    let val = (e.target.value ?? '').replace(',', '.')
    if (val === '' || /^\d*\.?\d*$/.test(val)) {
      if (val === '.') val = '0.'
      setValue(val)
    }
  }

  function handleItemChange(idx, field, value) {
    const newItems = [...extractedItems]
    let finalVal = value
    if (field === 'qty' || field === 'precioUnitario') {
      if (typeof value === 'string') {
        finalVal = value.replace(',', '.')
        if (finalVal === '.') finalVal = '0.'
      }
    }
    newItems[idx][field] = finalVal
    if (field === 'name') {
      delete newItems[idx].insumoId
      delete newItems[idx].presentacionId
    }
    setExtractedItems(newItems)
  }
  
  function removeItem(idx) {
    const newItems = [...extractedItems]
    newItems.splice(idx, 1)
    setExtractedItems(newItems)
  }

  function handleProvSelect(provName) { 
    setProvSearch(provName)
    setShowProvDropdown(false) 
  }

  const STOP_WORDS = useMemo(() => new Set([
    'kg', 'kilo', 'kilos', 'gr', 'g', 'lt', 'l', 'ml', 'pz', 'pza', 'pzas', 'piezas',
    'cartera', '30pz', 'mz', 'manojo', 'caja', 'cajas', 'botella', 'lb', 'bolsa', 'bolsas',
    'paq', 'paquete', 'de', 'del', 'con', 'sin', 'para', 'el', 'la', 'los', 'las', 'un',
    'una', 'en', 'por', 'n/a', 'fresco', 'saladett', 'compras'
  ]), [])

  const extractCoreWords = (nameStr) => {
    if (!nameStr) return []
    return nameStr
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ\s]/gi, ' ')
      .split(/\s+/)
      .filter(w => w.length > 1 && !STOP_WORDS.has(w))
  }

  const matchInsumo = (name) => {
    if (!name) return null
    const nClean = name.toLowerCase().trim()
    
    // 1. Exact full name match
    const exact = insumos.find(i => (i.nombre || '').toLowerCase().trim() === nClean)
    if (exact) return exact

    // 2. Smart Core-Word Matching
    const itemWords = extractCoreWords(name)
    if (itemWords.length === 0) return null

    let bestMatch = null
    let maxScore = 0

    for (const ins of insumos) {
      const insWords = extractCoreWords(ins.nombre)
      if (insWords.length === 0) continue

      const matchedCount = itemWords.filter(w => insWords.includes(w)).length
      const primaryWordMatch = insWords.some(w => w === itemWords[0]) || itemWords.some(w => w === insWords[0])

      if (primaryWordMatch && matchedCount > 0) {
        const score = matchedCount / Math.max(itemWords.length, insWords.length)
        if (score > maxScore && score >= 0.4) {
          maxScore = score
          bestMatch = ins
        }
      }
    }

    return bestMatch
  }

  const getExactRegisteredInsumo = (item) => {
    if (!item) return null

    // 1st: Explicit insumoId attached when selected from dropdown
    if (item.insumoId) {
      const found = insumos.find(i => String(i.id) === String(item.insumoId))
      if (found) return found
    }

    // 2nd: Explicit presentacionId attached when selected from dropdown
    if (item.presentacionId) {
      const pres = presentaciones.find(p => String(p.id) === String(item.presentacionId))
      if (pres && pres.insumoId) {
        const found = insumos.find(i => String(i.id) === String(pres.insumoId))
        if (found) return found
      }
    }

    // 3rd: ONLY 100% exact full string name match
    if (item.name) {
      const nClean = item.name.toLowerCase().trim()
      const exact = insumos.find(i => (i.nombre || '').toLowerCase().trim() === nClean)
      if (exact) return exact
    }

    return null
  }

  const getRegisteredInsumo = (item) => {
    return getExactRegisteredInsumo(item) || matchInsumo(item?.name)
  }

  const getPresentacionesSearchOptions = (query, selectedSupplier) => {
    const q = (query || '').toLowerCase().trim()
    const provQ = (selectedSupplier || '').toLowerCase().trim()
    const list = []

    // 1. Presentaciones registradas
    ;(presentaciones || []).forEach(pres => {
      const presNombre = pres.nombre || ''
      const ins = insumos.find(i => i.id === pres.insumoId)
      const insNombre = ins ? ins.nombre : (pres.insumoNombre || '')
      const provName = pres.prov || ''

      const matchesQuery = !q || presNombre.toLowerCase().includes(q) || insNombre.toLowerCase().includes(q)
      const matchesProv = !provQ || provName.toLowerCase().includes(provQ)

      if (matchesQuery) {
        list.push({
          id: pres.id,
          type: 'presentacion',
          nombre: presNombre || `${insNombre} (${provName})`,
          insumoNombre: insNombre,
          prov: provName,
          unidad: pres.unidad || ins?.unidad || 'unidad',
          costo: parseFloat(pres.costo) || 0,
          insumoId: pres.insumoId,
          isMatchProv: matchesProv
        })
      }
    })

    // Sort: items matching selected invoice provider come first
    list.sort((a, b) => (b.isMatchProv ? 1 : 0) - (a.isMatchProv ? 1 : 0))

    // 2. Base insumos fallback if no presentation found
    const coveredInsumoIds = new Set(list.map(p => p.insumoId))
    ;(insumos || []).forEach(ins => {
      const insNombre = ins.nombre || ''
      if (q && insNombre.toLowerCase().includes(q) && !coveredInsumoIds.has(ins.id)) {
        list.push({
          id: `ins_${ins.id}`,
          type: 'insumo',
          nombre: insNombre,
          insumoNombre: insNombre,
          prov: ins.proveedorBase || 'General',
          unidad: ins.unidad || 'unidad',
          costo: parseFloat(ins.costoPromedio || ins.costoBase || ins.costo) || 0,
          insumoId: ins.id,
          isMatchProv: false
        })
      }
    })

    return list
  }

  async function handleConfirmQuickReg() {
    const itemChoices = confirmQuickRegModal.items
    setConfirmQuickRegModal({ open: false, items: [] })

    // Build the updated extracted items array synchronously to avoid stale React closure state!
    const updatedExtracted = [...extractedItems]
    itemChoices.forEach(choice => {
      if (updatedExtracted[choice.index]) {
        if (choice.chosenInsId && choice.chosenInsId !== 'new') {
          updatedExtracted[choice.index] = {
            ...updatedExtracted[choice.index],
            insumoId: choice.chosenInsId
          }
        } else if (choice.chosenInsId === 'new') {
          updatedExtracted[choice.index] = {
            ...updatedExtracted[choice.index],
            insumoId: null
          }
        }
      }
    })

    setExtractedItems(updatedExtracted)

    // Pass updatedExtracted synchronously so handleSubmit receives the exact linked insumoId!
    await handleSubmit(null, true, updatedExtracted)
  }

  async function handleSubmit(e, bypassConfirm = false, customItems = null) {
    if (e && e.preventDefault) e.preventDefault()
    if (isSubmitting) return
    if (!concepto.trim()) { showMessage('Ingrese un concepto o folio del documento.'); return }
    if (parsedMonto <= 0) { showMessage('El monto subtotal debe ser mayor a cero.'); return }

    setIsSubmitting(true)
    try {
      const itemsToProcess = customItems || extractedItems
    
    if (tipoRegistro === 'compra') {
      if (!provSearch.trim()) { showMessage('Seleccione o escriba un proveedor.'); return }
      
      // ⚠️ Interactive Smart Association Check (ONLY when creating a NEW invoice, not editing)
      if (!editingId) {
        const itemsToReview = itemsToProcess.map((item, index) => {
          if (!item.name || !item.name.trim()) return null
          const exactIns = getExactRegisteredInsumo(item)
          const suggestedIns = exactIns || matchInsumo(item.name)
          return {
            index,
            name: item.name.trim(),
            qty: parseFloat(item.qty) || 1,
            unit: item.unit || 'pz',
            precioUnitario: parseFloat(item.precioUnitario) || 0,
            suggestedIns,
            chosenInsId: item.insumoId ? item.insumoId : (suggestedIns ? suggestedIns.id : 'new'),
            hasExactMatch: !!exactIns
          }
        }).filter(Boolean)

        const unconfirmedItems = itemsToReview.filter(it => !it.hasExactMatch)

        if (unconfirmedItems.length > 0 && !bypassConfirm) {
          setConfirmQuickRegModal({
            open: true,
            items: itemsToReview
          })
          return // ✋ STOP! Invoice will NOT be saved until user reviews and confirms associations
        }
      }

      const mappedItems = []
      let quickRegCount = 0
      const newSuppliersLinked = []

      for (const item of itemsToProcess) {
        if (!item.name || !item.name.trim()) continue

        let ins = getRegisteredInsumo(item)
        let insId = ins?.id
        const itemPrice = parseFloat(item.precioUnitario) || 0
        const itemQty = parseFloat(item.qty) || 1
        const itemUnit = item.unit || ins?.unidad || 'pz'

        if (!ins) {
          if (!editingId) {
            // 🆕 Auto Quick Registration for unregistered Presentación de Almacén + Master Insumo (NEW invoices only)
            quickRegCount++
            insId = 'ins_quick_' + Date.now() + '_' + Math.floor(Math.random() * 1000)
            const newIns = {
              id: insId,
              nombre: item.name.trim(),
              unidad: itemUnit,
              grupo: 'Por Clasificar',
              merma: 0,
              iva: 16,
              costo: itemPrice,
              costoUltimo: itemPrice,
              costoPromedio: itemPrice,
              esRegistroRapido: true,
              completado: false,
              proveedoresList: [provSearch],
              prov: provSearch,
              historialPrecios: [
                { fecha, precio: itemPrice, cantidad: itemQty, proveedor: provSearch, folio: concepto, unidad: itemUnit }
              ]
            }
            await setDoc(doc(db, 'insumos', insId), newIns)

            // Create the Presentación de Almacén (saved with exact commercial item name!)
            const presId = 'pres_quick_' + Date.now() + '_' + Math.floor(Math.random() * 1000)
            const pres = {
              id: presId,
              insumoId: insId,
              nombre: item.name.trim(),
              prov: provSearch,
              proveedorId: provSearch,
              rendimiento: 1,
              costo: itemPrice,
              grupo: 'Por Clasificar',
              unidad: itemUnit,
              esRegistroRapido: true,
              completado: false
            }
            await setDoc(doc(db, 'presentaciones', presId), pres)

            mappedItems.push({
              presentacionId: presId,
              cantidad: itemQty,
              costoUnitario: itemPrice,
              total: itemQty * itemPrice,
              insumoId: insId,
              name: item.name.trim(),
              unit: itemUnit
            })
          } else {
            // When EDITING an existing invoice, preserve existing line item without creating new quick items
            mappedItems.push({
              presentacionId: item.presentacionId || null,
              insumoId: item.insumoId || null,
              name: item.name.trim(),
              cantidad: itemQty,
              costoUnitario: itemPrice,
              total: itemQty * itemPrice,
              unit: itemUnit
            })
          }
        } else {
          // 📈 Update existing insumo price history, multi-supplier list & weighted average
          const existingProvs = Array.isArray(ins.proveedoresList)
            ? [...ins.proveedoresList]
            : (ins.prov || ins.proveedor ? [ins.prov || ins.proveedor] : [])

          const provLower = provSearch.toLowerCase().trim()
          const isNewSupplier = !existingProvs.some(p => (p || '').toLowerCase().trim() === provLower)

          if (isNewSupplier) {
            existingProvs.push(provSearch)
            newSuppliersLinked.push({ insumo: ins.nombre, proveedor: provSearch, totalProvs: existingProvs.length })
          }

          const history = Array.isArray(ins.historialPrecios) ? [...ins.historialPrecios] : []
          
          let cleanHistory = history
          if (editingId) {
            // Deduplicate previous price entry for this purchase folio when editing
            const cleanFolio = (concepto || '').toLowerCase().trim()
            cleanHistory = history.filter(h => !(
              (h.folio || '').toLowerCase().trim() === cleanFolio &&
              h.fecha === fecha &&
              (h.proveedor || '').toLowerCase().trim() === provLower
            ))
          }
          let presList = presentaciones.filter(p => p.insumoId === ins.id)
          let matchedPres = item.presentacionId 
            ? presList.find(p => String(p.id) === String(item.presentacionId))
            : (presList.find(p => (p.nombre || '').toLowerCase().trim() === (item.name || '').toLowerCase().trim()) || presList[0])

          let rend = matchedPres ? (parseFloat(matchedPres.rend || matchedPres.rendimiento || 1) || 1) : 1
          let unitItemPrice = itemPrice
          let unitItemQty = itemQty
          if (rend > 0 && rend !== 1) {
            const presUnitCost = matchedPres ? ((parseFloat(matchedPres.costo || 0)) / rend) : 0
            if (presUnitCost > 0 && Math.abs(itemPrice - presUnitCost) < 0.1) {
              unitItemPrice = itemPrice
              unitItemQty = itemQty * rend
            } else {
              unitItemPrice = itemPrice / rend
              unitItemQty = itemQty * rend
            }
          }

          cleanHistory.push({
            fecha,
            precio: parseFloat(unitItemPrice.toFixed(2)),
            cantidad: unitItemQty,
            cantidadOriginal: itemQty,
            unidadOriginal: 'presentaciones',
            presentacion: matchedPres?.nombre || item.name,
            proveedor: provSearch,
            folio: concepto,
            unidad: itemUnit
          })

          const totalSpent = cleanHistory.reduce((sum, h) => sum + ((parseFloat(h.precio) || 0) * (parseFloat(h.cantidad) || 1)), 0)
          const totalQty = cleanHistory.reduce((sum, h) => sum + (parseFloat(h.cantidad) || 1), 0)
          const costoProm = totalQty > 0 ? (totalSpent / totalQty) : unitItemPrice

          await setDoc(doc(db, 'insumos', ins.id), {
            ...ins,
            costoBase: parseFloat(unitItemPrice.toFixed(2)),
            costo: parseFloat(unitItemPrice.toFixed(2)),
            costoUltimo: parseFloat(unitItemPrice.toFixed(2)),
            costoPromedio: parseFloat(costoProm.toFixed(2)),
            proveedoresList: existingProvs,
            prov: provSearch,
            historialPrecios: cleanHistory,
            completado: ins.grupo && ins.grupo !== 'Por Clasificar' ? true : ins.completado,
            esRegistroRapido: false
          })

          presList = presentaciones.filter(p => p.insumoId === ins.id)
          let pres = null

          // 1st: Match by explicit presentacionId attached when selected from dropdown
          if (item.presentacionId) {
            pres = presentaciones.find(p => String(p.id) === String(item.presentacionId))
          }

          // 2nd: Match by exact name + supplier for this insumo
          if (!pres) {
            const itemPropName = (item.name || '').toLowerCase().trim()
            pres = presList.find(p => 
              (p.nombre || '').toLowerCase().trim() === itemPropName &&
              (p.prov || p.proveedorId || p.proveedor || '').toLowerCase().trim() === provLower
            )
          }

          // 3rd: Match by exact presentation name alone for this insumo
          if (!pres) {
            const itemPropName = (item.name || '').toLowerCase().trim()
            pres = presList.find(p => (p.nombre || '').toLowerCase().trim() === itemPropName)
          }

          if (!pres) {
            const presId = 'pres_' + Date.now() + '_' + Math.floor(Math.random() * 1000)
            pres = {
              id: presId,
              insumoId: ins.id,
              nombre: item.name.trim(),
              prov: provSearch,
              proveedorId: provSearch,
              rendimiento: 1,
              costo: itemPrice,
              grupo: ins.grupo || 'Por Clasificar',
              unidad: itemUnit,
              esRegistroRapido: false,
              completado: true,
              origen: 'autocreated_supplier'
            }
            await setDoc(doc(db, 'presentaciones', presId), pres)
          } else {
            // Update cost for this EXACT matched presentation without corrupting other presentations
            await setDoc(doc(db, 'presentaciones', pres.id), {
              ...pres,
              costo: itemPrice,
              unidad: itemUnit || pres.unidad,
              completado: true,
              esRegistroRapido: false
            })
          }
          const contentFactor = parseFloat(pres.rend ?? pres.rendimiento ?? 1) || 1
          mappedItems.push({
            presentacionId: pres.id,
            cantidad: itemQty,
            costoUnitario: itemPrice,
            precioUnitarioBase: itemPrice / contentFactor,
            total: itemQty * itemPrice,
            insumoId: ins.id
          })
        }
      }

      const data = { 
        fecha, 
        prov: provSearch, 
        concepto, 
        monto: parsedMonto, 
        iva: parsedIva, 
        total: totalCalculado, 
        notas, 
        evidencia,
        extractedItems,
        items: mappedItems,
        estadoPago: condicionPago === 'Crédito' ? 'Pendiente' : 'Pagado',
        area: area
      }
      
      if (editingId) {
        await updateCompra(editingId, data)
        if (syncInsumoPriceHistory) {
          await syncInsumoPriceHistory()
        }
      } else {
        await addCompra(data)
        if (newSuppliersLinked.length > 0) {
          const detailStr = newSuppliersLinked
            .map(n => `"${n.insumo}" ahora cuenta con ${n.totalProvs} proveedores (se vinculó ${n.proveedor})`)
            .join(' • ')
          showMessage(`🔔 Nuevo proveedor registrado: ${detailStr}`, 'info')
        } else {
          showMessage('Compra registrada e ingresada al inventario exitosamente.', 'success')
        }
      }
    } else {
      // Gasto Operativo
      const defaultSubcat = CATEGORIAS_GASTO[tipoGasto] ? CATEGORIAS_GASTO[tipoGasto][0] : ''
      const data = {
        concepto,
        monto: parsedMonto,
        iva: parsedIva,
        total: totalCalculado,
        fecha,
        tipo: tipoGasto,
        subcategoria: subcategoriaGasto || defaultSubcat,
        notas,
        evidencia,
        area: area
      }

      if (editingId) {
        await updateGasto(editingId, data)
      } else {
        await addGasto(data)
        showMessage('Gasto registrado exitosamente.', 'success')
      }
    }
    
    handleCancel()
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteConfirm() {
    await deleteItem(deleteModal.type, deleteModal.id)
    if (syncInsumoPriceHistory) {
      await syncInsumoPriceHistory()
    }
    setDeleteModal({ open: false, id: null, type: 'compra' })
    if (editingId === deleteModal.id) handleCancel()
  }

  // Helper to convert file to base64 string
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = () => resolve(reader.result)
      reader.onerror = error => reject(error)
    })
  }

  // Helper to dynamically load PDF.js and extract text from a file
  const extractTextFromPdf = async (file) => {
    return new Promise((resolve, reject) => {
      const initWorkerAndExtract = (pdfjs) => {
        try {
          const workerCode = `importScripts("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js");`
          const blob = new Blob([workerCode], { type: 'application/javascript' })
          pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob)
          runExtraction(pdfjs)
        } catch (e) {
          reject(e)
        }
      }

      if (window.pdfjsLib) {
        initWorkerAndExtract(window.pdfjsLib)
      } else {
        const script = document.createElement('script')
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js'
        script.onload = () => {
          initWorkerAndExtract(window.pdfjsLib)
        }
        script.onerror = (err) => reject(new Error('No se pudo cargar la librería PDF.js'))
        document.body.appendChild(script)
      }

      async function runExtraction(pdfjs) {
        try {
          const arrayBuffer = await file.arrayBuffer()
          const loadingTask = pdfjs.getDocument({ data: arrayBuffer })
          const pdf = await loadingTask.promise
          let fullText = ''

          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i)
            const textContent = await page.getTextContent()
            const pageText = textContent.items.map(item => item.str).join(' ')
            fullText += pageText + '\n'
          }
          resolve(fullText)
        } catch (err) {
          reject(err)
        }
      }
    })
  }

  // Parse extracted PDF text and map to inventory items
  const parseExtractedText = (text, insumosList, subRecetasList) => {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0)
    
    let detectedConcepto = ''
    let detectedMonto = 0
    let detectedProv = ''
    let detectedItems = []
    
    // 1. Detect Provider (first non-header lines)
    const headerKeywords = ['factura', 'invoice', 'cfdi', 'recibo', 'ticket', 'folio', 'fecha', 'emisor', 'rfc']
    const candidateLines = lines.slice(0, 6)
    const provLine = candidateLines.find(l => {
      const lower = l.toLowerCase()
      return !headerKeywords.some(kw => lower.includes(kw)) && l.length > 3 && l.length < 50
    })
    detectedProv = provLine || 'Proveedor Detectado S.A.'

    // 2. Detect Total / Subtotal Amount
    const moneyRegex = /(?:total|neto|importe|subtotal|pago|monto|sum)\s*(?:mxn|\$)?\s*([\d,]+\.\d{2})/i
    for (const line of lines) {
      const match = line.match(moneyRegex)
      if (match) {
        const val = parseFloat(match[1].replace(/,/g, ''))
        if (val > detectedMonto) detectedMonto = val
      }
    }
    
    if (detectedMonto === 0) {
      const numberRegex = /(?:\$)?\s*([\d,]+\.\d{2})\s*$/
      let maxVal = 0
      for (const line of lines) {
        const match = line.match(numberRegex)
        if (match) {
          const val = parseFloat(match[1].replace(/,/g, ''))
          if (val > maxVal) maxVal = val
        }
      }
      detectedMonto = maxVal
    }
    
    // Subtotal from total (VAT 16%)
    if (detectedMonto > 0) {
      detectedMonto = detectedMonto / 1.16
    } else {
      detectedMonto = 1200 // Fallback
    }

    // 3. Detect Folio / Concept
    const folioRegex = /(?:folio|factura|invoice|no\.|num)\s*:?\s*([a-z0-9-]+)/i
    for (const line of lines) {
      const match = line.match(folioRegex)
      if (match) {
        detectedConcepto = `Factura ${match[1]}`
        break
      }
    }
    if (!detectedConcepto) {
      detectedConcepto = 'Compra de Mercadería'
    }

    // 4. Try to scan and match items in the text from insumos and subRecetas
    const allIngredients = [
      ...insumosList.map(i => ({ id: i.id, nombre: i.nombre, unidad: i.unidad || 'kg', tipo: 'ins', costo: i.costo || 10 })),
      ...subRecetasList.map(s => ({ id: s.id, nombre: s.nombre, unidad: s.unidad || 'L', tipo: 'sub', costo: s.costoUnitario || 20 }))
    ]

    allIngredients.forEach(ing => {
      const escapedName = ing.nombre.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')
      const regex = new RegExp(escapedName, 'i')
      if (regex.test(text)) {
        const lineWithIng = lines.find(l => regex.test(l))
        let qty = 1
        let price = ing.costo

        if (lineWithIng) {
          const numbers = lineWithIng.match(/\d+(?:\.\d+)?/g)
          if (numbers && numbers.length > 0) {
            if (numbers.length >= 2) {
              qty = parseFloat(numbers[0]) || 1
              price = parseFloat(numbers[numbers.length - 1]) || ing.costo
            } else {
              qty = parseFloat(numbers[0]) || 1
            }
          }
        }
        
        detectedItems.push({
          qty,
          unit: ing.unidad,
          name: ing.nombre,
          precioUnitario: price
        })
      }
    })

    return {
      concepto: detectedConcepto,
      monto: parseFloat(detectedMonto.toFixed(2)),
      prov: detectedProv,
      items: detectedItems
    }
  }

  // AI OCR Simulation function
  async function simulateAIUpload(file) {
    if(!file) return;
    
    setEditingId(null)
    setIsAiLoading(true)
    setAiProgressText('Analizando documento...')

    let fileUrl = ''
    try {
      fileUrl = await fileToBase64(file)
    } catch (err) {
      console.error(err)
      fileUrl = URL.createObjectURL(file)
    }

    setEvidencia({ name: file.name, type: file.type, url: fileUrl })

    // Determine type from file name (intelligent categorizer)
    const nameLower = file.name.toLowerCase()
    const isExpense = nameLower.includes('luz') || nameLower.includes('cfe') || nameLower.includes('renta') || nameLower.includes('arrendamiento') || nameLower.includes('nomina') || nameLower.includes('sueldo') || nameLower.includes('gas') || nameLower.includes('agua')
    const expenseType = (nameLower.includes('renta') || nameLower.includes('nomina') || nameLower.includes('sueldo')) ? 'Fijo' : 'Variable'
    
    let mockConcepto = 'Factura F-90210'
    let mockMonto = 1500
    let mockNotes = 'Generado automáticamente vía escáner IA.'
    let mockExtracted = [
      { qty: 10, unit: 'kg', name: 'Tomate Saladette', precioUnitario: 35 },
      { qty: 5, unit: 'kg', name: 'Cebolla Blanca', precioUnitario: 25 },
      { qty: 2, unit: 'cajas', name: 'Aceite Vegetal 1L (12 pz)', precioUnitario: 512.50 },
    ]
    let detectedProv = isExpense ? '' : 'Proveedor Automático S.A.'
    let detectedTipo = isExpense ? 'gasto' : 'compra'

    // Actual Text Extraction & Parsing for PDFs
    const isPdfFile = file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf')
    if (isPdfFile) {
      try {
        setAiProgressText('Leyendo contenido del PDF...')
        const pdfText = await extractTextFromPdf(file)
        
        setAiProgressText('Analizando y estructurando datos...')
        const parsed = parseExtractedText(pdfText, insumos, subRecetas)
        
        mockConcepto = parsed.concepto
        mockMonto = parsed.monto
        mockExtracted = parsed.items
        detectedProv = parsed.prov
        
        const hasInventoryItems = parsed.items.some(item => 
          insumos.some(i => i.nombre === item.name) || subRecetas.some(s => s.nombre === item.name)
        )
        detectedTipo = (isExpense || !hasInventoryItems) ? 'gasto' : 'compra'
        mockNotes = `Lectura digitalizada del PDF exitosa. Primeros caracteres detectados: "${pdfText.substring(0, 100)}..."`
      } catch (pdfErr) {
        console.error('Error parsing PDF, using simulation fallback', pdfErr)
      }
    } else {
      // Simulate for images based on name
      if (isExpense) {
        if (nameLower.includes('luz') || nameLower.includes('cfe')) {
          mockConcepto = 'CFE Recibo de Luz'
          mockMonto = 1250
          mockNotes = 'Consumo de luz eléctrica del periodo.'
        } else if (nameLower.includes('renta') || nameLower.includes('arrendamiento')) {
          mockConcepto = 'Renta Local Comercial'
          mockMonto = 15000
          mockNotes = 'Arrendamiento de local operativo quincenal/mensual.'
        } else if (nameLower.includes('nomina') || nameLower.includes('sueldo')) {
          mockConcepto = 'Nómina Personal Cocina'
          mockMonto = 7800
          mockNotes = 'Pago de nóminas acumuladas de personal.'
        } else {
          mockConcepto = 'Servicios Operativos'
          mockMonto = 600
          mockNotes = 'Gasto operativo general de agua o insumos indirectos.'
        }
        mockExtracted = []
      }
    }

    // Mock progress visual sequence
    setTimeout(() => setAiProgressText('Extrayendo proveedor e importes...'), 700)
    setTimeout(() => setAiProgressText(detectedTipo === 'gasto' ? 'Clasificando categoría de gasto operativo...' : 'Identificando artículos para almacén...'), 1400)
    setTimeout(() => {
      setFecha(new Date().toISOString().split('T')[0])
      setProvSearch(detectedProv)
      setConcepto(mockConcepto)
      setMonto(mockMonto)
      setIva(16)
      setNotas(mockNotes)
      setTipoRegistro(detectedTipo)
      setTipoGasto(expenseType)
      setExtractedItems(mockExtracted)
      
      setIsAiLoading(false)
      setShowForm(true)
    }, 2200)
  }

  // Combine and sort history
  const combinedHistory = useMemo(() => {
    const mappedCompras = compras.map(c => ({
      ...c,
      tipoRegistro: 'compra',
      badgeText: 'Compra Insumo',
      badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
      labelTitle: c.prov,
      labelSub: c.concepto
    }))
    
    const mappedGastos = gastos.map(g => {
      const ivaAmount = (g.monto || 0) * ((g.iva || 0) / 100)
      const finalTotal = (g.total !== undefined && g.total !== null && g.total > 0) ? g.total : ((g.monto || 0) + ivaAmount)
      return {
        ...g,
        total: finalTotal,
        tipoRegistro: 'gasto',
        badgeText: `Gasto ${g.tipo || 'Fijo'}`,
        badgeClass: g.tipo === 'Fijo' 
          ? 'bg-blue-50 text-blue-700 border border-blue-100' 
          : 'bg-purple-50 text-purple-700 border border-purple-100',
        labelTitle: g.concepto,
        labelSub: g.notas || 'Gasto Operativo'
      }
    })

    return [...mappedCompras, ...mappedGastos]
  }, [compras, gastos])

  const filteredHistory = useMemo(() => {
    let list = filterByDate(combinedHistory, 'fecha', dateFilter)
    if (historyFilter === 'compras') {
      list = list.filter(i => i.tipoRegistro === 'compra')
    } else if (historyFilter === 'gastos') {
      list = list.filter(i => i.tipoRegistro === 'gasto')
    } else if (historyFilter === 'cxp') {
      list = list.filter(i => i.metodoPago === 'credito' || i.condicionPago === 'credito' || i.credito === true || (i.notas || '').toLowerCase().includes('crédito'))
    }
    return list
  }, [combinedHistory, dateFilter, historyFilter])

  const sortedHistory = useMemo(() => {
    return [...filteredHistory].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
  }, [filteredHistory])

  if (isAiLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border-2 border-emerald-100 rounded-3xl animate-in shadow-lg">
        <div className="relative">
          <Loader2 className="w-16 h-16 text-emerald-500 animate-spin" />
          <Sparkles className="w-6 h-6 text-emerald-400 absolute -top-2 -right-2 animate-pulse" />
        </div>
        <h3 className="mt-6 text-xl font-black text-emerald-700">Procesando con IA</h3>
        <p className="text-slate-500 mt-2 font-medium animate-pulse">{aiProgressText}</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      
      {/* Manual Registration & Upload Call To Action */}
      {!showForm && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                <FileText className="w-6 h-6 text-emerald-600" />
                Registro Manual de Facturas y Gastos
              </h3>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Ingresa directamente compras de almacén o gastos operativos (fijos/variables) con opción de adjuntar comprobante.
              </p>
            </div>

            <button
              type="button"
              onClick={handleManualOpen}
              className="bg-emerald-600 text-white font-bold px-6 py-3.5 rounded-xl hover:bg-emerald-700 transition-all shadow-md shadow-emerald-200 flex items-center gap-2 cursor-pointer text-xs uppercase tracking-wider whitespace-nowrap"
            >
              <PlusCircle className="w-5 h-5" /> + REGISTRAR COMPRA / GASTO MANUAL
            </button>
          </div>

          <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-200 border-dashed flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs text-emerald-900 font-medium">
              <Sparkles className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>¿Tienes la factura en PDF o imagen? Puedes subirla para autocompletar campos o adjuntarla como evidencia.</span>
            </div>
            <label className="bg-white text-emerald-700 border border-emerald-300 font-bold px-4 py-2 rounded-xl hover:bg-emerald-50 transition-all cursor-pointer text-xs flex items-center gap-2 whitespace-nowrap">
              <Upload className="w-4 h-4" /> Cargar PDF / Imagen
              <input 
                type="file" 
                className="hidden" 
                accept="image/*,application/pdf" 
                capture="environment" 
                onChange={e => simulateAIUpload(e.target.files[0])} 
              />
            </label>
          </div>
        </div>
      )}

      {/* Form / Review Panel */}
      {showForm && (
        <div className="animate-in">
          <div className="glass-card p-8 rounded-3xl border-t-4 border-emerald-500 shadow-2xl bg-white">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-xl text-slate-800">
                  {editingId ? 'Editar Registro' : 'Nuevo Registro Manual de Factura / Gasto'}
                </h4>
                <p className="text-sm text-slate-500">
                  {editingId ? 'Modifica los datos del registro.' : 'Ingresa los datos de la compra o gasto operativo y adjunta tu comprobante.'}
                </p>
              </div>
            </div>

            <form 
              onSubmit={handleSubmit} 
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
                  e.preventDefault()
                }
              }}
              className="space-y-8"
            >
              
              {/* Selector de Tipo de Registro */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Tipo de Registro</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setTipoRegistro('compra')}
                      className={`flex-1 py-2 px-4 rounded-xl font-bold text-sm transition-all border ${
                        tipoRegistro === 'compra' 
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Compra (Almacén)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoRegistro('gasto')}
                      className={`flex-1 py-2 px-4 rounded-xl font-bold text-sm transition-all border ${
                        tipoRegistro === 'gasto' 
                          ? 'bg-blue-600 text-white border-blue-600 shadow-md' 
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Gasto Operativo
                    </button>
                  </div>
                </div>

                {tipoRegistro === 'gasto' && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Tipo de Gasto</label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTipoGasto('Fijo')
                            setSubcategoriaGasto(CATEGORIAS_GASTO.Fijo[0])
                          }}
                          className={`flex-1 py-2 px-4 rounded-xl font-bold text-sm transition-all border ${
                            tipoGasto === 'Fijo' 
                              ? 'bg-blue-800 text-white border-blue-800 shadow-md' 
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          Gasto Fijo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTipoGasto('Variable')
                            setSubcategoriaGasto(CATEGORIAS_GASTO.Variable[0])
                          }}
                          className={`flex-1 py-2 px-4 rounded-xl font-bold text-sm transition-all border ${
                            tipoGasto === 'Variable' 
                              ? 'bg-purple-800 text-white border-purple-800 shadow-md' 
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          Gasto Variable
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">
                        Clasificación Específica ({tipoGasto}) *
                      </label>
                      <select
                        value={subcategoriaGasto || (CATEGORIAS_GASTO[tipoGasto] ? CATEGORIAS_GASTO[tipoGasto][0] : '')}
                        onChange={e => setSubcategoriaGasto(e.target.value)}
                        className="w-full bg-white border border-slate-300 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-300"
                        required
                      >
                        {(CATEGORIAS_GASTO[tipoGasto] || []).map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Row 1: Document info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha de Emisión</label>
                  <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300" required />
                </div>
                
                <div ref={provContainerRef} className="relative md:col-span-2">
                  {tipoRegistro === 'compra' ? (
                    <>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Proveedor (Detectado)</label>
                      <input 
                        type="text" 
                        value={provSearch}
                        onChange={e => { 
                          setProvSearch(e.target.value)
                          setShowProvDropdown(true)
                          setProvHighlightIdx(0)
                        }}
                        onFocus={() => {
                          setShowProvDropdown(true)
                          setProvHighlightIdx(0)
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            if (showProvDropdown) {
                              if (filteredProvDropdown.length > 0 && provHighlightIdx >= 0 && provHighlightIdx < filteredProvDropdown.length) {
                                handleProvSelect(filteredProvDropdown[provHighlightIdx].nombre)
                              } else if (provSearch.trim()) {
                                handleProvSelect(provSearch)
                              }
                            }
                          } else if (e.key === 'ArrowDown') {
                            e.preventDefault()
                            if (!showProvDropdown) {
                              setShowProvDropdown(true)
                              setProvHighlightIdx(0)
                            } else {
                              setProvHighlightIdx(prev => (prev < filteredProvDropdown.length - 1 ? prev + 1 : 0))
                            }
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault()
                            if (showProvDropdown) {
                              setProvHighlightIdx(prev => (prev > 0 ? prev - 1 : Math.max(0, filteredProvDropdown.length - 1)))
                            }
                          } else if (e.key === 'Escape') {
                            e.preventDefault()
                            setShowProvDropdown(false)
                          }
                        }}
                        placeholder="Nombre del proveedor..."
                        className="w-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold px-4 py-3 rounded-xl focus:ring-2 focus:ring-emerald-400 outline-none" 
                        required 
                      />
                      {showProvDropdown && (
                        <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-48 overflow-y-auto divide-y divide-slate-100">
                          {filteredProvDropdown.length === 0 ? (
                            <div 
                              onMouseDown={() => handleProvSelect(provSearch)} 
                              className="px-4 py-3 text-xs text-slate-500 hover:bg-slate-50 cursor-pointer italic font-medium"
                            >
                              Usar nuevo: "<strong>{provSearch}</strong>"
                            </div>
                          ) : (
                            filteredProvDropdown.map((p, pIdx) => (
                              <div 
                                key={p.id} 
                                onMouseDown={() => handleProvSelect(p.nombre)} 
                                className={`px-4 py-2.5 text-xs cursor-pointer font-bold transition-colors flex items-center justify-between ${
                                  pIdx === provHighlightIdx
                                    ? 'bg-emerald-100 text-emerald-900 border-l-4 border-emerald-600'
                                    : 'hover:bg-emerald-50 text-slate-700'
                                }`}
                              >
                                <span>{p.nombre}</span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Concepto del Gasto</label>
                      <input type="text" value={concepto} onChange={e => setConcepto(e.target.value)} placeholder="Ej. Renta Local, Pago CFE, Nóminas..." className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300" required />
                    </>
                  )}
                </div>
              </div>

              {/* Row 2: Amounts & Folio */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                    {tipoRegistro === 'compra' ? 'Concepto / Folio Factura' : 'Referencia o Folio (Opcional)'}
                  </label>
                  <input 
                    type="text" 
                    value={tipoRegistro === 'compra' ? concepto : (notas.substring(0, 40) || '')} 
                    onChange={e => {
                      if (tipoRegistro === 'compra') {
                        setConcepto(e.target.value)
                      } else {
                        setNotas(e.target.value)
                      }
                    }} 
                    placeholder="Referencia o notas rápidas..." 
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300" 
                    required={tipoRegistro === 'compra'}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Subtotal ($)</label>
                  <input 
                    type="number" 
                    step="any" 
                    value={monto} 
                    onKeyDown={e => handleDotKeyDown(e, setMonto)}
                    onChange={e => {
                      let val = e.target.value
                      if (val === '.' || val.startsWith('.')) val = '0' + val
                      setMonto(val)
                    }} 
                    placeholder="0.00" 
                    className="w-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-400" 
                    required 
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">IVA (%)</label>
                  <input 
                    type="number" 
                    step="any" 
                    value={iva} 
                    onKeyDown={e => handleDotKeyDown(e, setIva)}
                    onChange={e => {
                      let val = e.target.value
                      if (val === '.' || val.startsWith('.')) val = '0' + val
                      setIva(val)
                    }} 
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300" 
                  />
                </div>
              </div>

              {/* Row 2.5: Area Asignada */}
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Área Asignada</label>
                <select
                  value={area}
                  onChange={e => setArea(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300 font-bold text-slate-700"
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

              {/* Payment Condition Toggle (Compras only) */}
              {tipoRegistro === 'compra' && (
                <div className="bg-slate-50 border border-slate-200/60 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-200">
                  <div>
                    <h5 className="text-xs font-black text-slate-700 uppercase tracking-wide">Condición de Pago</h5>
                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Defina si el pago se realizará de contado o mediante crédito.</p>
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCondicionPago('Contado')}
                      className={`px-5 py-2.5 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all border ${
                        condicionPago === 'Contado'
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm cursor-pointer font-black'
                          : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100 cursor-pointer font-bold'
                      }`}
                    >
                      💵 Contado
                    </button>
                    <button
                      type="button"
                      onClick={() => setCondicionPago('Crédito')}
                      className={`px-5 py-2.5 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all border ${
                        condicionPago === 'Crédito'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-sm cursor-pointer font-black'
                          : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100 cursor-pointer font-bold'
                      }`}
                    >
                      💳 Crédito
                    </button>
                  </div>
                </div>
              )}

              {/* Extracted / Manual Items Table (Compras only) */}
              {tipoRegistro === 'compra' && (
                <div className="border border-slate-200 rounded-2xl bg-white space-y-2 p-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h5 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-emerald-600" /> Detalle de Presentaciones / Artículos de Factura ({extractedItems.length})
                    </h5>
                    <button
                      type="button"
                      onClick={handleAddManualItem}
                      className="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar Presentación Manual
                    </button>
                  </div>

                  {extractedItems.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400 font-medium">
                      No se han desglosado artículos para esta compra.{' '}
                      <button type="button" onClick={handleAddManualItem} className="text-emerald-600 font-bold hover:underline">
                        Haz clic aquí para agregar presentaciones manualmente al inventario
                      </button>
                    </div>
                  ) : (
                    <div ref={itemsContainerRef} className="overflow-x-visible">
                      <table className="w-full text-left text-sm min-w-[650px]">
                        <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100">
                          <tr>
                            <th className="px-3 py-2 w-1/2">Artículo / Insumo</th>
                            <th className="px-3 py-2 w-1/4">Cant. / U.</th>
                            <th className="px-3 py-2 text-right">Precio U.</th>
                            <th className="px-3 py-2 text-right">Importe</th>
                            <th className="px-3 py-2 text-center w-10"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {extractedItems.map((item, idx) => {
                            const filteredPresentacionesRow = getPresentacionesSearchOptions(item.name, provSearch)
                            const displayOptions = filteredPresentacionesRow.slice(0, 20)
                            return (
                              <tr key={idx} className="bg-white hover:bg-slate-50/80 group">
                                <td className="px-3 py-2.5 relative">
                                  <input 
                                    type="text" 
                                    value={item.name} 
                                    onFocus={() => {
                                      setActiveRowIdx(idx)
                                      setRowHighlightIdx(0)
                                    }}
                                    onChange={e => {
                                      handleItemChange(idx, 'name', e.target.value)
                                      setActiveRowIdx(idx)
                                      setRowHighlightIdx(0)
                                    }}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault()
                                        if (activeRowIdx === idx && displayOptions.length > 0 && rowHighlightIdx >= 0 && rowHighlightIdx < displayOptions.length) {
                                          const opt = displayOptions[rowHighlightIdx]
                                          handleItemChange(idx, 'name', opt.nombre)
                                          if (opt.unidad) handleItemChange(idx, 'unit', opt.unidad)
                                          if (opt.costo) handleItemChange(idx, 'precioUnitario', parseFloat(opt.costo) || 0)
                                          if (opt.insumoId) handleItemChange(idx, 'insumoId', opt.insumoId)
                                          if (opt.type === 'presentacion') handleItemChange(idx, 'presentacionId', opt.id)
                                          setActiveRowIdx(null)
                                        } else {
                                          setActiveRowIdx(null)
                                        }
                                      } else if (e.key === 'ArrowDown') {
                                        e.preventDefault()
                                        if (activeRowIdx !== idx) {
                                          setActiveRowIdx(idx)
                                          setRowHighlightIdx(0)
                                        } else {
                                          setRowHighlightIdx(prev => (prev < displayOptions.length - 1 ? prev + 1 : 0))
                                        }
                                      } else if (e.key === 'ArrowUp') {
                                        e.preventDefault()
                                        if (activeRowIdx === idx) {
                                          setRowHighlightIdx(prev => (prev > 0 ? prev - 1 : Math.max(0, displayOptions.length - 1)))
                                        }
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault()
                                        setActiveRowIdx(null)
                                      }
                                    }}
                                    placeholder="Nombre o búsqueda de presentación..." 
                                    className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100 px-3.5 py-2.5 rounded-xl outline-none font-bold text-slate-800 text-xs transition-colors" 
                                  />

                                  {activeRowIdx === idx && (
                                    <div className="absolute left-3 right-3 top-full mt-1 z-50 bg-white border border-slate-200 rounded-2xl shadow-2xl max-h-60 overflow-y-auto divide-y divide-slate-100 animate-in fade-in duration-150">
                                      {filteredPresentacionesRow.length === 0 ? (
                                        <div 
                                          onMouseDown={() => setActiveRowIdx(null)}
                                          className="px-4 py-3 text-xs text-slate-500 hover:bg-slate-50 cursor-pointer italic font-medium"
                                        >
                                          Usar registro rápido: "<strong>{item.name || 'Sin nombre'}</strong>"
                                        </div>
                                      ) : (
                                        displayOptions.map((opt, optIdx) => (
                                          <div
                                            key={opt.id}
                                            onMouseDown={e => {
                                              e.preventDefault()
                                              handleItemChange(idx, 'name', opt.nombre)
                                              if (opt.unidad) handleItemChange(idx, 'unit', opt.unidad)
                                              if (opt.costo) handleItemChange(idx, 'precioUnitario', parseFloat(opt.costo) || 0)
                                              if (opt.insumoId) handleItemChange(idx, 'insumoId', opt.insumoId)
                                              if (opt.type === 'presentacion') handleItemChange(idx, 'presentacionId', opt.id)
                                              setActiveRowIdx(null)
                                            }}
                                            className={`px-4 py-3 text-xs cursor-pointer font-semibold transition-colors flex justify-between items-center ${
                                              optIdx === rowHighlightIdx
                                                ? 'bg-emerald-100 text-emerald-950 font-black border-l-4 border-emerald-600'
                                                : 'hover:bg-slate-50 text-slate-700'
                                            }`}
                                          >
                                            <div>
                                              <div className="font-extrabold flex items-center gap-2">
                                                <span>{opt.nombre}</span>
                                                {opt.isProvHabitual && (
                                                  <span className="px-1.5 py-0.5 rounded text-[8px] font-black bg-emerald-600 text-white uppercase">
                                                    Proveedor Habitual
                                                  </span>
                                                )}
                                              </div>
                                              <div className="text-[10px] text-slate-500 font-bold mt-0.5">
                                                Insumo: {opt.insumoNombre || opt.nombre} • Proveedor: {opt.prov || 'General'}
                                              </div>
                                            </div>
                                            <div className="text-right">
                                              <span className="font-black text-emerald-700 text-xs">${formatCurrency(opt.costo || 0)} / {opt.unidad || 'kg'}</span>
                                            </div>
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 align-top">
                                  <div className="flex gap-1.5 pt-0.5">
                                    <input 
                                      type="number" 
                                      step="any" 
                                      value={item.qty} 
                                      onKeyDown={e => handleDotKeyDown(e, val => handleItemChange(idx, 'qty', val))}
                                      onChange={e => handleItemChange(idx, 'qty', e.target.value)} 
                                      className="w-20 bg-slate-50 border border-slate-200 focus:border-emerald-300 focus:bg-white px-2 py-2 rounded-xl outline-none text-slate-700 transition-colors text-right font-bold text-xs" 
                                    />
                                    <input
                                      type="text"
                                      list="unidades-global-list"
                                      value={item.unit}
                                      placeholder="Unidad"
                                      onChange={e => handleItemChange(idx, 'unit', e.target.value)}
                                      className="w-20 bg-slate-50 border border-slate-200 focus:border-emerald-300 focus:bg-white px-2 py-2 rounded-xl outline-none text-slate-700 transition-colors text-xs font-bold"
                                    />
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 align-top">
                                  <div className="flex items-center justify-end pt-0.5">
                                    <span className="text-slate-400 mr-1 font-bold text-xs">$</span>
                                    <input 
                                      type="number" 
                                      step="any" 
                                      value={item.precioUnitario} 
                                      onKeyDown={e => handleDotKeyDown(e, val => handleItemChange(idx, 'precioUnitario', val))}
                                      onChange={e => handleItemChange(idx, 'precioUnitario', e.target.value)} 
                                      className="w-24 bg-slate-50 border border-slate-200 focus:border-emerald-300 focus:bg-white px-2 py-2 rounded-xl outline-none text-slate-700 transition-colors text-right font-bold text-xs" 
                                    />
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-right font-black text-emerald-600 text-sm pt-4">${formatCurrency(safeParseFloat(item.qty) * safeParseFloat(item.precioUnitario))}</td>
                                <td className="px-3 py-2.5 text-center align-middle">
                                  <button type="button" onClick={() => removeItem(idx)} className="text-slate-300 hover:text-red-500 transition-colors p-1 cursor-pointer" title="Eliminar artículo"><Trash2 className="w-4 h-4 mx-auto" /></button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Extra general notes */}
              {tipoRegistro === 'gasto' && (
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas Adicionales</label>
                  <textarea value={notas} onChange={e => setNotas(e.target.value)} placeholder="Ej. Detalle del gasto, periodo, observaciones de pago..." className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300 h-20 resize-none text-sm"></textarea>
                </div>
              )}

              {/* Footer row: Total, File, Actions */}
              <div className="flex flex-col md:flex-row justify-between items-end gap-6 pt-4 border-t border-slate-100">
                <div className="w-full md:w-1/3">
                  <label className="text-[10px] font-bold text-emerald-600 uppercase italic mb-1 block">Total Cargo</label>
                  <input type="text" readOnly value={`$ ${formatCurrency(totalCalculado)}`} className="w-full bg-emerald-600 text-white font-black text-xl px-4 py-4 rounded-xl outline-none text-center shadow-lg shadow-emerald-200" />
                </div>
                
                <div className="w-full md:w-1/3">
                  {evidencia ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                      <div className="flex items-center gap-2 truncate pr-2">
                        {evidencia.type?.startsWith('image/') ? <ImageIcon className="w-5 h-5 text-blue-500 shrink-0" /> : <FileText className="w-5 h-5 text-rose-500 shrink-0" />}
                        <button
                          type="button"
                          onClick={() => setPreviewFile(evidencia)}
                          className="text-xs font-bold text-slate-600 hover:text-emerald-600 hover:underline truncate text-left cursor-pointer"
                          title="Ver vista previa"
                        >
                          {evidencia.name}
                        </button>
                      </div>
                      <button type="button" onClick={() => setEvidencia(null)} className="text-slate-400 hover:text-red-500 p-1 shrink-0"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center w-full bg-white border-2 border-slate-200 border-dashed rounded-xl p-3 cursor-pointer hover:border-emerald-400 transition-colors">
                      <span className="text-xs font-bold text-slate-500 flex items-center gap-2"><Upload className="w-4 h-4" /> Adjuntar archivo</span>
                      <input type="file" className="hidden" accept="image/*,application/pdf" capture="environment" onChange={async e => {
                        const file = e.target.files[0];
                        if (file) {
                          let fileUrl = ''
                          try {
                            fileUrl = await fileToBase64(file)
                          } catch (err) {
                            fileUrl = URL.createObjectURL(file)
                          }
                          setEvidencia({ name: file.name, type: file.type, url: fileUrl });
                        }
                      }} />
                    </label>
                  )}
                </div>

                <div className="flex gap-2 w-full md:w-1/3">
                  <button type="button" onClick={handleCancel} className="flex-1 bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 cursor-pointer text-sm">CANCELAR</button>
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="flex-1 bg-emerald-600 text-white font-bold py-4 rounded-xl hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg cursor-pointer flex justify-center items-center gap-2 text-sm"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" /> PROCESANDO...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5" /> PROCESAR
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Table */}
      {!showForm && (
        <div id="compras-gastos-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm mt-8 bg-white border border-slate-100">
          <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h4 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider">Ledge Histórico de Compras y Gastos</h4>
              <div className="flex flex-wrap gap-1 mt-2">
                <button
                  type="button"
                  onClick={() => setHistoryFilter('todos')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    historyFilter === 'todos' ? 'bg-slate-900 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Todos ({combinedHistory.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('compras')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    historyFilter === 'compras' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  Compras Insumos
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('gastos')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    historyFilter === 'gastos' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50'
                  }`}
                >
                  Gastos Operativos
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryFilter('cxp')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    historyFilter === 'cxp' ? 'bg-amber-600 text-white shadow-xs' : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  Cuentas por Pagar (Crédito)
                </button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
              <DateFilter onChange={setDateFilter} colorClass="focus:ring-emerald-200" />
              <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
                <button onClick={() => printDataTable('compras-gastos-table-panel', 'Historial de Compras y Gastos')} className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer" title="Imprimir Tabla"><Printer className="w-4 h-4" /></button>
                <button onClick={() => exportTableToExcel('compras-gastos-table-panel', 'Compras_y_Gastos')} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer" title="Exportar a Excel"><FileSpreadsheet className="w-4 h-4" /></button>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto db-scroll">
            <table className="w-full text-left border-collapse text-sm min-w-[800px]">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Fecha</th>
                  <th className="px-6 py-4">Clasificación</th>
                  <th className="px-6 py-4">Concepto / Proveedor</th>
                  <th className="px-6 py-4 text-right">Monto Neto</th>
                  <th className="px-6 py-4 text-right">IVA</th>
                  <th className="px-6 py-4 text-right">Total Cargo</th>
                  <th className="px-6 py-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {sortedHistory.length === 0 ? (
                  <tr><td colSpan="7" className="px-6 py-8 text-center text-slate-400 italic">No hay registros de compras o gastos en este periodo.</td></tr>
                ) : sortedHistory.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 text-slate-500 font-bold">{formatDateES(item.fecha)}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 items-start">
                        <span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${item.badgeClass}`}>
                          {item.badgeText}
                        </span>
                        {item.subcategoria && (
                          <span className="text-[9px] font-extrabold text-indigo-700 max-w-[180px] truncate" title={item.subcategoria}>
                            {item.subcategoria}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-slate-100 text-slate-600 tracking-wider">
                          {item.area || 'Cocina'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-800 text-sm">{item.labelTitle}</div>
                      {item.labelSub && (
                        <div className="text-[10px] text-slate-400 font-bold flex items-center gap-1 mt-1">
                          {item.labelSub}
                          {item.evidencia && (
                            <button
                              type="button"
                              onClick={() => setPreviewFile(item.evidencia)}
                              className="p-1 text-emerald-600 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded cursor-pointer transition-colors inline-flex items-center gap-0.5 ml-1 border border-emerald-100"
                              title="Ver evidencia adjunta"
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                              <span>Ver Adjunto</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-500 font-medium text-right">${formatCurrency(item.monto)}</td>
                    <td className="px-6 py-4 text-slate-400 font-medium text-right">${formatCurrency((item.monto || 0) * ((item.iva || 0) / 100))}</td>
                    <td className="px-6 py-4 font-black text-emerald-600 text-right">${formatCurrency(item.total)}</td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleView(item)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 font-bold text-xs border border-slate-200 hover:border-indigo-200 shadow-2xs"
                          title="Ver Detalle del Documento"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Ver Ficha</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteModal({ open: true, id: item.id, type: item.tipoRegistro })}
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition-all cursor-pointer inline-flex items-center justify-center border border-rose-200 shadow-2xs"
                          title="Eliminar Documento"
                        >
                          <Trash2 className="w-4 h-4 text-rose-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar este registro de ${deleteModal.type === 'gasto' ? 'gasto' : 'compra'}? Esta acción afectará la contabilidad general.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, type: 'compra' })}
      />

      {/* Modal de Vista Previa de Evidencia (PDF / Imagen) */}
      {previewFile && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[120] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-4xl animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="bg-slate-900 px-6 py-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2 truncate">
                {previewFile.type?.startsWith('image/') ? <ImageIcon className="w-5 h-5 text-blue-400 shrink-0" /> : <FileText className="w-5 h-5 text-rose-400 shrink-0" />}
                <span className="text-sm font-bold truncate">{previewFile.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer text-2xl font-bold"
              >
                &times;
              </button>
            </div>

            {/* Content */}
            <div className="p-6 bg-slate-100 flex items-center justify-center min-h-[400px]">
              {previewFile.type?.startsWith('image/') ? (
                <img
                  src={previewFile.url}
                  className="max-w-full max-h-[70vh] rounded-xl object-contain shadow-md"
                  alt={previewFile.name}
                />
              ) : previewFile.type === 'application/pdf' ? (
                <iframe
                  src={previewFile.url}
                  className="w-full h-[70vh] rounded-xl border border-slate-200 shadow-sm"
                  title={previewFile.name}
                />
              ) : (
                <div className="text-center space-y-4 py-10">
                  <FileText className="w-16 h-16 text-slate-400 mx-auto" />
                  <p className="text-slate-600 font-bold text-sm">Este tipo de archivo no admite vista previa directa.</p>
                  <a
                    href={previewFile.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block bg-emerald-600 text-white font-bold px-6 py-2.5 rounded-xl hover:bg-emerald-700 transition-colors shadow-md"
                  >
                    Abrir en nueva pestaña
                  </a>
                </div>
              )}
            </div>
            
            {/* Footer */}
            <div className="px-6 py-4 bg-white border-t border-slate-200 flex justify-end gap-3">
              <a
                href={previewFile.url}
                download={previewFile.name}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition-all inline-flex items-center gap-1.5"
              >
                Descargar Archivo
              </a>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Interactivo de Confirmación y Asociación Inteligente antes de Guardar */}
      {confirmQuickRegModal.open && createPortal(
        <div className="fixed inset-0 w-screen h-screen bg-slate-950/70 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-3xl animate-in zoom-in-95 duration-150 border border-slate-100 flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 px-6 py-4 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-white/20 p-2.5 rounded-2xl font-black text-lg">📦</div>
                <div>
                  <h3 className="text-base font-black text-white">
                    Asociación de Presentaciones Comerciales de Compra ({confirmQuickRegModal.items.length} artículos)
                  </h3>
                  <p className="text-xs text-amber-100 font-medium mt-0.5">
                    Confirma la **Presentación Comercial de Almacén** que se registrará para <strong>{provSearch || 'el proveedor'}</strong> y a qué **Insumo Padre** alimentará.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmQuickRegModal({ open: false, items: [] })}
                className="text-amber-100 hover:text-white p-1 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto db-scroll flex-1">
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Revisa el destino de cada renglón de compra para el proveedor <strong>{provSearch || 'General'}</strong>:
              </p>

              <div className="space-y-4">
                {confirmQuickRegModal.items.map((item, idx) => {
                  const itemWords = extractCoreWords(item.name)
                  
                  const matchingPres = (presentaciones || []).filter(p => {
                    const masterIns = insumos.find(i => i.id === p.insumoId)
                    const pWords = [...extractCoreWords(p.nombre), ...extractCoreWords(masterIns?.nombre)]
                    return itemWords.some(w => pWords.includes(w))
                  })

                  const matchingInsList = (insumos || []).filter(ins => {
                    const iWords = extractCoreWords(ins.nombre)
                    return itemWords.some(w => iWords.includes(w))
                  })

                  const currentChosenIns = (insumos || []).find(i => i.id === item.chosenInsId)
                  const isNew = !item.chosenInsId || item.chosenInsId === 'new'
                  const suggestedIns = item.suggestedIns

                  const setChosen = (val) => {
                    setConfirmQuickRegModal(prev => {
                      const updatedItems = [...prev.items]
                      updatedItems[idx] = { ...updatedItems[idx], chosenInsId: val }
                      return { ...prev, items: updatedItems }
                    })
                  }

                  const defaultTargetInsId = suggestedIns?.id || matchingInsList[0]?.id || (insumos[0]?.id || '')

                  const handleSelectLinkOption = () => {
                    if (defaultTargetInsId) {
                      setChosen(defaultTargetInsId)
                    }
                  }

                  return (
                    <div key={idx} className="bg-slate-50 border border-slate-200/90 rounded-3xl p-5 shadow-2xs space-y-4">
                      {/* Card Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-700 flex items-center justify-center font-black text-base shrink-0 mt-0.5">
                            🛍️
                          </div>
                          <div>
                            <span className="text-[10px] font-black uppercase text-slate-400 block">Artículo Comprado en Factura</span>
                            <h4 className="font-black text-slate-900 text-sm tracking-wide">{item.name}</h4>
                            <span className="text-xs font-bold text-slate-500 block mt-0.5">
                              Cantidad: <strong className="text-slate-800">{item.qty} {item.unit}</strong> &nbsp;•&nbsp; Precio Factura: <strong className="text-emerald-700 font-extrabold">${formatCurrency(item.precioUnitario)}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Selection Summary Pill */}
                        <div>
                          {isNew ? (
                            <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 font-extrabold text-xs flex items-center gap-1.5">
                              ⚡ Se creará NUEVA Presentación e Insumo Padre
                            </span>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-950 border border-emerald-300 font-black text-xs flex items-center gap-1.5">
                              📦 Presentación Comercial ➔ Enlazada a Insumo Padre: {currentChosenIns?.nombre}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Structured 2-Option Radio Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Option 1: Create New */}
                        <div
                          onClick={() => setChosen('new')}
                          className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center gap-3 ${
                            isNew
                              ? 'bg-amber-500/10 border-amber-400 ring-2 ring-amber-300/50 shadow-xs'
                              : 'bg-white border-slate-200 hover:bg-slate-100/70'
                          }`}
                        >
                          <input type="radio" checked={isNew} onChange={() => setChosen('new')} className="w-4 h-4 text-amber-600 accent-amber-600 cursor-pointer" />
                          <div>
                            <span className="font-black text-xs text-slate-900 block">⚡ Registrar como NUEVA Presentación e Insumo Padre</span>
                            <span className="text-[10px] font-semibold text-slate-500 block mt-0.5">Crea el empaque comercial de {provSearch || 'proveedor'} y genera su insumo padre base</span>
                          </div>
                        </div>

                        {/* Option 2: Link to Existing Insumo */}
                        <div
                          onClick={handleSelectLinkOption}
                          className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center gap-3 ${
                            !isNew
                              ? 'bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-300/50 shadow-xs'
                              : 'bg-white border-slate-200 hover:bg-slate-100/70'
                          }`}
                        >
                          <input type="radio" checked={!isNew} onChange={handleSelectLinkOption} className="w-4 h-4 text-emerald-600 accent-emerald-600 cursor-pointer" />
                          <div className="flex-1">
                            <span className="font-black text-xs text-slate-900 block">🔗 Enlazar Presentación Comercial a Insumo Padre Existente</span>
                            <span className="text-[10px] font-semibold text-slate-500 block mt-0.5">Guarda la presentación de {provSearch || 'proveedor'} y actualiza el costo para tus recetas</span>
                          </div>
                        </div>
                      </div>

                      {/* If Link to Existing is active, render a clean, structured selector panel */}
                      {!isNew && (
                        <div className="bg-white border border-emerald-200 p-4 rounded-2xl space-y-3 animate-in fade-in duration-150">
                          <label className="text-[10px] font-black uppercase text-emerald-800 tracking-wider block">
                            Seleccionar Insumo Padre al que alimentará esta compra:
                          </label>

                          {/* Highlighted Recommended Card if available */}
                          {suggestedIns && (
                            <div 
                              onClick={() => setChosen(suggestedIns.id)}
                              className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                                item.chosenInsId === suggestedIns.id
                                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                  : 'bg-emerald-50 text-emerald-950 border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-black text-xs">🎯 Insumo Padre Recomendado:</span>
                                <span className="font-extrabold text-xs">{suggestedIns.nombre}</span>
                              </div>
                              <span className="text-xs font-black shrink-0">${formatCurrency(suggestedIns.costo || 0)} / {suggestedIns.unidad}</span>
                            </div>
                          )}

                          {/* Clean Scoped Dropdown Menu */}
                          <select
                            value={item.chosenInsId}
                            onChange={e => setChosen(e.target.value)}
                            className="w-full text-xs font-bold px-3.5 py-2.5 rounded-xl outline-none bg-slate-50 border border-slate-300 focus:border-emerald-500 focus:bg-white text-slate-800 cursor-pointer"
                          >
                            <optgroup label="Insumos Padre Coincidentes por Palabra Base">
                              {matchingInsList.map(ins => (
                                <option key={ins.id} value={ins.id}>
                                  🥩 {ins.nombre} (${formatCurrency(ins.costo || 0)} / {ins.unidad})
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="─── Todos los demás Insumos Padre del Catálogo ───">
                              {(insumos || []).map(ins => (
                                <option key={`all_${ins.id}`} value={ins.id}>
                                  {ins.nombre} (${formatCurrency(ins.costo || 0)} / {ins.unidad})
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
                <div className="text-blue-600 font-bold text-base mt-0.5">💡</div>
                <p className="text-xs text-blue-900 font-semibold leading-relaxed">
                  <strong>Transparencia en Almacén:</strong> Al guardar la compra, el sistema registrará la <strong>Presentación Comercial de Almacén</strong> con el proveedor {provSearch || 'seleccionado'} y actualizará el costo unitario del <strong>Insumo Padre</strong> para que todas tus recetas en el menú se recalculen con el margen exacto.
                </p>
              </div>
            </div>

            <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmQuickRegModal({ open: false, items: [] })}
                className="px-5 py-3 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-all cursor-pointer"
              >
                ✕ Cancelar y Seguir Editando
              </button>
              <button
                type="button"
                onClick={handleConfirmQuickReg}
                className="px-6 py-3 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-md cursor-pointer flex items-center gap-2"
              >
                <span>✓ Confirmar Asociaciones y Guardar Compra</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal de Visualización / Ficha de Documento */}
      {viewModal.open && viewModal.doc && createPortal(
        <div className="fixed inset-0 w-screen h-screen bg-slate-950/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-2xl animate-in zoom-in-95 duration-150 border border-slate-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-6 py-5 flex items-center justify-between text-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/20 border border-emerald-400/30 rounded-2xl">
                  <Receipt className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                      viewModal.doc.tipoRegistro === 'gasto' ? 'bg-indigo-500/30 text-indigo-300' : 'bg-emerald-500/30 text-emerald-300'
                    }`}>
                      {viewModal.doc.tipoRegistro === 'gasto' ? 'Gasto Operativo' : 'Compra Insumos'}
                    </span>
                    <span className="text-xs text-slate-400 font-bold">{formatDateES(viewModal.doc.fecha)}</span>
                  </div>
                  <h3 className="font-black text-lg tracking-wide mt-0.5 text-white">{viewModal.doc.concepto || 'Sin Folio / Concepto'}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewModal({ open: false, doc: null })}
                className="text-slate-400 hover:text-white p-2 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Body Details */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 db-scroll">
              {/* Info Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Proveedor / Entidad</span>
                  <span className="text-xs font-black text-slate-800 truncate block">{viewModal.doc.prov || 'General'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Área Operativa</span>
                  <span className="text-xs font-black text-slate-800 truncate block">{viewModal.doc.area || 'Cocina'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Condición Pago</span>
                  <span className={`text-xs font-black truncate block ${viewModal.doc.estadoPago === 'Pendiente' ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {viewModal.doc.estadoPago === 'Pendiente' ? 'Crédito (CXP)' : 'Contado (Pagado)'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Total Cargo</span>
                  <span className="text-sm font-black text-emerald-700 block">${formatCurrency(viewModal.doc.total)}</span>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="flex justify-between items-center px-4 py-3 bg-emerald-50/60 rounded-xl border border-emerald-100 text-xs">
                <div>
                  <span className="font-bold text-slate-600">Subtotal Neto: </span>
                  <strong className="text-slate-900">${formatCurrency(viewModal.doc.monto)}</strong>
                </div>
                <div>
                  <span className="font-bold text-slate-600">IVA ({viewModal.doc.iva || 0}%): </span>
                  <strong className="text-slate-900">${formatCurrency((viewModal.doc.monto || 0) * ((viewModal.doc.iva || 0) / 100))}</strong>
                </div>
                <div>
                  <span className="font-bold text-slate-600">Total: </span>
                  <strong className="text-emerald-700 font-black text-sm">${formatCurrency(viewModal.doc.total)}</strong>
                </div>
              </div>

              {/* Extracted Items Breakdown */}
              {Array.isArray(viewModal.doc.extractedItems) && viewModal.doc.extractedItems.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-amber-500" /> Desglose de Artículos Comprados ({viewModal.doc.extractedItems.length})
                  </h4>
                  <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-2.5">Artículo / Insumo</th>
                          <th className="px-4 py-2.5 text-center">Cant. / U.</th>
                          <th className="px-4 py-2.5 text-right">Precio U.</th>
                          <th className="px-4 py-2.5 text-right">Importe Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                        {viewModal.doc.extractedItems.map((it, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-bold text-slate-800">{it.name || 'S/N'}</td>
                            <td className="px-4 py-2.5 text-center">{it.qty || 1} {it.unit || 'pz'}</td>
                            <td className="px-4 py-2.5 text-right">${formatCurrency(it.precioUnitario)}</td>
                            <td className="px-4 py-2.5 text-right font-black text-emerald-600">${formatCurrency((it.qty || 1) * (it.precioUnitario || 0))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Attached Evidence */}
              {viewModal.doc.evidencia && (
                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-2">
                    <Paperclip className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-slate-700">{viewModal.doc.evidencia.name || 'Evidencia Adjunta'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewFile(viewModal.doc.evidencia)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
                  >
                    Ver Adjunto
                  </button>
                </div>
              )}

              {/* Notes */}
              {viewModal.doc.notas && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-950">
                  <strong className="font-bold block mb-0.5">Notas / Observaciones:</strong>
                  <p>{viewModal.doc.notas}</p>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={() => setViewModal({ open: false, doc: null })}
                className="px-5 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition-all cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  const itemToEdit = viewModal.doc
                  setViewModal({ open: false, doc: null })
                  handleEdit(itemToEdit)
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition-all shadow-md shadow-indigo-100 flex items-center gap-2 cursor-pointer uppercase tracking-wider"
              >
                <Pencil className="w-4 h-4" /> Editar Documento
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Global Datalist for Units of Measure */}
      <datalist id="unidades-global-list">
        <option value="kg" />
        <option value="gr" />
        <option value="lt" />
        <option value="ml" />
        <option value="pz" />
        <option value="manojo" />
        <option value="bolsa" />
        <option value="caja" />
        <option value="paquete" />
        <option value="bidón" />
        <option value="lata" />
        <option value="pieza" />
        <option value="cubeta" />
      </datalist>
    </div>
  )
}
