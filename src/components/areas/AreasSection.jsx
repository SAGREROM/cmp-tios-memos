import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import DeleteModal from '../common/DeleteModal'
import { Trash2, Pencil, LayoutGrid, AlertCircle, Plus, X } from 'lucide-react'

export default function AreasSection() {
  const {
    areas,
    productos,
    subRecetas,
    compras,
    gastos,
    addArea,
    updateArea,
    deleteItem,
    showMessage
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  function handleNew() {
    setEditingId(null)
    setNombre('')
    setDescripcion('')
    setShowForm(true)
  }

  function handleEdit(areaItem) {
    setEditingId(areaItem.id)
    setNombre(areaItem.nombre)
    setDescripcion(areaItem.descripcion || '')
    setShowForm(true)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Por favor ingrese el nombre del área.', 'error')
      return
    }

    const data = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim()
    }

    if (editingId) {
      await updateArea(editingId, data)
    } else {
      // Check if area already exists
      const exists = areas.some(a => a.nombre.toLowerCase() === data.nombre.toLowerCase())
      if (exists) {
        showMessage('Ya existe un área con ese nombre.', 'error')
        return
      }
      await addArea(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteArea(areaItem) {
    // Check if the area has items linked to it
    const subCount = subRecetas.filter(s => s.area === areaItem.nombre).length
    const prodCount = productos.filter(p => p.area === areaItem.nombre).length
    if (subCount > 0 || prodCount > 0) {
      showMessage(`No se puede eliminar esta área porque tiene ${subCount} sub-receta(s) y ${prodCount} producto(s) vinculados.`, 'error')
      return
    }
    setDeleteModal({ open: true, id: areaItem.id, name: areaItem.nombre })
  }

  function handleDeleteConfirm() {
    deleteItem('area', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    showMessage('Área eliminada.')
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={handleNew}
          className="bg-indigo-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg flex items-center gap-2 cursor-pointer text-sm"
        >
          <Plus className="w-4 h-4" /> NUEVA ÁREA
        </button>
      </div>

      {/* Form Panel */}
      {showForm && (
        <div className="animate-in">
          <div className="glass-card rounded-3xl overflow-hidden border-t-4 border-indigo-500 shadow-xl bg-white p-8">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-lg text-slate-800">
                {editingId ? 'Editar Área' : 'Nueva Área Operativa'}
              </h3>
              <button onClick={handleCancel} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Nombre del Área</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    className="w-full text-lg font-bold border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-indigo-500 transition-all"
                    placeholder="Ej. Barra, Cocina Caliente, Repostería"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-2">Descripción</label>
                  <input
                    type="text"
                    value={descripcion}
                    onChange={e => setDescripcion(e.target.value)}
                    className="w-full text-lg border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-indigo-500 transition-all text-slate-600"
                    placeholder="Ej. Producción de platillos calientes y guisados."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-4">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-6 bg-slate-100 text-slate-700 py-3 rounded-xl font-bold hover:bg-slate-200 transition-all cursor-pointer text-sm"
                >
                  CANCELAR
                </button>
                <button
                  type="submit"
                  className="bg-slate-900 text-white font-bold px-8 py-3 rounded-xl hover:bg-slate-800 transition-all shadow-lg cursor-pointer text-sm"
                >
                  GUARDAR ÁREA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grid of Area Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {areas.map(areaItem => {
          const subCount = subRecetas.filter(s => s.area === areaItem.nombre).length
          const prodCount = productos.filter(p => p.area === areaItem.nombre).length
          const cmpCount = (compras || []).filter(c => c.area === areaItem.nombre).length
          const gstCount = (gastos || []).filter(g => g.area === areaItem.nombre).length

          return (
            <div key={areaItem.id} className="glass-card p-6 rounded-2xl border border-slate-100 bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 rounded-bl-xl">
                <button
                  onClick={() => handleEdit(areaItem)}
                  className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                  title="Editar"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => confirmDeleteArea(areaItem)}
                  className="p-1 text-slate-400 hover:text-red-650 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  title="Eliminar"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
                    <LayoutGrid className="w-4 h-4" />
                  </div>
                  <h4 className="font-bold text-slate-800 text-base">{areaItem.nombre}</h4>
                </div>
                <p className="text-xs text-slate-500 line-clamp-2 mb-4 min-h-[2rem]">
                  {areaItem.descripcion || 'Sin descripción.'}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-2 text-center">
                <div className="bg-slate-50 p-2 rounded-xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Platos</span>
                  <span className="text-sm font-black text-slate-700">{prodCount}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-xl">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Mezclas</span>
                  <span className="text-sm font-black text-slate-700">{subCount}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-xl col-span-2">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Transacciones (Compras/Gastos)</span>
                  <span className="text-xs font-black text-slate-700">{cmpCount + gstCount}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar el área "${deleteModal.name}"? Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}
