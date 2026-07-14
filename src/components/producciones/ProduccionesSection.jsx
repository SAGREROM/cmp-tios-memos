import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Plus, AlertCircle, Eye } from 'lucide-react'

const generateTempId = () => Date.now() + Math.random().toString(36).substr(2, 9)

export default function ProduccionesSection() {
  const {
    subRecetas,
    producciones,
    addProduccion,
    deleteItem,
    showMessage,
    fetchProducciones,
    insumos // We need insumos to find ingredient names!
  } = useApp()

  useEffect(() => {
    fetchProducciones()
  }, [fetchProducciones])

  // Form states
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [subRecetaId, setSubRecetaId] = useState('')
  const [recipeSearch, setRecipeSearch] = useState('')
  const [showRecipeDropdown, setShowRecipeDropdown] = useState(false)
  const [cantidad, setCantidad] = useState('')
  const [notas, setNotas] = useState('')
  const [tempBatchList, setTempBatchList] = useState([])

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })
  const [showViewingModal, setShowViewingModal] = useState(false)
  const [viewingProd, setViewingProd] = useState(null)

  const selectedSub = subRecetas.find(s => s.id === subRecetaId)
  const parsedCantidad = parseFloat(cantidad) || 0

  const filteredSubRecetas = useMemo(() => {
    return subRecetas.filter(sub =>
      (sub.nombre || '').toLowerCase().includes(recipeSearch.toLowerCase())
    )
  }, [subRecetas, recipeSearch])

  function handleAddTempItem(e) {
    e.preventDefault()
    if (!subRecetaId) {
      showMessage('Selecciona una sub-receta de la lista.')
      return
    }
    if (parsedCantidad <= 0) {
      showMessage('La cantidad producida debe ser mayor a cero.')
      return
    }

    const newItem = {
      idTemp: generateTempId(),
      fecha,
      subRecetaId,
      subRecetaNombre: selectedSub.nombre,
      cantidad: cantidad, // Raw string value for input editing
      unidad: selectedSub.unidad || 'L',
      costoUnitario: selectedSub.costoUnitario || 0,
      notas
    }

    setTempBatchList(prev => [...prev, newItem])
    
    // Reset form
    setSubRecetaId('')
    setRecipeSearch('')
    setCantidad('')
    setNotas('')
    showMessage('Lote agregado a la lista.')
  }

  function handleRemoveTempItem(idTemp) {
    setTempBatchList(prev => prev.filter(x => x.idTemp !== idTemp))
  }

  function handleUpdateTempQty(idTemp, newQtyVal) {
    setTempBatchList(prev => prev.map(item =>
      item.idTemp === idTemp
        ? { ...item, cantidad: newQtyVal }
        : item
    ))
  }

  const handleRegisterAll = async () => {
    if (tempBatchList.length === 0) return

    const items = tempBatchList.map(item => {
      const parsedQty = parseFloat(item.cantidad) || 0
      return {
        subRecetaId: item.subRecetaId,
        subRecetaNombre: item.subRecetaNombre,
        cantidad: parsedQty,
        unidad: item.unidad,
        costoUnitario: item.costoUnitario,
        totalCosto: (item.costoUnitario || 0) * parsedQty,
        notas: item.notas
      }
    }).filter(item => item.cantidad > 0)

    if (items.length === 0) {
      showMessage('Ingrese una cantidad válida para registrar las producciones.')
      return
    }

    const data = {
      fecha: tempBatchList[0].fecha, // Use the date of the first item
      items,
      creadoEn: new Date().toISOString()
    }

    await addProduccion(data)
    setTempBatchList([])
    showMessage('Hoja de producción registrada con éxito.')
  }

  function handleDeleteConfirm() {
    deleteItem('produccion', deleteModal.id)
    setDeleteModal({ open: false, id: null })
  }

  return (
    <div className="space-y-6 animate-in pb-10">
      {/* ── TOP SECTION: FORM (LEFT) & PENDING BATCHES LIST (RIGHT) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form panel */}
        <div className="lg:col-span-5">
          <div className="glass-card p-6 rounded-3xl border-t-4 border-blue-600 bg-white shadow-lg space-y-5">
            <h3 className="font-black text-slate-800 text-base">Registrar Nuevo Batch</h3>
            
            <form onSubmit={handleAddTempItem} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fecha de Preparación</label>
                <input
                  type="date"
                  value={fecha}
                  onChange={e => setFecha(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm font-semibold text-slate-700"
                  required
                />
              </div>

              <div className="relative">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Sub-receta a Preparar</label>
                <input
                  type="text"
                  value={recipeSearch}
                  onChange={e => {
                    setRecipeSearch(e.target.value)
                    setSubRecetaId('')
                    setShowRecipeDropdown(true)
                  }}
                  onFocus={() => setShowRecipeDropdown(true)}
                  onBlur={() => setTimeout(() => setShowRecipeDropdown(false), 200)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm font-semibold text-slate-700"
                  placeholder="Buscar sub-receta..."
                  required
                />
                {showRecipeDropdown && (
                  <div className="absolute z-30 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                    {filteredSubRecetas.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-500 italic">No se encontraron sub-recetas</div>
                    ) : (
                      filteredSubRecetas.map(sub => (
                        <div
                          key={sub.id}
                          onMouseDown={() => {
                            setSubRecetaId(sub.id)
                            setRecipeSearch(sub.nombre || '')
                            setShowRecipeDropdown(false)
                          }}
                          className="px-4 py-2 hover:bg-blue-50 cursor-pointer text-slate-700 border-b border-slate-50 font-semibold flex justify-between text-xs"
                        >
                          <span>{sub.nombre}</span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase">{sub.unidad || 'L'}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Cantidad Producida</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={cantidad}
                    onChange={e => setCantidad(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm font-bold text-slate-800"
                    required
                  />
                  {selectedSub && (
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs uppercase">
                      {selectedSub.unidad || 'L'}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Notas / Bitácora</label>
                <textarea
                  placeholder="Ej. Preparado por chef Juan, lote de la mañana..."
                  value={notas}
                  onChange={e => setNotas(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-sm h-20 resize-none"
                />
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex gap-2 text-[10px] text-blue-700 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 text-blue-500" />
                <span>Al registrar la hoja de producción, se calcularán y descontarán automáticamente los ingredientes de la receta de su stock teórico de almacén.</span>
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-md shadow-blue-100 flex items-center justify-center gap-2 cursor-pointer text-sm uppercase tracking-wide"
              >
                <Plus className="w-5 h-5" /> Agregar a la Lista
              </button>
            </form>
          </div>
        </div>

        {/* Pending batches preview list panel */}
        <div className="lg:col-span-7">
          <div className="glass-card p-6 rounded-3xl shadow-sm border border-slate-100 bg-white space-y-4 min-h-[420px] flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h4 className="font-bold text-xs text-slate-400 uppercase tracking-widest">Lotes por Registrar (Cola de Producción)</h4>
                {tempBatchList.length > 0 && (
                  <button
                    onClick={handleRegisterAll}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] px-3.5 py-2 rounded-lg shadow-sm transition-all cursor-pointer uppercase tracking-wider flex items-center gap-1 animate-in fade-in"
                  >
                    Registrar {tempBatchList.length} Lotes
                  </button>
                )}
              </div>
              
              {tempBatchList.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-16 text-center">No hay producciones agregadas a la lista.</p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto pr-1">
                  {tempBatchList.map((item, idx) => (
                    <div key={item.idTemp || idx} className="flex justify-between items-center py-3">
                      <div className="space-y-0.5">
                        <p className="font-bold text-slate-800 text-sm">{item.subRecetaNombre}</p>
                        <div className="flex gap-2 text-[9px] font-extrabold uppercase">
                          <span className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded">
                            {formatDateES(item.fecha)}
                          </span>
                          {item.notes || item.notas && (
                            <span className="bg-slate-50 text-slate-500 px-1.5 py-0.5 rounded normal-case font-semibold italic text-[10px]">
                              {item.notes || item.notas}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl pr-3 max-w-[120px]">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={item.cantidad}
                            onChange={e => handleUpdateTempQty(item.idTemp, e.target.value)}
                            className="w-full bg-transparent border-none px-3 py-1.5 outline-none text-xs font-bold text-slate-700 focus:ring-0 text-right focus:outline-none"
                          />
                          <span className="text-slate-400 font-bold text-[9px] uppercase tracking-wider select-none">
                            {item.unidad}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveTempItem(item.idTemp)}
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
          </div>
        </div>
      </div>

      {/* ── BOTTOM SECTION: HISTORY LIST ── */}
      <div id="produccion-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-md bg-white border border-slate-100">
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <h3 className="font-black text-sm text-slate-600 uppercase tracking-widest">Historial de Hojas de Producción</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => printDataTable('produccion-table-panel', 'Historial de Producción')}
              className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
              title="Imprimir tabla"
            >
              <Printer className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={() => exportTableToExcel('produccion-table-panel', 'Producciones')}
              className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all cursor-pointer"
              title="Exportar a Excel"
            >
              <FileSpreadsheet className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto db-scroll">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200">
              <tr>
                <th className="px-6 py-4">Fecha</th>
                <th className="px-6 py-4">Detalle de la Hoja (Sub-recetas)</th>
                <th className="px-6 py-4 text-center">Lotes</th>
                <th className="px-6 py-4 text-right">Costo Estimado Total</th>
                <th className="px-6 py-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-xs">
              {producciones.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-slate-400 italic">
                    No hay hojas de producción registradas en este periodo.
                  </td>
                </tr>
              ) : (
                producciones.map(prod => {
                  const items = prod.items || [{
                    subRecetaId: prod.subRecetaId,
                    subRecetaNombre: prod.subRecetaNombre,
                    cantidad: prod.cantidad || 0,
                    unidad: prod.unidad || 'L',
                    costoUnitario: prod.costoUnitario || 0,
                    totalCosto: (prod.costoUnitario || 0) * (prod.cantidad || 0),
                    notas: prod.notas
                  }]
                  
                  const totalCostoEstimado = items.reduce((sum, item) => sum + (item.totalCosto || 0), 0)

                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-500">{formatDateES(prod.fecha)}</td>
                      <td className="px-6 py-4">
                        <div className="space-y-2">
                          {items.map((item, idx) => (
                            <div key={idx} className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-800 text-sm">{item.subRecetaNombre}</span>
                              <span className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded-md font-black text-[9px] uppercase">
                                {typeof item.cantidad === 'number' ? item.cantidad.toFixed(2) : parseFloat(item.cantidad || 0).toFixed(2)} {item.unidad}
                              </span>
                              {item.notas && (
                                <span className="text-[10px] text-slate-400 italic font-medium">({item.notas})</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center font-bold text-slate-600">
                        {items.length} {items.length === 1 ? 'lote' : 'lotes'}
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-500">${formatCurrency(totalCostoEstimado)}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setViewingProd(prod)
                              setShowViewingModal(true)
                            }}
                            className="text-slate-400 hover:text-blue-600 p-2 rounded-lg hover:bg-blue-50 transition-all cursor-pointer inline-flex items-center"
                            title="Visualizar Receta e Ingredientes"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteModal({ open: true, id: prod.id })}
                            className="text-slate-300 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 transition-all cursor-pointer inline-flex items-center"
                            title="Anular Hoja de Producción"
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

      <DeleteModal
        open={deleteModal.open}
        text="¿Desea anular esta hoja de producción? Se restablecerán las cantidades teóricas de los ingredientes y de las sub-recetas en el almacén."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />

      {/* MODAL DE VISUALIZACIÓN E IMPRESIÓN DE HOJA DE INGREDIENTES */}
      {showViewingModal && viewingProd && (() => {
        const items = viewingProd.items || [{
          subRecetaId: viewingProd.subRecetaId,
          subRecetaNombre: viewingProd.subRecetaNombre,
          cantidad: viewingProd.cantidad || 0,
          unidad: viewingProd.unidad || 'L',
          costoUnitario: viewingProd.costoUnitario || 0,
          totalCosto: (viewingProd.costoUnitario || 0) * (viewingProd.cantidad || 0),
          notas: viewingProd.notas
        }]

        const handlePrintRecipeSheet = () => {
          const printContainer = document.getElementById('print-container')
          if (!printContainer) return
          
          const content = document.getElementById('print-recipe-modal-content').innerHTML
          printContainer.innerHTML = content
          printContainer.style.display = 'block'
          
          setTimeout(() => {
            window.print()
            printContainer.style.display = 'none'
          }, 300)
        }

        return (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center animate-in no-print p-4">
            <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl m-4 flex flex-col max-h-[85vh] border border-slate-100 animate-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center rounded-t-3xl">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Eye className="w-5 h-5 text-blue-500" /> Detalle de Recetas de Producción
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingModal(false)
                    setViewingProd(null)
                  }}
                  className="text-slate-400 hover:text-white transition-colors cursor-pointer text-xl font-bold font-mono"
                >
                  &times;
                </button>
              </div>

              {/* Modal Content */}
              <div id="print-recipe-modal-content" className="flex-1 overflow-y-auto p-6 space-y-6 db-scroll">
                <div style={{ fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
                  {/* Document Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '3px solid #3b82f6', paddingBottom: '15px', marginBottom: '20px' }}>
                    <div>
                      <h2 style={{ fontSize: '20px', fontWeight: '800', margin: '0', color: '#1e293b' }}>HOJA DE INGREDIENTES PARA PRODUCCIÓN</h2>
                      <p style={{ fontSize: '12px', color: '#64748b', margin: '5px 0 0 0' }}>Detalle de insumos necesarios para la preparación de los lotes seleccionados.</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ fontSize: '10px', color: '#64748b', margin: '0', fontWeight: 'bold', textTransform: 'uppercase' }}>Fecha de Producción</p>
                      <p style={{ fontSize: '13px', color: '#334155', margin: '3px 0 0 0', fontWeight: 'bold' }}>{formatDateES(viewingProd.fecha)}</p>
                    </div>
                  </div>

                  {/* Recetas details */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {items.map((item, itemIdx) => {
                      const sub = subRecetas.find(s => s.id === item.subRecetaId)
                      const preparedQty = parseFloat(item.cantidad) || 0
                      const yieldVal = sub ? (parseFloat(sub.rend) || 1) : 1
                      const ratio = preparedQty / yieldVal

                      // Calculate ingredients needed
                      const neededIngredients = sub && sub.items ? sub.items.map(ing => {
                        const ingId = ing.id || ing.insumoId
                        const insName = ing.nombre || (insumos.find(i => i.id === ingId)?.nombre) || 'Insumo'
                        const ingUnit = ing.unidad || (insumos.find(i => i.id === ingId)?.unidad) || 'kg'
                        return {
                          nombre: insName,
                          cantidad: (parseFloat(ing.cantidad) || 0) * ratio,
                          unidad: ingUnit
                        }
                      }) : []

                      return (
                        <div key={itemIdx} style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #cbd5e1', paddingBottom: '10px', marginBottom: '15px' }}>
                            <h4 style={{ fontSize: '15px', fontWeight: '800', margin: '0', color: '#1e293b' }}>{item.subRecetaNombre}</h4>
                            <span style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', padding: '4px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '900', textTransform: 'uppercase' }}>
                              Cantidad a preparar: {preparedQty} {item.unidad}
                            </span>
                          </div>

                          {item.notas && (
                            <div style={{ fontSize: '11px', color: '#475569', backgroundColor: '#fff', border: '1px solid #f1f5f9', padding: '10px', borderRadius: '8px', marginBottom: '15px', fontStyle: 'italic' }}>
                              <strong>Notas:</strong> {item.notas}
                            </div>
                          )}

                          {/* Ingredients Table */}
                          <div>
                            <h5 style={{ fontSize: '10px', fontWeight: '900', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px 0' }}>Ingredientes de la Receta</h5>
                            {neededIngredients.length === 0 ? (
                              <p style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic', margin: '0' }}>Sin ingredientes definidos.</p>
                            ) : (
                              <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#fff' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                                  <thead>
                                    <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                                      <th style={{ padding: '8px 12px', color: '#64748b', fontWeight: '800' }}>Ingrediente / Insumo</th>
                                      <th style={{ padding: '8px 12px', color: '#64748b', fontWeight: '800', textAlign: 'right' }}>Cantidad</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {neededIngredients.map((ing, ingIdx) => (
                                      <tr key={ingIdx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '8px 12px', color: '#334155', fontWeight: 'bold' }}>{ing.nombre}</td>
                                        <td style={{ padding: '8px 12px', color: '#0f172a', fontWeight: '900', textAlign: 'right' }}>
                                          {ing.cantidad.toFixed(3)} <span style={{ color: '#64748b', fontSize: '9px', fontWeight: 'bold', textTransform: 'uppercase' }}>{ing.unidad}</span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="bg-slate-50 px-6 py-4 flex justify-between items-center rounded-b-3xl border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowViewingModal(false)
                    setViewingProd(null)
                  }}
                  className="bg-slate-100 text-slate-600 font-bold text-xs px-5 py-3 rounded-xl hover:bg-slate-200 cursor-pointer"
                >
                  CERRAR
                </button>
                <button
                  type="button"
                  onClick={handlePrintRecipeSheet}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md shadow-blue-100 cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> IMPRIMIR HOJA Y RECETAS
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
