import { useState, useMemo } from 'react'
import { useApp } from '../../../context/AppContext'
import { formatCurrency } from '../../../utils/formatters'
import { canUserViewCosts } from '../../../utils/permissions'
import { ClipboardList, Plus, Trash2, CheckCircle2, ChevronRight, Calculator } from 'lucide-react'

export default function RecetasProduccionesTab({ onRequisicionGenerada }) {
  const {
    productos,
    subRecetas,
    insumos,
    presentaciones,
    proveedores,
    areas,
    addRequisicion,
    showMessage,
    usuarioLogueado
  } = useApp()

  const isAdmin = canUserViewCosts(usuarioLogueado)

  // Form selections
  const [selectedType, setSelectedType] = useState('prod') // 'prod' | 'sub'
  const [selectedItemId, setSelectedItemId] = useState('')
  const [targetQty, setTargetQty] = useState('1')
  const [recipeSearch, setRecipeSearch] = useState('')
  const [showRecipeDropdown, setShowRecipeDropdown] = useState(false)
  const [requisicionArea, setRequisicionArea] = useState('Cocina')
  const [requisicionTitulo, setRequisicionTitulo] = useState('')
  const [requisicionGrupo, setRequisicionGrupo] = useState('Producción')
  
  // List of selected dishes / productions for compiling
  const [selectedItems, setSelectedItems] = useState([])

  // Options list based on selectedType
  const options = useMemo(() => {
    if (selectedType === 'prod') {
      return productos.map(p => ({ id: p.id, nombre: p.nombre, unidad: 'unids', rend: 1 }))
    } else {
      return subRecetas.map(s => ({ id: s.id, nombre: s.nombre, unidad: s.unidad || 'gr', rend: s.rend || 1000 }))
    }
  }, [selectedType, productos, subRecetas])

  const filteredOptions = useMemo(() => {
    return options.filter(opt =>
      (opt.nombre || '').toLowerCase().includes(recipeSearch.toLowerCase())
    )
  }, [options, recipeSearch])

  const selectedRecipe = useMemo(() => {
    if (!selectedItemId) return null
    if (selectedType === 'prod') {
      return productos.find(p => p.id === selectedItemId)
    } else {
      return subRecetas.find(s => s.id === selectedItemId)
    }
  }, [selectedItemId, selectedType, productos, subRecetas])

  const handleAddItem = (e) => {
    e.preventDefault()
    if (!selectedItemId) {
      showMessage('Seleccione un artículo de la lista.', 'error')
      return
    }
    const qty = parseFloat(targetQty) || 1
    if (qty <= 0) {
      showMessage('La cantidad debe ser mayor que 0.', 'error')
      return
    }

    const itemObj = options.find(o => o.id === selectedItemId)
    if (!itemObj) return

    // Check if already in list
    const existingIdx = selectedItems.findIndex(x => x.id === selectedItemId && x.type === selectedType)
    if (existingIdx !== -1) {
      setSelectedItems(prev => {
        const next = [...prev]
        next[existingIdx].qty += qty
        return next
      })
    } else {
      setSelectedItems(prev => [...prev, {
        type: selectedType,
        id: selectedItemId,
        nombre: itemObj.nombre,
        qty
      }])
    }

    // Reset fields
    setSelectedItemId('')
    setRecipeSearch('')
    setTargetQty('1')
    showMessage('Artículo agregado al cálculo.')
  }

  const handleRemoveSelectedItem = (idx) => {
    setSelectedItems(prev => prev.filter((_, i) => i !== idx))
  }

  // Recursive Compilation of primitive insumos
  const compiledNeededInsumos = useMemo(() => {
    const needed = {} // insumoId -> quantity needed

    function addSubIngredients(subId, multiplier) {
      const sub = subRecetas.find(s => s.id === subId)
      if (!sub || !sub.items || sub.rend <= 0) return
      // Use ratio based on yield
      const ratioDeUso = multiplier / sub.rend
      sub.items.forEach(item => {
        const itemId = item.id || item.insumoId
        const itemTipo = item.tipo || 'ins'
        if (itemTipo === 'sub') {
          addSubIngredients(itemId, item.cantidad * ratioDeUso)
        } else {
          needed[itemId] = (needed[itemId] || 0) + (item.cantidad * ratioDeUso)
        }
      })
    }

    selectedItems.forEach(sItem => {
      if (sItem.type === 'prod') {
        const p = productos.find(x => x.id === sItem.id)
        if (!p || !p.items) return
        p.items.forEach(recetaItem => {
          const itemId = recetaItem.id || recetaItem.insumoId
          const itemTipo = recetaItem.tipo || 'ins'
          if (itemTipo === 'ins') {
            needed[itemId] = (needed[itemId] || 0) + (recetaItem.cantidad * sItem.qty)
          } else if (itemTipo === 'sub') {
            addSubIngredients(itemId, recetaItem.cantidad * sItem.qty)
          }
        })
      } else if (sItem.type === 'sub') {
        addSubIngredients(sItem.id, sItem.qty)
      }
    })

    return needed
  }, [selectedItems, productos, subRecetas])

  // Group compiled ingredients by their type / category
  const groupedNeededItems = useMemo(() => {
    const list = []
    let totalValue = 0

    Object.keys(compiledNeededInsumos).forEach(insId => {
      const ins = insumos.find(i => String(i.id).trim() === String(insId).trim())
      if (!ins) return
      const qty = compiledNeededInsumos[insId]

      // Buscar si el insumo tiene presentaciones creadas
      const matchedPres = (presentaciones || []).find(p => String(p.insumoId || '').trim() === String(insId).trim())
      
      const rawProv = matchedPres ? (matchedPres.prov || matchedPres.proveedorId || '') : ''
      const provObj = (proveedores || []).find(p => String(p.id) === String(rawProv) || (p.nombre && p.nombre.toLowerCase() === String(rawProv).toLowerCase()))
      const proveedor = provObj ? provObj.nombre : (rawProv || 'Sin Proveedor')

      const precioUnit = matchedPres
        ? ((parseFloat(matchedPres.costo) || 0) / (parseFloat(matchedPres.rend) || 1))
        : (ins.costoPromedio || ins.costoBase || ins.costo || 0)

      const totalItem = precioUnit * qty
      totalValue += totalItem

      list.push({
        id: insId,
        nombre: ins.nombre,
        categoria: ins.grupo || ins.categoria || 'Sin Categoría',
        unit: ins.unidad || 'U',
        qty,
        precioUnit,
        proveedor,
        total: totalItem
      })
    })

    // Grouping by category
    const groups = {}
    list.forEach(item => {
      if (!groups[item.categoria]) {
        groups[item.categoria] = []
      }
      groups[item.categoria].push(item)
    })

    return {
      groups,
      total: totalValue,
      rawList: list
    }
  }, [compiledNeededInsumos, insumos, presentaciones, proveedores])

  const handleGenerateRequisition = async () => {
    if (groupedNeededItems.rawList.length === 0) return

    const newRequisicion = {
      titulo: requisicionTitulo.trim() || 'Requisición de Producción',
      grupo: requisicionGrupo.trim() || 'Producción',
      chef: usuarioLogueado?.nombre || usuarioLogueado?.name || usuarioLogueado?.email || 'Usuario Activo',
      fecha: new Date().toISOString().split('T')[0],
      origen: 'marketplace',
      proveedor: 'Múltiple',
      area: requisicionArea,
      total: groupedNeededItems.total,
      recetas: selectedItems.map(item => {
        const itemUnit = item.type === 'prod'
          ? 'unids'
          : (subRecetas.find(s => s.id === item.id)?.unidad || 'gr')
        return {
          id: item.id,
          nombre: item.nombre,
          qty: item.qty,
          type: item.type,
          unit: itemUnit
        }
      }),
      items: groupedNeededItems.rawList
        .map(item => ({
          name: item.nombre,
          qty: item.qty,
          unit: item.unit,
          precio: item.precioUnit,
          proveedor: item.proveedor || 'Sin Proveedor'
        }))
        .sort((a, b) => (a.proveedor || '').toLowerCase().localeCompare((b.proveedor || '').toLowerCase()))
    }

    const createdReq = await addRequisicion(newRequisicion)
    setSelectedItems([])
    setRequisicionTitulo('')
    showMessage('Requisición por receta generada con éxito.', 'success')
    if (onRequisicionGenerada) {
      setTimeout(() => {
        onRequisicionGenerada(createdReq?.id || newRequisicion.id)
      }, 800)
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start pb-10">
      {/* ── SELECTION FORM PANEL (LEFT) ── */}
      <div className="xl:col-span-5 space-y-6">
        <div className="glass-card p-6 rounded-3xl shadow-md border border-slate-100 bg-white">
          <h3 className="font-bold text-lg text-slate-800 mb-4 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-500" /> Planificador de Requisición
          </h3>
          <form onSubmit={handleAddItem} className="space-y-4">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Origen de Receta</label>
              <div className="flex p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('prod')
                    setSelectedItemId('')
                    setRecipeSearch('')
                  }}
                  className={`flex-1 text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    selectedType === 'prod' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Platillos / Menú
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('sub')
                    setSelectedItemId('')
                    setRecipeSearch('')
                  }}
                  className={`flex-1 text-center py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    selectedType === 'sub' ? 'bg-white shadow text-slate-900' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Sub-Recetas / Producción
                </button>
              </div>
            </div>

            {/* Dropdown search */}
            <div className="relative">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Seleccionar Receta</label>
              <input
                type="text"
                placeholder={selectedType === 'prod' ? "Buscar platillo..." : "Buscar sub-receta..."}
                value={recipeSearch}
                onFocus={() => setShowRecipeDropdown(true)}
                onChange={e => {
                  setRecipeSearch(e.target.value)
                  setShowRecipeDropdown(true)
                  setSelectedItemId('')
                }}
                className="w-full text-xs font-semibold p-3 border border-slate-200 rounded-xl outline-none focus:border-amber-400"
              />
              {showRecipeDropdown && (
                <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-48 overflow-y-auto">
                  {filteredOptions.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center">No hay resultados</div>
                  ) : (
                    filteredOptions.map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedItemId(opt.id)
                          setRecipeSearch(opt.nombre)
                          setShowRecipeDropdown(false)
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 text-xs font-semibold text-slate-700 border-b border-slate-50 flex justify-between items-center cursor-pointer"
                      >
                        <span>{opt.nombre}</span>
                        <span className="text-[10px] text-slate-400 font-normal">Base: {opt.rend} {opt.unidad}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {selectedRecipe && (
              <div className="bg-amber-50/80 border border-amber-200/60 p-3 rounded-2xl text-xs text-amber-900 space-y-1 animate-in fade-in duration-200">
                <div className="flex justify-between items-center">
                  <span className="font-extrabold">{selectedRecipe.nombre}</span>
                  <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-black text-[9px] uppercase tracking-wider">
                    {selectedType === 'prod' ? 'Platillo' : 'Sub-Receta'}
                  </span>
                </div>
                <p className="text-[11px] text-amber-800">
                  Unidad de medida: <strong className="font-black text-amber-950 uppercase">{selectedType === 'prod' ? 'unidades (unids)' : (selectedRecipe.unidad || 'gr')}</strong>
                  {selectedType === 'sub' && selectedRecipe.rend && (
                    <span> (Rendimiento estándar: <strong>{selectedRecipe.rend} {selectedRecipe.unidad || 'gr'}</strong>)</span>
                  )}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                  Cantidad a Producir
                </label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={targetQty}
                    onChange={e => setTargetQty(e.target.value)}
                    className="w-full text-xs font-semibold p-3 pr-14 border border-slate-200 rounded-xl outline-none focus:border-amber-400"
                  />
                  <span className="absolute right-3 text-[11px] font-black text-slate-400 uppercase pointer-events-none">
                    {selectedRecipe ? (selectedType === 'prod' ? 'unids' : (selectedRecipe.unidad || 'gr')) : (selectedType === 'prod' ? 'unids' : 'gr')}
                  </span>
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs p-3.5 rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Agregar
              </button>
            </div>
          </form>
        </div>

        {/* Selected List */}
        <div className="glass-card p-6 rounded-3xl shadow-sm border border-slate-100 bg-white">
          <h4 className="font-bold text-xs text-slate-400 uppercase tracking-widest mb-3">Platillos / Producciones a Requerir</h4>
          {selectedItems.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No has agregado elementos al cálculo.</p>
          ) : (
            <div className="space-y-2">
              {selectedItems.map((st, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl text-xs">
                  <div>
                    <span className="font-bold text-slate-800">{st.nombre}</span>
                    <span className="text-[10px] text-slate-400 ml-2">({st.type === 'prod' ? 'Platillo' : 'Sub-receta'})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-black text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-100 shadow-2xs">{st.qty}</span>
                    <button type="button" onClick={() => handleRemoveSelectedItem(idx)} className="text-slate-300 hover:text-red-500 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── COMPILED REQUISITION PANEL (RIGHT) ── */}
      <div className="xl:col-span-7">
        {groupedNeededItems.rawList.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center text-slate-400 shadow-sm flex flex-col items-center justify-center min-h-[300px]">
            <ClipboardList className="w-12 h-12 text-slate-300 mb-3" />
            <h4 className="font-bold text-slate-700 text-sm">Resumen de Insumos Necesarios</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">Agrega platillos o sub-recetas en el panel de la izquierda para ver el desglose total de insumos e ingredientes necesarios.</p>
          </div>
        ) : (
          <div className="glass-card p-6 rounded-3xl shadow-lg border border-slate-100 bg-white space-y-6">
            <div className="space-y-4 border-b border-slate-100 pb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="font-black text-slate-800 text-lg flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-emerald-600" /> Requisición por Insumo
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">Agrupado por tipo de insumo y calculado a costo promedio.</p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateRequisition}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md shadow-emerald-100 transition-all flex items-center justify-center gap-1.5 cursor-pointer uppercase tracking-wider"
                >
                  <CheckCircle2 className="w-4 h-4" /> Generar Requisición
                </button>
              </div>

              {/* Title & Group inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <div className="sm:col-span-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Título Requisición</label>
                  <input
                    type="text"
                    placeholder="Ej: Producción Menú Ejecutivo"
                    value={requisicionTitulo}
                    onChange={e => setRequisicionTitulo(e.target.value)}
                    className="w-full text-xs font-semibold px-3 py-2 border border-slate-200 focus:border-emerald-500 rounded-xl outline-none bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Grupo / Agrupador</label>
                  <input
                    type="text"
                    placeholder="Ej: Producción, Eventos..."
                    value={requisicionGrupo}
                    onChange={e => setRequisicionGrupo(e.target.value)}
                    className="w-full text-xs font-semibold px-3 py-2 border border-slate-200 focus:border-emerald-500 rounded-xl outline-none bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Área Destino</label>
                  <select
                    value={requisicionArea}
                    onChange={e => setRequisicionArea(e.target.value)}
                    className="w-full text-xs font-bold px-3 py-2 border border-slate-200 focus:border-emerald-500 rounded-xl outline-none bg-white text-slate-700"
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

            {/* List Grouped */}
            <div className="space-y-6 max-h-[500px] overflow-y-auto db-scroll pr-2">
              {Object.keys(groupedNeededItems.groups).map(catName => (
                <div key={catName} className="space-y-2">
                  <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-1 flex items-center gap-1">
                    <ChevronRight className="w-3 h-3 text-amber-500" /> {catName}
                  </h5>
                  <div className="space-y-1.5">
                    {groupedNeededItems.groups[catName].map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-slate-50 hover:bg-slate-100/50 px-4 py-2.5 rounded-xl text-xs transition-colors">
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-800">{item.nombre}</p>
                          {isAdmin && <p className="text-[10px] text-slate-400 mt-0.5">Precio Promedio: ${formatCurrency(item.precioUnit)} / {item.unit}</p>}
                        </div>
                        <div className="text-right flex items-center gap-8 pr-2">
                          <div>
                            <p className="font-black text-slate-700">{item.qty.toFixed(3)}</p>
                            <p className="text-[10px] text-slate-400">{item.unit}</p>
                          </div>
                          {isAdmin && (
                            <div className="w-20 text-right">
                              <p className="font-black text-slate-800">${formatCurrency(item.total)}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Subtotal summary footer */}
            {isAdmin && (
              <div className="border-t border-slate-100 pt-4 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-400 uppercase">Total Estimado Requisición</span>
                <span className="font-black text-2xl text-emerald-600">${formatCurrency(groupedNeededItems.total)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
