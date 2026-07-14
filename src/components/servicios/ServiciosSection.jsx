import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil } from 'lucide-react'

export default function ServiciosSection() {
  const {
    servicios,
    addServicio,
    updateServicio,
    deleteItem,
    showMessage
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)

  const [nombre, setNombre] = useState('')
  const [desc, setDesc] = useState('')
  const [costo, setCosto] = useState('0')
  const [precio, setPrecio] = useState('0')
  const [compuesto, setCompuesto] = useState(false)
  const [extras, setExtras] = useState([]) // [{ nombre: '', precio: 0 }]
  const [cambios, setCambios] = useState([]) // ['']
  const [preferencias, setPreferencias] = useState([]) // ['']

  // Search filter
  const [search, setSearch] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  const parsedCosto = parseFloat(costo) || 0
  const parsedPrecio = parseFloat(precio) || 0
  const margin = parsedPrecio > 0 ? ((parsedPrecio - parsedCosto) / parsedPrecio) * 100 : 0

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setDesc('')
    setCosto('0')
    setPrecio('0')
    setCompuesto(false)
    setExtras([])
    setCambios([])
    setPreferencias([])
    setShowForm(true)
  }

  function handleView(serv) {
    setEditingId(serv.id)
    setViewOnly(true)
    setNombre(serv.nombre || '')
    setDesc(serv.desc || '')
    setCosto(serv.costo || '0')
    setPrecio(serv.precio || '0')
    setCompuesto(serv.compuesto || false)
    setExtras(serv.extras || [])
    setCambios(serv.cambios || [])
    setPreferencias(serv.preferencias || [])
    setShowForm(true)
  }

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setViewOnly(false)
    setCompuesto(false)
    setExtras([])
    setCambios([])
    setPreferencias([])
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Complete el concepto del servicio.')
      return
    }
    if (parsedPrecio < 0 || parsedCosto < 0) {
      showMessage('Ingrese valores válidos para costo y precio.')
      return
    }

    const data = {
      nombre,
      desc,
      costo: parsedCosto,
      precio: parsedPrecio,
      compuesto,
      extras,
      cambios,
      preferencias
    }

    if (editingId) {
      updateServicio(editingId, data)
    } else {
      addServicio(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteServ(serv) {
    setDeleteModal({ open: true, id: serv.id, name: serv.nombre })
  }

  function handleDeleteConfirm() {
    deleteItem('servicio', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter services
  const filteredServicios = servicios.filter(s =>
    (s.nombre || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.desc || '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={handleNew}
          className="bg-teal-500 text-white font-bold px-6 py-3 rounded-xl hover:bg-teal-600 transition-all shadow-lg flex items-center gap-2 cursor-pointer"
        >
          <span>+</span> NUEVO SERVICIO
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Panel */}
        {showForm && (
          <div className="lg:col-span-4">
            <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-teal-500 shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <h4 className="font-bold text-lg text-slate-800">
                  {editingId ? (viewOnly ? 'Detalle de Servicio' : 'Editar Servicio') : 'Nuevo Servicio'}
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
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Concepto</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    disabled={viewOnly}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    placeholder="Ej. Renta de Vajilla"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Descripción</label>
                  <textarea
                    value={desc}
                    onChange={e => setDesc(e.target.value)}
                    disabled={viewOnly}
                    rows="3"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none resize-none"
                    placeholder="Detalles sobre el servicio contratado..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1" title="Lo que le cuesta a la empresa">
                      Costo Base ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={costo}
                      onChange={e => setCosto(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Precio Cliente ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={precio}
                      onChange={e => setPrecio(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none font-bold text-slate-800"
                      required
                    />
                  </div>
                </div>

                {parsedPrecio > 0 && (
                  <div className="pt-2 flex justify-between items-center text-xs">
                    <span className="text-slate-400 font-bold uppercase">Margen Generado:</span>
                    <span className={`font-black ${margin >= 30 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {margin.toFixed(1)}% (${formatCurrency(parsedPrecio - parsedCosto)})
                    </span>
                  </div>
                )}

                {/* PERSONALIZACIÓN */}
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-bold text-slate-500 uppercase">¿Servicio Compuesto?</span>
                    <input
                      type="checkbox"
                      checked={compuesto}
                      disabled={viewOnly}
                      onChange={e => setCompuesto(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                  </label>

                  {compuesto && (
                    <div className="space-y-4 pt-2">
                      {/* EXTRAS */}
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Extras</span>
                          {!viewOnly && (
                            <button
                              type="button"
                              onClick={() => setExtras(prev => [...prev, { nombre: '', precio: 0 }])}
                              className="text-[9px] bg-teal-600 text-white font-bold px-1.5 py-0.5 rounded cursor-pointer"
                            >
                              +
                            </button>
                          )}
                        </div>
                        {extras.length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic text-center py-2">Sin extras.</p>
                        ) : extras.map((extra, idx) => (
                          <div key={idx} className="flex gap-1 items-center">
                            <input
                              type="text"
                              value={extra.nombre}
                              disabled={viewOnly}
                              onChange={e => {
                                  const next = [...extras]
                                  next[idx] = { ...next[idx], nombre: e.target.value }
                                  setExtras(next)
                                }}
                              placeholder="Extra"
                              className="w-2/3 bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-xs"
                              required
                            />
                            <input
                              type="number"
                              value={extra.precio || ''}
                              disabled={viewOnly}
                              onChange={e => {
                                  const next = [...extras]
                                  next[idx] = { ...next[idx], precio: parseFloat(e.target.value) || 0 }
                                  setExtras(next)
                                }}
                              placeholder="$0"
                              className="w-1/3 bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-xs text-right font-semibold"
                              min="0"
                              step="0.01"
                            />
                            {!viewOnly && (
                              <button
                                type="button"
                                onClick={() => setExtras(prev => prev.filter((_, i) => i !== idx))}
                                className="text-red-500 hover:text-red-700 text-xs font-bold px-1 cursor-pointer"
                              >
                                &times;
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* CAMBIOS */}
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Cambios</span>
                          {!viewOnly && (
                            <button
                              type="button"
                              onClick={() => setCambios(prev => [...prev, ''])}
                              className="text-[9px] bg-teal-600 text-white font-bold px-1.5 py-0.5 rounded cursor-pointer"
                            >
                              +
                            </button>
                          )}
                        </div>
                        {cambios.length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic text-center py-2">Sin cambios.</p>
                        ) : cambios.map((cambio, idx) => (
                          <div key={idx} className="flex gap-1 items-center">
                            <input
                              type="text"
                              value={cambio}
                              disabled={viewOnly}
                              onChange={e => {
                                  const next = [...cambios]
                                  next[idx] = e.target.value
                                  setCambios(next)
                                }}
                              placeholder="Ej. Cambio de..."
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-xs"
                              required
                            />
                            {!viewOnly && (
                              <button
                                type="button"
                                onClick={() => setCambios(prev => prev.filter((_, i) => i !== idx))}
                                className="text-red-500 hover:text-red-700 text-xs font-bold px-1 cursor-pointer"
                              >
                                &times;
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* PREFERENCIAS */}
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase">Preferencias</span>
                          {!viewOnly && (
                            <button
                              type="button"
                              onClick={() => setPreferencias(prev => [...prev, ''])}
                              className="text-[9px] bg-teal-600 text-white font-bold px-1.5 py-0.5 rounded cursor-pointer"
                            >
                              +
                            </button>
                          )}
                        </div>
                        {preferencias.length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic text-center py-2">Sin preferencias.</p>
                        ) : preferencias.map((pref, idx) => (
                          <div key={idx} className="flex gap-1 items-center">
                            <input
                              type="text"
                              value={pref}
                              disabled={viewOnly}
                              onChange={e => {
                                  const next = [...preferencias]
                                  next[idx] = e.target.value
                                  setPreferencias(next)
                                }}
                              placeholder="Ej. Caliente/Frio..."
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-xs"
                              required
                            />
                            {!viewOnly && (
                              <button
                                type="button"
                                onClick={() => setPreferencias(prev => prev.filter((_, i) => i !== idx))}
                                className="text-red-500 hover:text-red-700 text-xs font-bold px-1 cursor-pointer"
                              >
                                &times;
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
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
        <div className={showForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div id="serv-table-panel" className="glass-card rounded-3xl overflow-hidden">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest flex-shrink-0">
                Catálogo de Servicios Extras
              </h4>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
                  <button
                    onClick={() => printDataTable('serv-table-panel', 'Servicios Extras')}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Imprimir Tabla"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => exportTableToExcel('serv-table-panel', 'Servicios')}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                    title="Exportar a Excel"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Buscar servicio..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-teal-200 w-full sm:w-auto"
                />
              </div>
            </div>
            <div className="db-scroll">
              <table className="w-full text-left border-collapse text-sm min-w-[600px]">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-4 border-b">Concepto</th>
                    <th className="px-6 py-4 border-b text-right">Costo Emp.</th>
                    <th className="px-6 py-4 border-b text-right">Precio Pub.</th>
                    <th className="px-6 py-4 border-b text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredServicios.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay servicios extras registrados.
                      </td>
                    </tr>
                  ) : (
                    filteredServicios.map(serv => (
                      <tr key={serv.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-855 text-teal-700">{serv.nombre}</div>
                          {serv.desc && <div className="text-[11px] text-slate-400 mt-0.5">{serv.desc}</div>}
                        </td>
                        <td className="px-6 py-4 text-slate-500 font-medium text-right">
                          ${formatCurrency(serv.costo)}
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-900 text-right">
                          ${formatCurrency(serv.precio)}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => handleView(serv)}
                            className="bg-teal-50 text-teal-700 hover:bg-teal-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            VER / EDITAR
                          </button>
                          <button
                            onClick={() => confirmDeleteServ(serv)}
                            className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer inline-flex items-center"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar el servicio "${deleteModal.name}"? Esto afectará a todos los eventos y cotizaciones asociados. Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}
