import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { GRUPOS, UNIDADES, formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Eye, Trash2, Pencil } from 'lucide-react'

export default function InsumosSection() {
  const {
    insumos,
    presentaciones,
    addInsumo,
    updateInsumo,
    deleteItem,
    showMessage
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)

  const [nombre, setNombre] = useState('')
  const [grupo, setGrupo] = useState('Proteinas')
  const [unidad, setUnidad] = useState('kg')
  const [costoBase, setCostoBase] = useState('')
  const [merma, setMerma] = useState(0)
  const [iva, setIva] = useState(16)

  // Filters
  const [search, setSearch] = useState('')
  const [filterGrupo, setFilterGrupo] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  // Cost calculations
  const parsedCostoBase = parseFloat(costoBase) || 0
  const parsedMerma = parseFloat(merma) || 0
  const parsedIva = parseFloat(iva) || 0

  const mermaFactor = parsedMerma >= 100 ? 0.99 : parsedMerma / 100
  const costoNeto = parsedCostoBase / (1 - mermaFactor)
  const costoTotal = costoNeto * (1 + parsedIva / 100)

  // In new mode, default costPromedio to base
  const [costoPromedio, setCostoPromedio] = useState(0)

  // Check if insumo is linked to presentations
  const isLinked = editingId ? presentaciones.some(p => p.insumoId === editingId) : false

  useEffect(() => {
    if (editingId) {
      const ins = insumos.find(i => i.id === editingId)
      if (ins) {
        setCostoPromedio(ins.costoPromedio || ins.costoBase || 0)
      }
    }
  }, [editingId, insumos])

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setGrupo('Proteinas')
    setUnidad('kg')
    setCostoBase('')
    setMerma(0)
    setIva(16)
    setCostoPromedio(0)
    setShowForm(true)
  }

  function handleView(ins) {
    setEditingId(ins.id)
    setViewOnly(true)
    setNombre(ins.nombre || '')
    setGrupo(ins.grupo || ins.categoria || 'Proteinas')
    setUnidad(ins.unidad || ins.unidadBase || 'kg')
    setCostoBase(ins.costoBase !== undefined ? ins.costoBase : ins.costo)
    setMerma(ins.merma || 0)
    setIva(ins.iva !== undefined ? ins.iva : 16)
    setCostoPromedio(ins.costoPromedio || ins.costoBase || 0)
    setShowForm(true)
  }

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setViewOnly(false)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Complete el nombre del insumo.')
      return
    }

    const data = {
      nombre,
      grupo,
      unidad,
      costoBase: parsedCostoBase,
      costoPromedio: editingId ? costoPromedio : parsedCostoBase,
      merma: parsedMerma,
      iva: parsedIva,
      costo: costoNeto,
      total: costoTotal
    }

    if (editingId) {
      updateInsumo(editingId, data)
    } else {
      addInsumo(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteInsumo(ins) {
    setDeleteModal({ open: true, id: ins.id, name: ins.nombre || '' })
  }

  function handleDeleteConfirm() {
    deleteItem('insumo', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter insumos list
  const filteredInsumos = insumos.filter(ins => {
    const matchesSearch = (ins.nombre || '').toLowerCase().includes(search.toLowerCase())
    const matchesGrupo = !filterGrupo || ins.grupo === filterGrupo || ins.categoria === filterGrupo
    return matchesSearch && matchesGrupo
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Insumos Base</h2>
          <p className="text-slate-500">Defina la unidad mínima de medida y registre mermas.</p>
        </div>
        <button
          onClick={handleNew}
          className="bg-amber-500 text-white font-bold px-6 py-3 rounded-xl hover:bg-amber-600 transition-all shadow-lg flex items-center gap-2"
        >
          <span>+</span> NUEVO INSUMO
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Panel */}
        {showForm && (
          <div className="lg:col-span-5">
            <div className="glass-card p-8 rounded-3xl sticky top-10">
              <div className="flex justify-between items-center mb-6">
                <h4 className="font-bold text-lg flex items-center gap-2">
                  <span className="w-2 h-6 bg-amber-500 rounded-full"></span>
                  <span>{editingId ? (viewOnly ? 'Detalle de Insumo' : 'Editar Insumo') : 'Nuevo Insumo'}</span>
                </h4>
                {viewOnly && (
                  <button
                    onClick={handleEdit}
                    className="text-xs bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-bold hover:bg-slate-300 transition-colors flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" /> EDITAR
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    disabled={viewOnly}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    placeholder="Ej. Tomate Bola"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Grupo</label>
                    <select
                      value={grupo}
                      onChange={e => setGrupo(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    >
                      {GRUPOS.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Unidad Mínima</label>
                    <select
                      value={unidad}
                      onChange={e => setUnidad(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    >
                      {UNIDADES.map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      {isLinked ? 'Costo Base Máx (Auto)' : 'Costo Base'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={costoBase}
                      onChange={e => setCostoBase(e.target.value)}
                      disabled={viewOnly || isLinked}
                      className={`w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none ${
                        isLinked ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
                      }`}
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Merma (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={merma}
                      onChange={e => setMerma(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">IVA (%)</label>
                    <input
                      type="number"
                      step="1"
                      value={iva}
                      onChange={e => setIva(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-3 py-3 rounded-xl outline-none"
                      placeholder="16"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 uppercase italic mb-1 block">Promedio Ref.</label>
                    <input
                      type="text"
                      readOnly
                      value={`$ ${formatCurrency(editingId ? costoPromedio : parsedCostoBase)}`}
                      className="w-full bg-slate-100 border border-slate-200 text-slate-600 font-bold px-2 py-3 rounded-lg outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-emerald-600 uppercase italic mb-1 block">Neto Máx</label>
                    <input
                      type="text"
                      readOnly
                      value={`$ ${formatCurrency(costoNeto)}`}
                      className="w-full bg-emerald-50 border border-emerald-100 text-emerald-700 font-bold px-2 py-3 rounded-lg outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-amber-600 uppercase italic mb-1 block">Final Máx</label>
                    <input
                      type="text"
                      readOnly
                      value={`$ ${formatCurrency(costoTotal)}`}
                      className="w-full bg-amber-50 border border-amber-100 text-amber-700 font-bold px-2 py-3 rounded-lg outline-none text-xs"
                    />
                  </div>
                </div>

                {!viewOnly && (
                  <div className="flex gap-4 pt-2">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="w-1/3 bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      className="w-2/3 bg-slate-900 text-white font-bold py-4 rounded-xl hover:bg-slate-800 transition-all shadow-lg"
                    >
                      GUARDAR
                    </button>
                  </div>
                )}
                {viewOnly && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="w-full bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all"
                  >
                    CERRAR DETALLE
                  </button>
                )}
              </form>
            </div>
          </div>
        )}

        {/* Table Panel */}
        <div className={showForm ? 'lg:col-span-7' : 'lg:col-span-12'}>
          <div id="ins-table-panel" className="glass-card rounded-3xl overflow-hidden">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest flex-shrink-0">
                Catálogo de Insumos
              </h4>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
                <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
                  <button
                    onClick={() => printDataTable('ins-table-panel', 'Insumos Base')}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Imprimir Tabla"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => exportTableToExcel('ins-table-panel', 'Insumos')}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                    title="Exportar a Excel"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                </div>
                <select
                  value={filterGrupo}
                  onChange={e => setFilterGrupo(e.target.value)}
                  className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-amber-200 bg-white"
                >
                  <option value="">Todos los grupos</option>
                  {GRUPOS.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Buscar insumo..."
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
                    <th className="px-6 py-4 border-b">Insumo</th>
                    <th className="px-6 py-4 border-b">Grupo / Unidad</th>
                    <th className="px-6 py-4 border-b">Promedio (Ref)</th>
                    <th className="px-6 py-4 border-b">Máximo Neto</th>
                    <th className="px-6 py-4 border-b text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInsumos.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay insumos registrados.
                      </td>
                    </tr>
                  ) : (
                    filteredInsumos.map(ins => {
                      // Get group badge color style
                      const grp = ins.grupo || ins.categoria || ''
                      const unit = ins.unidad || ins.unidadBase || ''
                      let badgeColor = 'bg-slate-100 text-slate-700'
                      if (grp === 'Proteinas') badgeColor = 'bg-red-100 text-red-700'
                      else if (grp === 'Mariscos') badgeColor = 'bg-cyan-100 text-cyan-700'
                      else if (grp === 'Abarrotes') badgeColor = 'bg-amber-100 text-amber-700'
                      else if (grp === 'Lacteos') badgeColor = 'bg-blue-100 text-blue-700'
                      else if (grp === 'Vegetales' || grp === 'Frutas y Verduras' || grp === 'Especialidades') badgeColor = 'bg-emerald-100 text-emerald-700'
                      else if (grp === 'Bebidas' || grp === 'Tequila' || grp === 'Brandy' || grp === 'Whisky' || grp === 'Ron' || grp === 'Vodka' || grp === 'Mezcal' || grp === 'Ginebra' || grp === 'Vino' || grp === 'Cerveza' || grp === 'Licor' || grp === 'Bebidas Alcohólicas') badgeColor = 'bg-purple-100 text-purple-700'
                      else if (grp === 'Especias' || grp === 'Chiles Secos') badgeColor = 'bg-orange-100 text-orange-700'
                      else if (grp === 'Quesos') badgeColor = 'bg-yellow-100 text-yellow-700'

                      return (
                        <tr key={ins.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-800">{ins.nombre || ''}</td>
                          <td className="px-6 py-4 text-xs font-semibold">
                            <span className={`px-2 py-1 rounded-md text-[10px] font-bold mr-2 ${badgeColor}`}>
                              {grp || 'S/G'}
                            </span>
                            <span className="text-slate-400 font-bold text-[10px] uppercase">
                              {unit}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-slate-500 font-medium">
                            ${formatCurrency(ins.costoPromedio || ins.costoBase || ins.costo)}
                          </td>
                          <td className="px-6 py-4 text-emerald-600 font-bold">
                            ${formatCurrency(ins.costo)}
                          </td>
                          <td className="px-6 py-4 text-right space-x-2">
                            <button
                              onClick={() => handleView(ins)}
                              className="text-slate-400 hover:text-blue-500 transition-colors cursor-pointer inline-flex items-center"
                              title="Ver Detalle"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => confirmDeleteInsumo(ins)}
                              className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer inline-flex items-center"
                              title="Eliminar"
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
        </div>
      </div>

      <DeleteModal
        open={deleteModal.open}
        text={`Eliminar el insumo "${deleteModal.name}" afectará a todas las presentaciones, sub-recetas y platos del menú asociados. ¿Desea continuar?`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}
