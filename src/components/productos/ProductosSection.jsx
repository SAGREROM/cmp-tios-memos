import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import PriceHistoryModal from '../common/PriceHistoryModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Copy, Eye, Utensils, BarChart2, Image as ImageIcon, Upload, X } from 'lucide-react'

export default function ProductosSection() {
  const {
    productos,
    insumos,
    subRecetas,
    areas,
    addProducto,
    updateProducto,
    deleteItem,
    showMessage,
    perfilNegocio
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)
  const [formTab, setFormTab] = useState('comercial') // 'comercial' or 'receta'

  const [nombre, setNombre] = useState('')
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
  const parsedPrecio = parseFloat(precio) || 0
  const parsedIva = parseFloat(iva) || 0

  const getInsumoUnitCost = (ins) => {
    if (!ins) return 0
    return parseFloat(ins.costoPromedio || ins.costoBase || ins.costoUltimo || ins.costoNeto || ins.costo || 0)
  }

  const costoReceta = items.reduce((sum, item) => {
    if (item.tipo === 'ins') {
      const ins = insumos.find(i => i.id === item.id)
      const costo = getInsumoUnitCost(ins)
      return sum + costo * item.cantidad
    } else if (item.tipo === 'sub') {
      const sub = subRecetas.find(s => s.id === item.id)
      const costo = sub ? parseFloat(sub.costoUnitario || 0) : 0
      return sum + costo * item.cantidad
    }
    return sum
  }, 0)

  const precioSinIva = parsedPrecio / (1 + parsedIva / 100)
  const foodCost = precioSinIva > 0 ? (costoReceta / precioSinIva) * 100 : 0
  const margen = 100 - foodCost
  const margenDinero = precioSinIva - costoReceta

  // SVG circle calculations
  const radius = 90
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (circumference * Math.max(0, Math.min(100, foodCost))) / 100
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
    setFormTab('comercial')
    setShowForm(true)
    setTimeout(scrollToTop, 50)
  }

  function handleView(prod) {
    setEditingId(prod.id)
    setViewOnly(true)
    setNombre(prod.nombre)
    setImagen(prod.imagen || '')
    setArea(prod.area || 'Cocina')
    setPrecio(prod.precio)
    setIva(prod.iva !== undefined ? prod.iva : 16)
    setProcedimiento(prod.procedimiento || '')
    setItems(prod.items || [])
    setCompuesto(prod.compuesto || false)
    setExtras(prod.extras || [])
    setCambios(prod.cambios || [])
    setPreferencias(prod.preferencias || [])
    setFormTab('comercial')
    setShowForm(true)
    setTimeout(scrollToTop, 50)
  }

  function handleEditProd(prod) {
    setEditingId(prod.id)
    setViewOnly(false)
    setNombre(prod.nombre)
    setImagen(prod.imagen || '')
    setArea(prod.area || 'Cocina')
    setPrecio(prod.precio)
    setIva(prod.iva !== undefined ? prod.iva : 16)
    setProcedimiento(prod.procedimiento || '')
    setItems(prod.items || [])
    setCompuesto(prod.compuesto || false)
    setExtras(prod.extras || [])
    setCambios(prod.cambios || [])
    setPreferencias(prod.preferencias || [])
    setFormTab('comercial')
    setShowForm(true)
    setTimeout(scrollToTop, 50)
  }

  function handleEdit() {
    setViewOnly(false)
    setTimeout(scrollToTop, 50)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setViewOnly(false)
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
    const exists = items.some(it => it.id === item.id && it.tipo === item.tipo)
    if (exists) {
      showMessage('Este elemento ya está agregado a la receta.')
      setShowSearchModal(false)
      return
    }

    setItems(prev => [...prev, { id: item.id, tipo: item.tipo, cantidad: 1 }])
    setShowSearchModal(false)
    setSearchQuery('')
  }

  function handleRemoveItem(id, tipo) {
    setItems(prev => prev.filter(item => !(item.id === id && item.tipo === tipo)))
  }

  function handleQtyChange(id, tipo, qtyVal) {
    const qty = parseFloat(qtyVal) || 0
    setItems(prev => prev.map(item =>
      item.id === id && item.tipo === tipo ? { ...item, cantidad: qty } : item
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
    const data = {
      nombre,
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
      items,
      compuesto,
      extras,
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
      let name = 'Eliminado'
      let unit = ''
      let costo = 0
      let typeLabel = ''

      if (item.tipo === 'ins') {
        const ins = insumos.find(i => i.id === item.id)
        if (ins) {
          name = ins.nombre
          unit = ins.unidad
          costo = getInsumoUnitCost(ins)
          typeLabel = 'Insumo'
        }
      } else if (item.tipo === 'sub') {
        const sub = subRecetas.find(s => s.id === item.id)
        if (sub) {
          name = sub.nombre
          unit = sub.unidad
          costo = sub.costoUnitario
          typeLabel = 'Sub-Receta'
        }
      }

      const subtotal = costo * item.cantidad

      return `<tr>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:left;">
          <strong>${name}</strong> <span style="font-size: 10px; color: #777;">(${typeLabel})</span>
        </td>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:center;">${item.cantidad.toFixed(2)} ${unit}</td>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:right;">$${formatCurrency(costo)}</td>
        <td style="padding:10px; border-bottom:1px solid #ddd; text-align:right; font-weight:bold;">$${formatCurrency(subtotal)}</td>
      </tr>`
    }).join('')

    printContainer.innerHTML = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; padding: 15px;">
        <h1 style="font-size: 20px; font-weight: bold; text-transform: uppercase; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 5px;">Receta de Menú (Plato Final)</h1>
        <h2 style="font-size: 24px; font-weight: bold; color: #000; margin-bottom: 20px;">${nombre}</h2>
        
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

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 13px;">
          <thead>
            <tr style="background-color: #f5f5f5;">
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: left; font-weight: bold; text-transform: uppercase;">Ingrediente</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: center; font-weight: bold; text-transform: uppercase; width: 15%;">Cantidad</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Costo Unit.</th>
              <th style="padding: 10px; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: right; font-weight: bold; text-transform: uppercase; width: 20%;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 14px; border-top: 2px solid #000;">COSTO INGREDIENTES:</td>
              <td style="padding: 15px 10px; text-align: right; font-weight: bold; font-size: 16px; border-top: 2px solid #000; color: #dc2626;">$${formatCurrency(costoReceta)}</td>
            </tr>
          </tfoot>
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

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={handleNew}
          className="bg-slate-900 text-white font-bold px-6 py-3 rounded-xl hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2 cursor-pointer"
        >
          <span>+</span> NUEVO PRODUCTO
        </button>
      </div>

      {/* Form Panel */}
      {showForm && (
        <div className="animate-in">
          <header className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center gap-4">
              <h3 className="font-bold text-xl text-slate-800">
                {editingId ? (viewOnly ? 'Ficha de Plato' : 'Editar Plato') : 'Nuevo Plato'}
              </h3>
              <div className="flex gap-2">
                {viewOnly && (
                  <>
                    <button
                      onClick={handlePrintProd}
                      className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-slate-800 transition-colors shadow flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> IMPRIMIR RECETA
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
                onClick={() => setFormTab('comercial')}
                className={`px-8 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  formTab === 'comercial' ? 'bg-white shadow text-slate-900' : 'text-slate-500'
                }`}
              >
                COMERCIAL
              </button>
              <button
                type="button"
                onClick={() => setFormTab('receta')}
                className={`px-8 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  formTab === 'receta' ? 'bg-white shadow text-slate-900' : 'text-slate-500'
                }`}
              >
                ESTRUCTURA DE RECETA
              </button>
              <button
                type="button"
                onClick={() => setFormTab('personalizacion')}
                className={`px-8 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  formTab === 'personalizacion' ? 'bg-white shadow text-slate-900' : 'text-slate-500'
                }`}
              >
                PERSONALIZACIÓN
              </button>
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
                        <circle cx="112" cy="112" r={radius} stroke="#f1f5f9" stroke-width="16" fill="transparent" />
                        <circle
                          cx="112"
                          cy="112"
                          r={radius}
                          stroke={circleColor}
                          stroke-width="16"
                          fill="transparent"
                          stroke-dasharray={circumference}
                          stroke-dashoffset={strokeDashoffset}
                          stroke-linecap="round"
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
                  <div className="bg-white border border-blue-200 p-6 rounded-2xl text-center min-w-[200px] shadow-sm">
                    <p className="text-[10px] text-blue-600 font-bold uppercase mb-1 tracking-widest">
                      Costo Total Material
                    </p>
                    <p className="text-3xl font-black text-blue-600">${formatCurrency(costoReceta)}</p>
                  </div>
                </div>
                <div className="p-0 overflow-x-auto">
                  <table className="w-full text-left min-w-[600px]">
                    <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                      <tr>
                        <th className="px-8 py-4">Ingrediente / Sub-receta</th>
                        <th className="px-8 py-4">Tipo</th>
                        <th className="px-8 py-4 text-center">Cantidad</th>
                        <th className="px-8 py-4 text-right">Costo Unit.</th>
                        <th className="px-8 py-4 text-right">Subtotal</th>
                        {!viewOnly && <th className="px-8 py-4 text-right">Acción</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={viewOnly ? 5 : 6} className="px-8 py-10 text-center text-slate-400 italic">
                            No se han añadido ingredientes a esta receta. Utilice "+ Agregar Ingrediente" abajo.
                          </td>
                        </tr>
                      ) : (
                        items.map(item => {
                          let name = 'Eliminado'
                          let unit = ''
                          let costo = 0
                          let typeLabel = ''
                          let badgeBg = ''

                          if (item.tipo === 'ins') {
                            const ins = insumos.find(i => i.id === item.id)
                            if (ins) {
                              name = ins.nombre
                              unit = ins.unidad
                              costo = getInsumoUnitCost(ins)
                              typeLabel = 'Insumo'
                              badgeBg = 'bg-slate-100 text-slate-600'
                            }
                          } else if (item.tipo === 'sub') {
                            const sub = subRecetas.find(s => s.id === item.id)
                            if (sub) {
                              name = sub.nombre
                              unit = sub.unidad
                              costo = sub.costoUnitario
                              typeLabel = 'Sub-Receta'
                              badgeBg = 'bg-amber-100 text-amber-700'
                            }
                          }

                          const subtotal = costo * item.cantidad

                          return (
                            <tr key={`${item.tipo}_${item.id}`} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-8 py-4 font-bold text-slate-700">{name}</td>
                              <td className="px-8 py-4">
                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${badgeBg}`}>
                                  {typeLabel}
                                </span>
                              </td>
                              <td className="px-8 py-4 text-center">
                                {viewOnly ? (
                                  <span className="font-bold text-slate-800">
                                    {item.cantidad} <span className="text-[10px] text-slate-400 uppercase font-normal">{unit}</span>
                                  </span>
                                ) : (
                                  <div className="flex items-center justify-center gap-1">
                                    <input
                                      type="number"
                                      step="any"
                                      value={item.cantidad}
                                      onChange={e => handleQtyChange(item.id, item.tipo, e.target.value)}
                                      className="w-20 bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg text-center outline-none focus:border-blue-400 font-bold"
                                      min="0"
                                      required
                                    />
                                    <span className="text-slate-400 font-semibold text-xs uppercase">{unit}</span>
                                  </div>
                                )}
                              </td>
                              <td className="px-8 py-4 text-slate-500 font-medium text-right">
                                ${formatCurrency(costo)}
                              </td>
                              <td className="px-8 py-4 font-bold text-slate-800 text-right">
                                ${formatCurrency(subtotal)}
                              </td>
                              {!viewOnly && (
                                <td className="px-8 py-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveItem(item.id, item.tipo)}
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
                <th className="px-6 py-4 border-b">Precio Venta</th>
                <th className="px-6 py-4 border-b">Costo Receta</th>
                <th className="px-6 py-4 border-b">Food Cost</th>
                <th className="px-6 py-4 border-b">Margen %</th>
                <th className="px-6 py-4 border-b text-emerald-600 font-black">Utilidad Limpia ($)</th>
                <th className="px-6 py-4 border-b">Ventas</th>
                <th className="px-6 py-4 border-b text-right no-print">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProductos.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-8 text-center text-slate-400 italic">
                    No hay platos registrados en el menú.
                  </td>
                </tr>
              ) : (
                filteredProductos.map(p => {
                  const currentDynamicCost = (p.items && p.items.length > 0)
                    ? p.items.reduce((sum, item) => {
                        if (item.tipo === 'ins') {
                          const ins = insumos.find(i => i.id === item.id)
                          const unitCost = ins ? getInsumoUnitCost(ins) : 0
                          return sum + unitCost * (item.cantidad || 0)
                        } else if (item.tipo === 'sub') {
                          const sub = subRecetas.find(s => s.id === item.id)
                          const unitCost = sub ? parseFloat(sub.costoUnitario || 0) : 0
                          return sum + unitCost * (item.cantidad || 0)
                        }
                        return sum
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
                      <td className="px-6 py-4 font-bold text-slate-900">
                        ${formatCurrency(p.precio)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-800">${formatCurrency(currentDynamicCost)} <span className="text-[9px] text-emerald-600 font-bold uppercase">(En Vivo)</span></div>
                        {p.costoReceta && Math.abs(p.costoReceta - currentDynamicCost) > 0.01 && (
                          <div className="text-[10px] text-slate-400 line-through">${formatCurrency(p.costoReceta)} Anterior</div>
                        )}
                      </td>
                      <td className={`px-6 py-4 ${fcColor}`}>
                        <span className={`px-2 py-1 rounded-lg ${bgTag}`}>
                          {realTimeFoodCost.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500 font-bold">
                        {realTimeMargen.toFixed(1)}%
                      </td>
                      <td className="px-6 py-4 font-black text-emerald-600 bg-emerald-50/40 text-sm">
                        ${formatCurrency(utilidadLimpiaVal)}
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-500">
                        {p.ventas || 0}
                      </td>
                      <td className="px-6 py-4 text-right space-x-2 no-print">
                        <button
                          onClick={() => setPriceChartModal({ open: true, producto: p })}
                          className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1"
                          title="Ver Gráfica de Variación de Costo"
                        >
                          <BarChart2 className="w-3.5 h-3.5" /> Historial
                        </button>
                        <button
                          onClick={() => handleEditProd(p)}
                          className="bg-amber-50 text-amber-700 hover:bg-amber-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                          title="Editar Receta y Parámetros"
                        >
                          <Pencil className="w-3.5 h-3.5" /> EDITAR
                        </button>
                        <button
                          onClick={() => handleView(p)}
                          className="text-slate-400 hover:text-blue-500 transition-colors ml-1 cursor-pointer inline-flex items-center p-1.5 rounded-lg hover:bg-slate-100"
                          title="Vista Previa / Ficha Técnica"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDuplicate(p)}
                          className="text-slate-400 hover:text-emerald-500 transition-colors ml-1 cursor-pointer inline-flex items-center p-1.5 rounded-lg hover:bg-slate-100"
                          title="Duplicar Producto"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => confirmDeleteProd(p)}
                          className="text-slate-400 hover:text-red-500 transition-colors ml-1 cursor-pointer inline-flex items-center p-1.5 rounded-lg hover:bg-slate-100"
                          title="Eliminar Producto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
              value={extra.cantidad || ''}
              onChange={e => {
                onChange({
                  ...extra,
                  cantidad: parseFloat(e.target.value) || 0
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
            value={extra.precio || ''}
            disabled={viewOnly || !extra.insumoId}
            onChange={e => {
              onChange({
                ...extra,
                precio: parseFloat(e.target.value) || 0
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
