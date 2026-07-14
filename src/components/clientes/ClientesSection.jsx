import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import { calcEventoTotals } from '../../utils/calculations'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, Users, DollarSign, AlertCircle, User, Search } from 'lucide-react'

export default function ClientesSection() {
  const {
    clientes,
    eventos,
    productos,
    servicios,
    addCliente,
    updateCliente,
    deleteItem,
    showMessage
  } = useApp()

  // Form states
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewOnly, setViewOnly] = useState(false)

  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [direccion, setDireccion] = useState('')
  const [rfc, setRfc] = useState('')
  const [notas, setNotas] = useState('')

  // Search filter
  const [search, setSearch] = useState('')

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' })

  // Active view details for profile modal
  const [viewingClient, setViewingClient] = useState(null)

  // Calculations helper for client events
  const getClientMetrics = (client) => {
    const clientEvents = eventos.filter(ev => 
      ev.clienteId === client.id || 
      (ev.cliente && ev.cliente.trim().toLowerCase() === client.nombre.trim().toLowerCase())
    )

    let totalGastado = 0
    let totalAdeudado = 0

    const processedEvents = clientEvents.map(ev => {
      const totals = calcEventoTotals(
        ev.items || [],
        productos,
        servicios,
        ev.descuento || 0,
        ev.impuesto || 0,
        ev.servicio || 0
      )

      let gastado = 0
      let adeudado = 0

      if (ev.estadoPago === 'Pagado 100%') {
        gastado = totals.totalGeneral
      } else if (ev.estadoPago === 'Pendiente') {
        adeudado = totals.totalGeneral
      } else if (ev.estadoPago === 'Anticipo') {
        gastado = parseFloat(ev.montoPagado) || 0
        adeudado = Math.max(0, totals.totalGeneral - gastado)
      }

      totalGastado += gastado
      totalAdeudado += adeudado

      return {
        ...ev,
        total: totals.totalGeneral,
        gastado,
        adeudado
      }
    })

    return {
      events: processedEvents,
      totalGastado,
      totalAdeudado,
      eventCount: processedEvents.length
    }
  }

  // Global metrics across all clients
  const globalMetrics = clientes.reduce((acc, cli) => {
    const metrics = getClientMetrics(cli)
    acc.totalGastado += metrics.totalGastado
    acc.totalAdeudado += metrics.totalAdeudado
    return acc
  }, { totalGastado: 0, totalAdeudado: 0 })

  function handleNew() {
    setEditingId(null)
    setViewOnly(false)
    setNombre('')
    setTelefono('')
    setCorreo('')
    setDireccion('')
    setRfc('')
    setNotas('')
    setViewingClient(null)
    setShowForm(true)
  }

  function handleView(cli) {
    setEditingId(cli.id)
    setViewOnly(true)
    setNombre(cli.nombre || '')
    setTelefono(cli.telefono || '')
    setCorreo(cli.correo || '')
    setDireccion(cli.direccion || '')
    setRfc(cli.rfc || '')
    setNotas(cli.notas || '')
    setViewingClient(cli)
    setShowForm(true)
  }

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setViewOnly(false)
    setViewingClient(null)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) {
      showMessage('Complete el nombre del cliente.')
      return
    }

    const data = {
      nombre: nombre.trim(),
      telefono: telefono.trim(),
      correo: correo.trim(),
      direccion: direccion.trim(),
      rfc: rfc.toUpperCase().trim(),
      notas: notas.trim()
    }

    if (editingId) {
      updateCliente(editingId, data)
    } else {
      addCliente(data)
    }

    setShowForm(false)
    setEditingId(null)
    setViewingClient(null)
  }

  function confirmDelete(cli) {
    setDeleteModal({ open: true, id: cli.id, name: cli.nombre })
  }

  function handleDeleteConfirm() {
    deleteItem('cliente', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '' })
    if (editingId === deleteModal.id) {
      handleCancel()
    }
  }

  // Filter client list
  const filteredClientes = clientes.filter(cli =>
    (cli.nombre || '').toLowerCase().includes(search.toLowerCase()) ||
    (cli.rfc || '').toLowerCase().includes(search.toLowerCase()) ||
    (cli.correo || '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-6 animate-in">

      {/* KPI Cards */}
      {!showForm && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-card p-6 rounded-3xl flex items-center gap-4">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase">Clientes Registrados</p>
              <h3 className="text-2xl font-black text-slate-800">{clientes.length}</h3>
            </div>
          </div>
          <div className="glass-card p-6 rounded-3xl flex items-center gap-4">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase">Consumo Total Facturado</p>
              <h3 className="text-2xl font-black text-emerald-600">${formatCurrency(globalMetrics.totalGastado)}</h3>
            </div>
          </div>
          <div className="glass-card p-6 rounded-3xl flex items-center gap-4">
            <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase">Cuentas por Cobrar Pendientes</p>
              <h3 className="text-2xl font-black text-rose-600">${formatCurrency(globalMetrics.totalAdeudado)}</h3>
            </div>
          </div>
        </div>
      )}

      {/* Form / Detail Profile View */}
      {showForm && (
        <div className="animate-in">
          <div className="glass-card rounded-3xl overflow-hidden border-t-4 border-amber-500 shadow-xl">
            <div className="p-8 border-b border-slate-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 bg-amber-50/20">
              <div className="space-y-1 flex-1">
                <h3 className="font-bold text-xl text-slate-800">
                  {editingId ? (viewOnly ? 'Perfil del Cliente' : 'Editar Cliente') : 'Registrar Nuevo Cliente'}
                </h3>
                <p className="text-xs text-slate-400">Complete los datos legales y comerciales del cliente.</p>
              </div>
              <div className="flex gap-2">
                {viewOnly && (
                  <button
                    onClick={handleEdit}
                    className="text-xs bg-slate-900 text-white px-4 py-2 rounded-xl font-bold hover:bg-slate-800 transition-colors shadow flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> EDITAR PERFIL
                  </button>
                )}
                <button
                  onClick={handleCancel}
                  className="text-xs bg-slate-200 text-slate-700 px-4 py-2 rounded-xl font-bold hover:bg-slate-300 transition-colors cursor-pointer"
                >
                  CERRAR
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre Comercial / Razón Social</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Ej. Juan Pérez o Inmobiliaria S.A."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">RFC</label>
                  <input
                    type="text"
                    value={rfc}
                    onChange={e => setRfc(e.target.value)}
                    disabled={viewOnly}
                    placeholder="XAXX010101000"
                    maxLength={13}
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Teléfono</label>
                  <input
                    type="tel"
                    value={telefono}
                    onChange={e => setTelefono(e.target.value)}
                    disabled={viewOnly}
                    placeholder="10 dígitos"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={correo}
                    onChange={e => setCorreo(e.target.value)}
                    disabled={viewOnly}
                    placeholder="ejemplo@correo.com"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Dirección Física</label>
                  <input
                    type="text"
                    value={direccion}
                    onChange={e => setDireccion(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Calle, No, Colonia, CP"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Notas / Preferencias (Opcional)</label>
                <textarea
                  value={notesOverride(notas)}
                  onChange={e => setNotas(e.target.value)}
                  disabled={viewOnly}
                  rows={3}
                  placeholder="Detalles sobre intolerancias alimenticias, términos de pago negociados, etc."
                  className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none resize-none"
                />
              </div>

              {!viewOnly && (
                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="px-6 py-3 rounded-xl bg-slate-200 text-slate-700 font-bold hover:bg-slate-300 text-xs transition-all cursor-pointer"
                  >
                    CANCELAR
                  </button>
                  <button
                    type="submit"
                    className="px-8 py-3 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 text-xs transition-all shadow-md cursor-pointer"
                  >
                    GUARDAR CLIENTE
                  </button>
                </div>
              )}
            </form>

            {/* Profile Statistics and Event History Subtable */}
            {viewOnly && viewingClient && (
              <div className="border-t border-slate-100 bg-slate-50/50 p-8 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center shadow-sm">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Banquetes Cotizados</p>
                    <p className="text-3xl font-black text-slate-800">{getClientMetrics(viewingClient).eventCount}</p>
                  </div>
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center shadow-sm">
                    <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider mb-1">Monto Pagado / Consumido</p>
                    <p className="text-3xl font-black text-emerald-600">${formatCurrency(getClientMetrics(viewingClient).totalGastado)}</p>
                  </div>
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center shadow-sm">
                    <p className="text-[10px] text-rose-600 font-bold uppercase tracking-wider mb-1">Saldo Adeudado</p>
                    <p className="text-3xl font-black text-rose-600">${formatCurrency(getClientMetrics(viewingClient).totalAdeudado)}</p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                    <h4 className="font-bold text-xs text-slate-500 uppercase tracking-widest">Historial de Eventos / Banquetes</h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50/50 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-200">
                        <tr>
                          <th className="px-6 py-4">Folio</th>
                          <th className="px-6 py-4">Banquete / Evento</th>
                          <th className="px-6 py-4">Fecha</th>
                          <th className="px-6 py-4 text-center">Estado Pago</th>
                          <th className="px-6 py-4 text-right">Monto Total</th>
                          <th className="px-6 py-4 text-right">Adeudo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {getClientMetrics(viewingClient).events.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-6 py-8 text-center text-slate-400 italic">
                              No hay eventos ni cotizaciones asociados a este cliente.
                            </td>
                          </tr>
                        ) : (
                          getClientMetrics(viewingClient).events.map(ev => (
                            <tr key={ev.id} className="hover:bg-slate-50/20 transition-colors">
                              <td className="px-6 py-4 font-bold text-slate-500">{ev.folio || 'N/A'}</td>
                              <td className="px-6 py-4 font-semibold text-slate-800">{ev.nombre}</td>
                              <td className="px-6 py-4 text-slate-500">{ev.fecha}</td>
                              <td className="px-6 py-4 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                  ev.estadoPago === 'Pagado 100%' 
                                    ? 'bg-emerald-100 text-emerald-800' 
                                    : ev.estadoPago === 'Anticipo' 
                                      ? 'bg-amber-100 text-amber-800' 
                                      : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {ev.estadoPago}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-right font-semibold text-slate-700">${formatCurrency(ev.total)}</td>
                              <td className="px-6 py-4 text-right font-bold text-rose-600">${formatCurrency(ev.adeudado)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Directory Table list */}
      {!showForm && (
        <div id="clients-table-panel" className="glass-card rounded-3xl overflow-hidden">
          <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h4 className="font-bold text-sm text-slate-600 uppercase tracking-widest">
              Directorio General de Clientes
            </h4>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center">
              <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
                <button
                  onClick={() => printDataTable('clients-table-panel', 'Clientes')}
                  className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  title="Imprimir Tabla"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => exportTableToExcel('clients-table-panel', 'Clientes')}
                  className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                  title="Exportar a Excel"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                </button>
              </div>
              <div className="relative flex-1 w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar cliente..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-sm"
                />
              </div>
              <button
                onClick={handleNew}
                className="bg-amber-500 text-white font-bold px-4 py-2 rounded-xl hover:bg-amber-600 transition-all shadow-md flex items-center gap-2 cursor-pointer text-xs uppercase whitespace-nowrap"
              >
                <span>+</span> NUEVO
              </button>
            </div>
          </div>
          <div className="db-scroll">
            <table className="w-full text-left border-collapse min-w-[800px] text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                <tr>
                  <th className="px-6 py-4 border-b">Cliente</th>
                  <th className="px-6 py-4 border-b">RFC</th>
                  <th className="px-6 py-4 border-b">Teléfono</th>
                  <th className="px-6 py-4 border-b">Email</th>
                  <th className="px-6 py-4 border-b text-right">Consumo</th>
                  <th className="px-6 py-4 border-b text-right">Adeudo</th>
                  <th className="px-6 py-4 border-b text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredClientes.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center text-slate-400 italic">
                      No hay clientes registrados o que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  filteredClientes.map(cli => {
                    const metrics = getClientMetrics(cli)
                    return (
                      <tr key={cli.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-800 flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400" /> {cli.nombre}
                          </div>
                          {cli.direccion && <div className="text-[10px] text-slate-400 truncate max-w-xs">{cli.direccion}</div>}
                        </td>
                        <td className="px-6 py-4 font-mono font-semibold text-slate-600">{cli.rfc || 'N/A'}</td>
                        <td className="px-6 py-4 font-medium text-slate-500">{cli.telefono || 'N/A'}</td>
                        <td className="px-6 py-4 text-slate-500 font-medium">{cli.correo || 'N/A'}</td>
                        <td className="px-6 py-4 text-right font-semibold text-emerald-600">
                          ${formatCurrency(metrics.totalGastado)}
                        </td>
                        <td className="px-6 py-4 text-right font-black text-rose-600">
                          ${formatCurrency(metrics.totalAdeudado)}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => handleView(cli)}
                            className="bg-amber-50 text-amber-700 hover:bg-amber-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            PERFIL / EDITAR
                          </button>
                          <button
                            onClick={() => confirmDelete(cli)}
                            className="text-slate-400 hover:text-red-500 transition-colors ml-2 cursor-pointer inline-flex items-center"
                            title="Eliminar Cliente"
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
      )}

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar al cliente "${deleteModal.name}"? Se perderán las vinculaciones comerciales pero las cotizaciones existentes permanecerán registradas. Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '' })}
      />
    </div>
  )
}

function notesOverride(val) {
  return val || ''
}
