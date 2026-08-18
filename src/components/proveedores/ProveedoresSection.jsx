import { useState, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { GRUPOS } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DeleteModal from '../common/DeleteModal'
import { Printer, FileSpreadsheet, Trash2, Pencil, CreditCard, Calendar, AlertTriangle, Check, DollarSign } from 'lucide-react'

export default function ProveedoresSection() {
  const {
    proveedores,
    insumos,
    presentaciones = [],
    subRecetas,
    grupos,
    addProveedor,
    updateProveedor,
    updateInsumo,
    deleteItem,
    showMessage,
    compras,
    updateCompra,
    fetchCompras
  } = useApp()

  const allGrupos = grupos && grupos.length > 0 ? grupos : GRUPOS

  const [selectedProfileProveedor, setSelectedProfileProveedor] = useState(null)
  const [tieneCredito, setTieneCredito] = useState(false)
  const [diasCredito, setDiasCredito] = useState('0')

  useEffect(() => {
    fetchCompras()
  }, [fetchCompras])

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
    setTieneCredito(false)
    setDiasCredito('0')
    setShowForm(true)
  }

  function handleView(prov) {
    const provId = prov.id || prov._id
    setEditingId(provId)
    setViewOnly(true)
    setNombre(prov.nombre || '')
    setRazon(prov.razon || '')
    setRfc(prov.rfc || '')
    setDir(prov.dir || '')
    setEmail(prov.email || '')
    setTel(prov.tel || '')
    setGrupo(prov.grupo || 'Proteinas')
    setTieneCredito(prov.tieneCredito || false)
    setDiasCredito((prov.diasCredito || 0).toString())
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
      grupo,
      tieneCredito,
      diasCredito: tieneCredito ? (parseInt(diasCredito) || 0) : 0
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
    const provNameLower = (prov.nombre || '').toLowerCase().trim()
    const provIdStr = String(prov.id || '')

    // 1. Insumos vinculados
    const linkedInsumos = (insumos || []).filter(i => {
      const p1 = (i.prov || i.proveedor || i.proveedorBase || '').toLowerCase().trim()
      const p2 = String(i.proveedorId || '')
      const inList = (i.proveedoresList || []).some(pName => (pName || '').toLowerCase().trim() === provNameLower)
      return p1 === provNameLower || p2 === provIdStr || inList
    })

    // 2. Presentaciones de almacén vinculadas
    const linkedPresentaciones = (presentaciones || []).filter(p => {
      const p1 = (p.prov || p.proveedorId || p.proveedor || '').toLowerCase().trim()
      return p1 === provNameLower || String(p.proveedorId || '') === provIdStr
    })

    const totalCount = linkedInsumos.length + linkedPresentaciones.length

    setDeleteModal({
      open: true,
      id: prov.id,
      name: prov.nombre,
      productsCount: totalCount
    })
  }

  function handleDeleteConfirm() {
    const provName = deleteModal.name
    const count = deleteModal.productsCount || 0
    deleteItem('proveedores', deleteModal.id)
    setDeleteModal({ open: false, id: null, name: '', productsCount: 0 })

    if (count > 0) {
      showMessage(`Proveedor "${provName}" eliminado. Este proveedor contaba con ${count} producto(s)/insumo(s) vinculado(s).`, 'warning')
    } else {
      showMessage(`Proveedor "${provName}" eliminado exitosamente. (0 productos vinculados).`, 'info')
    }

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
      {selectedProfileProveedor ? (
        <div className="animate-in fade-in duration-200 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                <span>Directorio</span>
                <span>/</span>
                <span className="text-slate-500">Perfil del Proveedor</span>
              </div>
              <h2 className="text-2xl font-black text-slate-800">{selectedProfileProveedor.nombre}</h2>
            </div>
            <button
              onClick={() => setSelectedProfileProveedor(null)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold px-5 py-3 rounded-xl transition-all cursor-pointer text-xs uppercase flex items-center gap-1.5"
            >
              &larr; Volver al Directorio
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: General Info */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                <h4 className="font-extrabold text-sm text-slate-850 border-b border-slate-100 pb-2 flex items-center gap-2">
                  <span>📋</span> Información de Contacto
                </h4>

                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Razón Social</span>
                    <span className="font-black text-slate-700">{selectedProfileProveedor.razon || 'No especificada'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">RFC</span>
                    <span className="font-mono font-bold text-slate-700 bg-slate-50 px-2 py-0.5 rounded border border-slate-100 w-fit block mt-0.5">{selectedProfileProveedor.rfc || 'No especificado'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Grupo Principal</span>
                    <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[10px] w-fit block mt-0.5 uppercase">{selectedProfileProveedor.grupo || 'Sin Grupo'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Correo Electrónico</span>
                    <span className="font-bold text-slate-700">{selectedProfileProveedor.email || 'Sin correo registrado'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Teléfono / Contacto</span>
                    <span className="font-bold text-slate-700">{selectedProfileProveedor.tel || 'Sin teléfono registrado'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Dirección Física</span>
                    <span className="font-bold text-slate-700">{selectedProfileProveedor.dir || 'Sin dirección registrada'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block">Condición de Pago</span>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-extrabold mt-1 uppercase tracking-wider ${
                      selectedProfileProveedor.tieneCredito 
                        ? 'bg-emerald-50 border border-emerald-150 text-emerald-650' 
                        : 'bg-slate-100 border border-slate-200 text-slate-500'
                    }`}>
                      <CreditCard className="w-3 h-3" />
                      {selectedProfileProveedor.tieneCredito 
                        ? `Crédito (${selectedProfileProveedor.diasCredito || 0} días)` 
                        : 'Contado'}
                    </span>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => {
                      handleView(selectedProfileProveedor)
                      setSelectedProfileProveedor(null)
                    }}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-xl transition-all shadow-md text-xs uppercase"
                  >
                    Editar Ficha de Datos
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Account Statement & Purchase History */}
            <div className="lg:col-span-8 space-y-6">
              {(() => {
                const supplierPurchases = (compras || []).filter(c => 
                  (c.prov || '').toLowerCase() === (selectedProfileProveedor.nombre || '').toLowerCase()
                )

                const totalPurchased = supplierPurchases.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0)
                
                const pendingPurchases = supplierPurchases.filter(c => c.estadoPago === 'Pendiente')
                const totalOwed = pendingPurchases.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0)

                // Calculate overdue bills
                const today = new Date()
                const overduePurchases = pendingPurchases.filter(c => {
                  if (!selectedProfileProveedor.tieneCredito) return false
                  const pDate = new Date(c.fecha)
                  const diffTime = today - pDate
                  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
                  return diffDays > (selectedProfileProveedor.diasCredito || 0)
                })
                const totalOverdue = overduePurchases.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0)

                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {/* Metric 1 */}
                      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 animate-in fade-in duration-200">
                        <div className="bg-slate-50 p-3 rounded-2xl text-slate-600">
                          <CreditCard className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Comprado</span>
                          <span className="text-base font-black text-slate-800">
                            ${totalPurchased.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[9px] text-slate-400 font-bold block mt-0.5">{supplierPurchases.length} transacciones</span>
                        </div>
                      </div>

                      {/* Metric 2 */}
                      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 animate-in fade-in duration-200 delay-75">
                        <div className="bg-rose-50 p-3 rounded-2xl text-rose-500">
                          <DollarSign className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Saldo Pendiente</span>
                          <span className="text-base font-black text-rose-600">
                            ${totalOwed.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[9px] text-rose-400 font-bold block mt-0.5">{pendingPurchases.length} facturas deudas</span>
                        </div>
                      </div>

                      {/* Metric 3 */}
                      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 animate-in fade-in duration-200 delay-150">
                        <div className={`p-3 rounded-2xl ${overduePurchases.length > 0 ? 'bg-amber-50 text-amber-600 animate-pulse' : 'bg-slate-50 text-slate-400'}`}>
                          <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Saldo Vencido</span>
                          <span className={`text-base font-black ${overduePurchases.length > 0 ? 'text-amber-650' : 'text-slate-805'}`}>
                            ${totalOverdue.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <span className="text-[9px] text-slate-400 font-bold block mt-0.5">{overduePurchases.length} vencidas</span>
                        </div>
                      </div>
                    </div>

                    {/* Purchase History Container */}
                    <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                        <div>
                          <h3 className="font-black text-slate-855 text-base">Historial de Compras y Pagos</h3>
                          <p className="text-xs text-slate-400 mt-1">
                            Consulte y gestione el estado de pago de las adquisiciones registradas.
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto border border-slate-100 rounded-2xl bg-white">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            <tr className="border-b border-slate-100">
                              <th className="px-6 py-4">Fecha</th>
                              <th className="px-6 py-4">Concepto</th>
                              <th className="px-6 py-4 text-right">Monto Total</th>
                              <th className="px-6 py-4 text-center">Estado</th>
                              <th className="px-6 py-4 text-right">Acción</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {supplierPurchases.length === 0 ? (
                              <tr>
                                <td colSpan="5" className="px-6 py-8 text-center text-slate-400 italic">
                                  No hay compras registradas para este proveedor.
                                </td>
                              </tr>
                            ) : (
                              supplierPurchases.map(compra => {
                                const isPending = compra.estadoPago === 'Pendiente'
                                const tieneCredito = selectedProfileProveedor.tieneCredito
                                const diasPlazo = selectedProfileProveedor.diasCredito || 0

                                // Calculate due date and remaining/overdue days
                                let dueText = ''
                                let dueClass = 'text-slate-400 font-bold'
                                let overdueDays = 0

                                if (tieneCredito) {
                                  const purchaseDate = new Date(compra.fecha)
                                  const dueDate = new Date(purchaseDate)
                                  dueDate.setDate(purchaseDate.getDate() + diasPlazo)
                                  
                                  const formattedDueDate = dueDate.toISOString().split('T')[0]
                                  
                                  if (isPending) {
                                    const diffTime = dueDate - today
                                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                                    
                                    if (diffDays > 0) {
                                      dueText = `${diffDays} días restantes (Límite: ${formattedDueDate})`
                                      dueClass = 'text-emerald-650 font-bold'
                                    } else if (diffDays === 0) {
                                      dueText = `Vence hoy (${formattedDueDate})`
                                      dueClass = 'text-amber-600 font-extrabold animate-pulse'
                                    } else {
                                      overdueDays = Math.abs(diffDays)
                                      dueText = `Vencida por ${overdueDays} días (Límite: ${formattedDueDate})`
                                      dueClass = 'text-rose-600 font-extrabold animate-pulse'
                                    }
                                  } else {
                                    dueText = `Plazo original: ${diasPlazo} días`
                                    dueClass = 'text-slate-400 font-semibold'
                                  }
                                }

                                return (
                                  <tr key={compra.id} className="hover:bg-slate-50/30 transition-colors">
                                    <td className="px-6 py-3 font-bold text-slate-600 whitespace-nowrap">
                                      {compra.fecha}
                                    </td>
                                    <td className="px-6 py-3 font-bold text-slate-800">
                                      <div>{compra.concepto || 'Compra de Insumos'}</div>
                                      {tieneCredito && (
                                        <div className={`text-[9px] uppercase tracking-wider mt-0.5 ${dueClass}`}>
                                          ⏱️ {dueText}
                                        </div>
                                      )}
                                    </td>
                                    <td className="px-6 py-3 text-right font-black text-slate-700 font-mono">
                                      ${(compra.total || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-3 text-center whitespace-nowrap">
                                      <div className="flex flex-col items-center justify-center gap-1">
                                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                          isPending 
                                            ? 'bg-rose-50 text-rose-600 border border-rose-100' 
                                            : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                        }`}>
                                          {isPending ? 'Pendiente' : 'Pagado'}
                                        </span>
                                        {overdueDays > 0 && (
                                          <span className="bg-amber-50 text-amber-650 border border-amber-100 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider animate-pulse">
                                            ⚠️ Vencida (+{overdueDays}d)
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-6 py-3 text-right whitespace-nowrap">
                                      {isPending ? (
                                        <button
                                          onClick={async () => {
                                            await updateCompra(compra.id, { ...compra, estadoPago: 'Pagado' })
                                            showMessage(`Estado de la compra actualizado a Pagado.`, 'success')
                                          }}
                                          className="px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase transition-all cursor-pointer inline-flex items-center gap-1 shadow-sm bg-emerald-600 text-white hover:bg-emerald-700"
                                        >
                                          <Check className="w-3.5 h-3.5" /> Marcar Pagado
                                        </button>
                                      ) : (compra.condicionPago === 'Contado' || !compra.condicionPago || !tieneCredito) ? (
                                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl border border-slate-200 uppercase tracking-wider inline-flex items-center gap-1">
                                          <span>💵</span> Contado (Pagado)
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200 uppercase tracking-wider inline-flex items-center gap-1">
                                          <Check className="w-3.5 h-3.5" /> Liquidado
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                )
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )
              })()}
            </div>
          </div>
        </div>
      ) : (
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
                        {allGrupos.map(g => (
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

                  {/* Credit details */}
                  <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl space-y-4">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        id="tieneCredito"
                        checked={tieneCredito}
                        onChange={e => setTieneCredito(e.target.checked)}
                        disabled={viewOnly}
                        className="w-4 h-4 text-slate-900 focus:ring-slate-900 border-slate-300 rounded cursor-pointer"
                      />
                      <label htmlFor="tieneCredito" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                        ¿Tiene crédito con este proveedor?
                      </label>
                    </div>

                    {tieneCredito && (
                      <div className="animate-in slide-in-from-top-2 duration-150">
                        <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                          Plazo de Crédito (Días de gracia)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={diasCredito}
                          onChange={e => setDiasCredito(e.target.value)}
                          disabled={viewOnly}
                          placeholder="Ej. 15, 30, 45"
                          className="w-full bg-white border border-slate-200 px-4 py-3 rounded-xl outline-none text-xs font-bold text-slate-800"
                        />
                      </div>
                    )}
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
                    {allGrupos.map(g => (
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
                  <button
                    onClick={handleNew}
                    className="bg-slate-900 text-white font-bold px-4 py-2 rounded-xl hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 cursor-pointer text-xs uppercase whitespace-nowrap"
                  >
                    <span>+</span> NUEVO
                  </button>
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
                            <div
                              onClick={() => setSelectedProfileProveedor(prov)}
                              className="font-bold text-slate-800 hover:text-blue-600 transition-colors cursor-pointer"
                            >
                              {prov.nombre}
                            </div>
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
                          <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              onClick={() => setSelectedProfileProveedor(prov)}
                              className="bg-slate-900 text-white hover:bg-slate-800 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer uppercase tracking-wider"
                            >
                              Perfil
                            </button>
                            <button
                              onClick={() => handleView(prov)}
                              className="bg-slate-100 text-slate-700 hover:bg-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                            >
                              Editar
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
      )}

      <DeleteModal
        open={deleteModal.open}
        text={`¿Desea eliminar al proveedor "${deleteModal.name}"? Este proveedor cuenta con ${deleteModal.productsCount || 0} producto(s)/insumo(s) vinculado(s). Esta acción no se puede deshacer.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteModal({ open: false, id: null, name: '', productsCount: 0 })}
      />
    </div>
  )
}