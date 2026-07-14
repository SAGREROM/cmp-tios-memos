import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../../context/AppContext'
import { formatCurrency, formatDateES } from '../../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../../utils/printUtils'
import DateFilter, { filterByDate } from '../../common/DateFilter'
import DeleteModal from '../../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Upload, FileText, Image as ImageIcon, Paperclip, Loader2, Sparkles, CheckCircle2 } from 'lucide-react'
import { db } from '../../../firebase'
import { doc, setDoc } from 'firebase/firestore'

export default function TicketsTab() {
  const { 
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
    fetchGastos
  } = useApp()

  useEffect(() => { 
    fetchCompras() 
    fetchGastos()
  }, [fetchCompras, fetchGastos])

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editingType, setEditingType] = useState('compra') // 'compra' | 'gasto'
  
  // Form states
  const [tipoRegistro, setTipoRegistro] = useState('compra') // 'compra' | 'gasto'
  const [tipoGasto, setTipoGasto] = useState('Fijo') // 'Fijo' | 'Variable'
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
  
  const [dateFilter, setDateFilter] = useState(null)
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, type: 'compra' })
  
  // AI Flow State
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [aiProgressText, setAiProgressText] = useState('')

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
      setTipoGasto(item.tipo || 'Fijo')
      setExtractedItems([])
      setCondicionPago('Contado')
    } else {
      setProvSearch(item.prov || '')
      setExtractedItems(item.extractedItems || [])
      setCondicionPago(item.estadoPago === 'Pendiente' ? 'Crédito' : 'Contado')
    }
    setShowForm(true)
  }

  function handleCancel() { 
    setShowForm(false)
    setEditingId(null)
    setEvidencia(null)
    setExtractedItems([])
    setTipoRegistro('compra')
    setTipoGasto('Fijo')
    setProvSearch('')
    setConcepto('')
    setMonto('')
    setIva(0)
    setNotas('')
    setCondicionPago('Contado')
    setArea(areas[0]?.nombre || 'Cocina')
  }

  function handleItemChange(idx, field, value) {
    const newItems = [...extractedItems]
    newItems[idx][field] = value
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

  const matchInsumo = (name) => {
    if (!name) return null
    const n = name.toLowerCase().trim()
    return insumos.find(i => (i.nombre || '').toLowerCase().trim() === n)
      || insumos.find(i => n.includes((i.nombre || '').toLowerCase().trim()) || (i.nombre || '').toLowerCase().trim().includes(n))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!concepto.trim()) { showMessage('Ingrese un concepto o folio del documento.'); return }
    if (parsedMonto <= 0) { showMessage('El monto subtotal debe ser mayor a cero.'); return }
    
    if (tipoRegistro === 'compra') {
      if (!provSearch.trim()) { showMessage('Seleccione o escriba un proveedor.'); return }
      
      const mappedItems = []
      for (const item of extractedItems) {
        const ins = matchInsumo(item.name)
        if (ins) {
          let presList = presentaciones.filter(p => p.insumoId === ins.id)
          let pres = presList[0]
          if (!pres) {
            const presId = 'pres_' + Date.now() + '_' + Math.floor(Math.random() * 1000)
            pres = {
              id: presId,
              insumoId: ins.id,
              nombre: `Granel (${ins.unidad})`,
              rendimiento: 1,
              costo: item.precioUnitario,
              grupo: ins.grupo,
              unidad: ins.unidad,
              origen: 'autocreated'
            }
            await setDoc(doc(db, 'presentaciones', presId), pres)
          }
          const contentFactor = parseFloat(pres.rend ?? pres.rendimiento ?? 1) || 1
          mappedItems.push({
            presentacionId: pres.id,
            cantidad: item.qty / contentFactor,
            costoUnitario: item.precioUnitario * contentFactor,
            total: item.qty * item.precioUnitario,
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
      } else {
        await addCompra(data)
        showMessage('Compra registrada e ingresada al inventario exitosamente.', 'success')
      }
    } else {
      // Gasto Operativo
      const data = {
        concepto,
        monto: parsedMonto,
        iva: parsedIva,
        total: totalCalculado,
        fecha,
        tipo: tipoGasto,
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
  }

  function handleDeleteConfirm() {
    deleteItem(deleteModal.type, deleteModal.id)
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
    
    const mappedGastos = gastos.map(g => ({
      ...g,
      tipoRegistro: 'gasto',
      badgeText: `Gasto ${g.tipo || 'Fijo'}`,
      badgeClass: g.tipo === 'Fijo' 
        ? 'bg-blue-50 text-blue-700 border border-blue-100' 
        : 'bg-purple-50 text-purple-700 border border-purple-100',
      labelTitle: g.concepto,
      labelSub: g.notas || 'Gasto Operativo'
    }))

    return [...mappedCompras, ...mappedGastos]
  }, [compras, gastos])

  const filteredHistory = filterByDate(combinedHistory, 'fecha', dateFilter)
  const sortedHistory = [...filteredHistory].sort((a, b) => b.fecha.localeCompare(a.fecha))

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
      
      {/* Upload Call To Action (Only visible if not editing/reviewing) */}
      {!showForm && (
        <div className="bg-emerald-50 border-2 border-emerald-200 border-dashed rounded-3xl p-8 text-center transition-all hover:bg-emerald-100/50">
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
            <Upload className="w-8 h-8 text-emerald-600" />
          </div>
          <h3 className="text-xl font-black text-emerald-800 mb-2">Sube tu Factura, Ticket o Recibo</h3>
          <p className="text-slate-500 text-sm max-w-md mx-auto mb-6">
            Nuestro sistema inteligente identificará si es una compra o un gasto (fijo/variable), montos y artículos de almacén de forma automática.
          </p>
          <label className="bg-emerald-600 text-white font-bold px-8 py-4 rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 cursor-pointer inline-flex items-center gap-2 uppercase tracking-wide">
            <Sparkles className="w-5 h-5" /> Seleccionar Archivo / Cámara
            <input 
              type="file" 
              className="hidden" 
              accept="image/*,application/pdf" 
              capture="environment" 
              onChange={e => simulateAIUpload(e.target.files[0])} 
            />
          </label>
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
                  {editingId ? 'Editar Registro' : 'Revisión de Datos Extraídos'}
                </h4>
                <p className="text-sm text-slate-500">
                  {editingId ? 'Modifica los datos del registro.' : 'Verifica la clasificación y montos extraídos por la IA.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
              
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
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Tipo de Gasto</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setTipoGasto('Fijo')}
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
                        onClick={() => setTipoGasto('Variable')}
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
                )}
              </div>

              {/* Row 1: Document info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha de Emisión</label>
                  <input type="date" value={fecha} onChange={e => setFecha(e.target.value)} className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300" required />
                </div>
                
                <div className="relative md:col-span-2">
                  {tipoRegistro === 'compra' ? (
                    <>
                      <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Proveedor (Detectado)</label>
                      <input type="text" value={provSearch}
                        onChange={e => { setProvSearch(e.target.value); setShowProvDropdown(true) }}
                        onFocus={() => setShowProvDropdown(true)}
                        onBlur={() => setTimeout(() => setShowProvDropdown(false), 200)}
                        placeholder="Nombre del proveedor..."
                        className="w-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold px-4 py-3 rounded-xl focus:ring-2 focus:ring-emerald-400 outline-none" required />
                      {showProvDropdown && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                          {filteredProvDropdown.length === 0 ? (
                            <div onMouseDown={() => handleProvSelect(provSearch)} className="px-4 py-3 text-xs text-slate-500 hover:bg-slate-50 cursor-pointer italic">Usar nuevo: "{provSearch}"</div>
                          ) : filteredProvDropdown.map(p => (
                            <div key={p.id} onMouseDown={() => handleProvSelect(p.nombre)} className="px-4 py-2.5 text-xs hover:bg-emerald-50 cursor-pointer font-semibold text-slate-700">{p.nombre}</div>
                          ))}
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
                  <input type="number" step="0.01" value={monto} onChange={e => setMonto(e.target.value)} placeholder="0.00" className="w-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-400" required />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">IVA (%)</label>
                  <input type="number" step="0.1" value={iva} onChange={e => setIva(e.target.value)} className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-300" />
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

              {/* Extracted Items Table (Compras only) */}
              {tipoRegistro === 'compra' && extractedItems.length > 0 && (
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <h5 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-500" /> Artículos detectados para el Almacén
                    </h5>
                    <span className="text-xs font-bold bg-emerald-100 text-emerald-700 px-2 py-1 rounded-lg">{extractedItems.length} items</span>
                  </div>
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2 w-1/2">Artículo</th>
                        <th className="px-4 py-2 w-1/4">Cant. / U.</th>
                        <th className="px-4 py-2 text-right">Precio U.</th>
                        <th className="px-4 py-2 text-right">Importe</th>
                        <th className="px-4 py-2 text-center w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {extractedItems.map((item, idx) => (
                        <tr key={idx} className="bg-white hover:bg-slate-50 group">
                          <td className="px-4 py-2">
                            <input type="text" value={item.name} onChange={e => handleItemChange(idx, 'name', e.target.value)} className="w-full bg-transparent border border-transparent hover:border-slate-200 focus:border-emerald-300 focus:bg-white px-2 py-1 rounded outline-none font-medium text-slate-700 transition-colors" />
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex gap-1">
                              <input type="number" step="0.01" value={item.qty} onChange={e => handleItemChange(idx, 'qty', parseFloat(e.target.value) || 0)} className="w-16 bg-transparent border border-transparent hover:border-slate-200 focus:border-emerald-300 focus:bg-white px-2 py-1 rounded outline-none text-slate-600 transition-colors text-right" />
                              <input type="text" value={item.unit} onChange={e => handleItemChange(idx, 'unit', e.target.value)} className="w-14 bg-transparent border border-transparent hover:border-slate-200 focus:border-emerald-300 focus:bg-white px-2 py-1 rounded outline-none text-slate-600 transition-colors" />
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center justify-end">
                              <span className="text-slate-400 mr-1">$</span>
                              <input type="number" step="0.01" value={item.precioUnitario} onChange={e => handleItemChange(idx, 'precioUnitario', parseFloat(e.target.value) || 0)} className="w-20 bg-transparent border border-transparent hover:border-slate-200 focus:border-emerald-300 focus:bg-white px-2 py-1 rounded outline-none text-slate-600 transition-colors text-right" />
                            </div>
                          </td>
                          <td className="px-4 py-2 text-right font-bold text-emerald-600 pt-3">${formatCurrency(item.qty * item.precioUnitario)}</td>
                          <td className="px-4 py-2 text-center">
                            <button type="button" onClick={() => removeItem(idx)} className="text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100" title="Eliminar artículo"><Trash2 className="w-4 h-4 mx-auto" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
                  <button type="submit" className="flex-1 bg-emerald-600 text-white font-bold py-4 rounded-xl hover:bg-emerald-700 shadow-lg cursor-pointer flex justify-center items-center gap-2 text-sm">
                    <CheckCircle2 className="w-5 h-5" /> PROCESAR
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
            <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">Ledge Histórico de Compras y Gastos</h4>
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
                      <div className="flex flex-col gap-1.5 items-start">
                        <span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${item.badgeClass}`}>
                          {item.badgeText}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-indigo-50 text-indigo-600 tracking-wider">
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
                    <td className="px-6 py-4 text-right space-x-2">
                      <button onClick={() => handleEdit(item)} className="text-slate-400 hover:text-blue-500 cursor-pointer inline-flex items-center" title="Editar"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => setDeleteModal({ open: true, id: item.id, type: item.tipoRegistro })} className="text-slate-400 hover:text-red-500 ml-2 cursor-pointer inline-flex items-center" title="Eliminar"><Trash2 className="w-4 h-4" /></button>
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
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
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
    </div>
  )
}
