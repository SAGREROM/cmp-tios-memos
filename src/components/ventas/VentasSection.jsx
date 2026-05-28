import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil } from 'lucide-react'

export default function VentasSection() {
  const {
    ventasLog,
    productos,
    addVenta,
    updateVenta,
    deleteItem,
    showMessage,
    fetchVentasLog,
  } = useApp()

  // Load ventas on mount (current month)
  useEffect(() => { fetchVentasLog() }, [fetchVentasLog])

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [prodId, setProdId] = useState('')
  const [cantidad, setCantidad] = useState('1')
  const [precioUnitario, setPrecioUnitario] = useState('')

  // Filters
  const [dateFilter, setDateFilter] = useState(null)

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })

  const parsedQty = parseFloat(cantidad) || 0
  const parsedPrice = parseFloat(precioUnitario) || 0
  const calculatedTotal = parsedPrice * parsedQty

  function handleNew() {
    setEditingId(null)
    setFecha(new Date().toISOString().split('T')[0])
    setProdId('')
    setCantidad('1')
    setPrecioUnitario('')
    setShowForm(true)
  }

  function handleEdit(v) {
    setEditingId(v.id)
    setFecha(v.fecha)
    setProdId(v.prodId)
    setCantidad(v.cantidad.toString())
    setPrecioUnitario(v.precioUnitario.toString())
    setShowForm(true)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
  }

  function handleProductChange(selectedId) {
    setProdId(selectedId)
    const prod = productos.find(p => p.id === selectedId)
    if (prod) {
      setPrecioUnitario(prod.precio.toString())
    } else {
      setPrecioUnitario('')
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!prodId) {
      showMessage('Seleccione un producto de catálogo.')
      return
    }
    if (parsedQty <= 0) {
      showMessage('La cantidad de unidades debe ser mayor a cero.')
      return
    }
    if (parsedPrice < 0) {
      showMessage('El precio cobrado debe ser igual o mayor a cero.')
      return
    }

    const prod = productos.find(p => p.id === prodId)
    const prodNombre = prod ? prod.nombre : 'Eliminado'
    const costoUnitario = prod ? (prod.costoReceta || 0) : 0
    const iva = prod ? (prod.iva || 0) : 0

    const data = {
      fecha,
      prodId,
      prodNombre,
      cantidad: parsedQty,
      precioUnitario: parsedPrice,
      costoUnitario,
      iva,
      total: calculatedTotal
    }

    if (editingId) {
      updateVenta(editingId, data)
    } else {
      addVenta(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteVenta(v) {
    setDeleteModal({ open: true, id: v.id })
  }

  function handleDeleteConfirm() {
    deleteItem('venta', deleteModal.id)
    setDeleteModal({ open: false, id: null })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter sales list
  const filteredVentas = filterByDate(ventasLog, 'fecha', dateFilter)
  const sortedVentas = [...filteredVentas].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Ventas Reales Ticket</h2>
          <p className="text-slate-500">Impacta directo en la Matriz BCG e Ingresos Brutos.</p>
        </div>
        <button
          onClick={handleNew}
          className="bg-emerald-500 text-white font-bold px-6 py-3 rounded-xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-200 flex items-center gap-2 cursor-pointer"
        >
          <span>+</span> CARGAR VENTA
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Panel */}
        {showForm && (
          <div className="lg:col-span-4 animate-in">
            <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-emerald-500 shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <h4 className="font-bold text-lg text-slate-800">
                  {editingId ? 'Editar Registro Venta' : 'Venta Individual'}
                </h4>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Día Venta</label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={e => setFecha(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Plato de Catálogo</label>
                  <select
                    value={prodId}
                    onChange={e => handleProductChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200"
                    required
                  >
                    <option value="">Seleccione un plato...</option>
                    {productos.map(p => (
                      <option key={p.id} value={p.id}>{p.nombre}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Unidades</label>
                    <input
                      type="number"
                      step="0.01"
                      value={cantidad}
                      onChange={e => setCantidad(e.target.value)}
                      placeholder="1"
                      min="0.01"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Precio Cobrado (Uni)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={precioUnitario}
                      onChange={e => setPrecioUnitario(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 font-bold"
                      required
                    />
                  </div>
                </div>

                {calculatedTotal > 0 && (
                  <div className="pt-2 text-xs font-bold flex justify-between items-center text-slate-400 uppercase">
                    <span>Total Cobro:</span>
                    <span className="text-emerald-600 text-lg font-black">${formatCurrency(calculatedTotal)}</span>
                  </div>
                )}

                <div className="flex gap-2 mt-4">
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
                    SUBIR
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Table Panel */}
        <div className={showForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div id="venta-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
                Movimientos de Caja (Ventas)
              </h4>
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                <DateFilter onChange={setDateFilter} colorClass="focus:ring-emerald-200" />
                <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
                  <button
                    onClick={() => printDataTable('venta-table-panel', 'Registro de Ventas')}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Imprimir Tabla"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => exportTableToExcel('venta-table-panel', 'Ventas')}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                    title="Exportar a Excel"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            <div className="db-scroll">
              <table className="w-full text-left border-collapse text-sm min-w-[700px]">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-4 border-b">Día Venta</th>
                    <th className="px-6 py-4 border-b">Plato Vendido</th>
                    <th className="px-6 py-4 border-b text-center">Unids.</th>
                    <th className="px-6 py-4 border-b text-right">P. Público</th>
                    <th className="px-6 py-4 border-b text-right">Monto Total</th>
                    <th className="px-6 py-4 border-b text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedVentas.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay ventas registradas para este filtro.
                      </td>
                    </tr>
                  ) : (
                    sortedVentas.map(v => (
                      <tr key={v.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 text-slate-500 font-bold">
                          {formatDateES(v.fecha)}
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-700">
                          {v.prodNombre}
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-900 text-center">
                          {v.cantidad}
                        </td>
                        <td className="px-6 py-4 text-slate-500 text-right">
                          ${formatCurrency(v.precioUnitario)}
                        </td>
                        <td className="px-6 py-4 font-black text-emerald-600 text-right">
                          ${formatCurrency(v.total)}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => handleEdit(v)}
                            className="text-slate-400 hover:text-blue-500 transition-colors cursor-pointer inline-flex items-center"
                            title="Editar"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => confirmDeleteVenta(v)}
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
        text="¿Desea eliminar esta venta de la base histórica de tickets? Se descontará del volumen total de ventas de su catálogo."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />
    </div>
  )
}
