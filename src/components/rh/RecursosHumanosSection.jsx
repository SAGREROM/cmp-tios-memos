import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../../context/AppContext'
import { formatCurrency, formatDateES } from '../../utils/formatters'
import { printDataTable, exportTableToExcel } from '../../utils/printUtils'
import DateFilter, { filterByDate } from '../common/DateFilter'
import DeleteModal from '../common/DeleteModal'
import {
  Users,
  UserPlus,
  Clock,
  Banknote,
  HandCoins,
  BarChart3,
  Pencil,
  Trash2,
  Plus,
  Save,
  X,
  Phone,
  Mail,
  CalendarDays,
  Shield,
  CheckCircle2,
  XCircle,
  Printer,
  FileSpreadsheet,
  AlertTriangle
} from 'lucide-react'

const TABS = [
  { id: 'directorio', label: 'Directorio', icon: Users },
  { id: 'turnos', label: 'Turnos', icon: Clock },
  { id: 'nomina', label: 'Nómina', icon: Banknote },
  { id: 'propinas', label: 'Propinas', icon: HandCoins },
  { id: 'analisis', label: 'Análisis', icon: BarChart3 },
]

const ROLES = [
  'Gerente', 'Chef', 'Sous Chef', 'Cocinero', 'Prep Cook',
  'Bartender', 'Mesero', 'Host', 'Cajero', 'Lavaplatos',
  'Repartidor', 'Auxiliar', 'Administrador', 'Otro'
]

const AREAS_TRABAJO = ['Cocina', 'Barra', 'Piso', 'Caja', 'Administración', 'General']

const ESTATUS_EMPLEADO = {
  activo: { label: 'Activo', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  inactivo: { label: 'Inactivo', color: 'bg-slate-100 text-slate-500', icon: XCircle },
  vacaciones: { label: 'Vacaciones', color: 'bg-blue-100 text-blue-700', icon: CalendarDays },
  baja: { label: 'Baja', color: 'bg-red-100 text-red-700', icon: XCircle },
}

const TIPOS_TURNO = [
  { id: 'matutino', label: 'Matutino', horario: '07:00 - 15:00', color: 'bg-amber-100 text-amber-700' },
  { id: 'vespertino', label: 'Vespertino', horario: '15:00 - 23:00', color: 'bg-blue-100 text-blue-700' },
  { id: 'nocturno', label: 'Nocturno', horario: '23:00 - 07:00', color: 'bg-purple-100 text-purple-700' },
  { id: 'completo', label: 'Completo', horario: '09:00 - 21:00', color: 'bg-slate-100 text-slate-700' },
  { id: 'medio', label: 'Medio Turno', horario: '4 horas', color: 'bg-teal-100 text-teal-700' },
  { id: 'extra', label: 'Extra / Evento', horario: 'Variable', color: 'bg-orange-100 text-orange-700' },
]

export default function RecursosHumanosSection() {
  const {
    empleados, turnos, nominas,
    addEmpleado, updateEmpleado, addTurno, updateTurno, addNomina, updateNomina,
    deleteItem, showMessage,
    fetchTurnos, fetchNominas,
  } = useApp()

  // Load on-demand data on mount
  useEffect(() => {
    fetchTurnos()
    fetchNominas()
  }, [fetchTurnos, fetchNominas])

  const [tab, setTab] = useState('directorio')
  const [dateFilter, setDateFilter] = useState(null)

  // ============ DIRECTORIO FORM ============
  const [showEmpForm, setShowEmpForm] = useState(false)
  const [editingEmpId, setEditingEmpId] = useState(null)
  const [empNombre, setEmpNombre] = useState('')
  const [empRol, setEmpRol] = useState('Mesero')
  const [empArea, setEmpArea] = useState('Piso')
  const [empTelefono, setEmpTelefono] = useState('')
  const [empEmail, setEmpEmail] = useState('')
  const [empFechaIngreso, setEmpFechaIngreso] = useState(new Date().toISOString().split('T')[0])
  const [empSalarioDiario, setEmpSalarioDiario] = useState('')
  const [empEstatus, setEmpEstatus] = useState('activo')
  const [empNotas, setEmpNotas] = useState('')
  const [empSearch, setEmpSearch] = useState('')

  // ============ TURNOS FORM ============
  const [showTurnoForm, setShowTurnoForm] = useState(false)
  const [editingTurnoId, setEditingTurnoId] = useState(null)
  const [turnoEmpleadoId, setTurnoEmpleadoId] = useState('')
  const [turnoFecha, setTurnoFecha] = useState(new Date().toISOString().split('T')[0])
  const [turnoTipo, setTurnoTipo] = useState('matutino')
  const [turnoHoraEntrada, setTurnoHoraEntrada] = useState('09:00')
  const [turnoHoraSalida, setTurnoHoraSalida] = useState('17:00')
  const [turnoHorasExtra, setTurnoHorasExtra] = useState('0')
  const [turnoNotas, setTurnoNotas] = useState('')

  // ============ NÓMINA FORM ============
  const [showNomForm, setShowNomForm] = useState(false)
  const [editingNomId, setEditingNomId] = useState(null)
  const [nomEmpleadoId, setNomEmpleadoId] = useState('')
  const [nomPeriodo, setNomPeriodo] = useState('')
  const [nomFecha, setNomFecha] = useState(new Date().toISOString().split('T')[0])
  const [nomDiasTrabajados, setNomDiasTrabajados] = useState('')
  const [nomHorasExtra, setNomHorasExtra] = useState('0')
  const [nomBonos, setNomBonos] = useState('0')
  const [nomDeducciones, setNomDeducciones] = useState('0')
  const [nomPropinas, setNomPropinas] = useState('0')
  const [nomNotas, setNomNotas] = useState('')

  // ============ DELETE ============
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, type: '' })

  // ============ DERIVED DATA ============
  const empleadosActivos = useMemo(() => empleados.filter(e => e.estatus === 'activo'), [empleados])

  const empleadosFiltrados = useMemo(() => {
    if (!empSearch.trim()) return empleados
    const q = empSearch.toLowerCase()
    return empleados.filter(e =>
      (e.nombre || '').toLowerCase().includes(q) ||
      (e.rol || '').toLowerCase().includes(q) ||
      (e.area || '').toLowerCase().includes(q)
    )
  }, [empleados, empSearch])

  const turnosFiltrados = useMemo(() => filterByDate(turnos, dateFilter, 'fecha'), [turnos, dateFilter])
  const nominasFiltradas = useMemo(() => filterByDate(nominas, dateFilter, 'fecha'), [nominas, dateFilter])

  // ============ DIRECTORIO HANDLERS ============
  function handleNewEmp() {
    setEditingEmpId(null)
    setEmpNombre(''); setEmpRol('Mesero'); setEmpArea('Piso')
    setEmpTelefono(''); setEmpEmail(''); setEmpSalarioDiario('')
    setEmpFechaIngreso(new Date().toISOString().split('T')[0])
    setEmpEstatus('activo'); setEmpNotas('')
    setShowEmpForm(true)
  }

  function handleEditEmp(emp) {
    setEditingEmpId(emp.id)
    setEmpNombre(emp.nombre || ''); setEmpRol(emp.rol || 'Mesero'); setEmpArea(emp.area || 'Piso')
    setEmpTelefono(emp.telefono || ''); setEmpEmail(emp.email || '')
    setEmpSalarioDiario((emp.salarioDiario || '').toString())
    setEmpFechaIngreso(emp.fechaIngreso || ''); setEmpEstatus(emp.estatus || 'activo')
    setEmpNotas(emp.notas || '')
    setShowEmpForm(true)
  }

  function handleSubmitEmp(e) {
    e.preventDefault()
    if (!empNombre.trim()) { showMessage('Ingrese el nombre del empleado.'); return }
    const salario = parseFloat(empSalarioDiario) || 0

    const data = {
      nombre: empNombre.trim(), rol: empRol, area: empArea,
      telefono: empTelefono, email: empEmail, salarioDiario: salario,
      fechaIngreso: empFechaIngreso, estatus: empEstatus, notas: empNotas,
    }

    if (editingEmpId) { updateEmpleado(editingEmpId, data) }
    else { addEmpleado(data) }
    setShowEmpForm(false)
  }

  // ============ TURNOS HANDLERS ============
  function handleNewTurno() {
    setEditingTurnoId(null)
    setTurnoEmpleadoId(''); setTurnoFecha(new Date().toISOString().split('T')[0])
    setTurnoTipo('matutino'); setTurnoHoraEntrada('09:00'); setTurnoHoraSalida('17:00')
    setTurnoHorasExtra('0'); setTurnoNotas('')
    setShowTurnoForm(true)
  }

  function handleEditTurno(t) {
    setEditingTurnoId(t.id)
    setTurnoEmpleadoId(t.empleadoId || ''); setTurnoFecha(t.fecha || '')
    setTurnoTipo(t.tipo || 'matutino')
    setTurnoHoraEntrada(t.horaEntrada || '09:00'); setTurnoHoraSalida(t.horaSalida || '17:00')
    setTurnoHorasExtra((t.horasExtra || 0).toString()); setTurnoNotas(t.notas || '')
    setShowTurnoForm(true)
  }

  function handleSubmitTurno(e) {
    e.preventDefault()
    if (!turnoEmpleadoId) { showMessage('Seleccione un empleado.'); return }
    const emp = empleados.find(em => em.id === turnoEmpleadoId)

    const data = {
      empleadoId: turnoEmpleadoId,
      empleadoNombre: emp ? emp.nombre : 'Eliminado',
      fecha: turnoFecha, tipo: turnoTipo,
      horaEntrada: turnoHoraEntrada, horaSalida: turnoHoraSalida,
      horasExtra: parseFloat(turnoHorasExtra) || 0,
      notas: turnoNotas,
    }

    if (editingTurnoId) { updateTurno(editingTurnoId, data) }
    else { addTurno(data) }
    setShowTurnoForm(false)
  }

  // ============ NÓMINA HANDLERS ============
  function handleNewNom() {
    setEditingNomId(null)
    setNomEmpleadoId(''); setNomPeriodo('')
    setNomFecha(new Date().toISOString().split('T')[0])
    setNomDiasTrabajados(''); setNomHorasExtra('0')
    setNomBonos('0'); setNomDeducciones('0'); setNomPropinas('0')
    setNomNotas('')
    setShowNomForm(true)
  }

  function handleEditNom(n) {
    setEditingNomId(n.id)
    setNomEmpleadoId(n.empleadoId || ''); setNomPeriodo(n.periodo || '')
    setNomFecha(n.fecha || '')
    setNomDiasTrabajados((n.diasTrabajados || '').toString())
    setNomHorasExtra((n.horasExtra || 0).toString())
    setNomBonos((n.bonos || 0).toString())
    setNomDeducciones((n.deducciones || 0).toString())
    setNomPropinas((n.propinas || 0).toString())
    setNomNotas(n.notas || '')
    setShowNomForm(true)
  }

  function handleSubmitNom(e) {
    e.preventDefault()
    if (!nomEmpleadoId) { showMessage('Seleccione un empleado.'); return }
    const emp = empleados.find(em => em.id === nomEmpleadoId)
    const salario = emp ? (emp.salarioDiario || 0) : 0
    const dias = parseFloat(nomDiasTrabajados) || 0
    const hExtra = parseFloat(nomHorasExtra) || 0
    const bonos = parseFloat(nomBonos) || 0
    const deducciones = parseFloat(nomDeducciones) || 0
    const propinas = parseFloat(nomPropinas) || 0

    const salarioBase = salario * dias
    const pagoHorasExtra = (salario / 8) * 2 * hExtra // doble
    const totalBruto = salarioBase + pagoHorasExtra + bonos + propinas
    const totalNeto = totalBruto - deducciones

    const data = {
      empleadoId: nomEmpleadoId,
      empleadoNombre: emp ? emp.nombre : 'Eliminado',
      periodo: nomPeriodo, fecha: nomFecha,
      diasTrabajados: dias, horasExtra: hExtra,
      salarioDiario: salario, salarioBase, pagoHorasExtra,
      bonos, deducciones, propinas,
      totalBruto, totalNeto, notas: nomNotas,
    }

    if (editingNomId) { updateNomina(editingNomId, data) }
    else { addNomina(data) }
    setShowNomForm(false)
  }

  // Nómina preview calculation
  const nomEmp = empleados.find(em => em.id === nomEmpleadoId)
  const nomSalario = nomEmp ? (nomEmp.salarioDiario || 0) : 0
  const nomDias = parseFloat(nomDiasTrabajados) || 0
  const nomBase = nomSalario * nomDias
  const nomExtraCalc = (nomSalario / 8) * 2 * (parseFloat(nomHorasExtra) || 0)
  const nomBruto = nomBase + nomExtraCalc + (parseFloat(nomBonos) || 0) + (parseFloat(nomPropinas) || 0)
  const nomNeto = nomBruto - (parseFloat(nomDeducciones) || 0)

  // ============ PROPINAS ANALYSIS ============
  const propinasAnalisis = useMemo(() => {
    const porEmpleado = {}
    nominasFiltradas.forEach(n => {
      if ((n.propinas || 0) > 0) {
        if (!porEmpleado[n.empleadoId]) {
          porEmpleado[n.empleadoId] = { nombre: n.empleadoNombre, total: 0, count: 0 }
        }
        porEmpleado[n.empleadoId].total += n.propinas
        porEmpleado[n.empleadoId].count += 1
      }
    })
    const lista = Object.values(porEmpleado).sort((a, b) => b.total - a.total)
    const totalPropinas = lista.reduce((s, p) => s + p.total, 0)
    return { lista, totalPropinas }
  }, [nominasFiltradas])

  // ============ ANÁLISIS ============
  const analisis = useMemo(() => {
    const totalNominas = nominasFiltradas.reduce((s, n) => s + (n.totalNeto || 0), 0)
    const totalBruto = nominasFiltradas.reduce((s, n) => s + (n.totalBruto || 0), 0)
    const totalPropinas = nominasFiltradas.reduce((s, n) => s + (n.propinas || 0), 0)
    const totalBonos = nominasFiltradas.reduce((s, n) => s + (n.bonos || 0), 0)
    const totalDeducciones = nominasFiltradas.reduce((s, n) => s + (n.deducciones || 0), 0)
    const totalHorasExtra = nominasFiltradas.reduce((s, n) => s + (n.horasExtra || 0), 0)

    // Costo por área
    const costoPorArea = {}
    nominasFiltradas.forEach(n => {
      const emp = empleados.find(e => e.id === n.empleadoId)
      const area = emp?.area || 'General'
      if (!costoPorArea[area]) costoPorArea[area] = 0
      costoPorArea[area] += n.totalNeto || 0
    })

    // Turnos por tipo
    const turnosPorTipo = {}
    turnosFiltrados.forEach(t => {
      if (!turnosPorTipo[t.tipo]) turnosPorTipo[t.tipo] = 0
      turnosPorTipo[t.tipo] += 1
    })

    return {
      totalNominas, totalBruto, totalPropinas, totalBonos, totalDeducciones, totalHorasExtra,
      costoPorArea, turnosPorTipo,
      empleadosActivos: empleadosActivos.length,
      empleadosTotal: empleados.length,
      turnosRegistrados: turnosFiltrados.length,
      nominasRegistradas: nominasFiltradas.length,
    }
  }, [nominasFiltradas, turnosFiltrados, empleados, empleadosActivos])

  // ============ RENDER ============
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-7 h-7 text-indigo-600" />
            Recursos Humanos
          </h2>
          <p className="text-slate-500 text-sm mt-1">Directorio, turnos, nómina y propinas</p>
        </div>
        <div className="flex items-center gap-3">
          {(tab === 'turnos' || tab === 'nomina' || tab === 'propinas' || tab === 'analisis') && (
            <DateFilter value={dateFilter} onChange={setDateFilter} />
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <Users className="w-3.5 h-3.5" /> Empleados Activos
          </div>
          <p className="text-xl font-bold text-slate-800">{empleadosActivos.length}</p>
          <p className="text-[10px] text-slate-400">{empleados.length} total en directorio</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <Clock className="w-3.5 h-3.5" /> Turnos Período
          </div>
          <p className="text-xl font-bold text-blue-600">{turnosFiltrados.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <Banknote className="w-3.5 h-3.5" /> Nómina Neta
          </div>
          <p className="text-xl font-bold text-slate-800">{formatCurrency(analisis.totalNominas)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <HandCoins className="w-3.5 h-3.5" /> Propinas
          </div>
          <p className="text-xl font-bold text-emerald-600">{formatCurrency(analisis.totalPropinas)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 overflow-x-auto">
        {TABS.map(t => {
          const Icon = t.icon
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                tab === t.id ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}>
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* ============ TAB: DIRECTORIO ============ */}
      {tab === 'directorio' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <input type="text" value={empSearch} onChange={e => setEmpSearch(e.target.value)}
              className="border border-slate-300 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none w-full sm:w-72"
              placeholder="Buscar por nombre, rol o área..." />
            <button onClick={handleNewEmp} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <UserPlus className="w-4 h-4" /> Nuevo Empleado
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {empleadosFiltrados.length === 0 ? (
              <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-400 font-semibold">Sin empleados registrados</p>
              </div>
            ) : empleadosFiltrados.map(emp => {
              const est = ESTATUS_EMPLEADO[emp.estatus] || ESTATUS_EMPLEADO.activo
              const EstIcon = est.icon
              return (
                <div key={emp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="font-bold text-slate-800">{emp.nombre}</h4>
                      <p className="text-sm text-indigo-600 font-semibold">{emp.rol}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${est.color}`}>
                      <EstIcon className="w-3 h-3" /> {est.label}
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-slate-500">
                    <p className="flex items-center gap-1"><Shield className="w-3 h-3" /> {emp.area || 'General'}</p>
                    {emp.telefono && <p className="flex items-center gap-1"><Phone className="w-3 h-3" /> {emp.telefono}</p>}
                    {emp.email && <p className="flex items-center gap-1"><Mail className="w-3 h-3" /> {emp.email}</p>}
                    <p className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> Ingreso: {emp.fechaIngreso ? formatDateES(emp.fechaIngreso) : '—'}</p>
                    {emp.salarioDiario > 0 && <p className="flex items-center gap-1"><Banknote className="w-3 h-3" /> {formatCurrency(emp.salarioDiario)}/día</p>}
                  </div>
                  <div className="flex gap-2 mt-4 pt-3 border-t border-slate-100">
                    <button onClick={() => handleEditEmp(emp)} className="flex-1 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 transition-colors flex items-center justify-center gap-1">
                      <Pencil className="w-3 h-3" /> Editar
                    </button>
                    <button onClick={() => setDeleteModal({ open: true, id: emp.id, type: 'empleado' })} className="py-2 px-3 bg-red-50 text-red-500 rounded-xl text-xs font-semibold hover:bg-red-100 transition-colors">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ============ TAB: TURNOS ============ */}
      {tab === 'turnos' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={handleNewTurno} className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2">
              <Plus className="w-4 h-4" /> Registrar Turno
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700">Registro de Turnos ({turnosFiltrados.length})</h3>
              <div className="flex gap-2">
                <button onClick={() => printDataTable('turnos-table')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"><Printer className="w-4 h-4" /></button>
                <button onClick={() => exportTableToExcel('turnos-table', 'turnos')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"><FileSpreadsheet className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table id="turnos-table" className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="px-4 py-3 text-left font-semibold">Fecha</th>
                    <th className="px-4 py-3 text-left font-semibold">Empleado</th>
                    <th className="px-4 py-3 text-center font-semibold">Tipo</th>
                    <th className="px-4 py-3 text-center font-semibold">Entrada</th>
                    <th className="px-4 py-3 text-center font-semibold">Salida</th>
                    <th className="px-4 py-3 text-center font-semibold">H. Extra</th>
                    <th className="px-4 py-3 text-left font-semibold">Notas</th>
                    <th className="px-4 py-3 text-center font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {turnosFiltrados.length === 0 ? (
                    <tr><td colSpan="8" className="text-center py-8 text-slate-400">Sin turnos en el período</td></tr>
                  ) : turnosFiltrados.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map(t => {
                    const tipoInfo = TIPOS_TURNO.find(tt => tt.id === t.tipo) || TIPOS_TURNO[0]
                    return (
                      <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-600">{t.fecha ? formatDateES(t.fecha) : '—'}</td>
                        <td className="px-4 py-3 font-medium text-slate-700">{t.empleadoNombre}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tipoInfo.color}`}>{tipoInfo.label}</span>
                        </td>
                        <td className="px-4 py-3 text-center text-slate-600">{t.horaEntrada}</td>
                        <td className="px-4 py-3 text-center text-slate-600">{t.horaSalida}</td>
                        <td className="px-4 py-3 text-center">
                          {(t.horasExtra || 0) > 0 ? <span className="text-amber-600 font-bold">{t.horasExtra}h</span> : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-500 text-xs max-w-[150px] truncate">{t.notas || '—'}</td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => handleEditTurno(t)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><Pencil className="w-4 h-4" /></button>
                            <button onClick={() => setDeleteModal({ open: true, id: t.id, type: 'turno' })} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: NÓMINA ============ */}
      {tab === 'nomina' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={handleNewNom} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors flex items-center gap-2">
              <Plus className="w-4 h-4" /> Registrar Nómina
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700">Registros de Nómina ({nominasFiltradas.length})</h3>
              <div className="flex gap-2">
                <button onClick={() => printDataTable('nomina-table')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"><Printer className="w-4 h-4" /></button>
                <button onClick={() => exportTableToExcel('nomina-table', 'nomina')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"><FileSpreadsheet className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table id="nomina-table" className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="px-4 py-3 text-left font-semibold">Empleado</th>
                    <th className="px-4 py-3 text-left font-semibold">Período</th>
                    <th className="px-4 py-3 text-center font-semibold">Días</th>
                    <th className="px-4 py-3 text-right font-semibold">Base</th>
                    <th className="px-4 py-3 text-right font-semibold">Extras</th>
                    <th className="px-4 py-3 text-right font-semibold">Bonos</th>
                    <th className="px-4 py-3 text-right font-semibold">Propinas</th>
                    <th className="px-4 py-3 text-right font-semibold">Deducciones</th>
                    <th className="px-4 py-3 text-right font-semibold">Neto</th>
                    <th className="px-4 py-3 text-center font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {nominasFiltradas.length === 0 ? (
                    <tr><td colSpan="10" className="text-center py-8 text-slate-400">Sin registros de nómina</td></tr>
                  ) : nominasFiltradas.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map(n => (
                    <tr key={n.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-700">{n.empleadoNombre}</td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{n.periodo || formatDateES(n.fecha)}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{n.diasTrabajados}</td>
                      <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(n.salarioBase || 0)}</td>
                      <td className="px-4 py-3 text-right text-amber-600">{formatCurrency(n.pagoHorasExtra || 0)}</td>
                      <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(n.bonos || 0)}</td>
                      <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(n.propinas || 0)}</td>
                      <td className="px-4 py-3 text-right text-red-500">({formatCurrency(n.deducciones || 0)})</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-800">{formatCurrency(n.totalNeto || 0)}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => handleEditNom(n)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => setDeleteModal({ open: true, id: n.id, type: 'nomina' })} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {nominasFiltradas.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-sm">
                      <td className="px-4 py-3 text-slate-700" colSpan="3">TOTALES</td>
                      <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.salarioBase || 0), 0))}</td>
                      <td className="px-4 py-3 text-right text-amber-600">{formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.pagoHorasExtra || 0), 0))}</td>
                      <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(analisis.totalBonos)}</td>
                      <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(analisis.totalPropinas)}</td>
                      <td className="px-4 py-3 text-right text-red-500">({formatCurrency(analisis.totalDeducciones)})</td>
                      <td className="px-4 py-3 text-right text-slate-800">{formatCurrency(analisis.totalNominas)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: PROPINAS ============ */}
      {tab === 'propinas' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                <HandCoins className="w-4 h-4 text-emerald-500" />
                Propinas por Empleado
              </h3>
              {propinasAnalisis.lista.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-8">Sin propinas registradas en el período</p>
              ) : (
                <div className="space-y-3">
                  {propinasAnalisis.lista.map((p, i) => {
                    const pct = propinasAnalisis.totalPropinas > 0 ? (p.total / propinasAnalisis.totalPropinas) * 100 : 0
                    return (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium text-slate-700">{p.nombre}</span>
                          <span className="text-emerald-600 font-bold">{formatCurrency(p.total)}</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2">
                          <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${pct}%` }}></div>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">{p.count} nóminas — {pct.toFixed(1)}% del total</p>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-700 mb-4">Resumen de Propinas</h3>
              <div className="space-y-4">
                <div className="text-center p-6 bg-emerald-50 rounded-xl">
                  <p className="text-xs text-emerald-600 uppercase font-semibold">Total Propinas</p>
                  <p className="text-3xl font-bold text-emerald-700">{formatCurrency(propinasAnalisis.totalPropinas)}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="text-center p-3 bg-slate-50 rounded-xl">
                    <p className="text-[10px] text-slate-500 uppercase font-semibold">Empleados</p>
                    <p className="text-xl font-bold text-slate-700">{propinasAnalisis.lista.length}</p>
                  </div>
                  <div className="text-center p-3 bg-slate-50 rounded-xl">
                    <p className="text-[10px] text-slate-500 uppercase font-semibold">Promedio</p>
                    <p className="text-xl font-bold text-slate-700">
                      {propinasAnalisis.lista.length > 0
                        ? formatCurrency(propinasAnalisis.totalPropinas / propinasAnalisis.lista.length)
                        : '$0'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: ANÁLISIS ============ */}
      {tab === 'analisis' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Nómina Bruta</p>
              <p className="text-xl font-bold text-slate-800">{formatCurrency(analisis.totalBruto)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Nómina Neta</p>
              <p className="text-xl font-bold text-emerald-600">{formatCurrency(analisis.totalNominas)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Horas Extra</p>
              <p className="text-xl font-bold text-amber-600">{analisis.totalHorasExtra}h</p>
            </div>
          </div>

          {/* Costo por área */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-700 mb-4">Costo de Personal por Área</h3>
            {Object.keys(analisis.costoPorArea).length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-8">Sin datos de nómina en el período</p>
            ) : (
              <div className="space-y-3">
                {Object.entries(analisis.costoPorArea).sort(([, a], [, b]) => b - a).map(([area, monto]) => {
                  const pct = analisis.totalNominas > 0 ? (monto / analisis.totalNominas) * 100 : 0
                  return (
                    <div key={area}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-slate-700">{area}</span>
                        <span className="text-slate-600">{formatCurrency(monto)} ({pct.toFixed(1)}%)</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2.5">
                        <div className="h-2.5 rounded-full bg-indigo-500" style={{ width: `${pct}%` }}></div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Turnos por tipo */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-700 mb-4">Distribución de Turnos</h3>
            {Object.keys(analisis.turnosPorTipo).length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-8">Sin turnos registrados en el período</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {TIPOS_TURNO.map(tt => {
                  const count = analisis.turnosPorTipo[tt.id] || 0
                  return (
                    <div key={tt.id} className={`text-center p-3 rounded-xl border ${count > 0 ? tt.color : 'bg-slate-50 text-slate-300 border-slate-200'}`}>
                      <p className="text-2xl font-bold">{count}</p>
                      <p className="text-[10px] font-semibold uppercase">{tt.label}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Headcount por rol */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-700 mb-4">Headcount por Rol</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {ROLES.map(rol => {
                const count = empleadosActivos.filter(e => e.rol === rol).length
                if (count === 0) return null
                return (
                  <div key={rol} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                    <span className="text-sm text-slate-700 font-medium">{rol}</span>
                    <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-0.5 rounded-full">{count}</span>
                  </div>
                )
              }).filter(Boolean)}
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL: EMPLEADO ============ */}
      {showEmpForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-8 lg:pt-16 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 mb-8 overflow-hidden">
            <div className="bg-indigo-600 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">{editingEmpId ? 'Editar Empleado' : 'Nuevo Empleado'}</h3>
              <button onClick={() => setShowEmpForm(false)} className="p-1 rounded-lg hover:bg-indigo-700"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitEmp} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Nombre Completo *</label>
                <input type="text" value={empNombre} onChange={e => setEmpNombre(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Rol</label>
                  <select value={empRol} onChange={e => setEmpRol(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none">
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Área</label>
                  <select value={empArea} onChange={e => setEmpArea(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none">
                    {AREAS_TRABAJO.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Teléfono</label>
                  <input type="tel" value={empTelefono} onChange={e => setEmpTelefono(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Email</label>
                  <input type="email" value={empEmail} onChange={e => setEmpEmail(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Salario Diario</label>
                  <input type="number" value={empSalarioDiario} onChange={e => setEmpSalarioDiario(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none"
                    min="0" step="0.01" placeholder="$0.00" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Fecha Ingreso</label>
                  <input type="date" value={empFechaIngreso} onChange={e => setEmpFechaIngreso(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Estatus</label>
                  <select value={empEstatus} onChange={e => setEmpEstatus(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none">
                    {Object.entries(ESTATUS_EMPLEADO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Notas</label>
                <textarea value={empNotas} onChange={e => setEmpNotas(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none resize-none" rows="2" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2">
                  <Save className="w-4 h-4" /> {editingEmpId ? 'Actualizar' : 'Guardar'}
                </button>
                <button type="button" onClick={() => setShowEmpForm(false)} className="py-3 px-6 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============ MODAL: TURNO ============ */}
      {showTurnoForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-8 lg:pt-16 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 mb-8 overflow-hidden">
            <div className="bg-blue-600 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">{editingTurnoId ? 'Editar Turno' : 'Registrar Turno'}</h3>
              <button onClick={() => setShowTurnoForm(false)} className="p-1 rounded-lg hover:bg-blue-700"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitTurno} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Empleado *</label>
                <select value={turnoEmpleadoId} onChange={e => setTurnoEmpleadoId(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none">
                  <option value="">Seleccionar...</option>
                  {empleadosActivos.map(emp => <option key={emp.id} value={emp.id}>{emp.nombre} — {emp.rol}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Fecha</label>
                  <input type="date" value={turnoFecha} onChange={e => setTurnoFecha(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Tipo de Turno</label>
                  <select value={turnoTipo} onChange={e => setTurnoTipo(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none">
                    {TIPOS_TURNO.map(t => <option key={t.id} value={t.id}>{t.label} ({t.horario})</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Hora Entrada</label>
                  <input type="time" value={turnoHoraEntrada} onChange={e => setTurnoHoraEntrada(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Hora Salida</label>
                  <input type="time" value={turnoHoraSalida} onChange={e => setTurnoHoraSalida(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Horas Extra</label>
                  <input type="number" value={turnoHorasExtra} onChange={e => setTurnoHorasExtra(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none"
                    min="0" step="0.5" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Notas</label>
                <input type="text" value={turnoNotas} onChange={e => setTurnoNotas(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none"
                  placeholder="Incidencias, retardos, etc." />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2">
                  <Save className="w-4 h-4" /> {editingTurnoId ? 'Actualizar' : 'Registrar'}
                </button>
                <button type="button" onClick={() => setShowTurnoForm(false)} className="py-3 px-6 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============ MODAL: NÓMINA ============ */}
      {showNomForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-8 lg:pt-16 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 mb-8 overflow-hidden">
            <div className="bg-emerald-600 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">{editingNomId ? 'Editar Nómina' : 'Registrar Nómina'}</h3>
              <button onClick={() => setShowNomForm(false)} className="p-1 rounded-lg hover:bg-emerald-700"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitNom} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Empleado *</label>
                  <select value={nomEmpleadoId} onChange={e => setNomEmpleadoId(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none">
                    <option value="">Seleccionar...</option>
                    {empleadosActivos.map(emp => <option key={emp.id} value={emp.id}>{emp.nombre}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Período</label>
                  <input type="text" value={nomPeriodo} onChange={e => setNomPeriodo(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none"
                    placeholder="Ej: 1-15 Jun 2026" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Fecha Pago</label>
                  <input type="date" value={nomFecha} onChange={e => setNomFecha(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Días Trabajados</label>
                  <input type="number" value={nomDiasTrabajados} onChange={e => setNomDiasTrabajados(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none"
                    min="0" max="31" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Horas Extra</label>
                  <input type="number" value={nomHorasExtra} onChange={e => setNomHorasExtra(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none"
                    min="0" step="0.5" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Bonos</label>
                  <input type="number" value={nomBonos} onChange={e => setNomBonos(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none"
                    min="0" step="0.01" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Deducciones</label>
                  <input type="number" value={nomDeducciones} onChange={e => setNomDeducciones(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none"
                    min="0" step="0.01" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Propinas</label>
                  <input type="number" value={nomPropinas} onChange={e => setNomPropinas(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none"
                    min="0" step="0.01" />
                </div>
              </div>

              {/* Live preview */}
              {nomEmpleadoId && (
                <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm">
                  <p className="text-xs font-bold text-slate-500 uppercase">Vista Previa</p>
                  <div className="flex justify-between"><span className="text-slate-500">Salario diario:</span><span className="font-semibold">{formatCurrency(nomSalario)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Base ({nomDias} días):</span><span className="font-semibold">{formatCurrency(nomBase)}</span></div>
                  {nomExtraCalc > 0 && <div className="flex justify-between"><span className="text-amber-600">H. Extra (doble):</span><span className="font-semibold text-amber-600">{formatCurrency(nomExtraCalc)}</span></div>}
                  <div className="border-t border-slate-200 pt-2 flex justify-between"><span className="text-slate-500">Bruto:</span><span className="font-semibold">{formatCurrency(nomBruto)}</span></div>
                  <div className="flex justify-between font-bold text-lg"><span className="text-emerald-700">NETO:</span><span className="text-emerald-700">{formatCurrency(nomNeto)}</span></div>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Notas</label>
                <input type="text" value={nomNotas} onChange={e => setNomNotas(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 outline-none" placeholder="Observaciones" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-semibold text-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2">
                  <Save className="w-4 h-4" /> {editingNomId ? 'Actualizar' : 'Registrar'}
                </button>
                <button type="button" onClick={() => setShowNomForm(false)} className="py-3 px-6 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete modal */}
      <DeleteModal
        open={deleteModal.open}
        text="¿Eliminar este registro? Esta acción no se puede deshacer."
        onConfirm={() => { deleteItem(deleteModal.type, deleteModal.id); setDeleteModal({ open: false, id: null, type: '' }) }}
        onCancel={() => setDeleteModal({ open: false, id: null, type: '' })}
      />
    </div>
  )
}
