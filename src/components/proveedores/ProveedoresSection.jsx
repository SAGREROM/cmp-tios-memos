import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { GRUPOS } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil } from 'lucide-react'

export default function ProveedoresSection() {
  const {
    proveedores,
    addProveedor,
    updateProveedor,
    deleteItem,
    showMessage
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)

  const [nombre, setNombre] = useState('')
  const [razon, setRazon] = useState('')
  const [rfc, setRfc] = useState('')
  const [dir, setDir] = useState('')
  const [email, setEmail] = useState('')
  const [tel, setTel] = useState('')
  const [grupo, setGrupo] = useState('Proteinas')

  // Search filters
  const [search, setSearch] = useState('')
  const [filterGrupo, setFilterGrupo] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setRazon('')
    setRfc('')
    setDir('')
    setEmail('')
    setTel('')
    setGrupo('Proteinas')
    setShowForm(true)
  }

  function handleView(prov) {
    setEditingId(prov.id)
    setViewOnly(true)
    setNombre(prov.nombre || '')
    setRazon(prov.razon || '')
    setRfc(prov.rfc || '')
    setDir(prov.dir || '')
    setEmail(prov.email || '')
    setTel(prov.tel || '')
    setGrupo(prov.grupo || 'Proteinas')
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
      showMessage('Complete el nombre del proveedor.')
      return
    }

    const data = {
      nombre,
      razon,
      rfc,
      dir,
      email,
      tel,
      grupo
    }

    if (editingId) {
      updateProveedor(editingId, data)
    } else {
      addProveedor(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteProv(prov) {
    setDeleteModal({ open: true, id: prov.id, name: prov.nombre })
  }

  function handleDeleteConfirm() {
    deleteItem('proveedor', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter vendors
  const filteredProveedores = proveedores.filter(prov => {
    const matchesSearch =
      (prov.nombre || '').toLowerCase().includes(search.toLowerCase()) ||
      (prov.razon || '').toLowerCase().includes(search.toLowerCase()) ||
      (prov.rfc || '').toLowerCase().includes(search.toLowerCase())
    const matchesGrupo = !filterGrupo || prov.grupo === filterGrupo
    return matchesSearch && matchesGrupo
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Base de Proveedores</h2>
          <p className="text-slate-500">Gestione la información y contacto de sus socios comerciales.</p>
        </div>
        <button
          onClick={handleNew}
          className="bg-slate-900 text-white font-bold px-6 py-3 rounded-xl hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2"
        >
          <span>+</span> NUEVO PROVEEDOR
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Panel */}
        {showForm && (
          <div className="lg:col-span-4 animate-in">
            <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-slate-900 shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <h4 className="font-bold text-lg text-slate-800">
                  {editingId ? (viewOnly ? 'Detalle Proveedor' : 'Editar Proveedor') : 'Nuevo Proveedor'}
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
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre Comercial</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Ej. Abastos del Centro"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-slate-300 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Razón Social</label>
                  <input
                    type="text"
                    value={razon}
                    onChange={e => setRazon(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Ej. Distribuidora de Alimentos S.A."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">RFC</label>
                    <input
                      type="text"
                      value={rfc}
                      onChange={e => setRfc(e.target.value.toUpperCase())}
                      disabled={viewOnly}
                      placeholder="XAXX010101000"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Grupo Principal</label>
                    <select
                      value={grupo}
                      onChange={e => setGrupo(e.target.value)}
                      disabled={viewOnly}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    >
                      {GRUPOS.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                      <option value="Servicios">Servicios</option>
                      <option value="Varios">Varios</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Dirección</label>
                  <input
                    type="text"
                    value={dir}
                    onChange={e => setDir(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Calle, No., Col., C.P."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Correo Electrónico</label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      disabled={viewOnly}
                      placeholder="proveedor@mail.com"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Número de Contacto</label>
                    <input
                      type="tel"
                      value={tel}
                      onChange={e => setTel(e.target.value)}
                      disabled={viewOnly}
                      placeholder="55-1234-5678"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs"
                    />
                  </div>
                </div>

                {!viewOnly && (
                  <div className="flex gap-4 pt-2">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="w-1/3 bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all cursor-pointer"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      className="w-2/3 bg-slate-900 text-white font-bold py-4 rounded-xl hover:bg-slate-800 transition-all shadow-lg cursor-pointer"
                    >
                      GUARDAR
                    </button>
                  </div>
                )}
                {viewOnly && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="w-full bg-slate-100 text-slate-700 font-bold py-4 rounded-xl hover:bg-slate-200 transition-all cursor-pointer"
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
          <div id="prov-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest flex-shrink-0">
                Directorio de Proveedores
              </h4>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
                <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
                  <button
                    onClick={() => printDataTable('prov-table-panel', 'Base de Proveedores')}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Imprimir Tabla"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => exportTableToExcel('prov-table-panel', 'Proveedores')}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                    title="Exportar a Excel"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                </div>
                <select
                  value={filterGrupo}
                  onChange={e => setFilterGrupo(e.target.value)}
                  className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300 bg-white"
                >
                  <option value="">Todos los grupos</option>
                  {GRUPOS.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                  <option value="Servicios">Servicios</option>
                  <option value="Varios">Varios</option>
                </select>
                <input
                  type="text"
                  placeholder="Buscar proveedor..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="text-xs px-4 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-slate-300 w-full sm:w-auto"
                />
              </div>
            </div>
            <div className="db-scroll">
              <table className="w-full text-left border-collapse text-xs min-w-[650px]">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-4 border-b">Proveedor</th>
                    <th className="px-6 py-4 border-b">Grupo / RFC</th>
                    <th className="px-6 py-4 border-b">Contacto</th>
                    <th className="px-6 py-4 border-b text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProveedores.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay proveedores registrados.
                      </td>
                    </tr>
                  ) : (
                    filteredProveedores.map(prov => (
                      <tr key={prov.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-800">{prov.nombre}</div>
                          {prov.razon && <div className="text-[10px] text-slate-400 font-semibold">{prov.razon}</div>}
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 text-slate-600 block w-fit mb-1">
                            {prov.grupo || 'S/G'}
                          </span>
                          {prov.rfc && <span className="font-mono text-[9px] text-slate-400">{prov.rfc}</span>}
                        </td>
                        <td className="px-6 py-4">
                          {prov.email && <div className="text-slate-655 font-medium">{prov.email}</div>}
                          {prov.tel && <div className="text-slate-400 font-semibold">{prov.tel}</div>}
                          {!prov.email && !prov.tel && <div className="text-slate-300 italic">Sin datos</div>}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => handleView(prov)}
                            className="bg-slate-100 text-slate-700 hover:bg-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            VER / EDITAR
                          </button>
                          <button
                            onClick={() => confirmDeleteProv(prov)}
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
        text={`¿Desea eliminar al proveedor "${deleteModal.name}"? Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}
