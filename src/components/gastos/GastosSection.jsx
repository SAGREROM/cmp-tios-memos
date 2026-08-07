import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES, CATEGORIAS_GASTO } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Pencil, Trash2 } from 'lucide-react'

export default function GastosSection() {
  const {
    gastos,
    addGasto,
    updateGasto,
    deleteItem,
    showMessage,
    fetchGastos,
  } = useApp()

  // Load gastos on mount
  useEffect(() => { fetchGastos() }, [fetchGastos])

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const [concepto, setConcepto] = useState('')
  const [monto, setMonto] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [tipo, setTipo] = useState('Fijo')
  const [subcategoria, setSubcategoria] = useState('')
  const [notas, setNotas] = useState('')

  // Filters
  const [dateFilter, setDateFilter] = useState(null)

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null })

  const parsedMonto = parseFloat(monto) || 0

  function handleNew() {
    setEditingId(null)
    setConcepto('')
    setMonto('')
    setFecha(new Date().toISOString().split('T')[0])
    setTipo('Fijo')
    setSubcategoria(CATEGORIAS_GASTO.Fijo[0])
    setNotas('')
    setShowForm(true)
  }

  function handleEdit(g) {
    setEditingId(g.id)
    setConcepto(g.concepto || '')
    setMonto(g.monto || '')
    setFecha(g.fecha || '')
    const tGasto = g.tipo || 'Fijo'
    setTipo(tGasto)
    setSubcategoria(g.subcategoria || (CATEGORIAS_GASTO[tGasto] ? CATEGORIAS_GASTO[tGasto][0] : ''))
    setNotas(g.notas || '')
    setShowForm(true)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!concepto.trim()) {
      showMessage('Ingrese el concepto del gasto.')
      return
    }
    if (parsedMonto <= 0) {
      showMessage('El monto del gasto debe ser mayor a cero.')
      return
    }

    const defaultSubcat = CATEGORIAS_GASTO[tipo] ? CATEGORIAS_GASTO[tipo][0] : ''
    const data = {
      concepto,
      monto: parsedMonto,
      fecha,
      tipo,
      subcategoria: subcategoria || defaultSubcat,
      notas
    }

    if (editingId) {
      updateGasto(editingId, data)
    } else {
      addGasto(data)
    }

    setShowForm(false)
    setEditingId(null)
  }

  function confirmDeleteGasto(g) {
    setDeleteModal({ open: true, id: g.id })
  }

  function handleDeleteConfirm() {
    deleteItem('gasto', deleteModal.id)
    setDeleteModal({ open: false, id: null })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter expenses list
  const filteredGastos = filterByDate(gastos, 'fecha', dateFilter)
  const sortedGastos = [...filteredGastos].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Gastos Operativos</h2>
          <p className="text-slate-500">Registre nóminas, rentas, servicios y mermas. Afecta Egresos.</p>
        </div>
        <button
          onClick={handleNew}
          className="bg-red-500 text-white font-bold px-6 py-3 rounded-xl hover:bg-red-600 transition-all shadow-lg shadow-red-200 flex items-center gap-2 cursor-pointer"
        >
          <span>+</span> NUEVO GASTO
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Panel */}
        {showForm && (
          <div className="lg:col-span-4 animate-in">
            <div className="glass-card p-8 rounded-3xl sticky top-10 border-t-4 border-red-500 shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <h4 className="font-bold text-lg text-slate-800">
                  {editingId ? 'Editar Gasto' : 'Registrar Gasto'}
                </h4>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Concepto o Razón</label>
                  <input
                    type="text"
                    value={concepto}
                    onChange={e => setConcepto(e.target.value)}
                    placeholder="Ej. Renta Local"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Monto Salida ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={monto}
                      onChange={e => setMonto(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200 font-bold"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Fecha</label>
                    <input
                      type="date"
                      value={fecha}
                      onChange={e => setFecha(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Tipo de Gasto</label>
                  <select
                    value={tipo}
                    onChange={e => {
                      const nextType = e.target.value
                      setTipo(nextType)
                      setSubcategoria(CATEGORIAS_GASTO[nextType] ? CATEGORIAS_GASTO[nextType][0] : '')
                    }}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200"
                  >
                    <option value="Fijo">Fijo (Renta, Licencias, Suscripciones...)</option>
                    <option value="Variable">Variable (Luz, Gas, Agua, Limpieza...)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase block mb-1">Clasificación Específica ({tipo}) *</label>
                  <select
                    value={subcategoria || (CATEGORIAS_GASTO[tipo] ? CATEGORIAS_GASTO[tipo][0] : '')}
                    onChange={e => setSubcategoria(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200 text-xs font-bold text-slate-800"
                    required
                  >
                    {(CATEGORIAS_GASTO[tipo] || []).map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Apuntes (Opcional)</label>
                  <textarea
                    value={notas}
                    onChange={e => setNotas(e.target.value)}
                    rows="2"
                    placeholder="Detalles adicionales..."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-red-200 resize-none"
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
                    className="w-2/3 bg-slate-900 text-white font-bold py-4 rounded-xl hover:bg-slate-800 transition-all shadow-lg"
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
          <div id="gasto-table-panel" className="glass-card rounded-3xl overflow-hidden shadow-sm">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
                Base de Gastos Operativos
              </h4>
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                <DateFilter onChange={setDateFilter} colorClass="focus:ring-red-200" />
                <div className="flex items-center gap-1 sm:border-l sm:border-slate-200 sm:pl-3">
                  <button
                    onClick={() => printDataTable('gasto-table-panel', 'Historial de Gastos')}
                    className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Imprimir Tabla"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => exportTableToExcel('gasto-table-panel', 'Gastos')}
                    className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                    title="Exportar a Excel"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            <div className="db-scroll">
              <table className="w-full text-left border-collapse text-sm min-w-[600px]">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                  <tr>
                    <th className="px-6 py-4 border-b">Fecha Efectiva</th>
                    <th className="px-6 py-4 border-b">Desc. Concepto</th>
                    <th className="px-6 py-4 border-b text-center">Tipo</th>
                    <th className="px-6 py-4 border-b text-right">Monto</th>
                    <th className="px-6 py-4 border-b text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedGastos.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">
                        No hay gastos registrados para este filtro.
                      </td>
                    </tr>
                  ) : (
                    sortedGastos.map(g => (
                      <tr key={g.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 text-slate-500 font-bold">
                          {formatDateES(g.fecha)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-800">{g.concepto}</div>
                          {g.subcategoria && <div className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">{g.subcategoria}</div>}
                          {g.notas && <div className="text-[10px] text-slate-400 italic">{g.notas}</div>}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase ${
                              g.tipo === 'Fijo' ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'bg-purple-50 text-purple-700 border border-purple-100'
                            }`}
                          >
                            {g.tipo || 'Fijo'}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-black text-slate-800 text-right">
                          ${formatCurrency(g.monto)}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => handleEdit(g)}
                            className="text-slate-400 hover:text-blue-500 transition-colors cursor-pointer"
                            title="Editar Gasto"
                          >
                            <Pencil className="w-4 h-4 inline" />
                          </button>
                          <button
                            onClick={() => confirmDeleteGasto(g)}
                            className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer"
                            title="Eliminar Gasto"
                          >
                            <Trash2 className="w-4 h-4 inline" />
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
        text="¿Desea eliminar este registro de gasto? Esto afectará los balances financieros."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null })}
      />
    </div>
  )
}
