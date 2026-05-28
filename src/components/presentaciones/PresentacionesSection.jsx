import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { GRUPOS, UNIDADES, formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Eye, Trash2, Pencil } from 'lucide-react'

export default function PresentacionesSection() {
  const {
    presentaciones,
    insumos,
    proveedores,
    addPresentacion,
    updatePresentacion,
    deleteItem,
    showMessage
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)

  const [nombre, setNombre] = useState('')
  const [provHabitual, setProvHabitual] = useState('')
  const [insumoId, setInsumoId] = useState('')
  const [insumoSearch, setInsumoSearch] = useState('')
  const [showInsumoDropdown, setShowInsumoDropdown] = useState(false)
  const [grupo, setGrupo] = useState('Proteinas')
  const [unidad, setUnidad] = useState('kg')
  const [rendimiento, setRendimiento] = useState('')
  const [costoCompra, setCostoCompra] = useState('')
  const [iva, setIva] = useState(16)

  // Filters
  const [search, setSearch] = useState('')
  const [filterProv, setFilterProv] = useState('')
  const [filterGrupo, setFilterGrupo] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  const parsedCostoCompra = parseFloat(costoCompra) || 0
  const parsedIva = parseFloat(iva) || 0
  const totalConIva = parsedCostoCompra * (1 + parsedIva / 100)

  // Helper to safely get presentacion display name
  const getPresNombre = (p) => p.nombre || p.nombrePresentacion || ''
  const getPresProv = (p) => p.prov || p.proveedorId || ''
  const getPresGrupo = (p) => p.grupo || ''
  const getPresCosto = (p) => p.costo ?? p.precioCompra ?? 0
  const getPresRend = (p) => p.rend ?? p.rendimiento ?? 1
  const getPresIva = (p) => p.iva ?? 0
  const getPresTotal = (p) => p.total ?? p.costoUnitario ?? (getPresCosto(p) * (1 + getPresIva(p) / 100))

  // Autocomplete filter for base insumos
  const filteredInsumosDropdown = insumos.filter(ins =>
    (ins.nombre || '').toLowerCase().includes(insumoSearch.toLowerCase())
  )

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setProvHabitual('')
    setInsumoId('')
    setInsumoSearch('')
    setGrupo('Proteinas')
    setUnidad('kg')
    setRendimiento('')
    setCostoCompra('')
    setIva(16)
    setShowForm(true)
  }

  function handleView(pres) {
    setEditingId(pres.id)
    setViewOnly(true)
    setNombre(getPresNombre(pres))
    const provVal = getPresProv(pres)
    const provObj = proveedores.find(p => p.id === provVal)
    setProvHabitual(provObj ? provObj.nombre : provVal)
    setInsumoId(pres.insumoId || '')
    const ins = insumos.find(i => i.id === pres.insumoId)
    setInsumoSearch(ins ? ins.nombre : '')
    setGrupo(getPresGrupo(pres) || 'Proteinas')
    setUnidad(pres.unidad || 'kg')
    setRendimiento(getPresRend(pres) || '')
    setCostoCompra(getPresCosto(pres) || '')
    setIva(getPresIva(pres))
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

  function handleInsumoSelect(ins) {
    setInsumoId(ins.id)
    setInsumoSearch(ins.nombre)
    setUnidad(ins.unidad) // autofill unit with base insumo's unit
    setGrupo(ins.grupo || 'Proteinas') // autofill group
    setShowInsumoDropdown(false)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Complete el nombre de la presentación.')
      return
    }
    if (!insumoId) {
      showMessage('Seleccione un insumo base de la lista.')
      return
    }
    const parsedRend = parseFloat(rendimiento)
    if (isNaN(parsedRend) || parsedRend <= 0) {
      showMessage('Ingrese un rendimiento mayor a cero.')
      return
    }

    const data = {
      nombre,
      prov: provHabitual,
      insumoId,
      grupo,
      unidad,
      rend: parsedRend,
      costo: parsedCostoCompra,
      iva: parsedIva,
      total: totalConIva
    }

    if (editingId) {
      updatePresentacion(editingId, data)
    } else {
      addPresentacion(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeletePres(pres) {
    setDeleteModal({ open: true, id: pres.id, name: getPresNombre(pres) })
  }

  function handleDeleteConfirm() {
    deleteItem('presentacion', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter presentations list
  const filteredPresentaciones = presentaciones.filter(p => {
    const ins = insumos.find(i => i.id === p.insumoId)
    const insName = ins ? (ins.nombre || '') : ''
    const pName = getPresNombre(p)
    const pProv = getPresProv(p)
    const matchesSearch = pName.toLowerCase().includes(search.toLowerCase()) || insName.toLowerCase().includes(search.toLowerCase())
    const provObj = proveedores.find(pr => pr.id === pProv)
    const provName = provObj ? provObj.nombre : pProv
    const matchesProv = !filterProv || pProv === filterProv || provName === filterProv
    const matchesGrupo = !filterGrupo || getPresGrupo(p) === filterGrupo
    return matchesSearch && matchesProv && matchesGrupo
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Presentaciones Comerciales</h2>
          <p className="text-slate-500">Registre cómo adquiere los productos con sus proveedores.</p>
        </div>
        <button
          onClick={handleNew}
          className="bg-blue-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-blue-700 transition-all shadow-lg flex items-center gap-2"
        >
          <span>+</span> NUEVA PRESENTACIÓN
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Panel */}
        {showForm && (
          <div className="lg:col-span-5">
            <div className="glass-card p-8 rounded-3xl sticky top-10">
              <div className="flex justify-between items-center mb-6">
                <h4 className="font-bold text-lg flex items-center gap-2">
                  <span className="w-2 h-6 bg-blue-500 rounded-full"></span>
                  <span>{editingId ? (viewOnly ? 'Detalle de Presentación' : 'Editar Presentación') : 'Nueva Presentación'}</span>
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
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre (Ej. Saco 50kg)</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    disabled={viewOnly}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    placeholder="Ej. Bote 5 Litros"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Proveedor Habitual</label>
                  <select
                    value={provHabitual}
                    onChange={e => setProvHabitual(e.target.value)}
                    disabled={viewOnly}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                  >
                    <option value="">Seleccione proveedor...</option>
                    {proveedores.map(p => (
                      <option key={p.id} value={p.nombre}>{p.nombre}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="relative">
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Ligar a Insumo Base</label>
                    <input
                      type="text"
                      value={insumoSearch}
                      onChange={e => {
                        setInsumoSearch(e.target.value)
                        setInsumoId('') // Reset selected ID while typing
                        setShowInsumoDropdown(true)
                      }}
                      onFocus={() => setShowInsumoDropdown(true)}
                      onBlur={() => setTimeout(() => setShowInsumoDropdown(false), 200)}
                      disabled={viewOnly}
                      placeholder="Buscar insumo..."
                      className="w-full bg-amber-50 border border-amber-200 px-4 py-3 rounded-xl font-semibold outline-none focus:ring-2 focus:ring-amber-200"
                      required
                    />
                    {showInsumoDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {filteredInsumosDropdown.length === 0 ? (
                          <div className="px-4 py-2 text-xs text-slate-500 italic">No hay resultados</div>
                        ) : (
                          filteredInsumosDropdown.map(ins => (
                            <div
                              key={ins.id}
                              onMouseDown={() => handleInsumoSelect(ins)}
                              className="px-4 py-2 text-xs hover:bg-amber-50 cursor-pointer font-semibold text-slate-700"
                            >
                              {ins.nombre} ({ins.unidad})
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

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
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase block mb-1">U. Medida</label>
                    <select
                      value={unidad}
                      onChange={e => setUnidad(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-white border border-slate-200 px-4 py-2 rounded-lg outline-none"
                    >
                      {UNIDADES.map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 uppercase block mb-1">Rendimiento (Cant.)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={rendimiento}
                      onChange={e => setRendimiento(e.target.value)}
                      disabled={viewOnly}
                      placeholder="Ej. 10"
                      className="w-full bg-white border border-slate-200 px-4 py-2 rounded-lg outline-none"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Costo Compra</label>
                    <input
                      type="number"
                      step="0.01"
                      value={costoCompra}
                      onChange={e => setCostoCompra(e.target.value)}
                      disabled={viewOnly}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">IVA (%)</label>
                    <input
                      type="number"
                      step="1"
                      value={iva}
                      onChange={e => setIva(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase italic">Costo + Impuesto (Auto)</label>
                  <input
                    type="text"
                    readOnly
                    value={`$ ${formatCurrency(totalConIva)}`}
                    className="w-full bg-blue-50 border border-blue-100 text-blue-700 font-bold px-4 py-3 rounded-xl outline-none"
                  />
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
                      className="w-2/3 bg-blue-600 text-white font-bold py-4 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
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
          <div id="pres-table-panel" className="glass-card rounded-3xl overflow-hidden">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest flex-shrink-0">
                Directorio de Presentaciones
              </h4>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
                <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
                  <button
                    onClick={() => printDataTable('pres-table-panel', 'Presentaciones Comerciales')}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Imprimir Tabla"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => exportTableToExcel('pres-table-panel', 'Presentaciones')}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                    title="Exportar a Excel"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                </div>
                <select
                  value={filterProv}
                  onChange={e => setFilterProv(e.target.value)}
                  className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
                >
                  <option value="">Todos los proveedores</option>
                  {proveedores.map(p => (
                    <option key={p.id} value={p.nombre}>{p.nombre}</option>
                  ))}
                </select>
                <select
                  value={filterGrupo}
                  onChange={e => setFilterGrupo(e.target.value)}
                  className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-blue-200 bg-white"
                >
                  <option value="">Todos los grupos</option>
                  {GRUPOS.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Buscar presentación..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-blue-200 w-full sm:w-auto"
                />
              </div>
            </div>
            <div className="db-scroll">
              <table className="w-full text-left border-collapse text-xs min-w-[700px]">
                <thead className="bg-slate-50 font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-4 border-b">Presentación</th>
                    <th className="px-6 py-4 border-b">Insumo Base</th>
                    <th className="px-6 py-4 border-b">Formato Rend.</th>
                    <th className="px-6 py-4 border-b">Costo Compra</th>
                    <th className="px-6 py-4 border-b text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPresentaciones.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay presentaciones registradas.
                      </td>
                    </tr>
                  ) : (
                    filteredPresentaciones.map(pres => {
                      const ins = insumos.find(i => i.id === pres.insumoId)
                      const insName = ins ? ins.nombre : 'Eliminado'

                      return (
                        <tr key={pres.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-800">{getPresNombre(pres)}</div>
                            {getPresProv(pres) && <div className="text-[10px] text-slate-400 font-semibold">{(() => { const pv = getPresProv(pres); const provObj = proveedores.find(p => p.id === pv); return provObj ? provObj.nombre : pv; })()}</div>}
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-semibold text-slate-700 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded text-[10px]">
                              {insName}
                            </span>
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-800">
                            {getPresRend(pres)} <span className="text-[10px] text-slate-400 uppercase font-normal">{pres.unidad || ''}</span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-black text-blue-600">${formatCurrency(getPresCosto(pres))}</div>
                            <div className="text-[10px] text-slate-400">c/ IVA: ${formatCurrency(getPresTotal(pres))}</div>
                          </td>
                          <td className="px-6 py-4 text-right space-x-2">
                            <button
                              onClick={() => handleView(pres)}
                              className="text-slate-400 hover:text-blue-500 transition-colors cursor-pointer inline-flex items-center"
                              title="Ver Detalle"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => confirmDeletePres(pres)}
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
        text={`¿Desea eliminar la presentación "${deleteModal.name}"? Esto recalculará automáticamente el costo base del insumo asociado.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}
