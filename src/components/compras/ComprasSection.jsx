import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil } from 'lucide-react'

export default function ComprasSection() {
  const {
    compras,
    proveedores,
    addCompra,
    updateCompra,
    deleteItem,
    showMessage,
    fetchCompras,
  } = useApp()

  // Load compras on mount
  useEffect(() => { fetchCompras() }, [fetchCompras])

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [provSearch, setProvSearch] = useState('')
  const [showProvDropdown, setShowProvDropdown] = useState(false)
  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [iva, setIva] = useState(0)
  const [notas, setNotas] = useState('')

  // Filters
  const [dateFilter, setDateFilter] = useState(null)

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })

  // Calculations
  const parsedMonto = parseFloat(monto) || 0
  const parsedIva = parseFloat(iva) || 0
  const ivaCalculado = parsedMonto * (parsedIva / 100)
  const totalCalculado = parsedMonto + ivaCalculado

  // Filtered providers for autocomplete
  const filteredProvDropdown = proveedores.filter(p =>
    (p.nombre || '').toLowerCase().includes(provSearch.toLowerCase())
  )

  function handleNew() {
    setEditingId(null)
    setFecha(new Date().toISOString().split('T')[0])
    setProvSearch('')
    setConcepto('')
    setMonto('')
    setIva(0)
    setNotas('')
    setShowForm(true)
  }

  function handleEdit(cmp) {
    setEditingId(cmp.id)
    setFecha(cmp.fecha)
    setProvSearch(cmp.prov || '')
    setConcepto(cmp.concepto || '')
    setMonto(cmp.monto || '')
    setIva(cmp.iva !== undefined ? cmp.iva : 0)
    setNotas(cmp.notas || '')
    setShowForm(true)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
  }

  function handleProvSelect(provName) {
    setProvSearch(provName)
    setShowProvDropdown(false)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!provSearch.trim()) {
      showMessage('Seleccione o escriba un proveedor.')
      return
    }
    if (!concepto.trim()) {
      showMessage('Ingrese un concepto o folio de factura.')
      return
    }
    if (parsedMonto <= 0) {
      showMessage('El monto subtotal debe ser mayor a cero.')
      return
    }

    const data = {
      fecha,
      prov: provSearch,
      concepto,
      monto: parsedMonto,
      iva: parsedIva,
      total: totalCalculado,
      notas
    }

    if (editingId) {
      updateCompra(editingId, data)
    } else {
      addCompra(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteCompra(cmp) {
    setDeleteModal({ open: true, id: cmp.id })
  }

  function handleDeleteConfirm() {
    deleteItem('compra', deleteModal.id)
    setDeleteModal({ open: false, id: null })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter compras list
  const filteredCompras = filterByDate(compras, 'fecha', dateFilter)
  const sortedCompras = [...filteredCompras].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Libro de Compras</h2>
          <p className="text-slate-500">Monto total y tickets pagados a sus proveedores. Afecta Egresos.</p>
        </div>
        <button
          onClick={handleNew}
          className="bg-blue-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center gap-2 cursor-pointer"
        >
          <span>+</span> NUEVA COMPRA
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Panel */}
        {showForm && (
          <div className="lg:col-span-4 animate-in">
            <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-blue-600 shadow-xl">
              <div className="flex justify-between items-center mb-6 font-semibold">
                <h4 className="font-bold text-lg text-slate-800">
                  {editingId ? 'Editar Factura/Ticket' : 'Registrar Factura/Ticket'}
                </h4>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha</label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={e => setFecha(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200"
                    required
                  />
                </div>

                <div className="relative">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Proveedor</label>
                  <input
                    type="text"
                    value={provSearch}
                    onChange={e => {
                      setProvSearch(e.target.value)
                      setShowProvDropdown(true)
                    }}
                    onFocus={() => setShowProvDropdown(true)}
                    onBlur={() => setTimeout(() => setShowProvDropdown(false), 200)}
                    placeholder="Buscar / Escribir Nombre..."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none transition-colors"
                    required
                  />
                  {showProvDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                      {filteredProvDropdown.length === 0 ? (
                        <div
                          onMouseDown={() => handleProvSelect(provSearch)}
                          className="px-4 py-3 text-xs text-slate-500 hover:bg-slate-50 cursor-pointer italic"
                        >
                          Usar nuevo: "{provSearch}"
                        </div>
                      ) : (
                        filteredProvDropdown.map(p => (
                          <div
                            key={p.id}
                            onMouseDown={() => handleProvSelect(p.nombre)}
                            className="px-4 py-2.5 text-xs hover:bg-blue-50 cursor-pointer font-semibold text-slate-700"
                          >
                            {p.nombre}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Concepto o Folio de Factura</label>
                  <input
                    type="text"
                    value={concepto}
                    onChange={e => setConcepto(e.target.value)}
                    placeholder="Ej. Compra semanal de Verduras"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Subtotal ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={monto}
                      onChange={e => setMonto(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">IVA (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={iva}
                      onChange={e => setIva(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-blue-600 uppercase italic mb-1 block">Total Pagado</label>
                  <input
                    type="text"
                    readOnly
                    value={`$ ${formatCurrency(totalCalculado)}`}
                    className="w-full bg-blue-50 border border-blue-100 text-blue-700 font-bold px-4 py-3 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas (Opcional)</label>
                  <textarea
                    value={notas}
                    onChange={e => setNotas(e.target.value)}
                    rows="2"
                    placeholder="Notas aclaratorias sobre esta compra..."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 resize-none"
                  />
                </div>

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
                    className="w-2/3 bg-blue-600 text-white font-bold py-4 rounded-xl hover:bg-blue-700 transition-all shadow-lg cursor-pointer"
                  >
                    GUARDAR
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Table Panel */}
        <div className={showForm ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <div id="compra-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
                Base Histórica Compras
              </h4>
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                <DateFilter onChange={setDateFilter} colorClass="focus:ring-blue-200" />
                <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
                  <button
                    onClick={() => printDataTable('compra-table-panel', 'Historial de Compras')}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Imprimir Tabla"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => exportTableToExcel('compra-table-panel', 'Compras')}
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
                    <th className="px-6 py-4 border-b">Fecha Emisión</th>
                    <th className="px-6 py-4 border-b">Proveedor / Ref.</th>
                    <th className="px-6 py-4 border-b text-right">Monto Neto</th>
                    <th className="px-6 py-4 border-b text-right">IVA Pagado</th>
                    <th className="px-6 py-4 border-b text-right">Total Cargo</th>
                    <th className="px-6 py-4 border-b text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCompras.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay compras registradas para este filtro.
                      </td>
                    </tr>
                  ) : (
                    sortedCompras.map(cmp => (
                      <tr key={cmp.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 text-slate-500 font-bold">
                          {formatDateES(cmp.fecha)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-700">{cmp.prov}</div>
                          {cmp.concepto && <div className="text-[10px] text-slate-400 font-bold">{cmp.concepto}</div>}
                          {cmp.notas && <div className="text-[10px] text-slate-400 italic font-semibold">{cmp.notas}</div>}
                        </td>
                        <td className="px-6 py-4 text-slate-500 font-medium text-right">
                          ${formatCurrency(cmp.monto)}
                        </td>
                        <td className="px-6 py-4 text-slate-400 font-medium text-right">
                          ${formatCurrency((cmp.monto || 0) * ((cmp.iva || 0) / 100))}
                        </td>
                        <td className="px-6 py-4 font-black text-blue-600 text-right">
                          ${formatCurrency(cmp.total)}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => handleEdit(cmp)}
                            className="text-slate-400 hover:text-blue-500 transition-colors cursor-pointer inline-flex items-center"
                            title="Editar Compra"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => confirmDeleteCompra(cmp)}
                            className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer inline-flex items-center"
                            title="Eliminar Compra"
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
        text="¿Desea eliminar este registro de compra? Afectará los costos históricos globales."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />
    </div>
  )
}
