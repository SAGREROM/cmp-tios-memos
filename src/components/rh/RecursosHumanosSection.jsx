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
  AlertTriangle,
  ChevronRight,
  Printer as PrintIcon,
  Calculator
} from 'lucide-react'

const TABS = [
  { id: 'directorio', label: 'Directorio', icon: Users },
  { id: 'horarios', label: 'Horario y Asistencia', icon: Clock },
  { id: 'nomina', label: 'Nómina LFT', icon: Banknote },
  { id: 'propinas', label: 'Control de Propinas', icon: HandCoins },
  { id: 'analisis', label: 'Análisis de Costos', icon: BarChart3 },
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
  { id: 'descanso', label: 'Descanso', horario: 'Libre', color: 'bg-slate-50 text-slate-400' },
  { id: '—', label: '—', horario: 'Sin definir', color: 'bg-slate-50 text-slate-300' },
]

const DIAS_SEMANA = [
  { id: 'lunes', label: 'Lunes' },
  { id: 'martes', label: 'Martes' },
  { id: 'miercoles', label: 'Miércoles' },
  { id: 'jueves', label: 'Jueves' },
  { id: 'viernes', label: 'Viernes' },
  { id: 'sabado', label: 'Sábado' },
  { id: 'domingo', label: 'Domingo' }
]

// Standard Mexican Monthly ISR tax lookup
function calcularIsrMensual(base) {
  if (base <= 0) return 0;
  const tarifas = [
    { limite: 844.76, cuota: 0, tasa: 0.0192 },
    { limite: 7171.88, cuota: 16.22, tasa: 0.0640 },
    { limite: 12600.72, cuota: 421.16, tasa: 0.1088 },
    { limite: 14646.96, cuota: 1011.83, tasa: 0.1600 },
    { limite: 32736.84, cuota: 1339.22, tasa: 0.1792 },
    { limite: 51598.92, cuota: 4580.40, tasa: 0.2136 },
    { limite: 98542.44, cuota: 8608.97, tasa: 0.2352 },
    { limite: 131391.00, cuota: 19652.79, tasa: 0.3000 },
    { limite: 394173.00, cuota: 29507.36, tasa: 0.3200 },
    { limite: 788346.00, cuota: 113597.94, tasa: 0.3400 },
    { limite: Infinity, cuota: 247616.78, tasa: 0.3500 }
  ];
  
  let idx = 0;
  while (idx < tarifas.length && base > tarifas[idx].limite) {
    idx++;
  }
  const inferior = idx === 0 ? 0 : tarifas[idx - 1].limite;
  const cuota = idx === 0 ? 0 : tarifas[idx - 1].cuota;
  const tasa = tarifas[idx] ? tarifas[idx].tasa : 0.35;
  
  const excedente = base - inferior;
  const impuesto = cuota + (excedente * tasa);
  return impuesto;
}

// Gross-up calculation: returns Gross Salary given Net Target and days
function grossUpNeto(netoTarget, diasPeriodo) {
  if (netoTarget <= 0) return 0;
  let lower = netoTarget;
  let upper = netoTarget * 2.5;
  let iter = 0;
  let gross = lower;
  
  while (iter < 80) {
    gross = (lower + upper) / 2;
    const isr = calcularIsrMensual(gross * (30 / diasPeriodo)) * (diasPeriodo / 30);
    const imss = gross * 0.025; // 2.5% obrero
    const calculatedNet = gross - isr - imss;
    
    if (Math.abs(calculatedNet - netoTarget) < 0.01) {
      break;
    }
    if (calculatedNet < netoTarget) {
      lower = gross;
    } else {
      upper = gross;
    }
    iter++;
  }
  return gross;
}

// Returns week number in YYYY-WW format or index
function getWeekIdentifier(dateStr) {
  const date = new Date(dateStr)
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1))
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7)
  return `${d.getUTCFullYear()}-W${weekNo}`
}

export default function RecursosHumanosSection() {
  const {
    empleados, turnos, nominas, repartosPropinas, ventasLog,
    addEmpleado, updateEmpleado, addTurno, updateTurno, addNomina, updateNomina, addRepartoPropinas,
    deleteItem, showMessage,
    fetchTurnos, fetchNominas, fetchRepartosPropinas, fetchVentasLog
  } = useApp()

  useEffect(() => {
    fetchTurnos()
    fetchNominas()
    fetchRepartosPropinas()
    fetchVentasLog('2000-01-01', '2100-12-31')
  }, [fetchTurnos, fetchNominas, fetchRepartosPropinas, fetchVentasLog])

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
  const [empSueldoPeriodo, setEmpSueldoPeriodo] = useState('día')
  const [empSueldoTipo, setEmpSueldoTipo] = useState('bruto') // 'bruto' | 'neto'
  const [empEstatus, setEmpEstatus] = useState('activo')
  const [empNotas, setEmpNotas] = useState('')
  const [empRango, setEmpRango] = useState('cajero')
  const [empPassword, setEmpPassword] = useState('')
  const [empSearch, setEmpSearch] = useState('')

  // ============ HORARIOS TAB LOCAL STATES ============
  const [horariosSubTab, setHorariosSubTab] = useState('matriz') // 'matriz' | 'asistencia'
  const [asistenciaDate, setAsistenciaDate] = useState(new Date().toISOString().split('T')[0])
  const [asistenciasLog, setAsistenciasLog] = useState({}) // { [empId]: { estatus, horasExtra, notas } }

  // ============ PROPINAS LOCAL STATES ============
  const [propStart, setPropStart] = useState('')
  const [propEnd, setPropEnd] = useState('')
  const [propTotal, setPropTotal] = useState('')
  const [propPcts, setPropPcts] = useState({ Cocina: 30, Barra: 20, Piso: 40, Caja: 10, Administración: 0, General: 0 })
  const [calculatedTipReparto, setCalculatedTipReparto] = useState(null)
  const [tipSubTab, setTipSubTab] = useState('libro') // 'libro' | 'reparto'

  // ============ NÓMINA FORM ============
  const [showNomForm, setShowNomForm] = useState(false)
  const [editingNomId, setEditingNomId] = useState(null)
  const [nomEmpleadoId, setNomEmpleadoId] = useState('')
  const [nomPeriodo, setNomPeriodo] = useState('')
  const [nomFechaInicio, setNomFechaInicio] = useState('')
  const [nomFechaFin, setNomFechaFin] = useState('')
  const [nomFecha, setNomFecha] = useState(new Date().toISOString().split('T')[0])
  const [nomDiasTrabajados, setNomDiasTrabajados] = useState('')
  const [nomHorasExtraDobles, setNomHorasExtraDobles] = useState('0')
  const [nomHorasExtraTriples, setNomHorasExtraTriples] = useState('0')
  const [nomPrimaDominical, setNomPrimaDominical] = useState('0')
  const [nomBonos, setNomBonos] = useState('0')
  const [nomDeducciones, setNomDeducciones] = useState('0')
  const [nomPropinas, setNomPropinas] = useState('0')
  const [nomNotas, setNomNotas] = useState('')

  // Calculations states for Nomina Form
  const [calcBase, setCalcBase] = useState(0)
  const [calcExtraDoble, setCalcExtraDoble] = useState(0)
  const [calcExtraTriple, setCalcExtraTriple] = useState(0)
  const [calcDominical, setCalcDominical] = useState(0)
  const [calcBruto, setCalcBruto] = useState(0)
  const [calcIsr, setCalcIsr] = useState(0)
  const [calcImssObrero, setCalcImssObrero] = useState(0)
  const [calcNeto, setCalcNeto] = useState(0)
  const [calcImssPatronal, setCalcImssPatronal] = useState(0)
  const [calcInfonavit, setCalcInfonavit] = useState(0)
  const [calcIsn, setCalcIsn] = useState(0)
  const [calcCostoPatronal, setCalcCostoPatronal] = useState(0)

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

  const totalPropinasRecibidasPeriodo = useMemo(() => {
    const sales = filterByDate(ventasLog || [], dateFilter, 'fecha')
    return sales.reduce((sum, v) => sum + (parseFloat(v.propina) || 0), 0)
  }, [ventasLog, dateFilter])

  const totalPropinasDistribuidasPeriodo = useMemo(() => {
    // filter by fechaInicio as proxy for the period
    const reps = filterByDate(repartosPropinas || [], dateFilter, 'fechaInicio')
    return reps.reduce((sum, r) => sum + (parseFloat(r.montoTotal) || 0), 0)
  }, [repartosPropinas, dateFilter])

  const libroPropinasDia = useMemo(() => {
    const sales = filterByDate(ventasLog || [], dateFilter, 'fecha')
    const tipsByDate = {}
    
    sales.forEach(v => {
      const propVal = parseFloat(v.propina) || 0
      if (propVal > 0) {
        const d = v.fecha
        if (!tipsByDate[d]) {
          tipsByDate[d] = {
            fecha: d,
            totalTip: 0,
            efectivoTip: 0,
            tarjetaTip: 0,
            ticketsCount: 0
          }
        }
        tipsByDate[d].totalTip += propVal
        tipsByDate[d].ticketsCount += 1
        if (v.metodoPago === 'efectivo') {
          tipsByDate[d].efectivoTip += propVal
        } else {
          tipsByDate[d].tarjetaTip += propVal
        }
      }
    })
    
    return Object.values(tipsByDate).sort((a, b) => b.fecha.localeCompare(a.fecha))
  }, [ventasLog, dateFilter])

  // ============ INITIALIZE ASSISTANCES LOG FOR DATE ============
  useEffect(() => {
    const dailyLogs = {}
    empleadosActivos.forEach(emp => {
      // Find existing turnout logged for today
      const exist = turnos.find(t => t.empleadoId === emp.id && t.fecha === asistenciaDate)
      
      // Determine what shift was programmed for this day of week
      const dayName = DIAS_SEMANA[new Date(asistenciaDate + 'T12:00:00').getDay() === 0 ? 6 : new Date(asistenciaDate + 'T12:00:00').getDay() - 1].id
      const programmedShift = emp.horarioSemanal ? emp.horarioSemanal[dayName] : '—'

      dailyLogs[emp.id] = {
        estatus: exist?.estatusAsistencia || '—',
        horasExtra: exist?.horasExtra || 0,
        notas: exist?.notas || '',
        turnoProgramado: exist?.tipo || programmedShift || '—'
      }
    })
    setAsistenciasLog(dailyLogs)
  }, [asistenciaDate, empleadosActivos, turnos])

  // ============ DIRECTORIO HANDLERS ============
  function handleNewEmp() {
    setEditingEmpId(null)
    setEmpNombre(''); setEmpRol('Mesero'); setEmpArea('Piso')
    setEmpTelefono(''); setEmpEmail(''); setEmpSalarioDiario(''); setEmpSueldoPeriodo('día'); setEmpSueldoTipo('bruto')
    setEmpFechaIngreso(new Date().toISOString().split('T')[0])
    setEmpEstatus('activo'); setEmpNotas('')
    setEmpRango('cajero')
    setEmpPassword('')
    setShowEmpForm(true)
  }

  function handleEditEmp(emp) {
    setEditingEmpId(emp.id)
    setEmpNombre(emp.nombre || ''); setEmpRol(emp.rol || 'Mesero'); setEmpArea(emp.area || 'Piso')
    setEmpTelefono(emp.telefono || ''); setEmpEmail(emp.email || '')
    setEmpSalarioDiario((emp.salarioDiario || '').toString()); setEmpSueldoPeriodo(emp.sueldoPeriodo || 'día')
    setEmpSueldoTipo(emp.sueldoTipo || 'bruto')
    setEmpFechaIngreso(emp.fechaIngreso || ''); setEmpEstatus(emp.estatus || 'activo')
    setEmpNotas(emp.notas || '')
    setEmpRango(emp.rango || 'cajero')
    setEmpPassword(emp.password || '')
    setShowEmpForm(true)
  }

  function handleSubmitEmp(e) {
    e.preventDefault()
    if (!empNombre.trim()) { showMessage('Ingrese el nombre del empleado.', 'error'); return }
    if (!empPassword) { showMessage('La contraseña es obligatoria.', 'error'); return }
    const salario = parseFloat(empSalarioDiario) || 0

    const currentEmp = empleados.find(em => em.id === editingEmpId)
    const existingSchedule = currentEmp?.horarioSemanal || {
      lunes: '—', martes: '—', miercoles: '—', jueves: '—', viernes: '—', sabado: '—', domingo: '—'
    }

    const data = {
      nombre: empNombre.trim(), rol: empRol, area: empArea,
      telefono: empTelefono, email: empEmail, salarioDiario: salario, sueldoPeriodo: empSueldoPeriodo,
      sueldoTipo: empSueldoTipo,
      fechaIngreso: empFechaIngreso, estatus: empEstatus, notas: empNotas,
      rango: empRango, password: empPassword,
      horarioSemanal: existingSchedule
    }

    if (editingEmpId) { updateEmpleado(editingEmpId, data) }
    else { addEmpleado(data) }
    setShowEmpForm(false)
  }

  // ============ HORARIO MATRIX HANDLER ============
  function handleCellScheduleChange(empId, dayId, value) {
    const emp = empleados.find(e => e.id === empId)
    if (!emp) return
    const currentSchedule = emp.horarioSemanal || {}
    const updatedSchedule = { ...currentSchedule, [dayId]: value }
    updateEmpleado(empId, { ...emp, horarioSemanal: updatedSchedule })
    showMessage(`Horario actualizado para ${emp.nombre}.`)
  }

  // ============ ATTENDANCE LOG SUBMIT ============
  async function handleSaveAttendance(e) {
    e.preventDefault()
    let savedCount = 0
    for (const empId of Object.keys(asistenciasLog)) {
      const log = asistenciasLog[empId]
      if (log.estatus === '—') continue
      
      const emp = empleados.find(em => em.id === empId)
      // Check if exist
      const exist = turnos.find(t => t.empleadoId === empId && t.fecha === asistenciaDate)
      
      const data = {
        empleadoId: empId,
        empleadoNombre: emp ? emp.nombre : 'Eliminado',
        fecha: asistenciaDate,
        tipo: log.turnoProgramado || 'matutino',
        estatusAsistencia: log.estatus,
        horasExtra: parseFloat(log.horasExtra) || 0,
        notas: log.notas || ''
      }

      if (exist) {
        await updateTurno(exist.id, data)
      } else {
        await addTurno(data)
      }
      savedCount++
    }
    showMessage(`Se registraron ${savedCount} asistencias con éxito.`)
  }

  // ============ PROPINAS CO-REPARTO ============
  function handleCalculatePropinas(e) {
    e.preventDefault()
    const monto = parseFloat(propTotal) || 0
    if (monto <= 0) { showMessage('Ingrese un monto de propinas válido.', 'error'); return }
    if (!propStart || !propEnd) { showMessage('Ingrese un rango de fechas.', 'error'); return }

    // Repartir propinas por área
    const divisionArea = {}
    Object.keys(propPcts).forEach(area => {
      divisionArea[area] = monto * (parseFloat(propPcts[area]) / 100)
    })

    // Agrupar empleados activos por área
    const empleadosPorArea = {}
    AREAS_TRABAJO.forEach(a => { empleadosPorArea[a] = [] })
    empleadosActivos.forEach(emp => {
      const a = emp.area || 'General'
      if (!empleadosPorArea[a]) empleadosPorArea[a] = []
      empleadosPorArea[a].push(emp)
    })

    // Calcular cuánto le toca a cada colaborador
    const repartoEmpleados = []
    Object.keys(empleadosPorArea).forEach(area => {
      const list = empleadosPorArea[area] || []
      const pool = divisionArea[area] || 0
      if (list.length > 0 && pool > 0) {
        const montoIndividual = pool / list.length
        list.forEach(emp => {
          repartoEmpleados.push({
            empleadoId: emp.id,
            empleadoNombre: emp.nombre,
            area: area,
            monto: montoIndividual
          })
        })
      }
    })

    setCalculatedTipReparto({
      fechaInicio: propStart,
      fechaFin: propEnd,
      montoTotal: monto,
      distribucionArea: propPcts,
      repartoEmpleados
    })
    showMessage('Distribución de propinas calculada.')
  }

  async function handleSaveTipReparto() {
    if (!calculatedTipReparto) return
    await addRepartoPropinas(calculatedTipReparto)
    setPropStart('')
    setPropEnd('')
    setPropTotal('')
    setCalculatedTipReparto(null)
    showMessage('Reparto guardado y disponible para nóminas.')
  }

  function handleQuickRepartir(fecha, total) {
    setPropStart(fecha)
    setPropEnd(fecha)
    setPropTotal(total.toFixed(2))
    setCalculatedTipReparto(null)
    setTipSubTab('reparto')
  }

  function handleObtenerPropinaDeVentas() {
    if (!propStart || !propEnd) {
      showMessage('Seleccione primero el rango de fechas.', 'error')
      return
    }
    const sum = (ventasLog || [])
      .filter(v => v.fecha >= propStart && v.fecha <= propEnd)
      .reduce((s, v) => s + (v.propina || 0), 0)
    
    setPropTotal(sum.toFixed(2))
    showMessage(`Monto obtenido de ventas: $${formatCurrency(sum)}`)
  }

  const esRepartido = (fecha) => {
    return (repartosPropinas || []).some(rp => fecha >= rp.fechaInicio && fecha <= rp.fechaFin)
  }

  // ============ NÓMINA HANDLERS ============
  function handleNewNom() {
    setEditingNomId(null)
    setNomEmpleadoId(''); setNomPeriodo('')
    setNomFechaInicio('')
    setNomFechaFin('')
    setNomFecha(new Date().toISOString().split('T')[0])
    setNomDiasTrabajados('')
    setNomHorasExtraDobles('0')
    setNomHorasExtraTriples('0')
    setNomPrimaDominical('0')
    setNomBonos('0'); setNomDeducciones('0'); setNomPropinas('0')
    setNomNotas('')

    // Reset calculators
    setCalcBase(0)
    setCalcExtraDoble(0)
    setCalcExtraTriple(0)
    setCalcDominical(0)
    setCalcBruto(0)
    setCalcIsr(0)
    setCalcImssObrero(0)
    setCalcNeto(0)
    setCalcImssPatronal(0)
    setCalcInfonavit(0)
    setCalcIsn(0)
    setCalcCostoPatronal(0)
    
    setShowNomForm(true)
  }

  function handleEditNom(n) {
    setEditingNomId(n.id)
    setNomEmpleadoId(n.empleadoId || '')
    setNomPeriodo(n.periodo || '')
    setNomFechaInicio(n.fechaInicio || '')
    setNomFechaFin(n.fechaFin || '')
    setNomFecha(n.fecha || '')
    setNomDiasTrabajados((n.diasTrabajados || '').toString())
    setNomHorasExtraDobles((n.horasExtraDobles || 0).toString())
    setNomHorasExtraTriples((n.horasExtraTriples || 0).toString())
    setNomPrimaDominical((n.primaDominical || 0).toString())
    setNomBonos((n.bonos || 0).toString())
    setNomDeducciones((n.deducciones || 0).toString())
    setNomPropinas((n.propinas || 0).toString())
    setNomNotas(n.notas || '')

    // Set calculators
    setCalcBase(n.salarioBase || 0)
    setCalcExtraDoble(n.pagoHorasExtraDobles || 0)
    setCalcExtraTriple(n.pagoHorasExtraTriples || 0)
    setCalcDominical(n.pagoPrimaDominical || 0)
    setCalcBruto(n.totalBruto || 0)
    setCalcIsr(n.retencionIsr || 0)
    setCalcImssObrero(n.retencionImss || 0)
    setCalcNeto(n.totalNeto || 0)
    setCalcImssPatronal(n.imssPatronal || 0)
    setCalcInfonavit(n.infonavitPatronal || 0)
    setCalcIsn(n.isnPatronal || 0)
    setCalcCostoPatronal(n.costoPatronalTotal || 0)

    setShowNomForm(true)
  }

  // Load assistances of the period into form fields
  function handleLoadPeriodAssistances() {
    if (!nomEmpleadoId) { showMessage('Seleccione un empleado.', 'error'); return }
    if (!nomFechaInicio || !nomFechaFin) { showMessage('Especifique fecha de inicio y fin del período.', 'error'); return }

    const emp = empleados.find(em => em.id === nomEmpleadoId)
    if (!emp) return

    // Filter turnos of this employee in date range
    const turnosEmp = turnos.filter(t => 
      t.empleadoId === nomEmpleadoId &&
      t.fecha >= nomFechaInicio &&
      t.fecha <= nomFechaFin
    )

    // Calculate worked days (A tiempo, Retardo, or empty status where they checked in)
    const workedDays = turnosEmp.filter(t => 
      !t.estatusAsistencia || 
      t.estatusAsistencia === 'a_tiempo' || 
      t.estatusAsistencia === 'retardo' ||
      t.estatusAsistencia === '—'
    ).length

    // Calculate overtime hours LFT double/triple
    // Group turnos by week identifier to apply LFT limit of 9 double hours per week
    const turnosByWeek = {}
    turnosEmp.forEach(t => {
      const weekId = getWeekIdentifier(t.fecha)
      if (!turnosByWeek[weekId]) turnosByWeek[weekId] = []
      turnosByWeek[weekId].push(t)
    })

    let totalDobles = 0
    let totalTriples = 0
    let domingoPremiumDays = 0

    Object.keys(turnosByWeek).forEach(wk => {
      const wkTurnos = turnosByWeek[wk]
      const wkOvertimeSum = wkTurnos.reduce((sum, t) => sum + (t.horasExtra || 0), 0)
      if (wkOvertimeSum <= 9) {
        totalDobles += wkOvertimeSum
      } else {
        totalDobles += 9
        totalTriples += (wkOvertimeSum - 9)
      }
    })

    // Prima dominical (if worked Sunday)
    turnosEmp.forEach(t => {
      const dayNum = new Date(t.fecha + 'T12:00:00').getDay()
      if (dayNum === 0 && (!t.estatusAsistencia || t.estatusAsistencia === 'a_tiempo' || t.estatusAsistencia === 'retardo')) {
        domingoPremiumDays += 1
      }
    })

    // Propinas: Check if there is a tip reparto matching this period
    let propinaAsignada = 0
    const tipRep = repartosPropinas.find(rp => 
      rp.fechaInicio >= nomFechaInicio && 
      rp.fechaFin <= nomFechaFin
    )
    if (tipRep && tipRep.repartoEmpleados) {
      const match = tipRep.repartoEmpleados.find(x => x.empleadoId === nomEmpleadoId)
      if (match) propinaAsignada = match.monto
    }

    setNomDiasTrabajados(workedDays.toString())
    setNomHorasExtraDobles(totalDobles.toString())
    setNomHorasExtraTriples(totalTriples.toString())
    setNomPrimaDominical(domingoPremiumDays.toString())
    setNomPropinas(propinaAsignada.toFixed(2))

    showMessage(`Asistencias del período cargadas: ${workedDays} días, ${totalDobles}h extras dobles, ${totalTriples}h triples, ${domingoPremiumDays} domingos.`)
  }

  // Recalculate dynamic payroll live preview
  useEffect(() => {
    if (!nomEmpleadoId) return
    const emp = empleados.find(em => em.id === nomEmpleadoId)
    if (!emp) return

    const sd = emp.salarioDiario || 0
    const sueldoPeriodo = emp.sueldoPeriodo || 'día'
    const salarioEfectivo = sueldoPeriodo === 'mes' ? (sd / 30) : sueldoPeriodo === 'semana' ? (sd / 7) : sd

    const dias = parseFloat(nomDiasTrabajados) || 0
    const extraDobles = parseFloat(nomHorasExtraDobles) || 0
    const extraTriples = parseFloat(nomHorasExtraTriples) || 0
    const domingos = parseFloat(nomPrimaDominical) || 0
    const bonos = parseFloat(nomBonos) || 0
    const deduccionesExtras = parseFloat(nomDeducciones) || 0
    const propinas = parseFloat(nomPropinas) || 0

    // Calculations base
    const base = salarioEfectivo * dias
    const pagoDoble = (salarioEfectivo / 8) * 2 * extraDobles
    const pagoTriple = (salarioEfectivo / 8) * 3 * extraTriples
    const pagoDominical = salarioEfectivo * 0.25 * domingos

    const netoAdicionales = bonos - deduccionesExtras // Net bonuses without taxes

    let bruto = 0
    let isr = 0
    let imssObrero = 0
    let neto = 0

    if (emp.sueldoTipo === 'neto') {
      // Neto target = base + pagoDoble + pagoTriple + pagoDominical + bonos - deducciones
      const targetNeto = base + pagoDoble + pagoTriple + pagoDominical + netoAdicionales
      
      // Piramidar para obtener Bruto
      bruto = grossUpNeto(targetNeto, dias || 15)
      
      // Desglosar retenciones
      isr = calcularIsrMensual(bruto * (30 / (dias || 15))) * ((dias || 15) / 30)
      imssObrero = bruto * 0.025
      neto = bruto - isr - imssObrero + propinas // Propinas sumadas directo
    } else {
      // Bruto = base + pagoDoble + pagoTriple + pagoDominical + bonos
      bruto = base + pagoDoble + pagoTriple + pagoDominical + bonos
      
      // Desglosar retenciones
      isr = calcularIsrMensual(bruto * (30 / (dias || 15))) * ((dias || 15) / 30)
      imssObrero = bruto * 0.025 // 2.5% obrero IMSS
      
      neto = bruto - isr - imssObrero - deduccionesExtras + propinas
    }

    // Employer Labor cost (26%)
    const imssPatronal = bruto * 0.18
    const infonavit = bruto * 0.05
    const isn = bruto * 0.03
    const costoPat = imssPatronal + infonavit + isn

    setCalcBase(base)
    setCalcExtraDoble(pagoDoble)
    setCalcExtraTriple(pagoTriple)
    setCalcDominical(pagoDominical)
    setCalcBruto(bruto)
    setCalcIsr(isr)
    setCalcImssObrero(imssObrero)
    setCalcNeto(neto)
    setCalcImssPatronal(imssPatronal)
    setCalcInfonavit(infonavit)
    setCalcIsn(isn)
    setCalcCostoPatronal(costoPat)

  }, [nomEmpleadoId, nomDiasTrabajados, nomHorasExtraDobles, nomHorasExtraTriples, nomPrimaDominical, nomBonos, nomDeducciones, nomPropinas, empleados])

  function handleSubmitNom(e) {
    e.preventDefault()
    if (!nomEmpleadoId) { showMessage('Seleccione un empleado.', 'error'); return }
    const emp = empleados.find(em => em.id === nomEmpleadoId)

    const data = {
      empleadoId: nomEmpleadoId,
      empleadoNombre: emp ? emp.nombre : 'Eliminado',
      periodo: nomPeriodo, 
      fechaInicio: nomFechaInicio,
      fechaFin: nomFechaFin,
      fecha: nomFecha,
      sueldoTipo: emp?.sueldoTipo || 'bruto',
      diasTrabajados: parseFloat(nomDiasTrabajados) || 0, 
      horasExtraDobles: parseFloat(nomHorasExtraDobles) || 0,
      horasExtraTriples: parseFloat(nomHorasExtraTriples) || 0,
      primaDominical: parseFloat(nomPrimaDominical) || 0,
      salarioDiario: emp?.salarioDiario || 0, 
      
      salarioBase: calcBase, 
      pagoHorasExtraDobles: calcExtraDoble,
      pagoHorasExtraTriples: calcExtraTriple,
      pagoPrimaDominical: calcDominical,
      bonos: parseFloat(nomBonos) || 0, 
      deducciones: parseFloat(nomDeducciones) || 0, 
      propinas: parseFloat(nomPropinas) || 0,
      
      totalBruto: calcBruto, 
      retencionIsr: calcIsr,
      retencionImss: calcImssObrero,
      totalNeto: calcNeto, 
      
      imssPatronal: calcImssPatronal,
      infonavitPatronal: calcInfonavit,
      isnPatronal: calcIsn,
      costoPatronalTotal: calcCostoPatronal,
      
      notas: nomNotas
    }

    if (editingNomId) { updateNomina(editingNomId, data) }
    else { addNomina(data) }
    setShowNomForm(false)
  }

  // ============ ANÁLISIS DE COSTOS DERIVED ============
  const analisis = useMemo(() => {
    const totalNominas = nominasFiltradas.reduce((s, n) => s + (n.totalNeto || 0), 0)
    const totalBruto = nominasFiltradas.reduce((s, n) => s + (n.totalBruto || 0), 0)
    const totalPropinas = nominasFiltradas.reduce((s, n) => s + (n.propinas || 0), 0)
    const totalBonos = nominasFiltradas.reduce((s, n) => s + (n.bonos || 0), 0)
    const totalDeducciones = nominasFiltradas.reduce((s, n) => s + (n.deducciones || 0), 0)
    const totalHorasExtra = nominasFiltradas.reduce((s, n) => s + (n.horasExtraDobles || 0) + (n.horasExtraTriples || 0), 0)
    const totalCostoPatronal = nominasFiltradas.reduce((s, n) => s + (n.costoPatronalTotal || 0), 0)

    // Costo por área
    const costoPorArea = {}
    nominasFiltradas.forEach(n => {
      const emp = empleados.find(e => e.id === n.empleadoId)
      const area = emp?.area || 'General'
      if (!costoPorArea[area]) costoPorArea[area] = 0
      costoPorArea[area] += n.totalNeto || 0
    })

    return {
      totalNominas, totalBruto, totalPropinas, totalBonos, totalDeducciones, totalHorasExtra,
      totalCostoPatronal, costoPorArea,
      empleadosActivos: empleadosActivos.length,
      empleadosTotal: empleados.length,
      nominasRegistradas: nominasFiltradas.length,
    }
  }, [nominasFiltradas, empleados, empleadosActivos])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-7 h-7 text-indigo-600" />
            Recursos Humanos
          </h2>
          <p className="text-slate-500 text-sm mt-1">Horarios, asistencia, nómina LFT y propinas</p>
        </div>
        <div className="flex items-center gap-3">
          {(tab === 'nomina' || tab === 'propinas' || tab === 'analisis') && (
            <DateFilter value={dateFilter} onChange={setDateFilter} />
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <Users className="w-3.5 h-3.5" /> Colaboradores
          </div>
          <p className="text-xl font-bold text-slate-800">{empleadosActivos.length}</p>
          <p className="text-[10px] text-slate-400">{empleados.length} total en plantilla</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <Clock className="w-3.5 h-3.5" /> Estatus Asistencias
          </div>
          <p className="text-xl font-bold text-blue-600">{turnosFiltrados.length} registros</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <Banknote className="w-3.5 h-3.5" /> Carga Laboral Patronal
          </div>
          <p className="text-xl font-bold text-rose-600">{formatCurrency(analisis.totalCostoPatronal)}</p>
          <p className="text-[10px] text-slate-400">IMSS, Infonavit, ISN (26%)</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-semibold uppercase mb-1">
            <HandCoins className="w-3.5 h-3.5" /> Reparto Propinas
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
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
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
              placeholder="Buscar colaborador..." />
            <button onClick={handleNewEmp} className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer shadow-md">
              <UserPlus className="w-4 h-4" /> Nuevo Colaborador
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {empleadosFiltrados.length === 0 ? (
              <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-400 font-semibold">Sin colaboradores registrados</p>
              </div>
            ) : empleadosFiltrados.map(emp => {
              const est = ESTATUS_EMPLEADO[emp.estatus] || ESTATUS_EMPLEADO.activo
              const EstIcon = est.icon
              return (
                <div key={emp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="font-bold text-slate-800">{emp.nombre}</h4>
                      <p className="text-sm text-indigo-600 font-semibold">{emp.rol}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${est.color}`}>
                      <EstIcon className="w-3 h-3" /> {est.label}
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-slate-500 border-t border-slate-50 pt-2.5">
                    <p className="flex items-center gap-1 font-bold text-indigo-600 capitalize"><Shield className="w-3 h-3" /> Acceso POS: {emp.rango || 'cajero'}</p>
                    <p className="flex items-center gap-1"><Shield className="w-3 h-3" /> Área: {emp.area || 'General'}</p>
                    {emp.telefono && <p className="flex items-center gap-1"><Phone className="w-3 h-3" /> {emp.telefono}</p>}
                    {emp.email && <p className="flex items-center gap-1"><Mail className="w-3 h-3" /> {emp.email}</p>}
                    <p className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> Ingreso: {emp.fechaIngreso ? formatDateES(emp.fechaIngreso) : '-'}</p>
                    {emp.salarioDiario > 0 && (
                      <p className="flex items-center gap-1 font-semibold text-slate-700">
                        <Banknote className="w-3 h-3 text-slate-400" /> 
                        {formatCurrency(emp.salarioDiario)} / {emp.sueldoPeriodo || 'día'}
                        <span className="text-[10px] uppercase font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded ml-1">
                          {emp.sueldoTipo || 'bruto'}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 mt-4 pt-3 border-t border-slate-100">
                    <button onClick={() => handleEditEmp(emp)} className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer">
                      <Pencil className="w-3 h-3" /> Editar
                    </button>
                    <button onClick={() => setDeleteModal({ open: true, id: emp.id, type: 'empleado' })} className="py-2 px-3 bg-red-50 text-red-500 rounded-xl text-xs font-semibold hover:bg-red-100 transition-colors cursor-pointer">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ============ TAB: HORARIOS & ASISTENCIA ============ */}
      {tab === 'horarios' && (
        <div className="space-y-6">
          <div className="flex bg-slate-200/60 p-1 rounded-xl w-fit self-start gap-1">
            <button
              onClick={() => setHorariosSubTab('matriz')}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                horariosSubTab === 'matriz' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Matriz de Horarios Semanal
            </button>
            <button
              onClick={() => setHorariosSubTab('asistencia')}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                horariosSubTab === 'asistencia' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Registro de Asistencia Diaria
            </button>
          </div>

          {/* SubTab: HORARIO MATRIX */}
          {horariosSubTab === 'matriz' && (
            <div className="space-y-4">
              <div className="flex justify-end gap-2">
                <button 
                  onClick={() => printDataTable('horario-matriz-wrapper', 'Horarios de la Semana')} 
                  className="bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-800 flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  <PrintIcon className="w-4 h-4" /> Imprimir Horario de la Semana
                </button>
              </div>

              <div id="horario-matriz-wrapper" className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-6 space-y-4">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="font-bold text-lg text-slate-800">Calendario de Horarios Semanal</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Asigne el turno correspondiente a cada colaborador para organizar las actividades operativas.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th className="px-4 py-3 text-left font-bold text-slate-500 uppercase text-xs">Colaborador</th>
                        <th className="px-4 py-3 text-left font-bold text-slate-500 uppercase text-xs">Área</th>
                        {DIAS_SEMANA.map(d => (
                          <th key={d.id} className="px-3 py-3 text-center font-bold text-slate-500 uppercase text-xs">{d.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {empleadosActivos.length === 0 ? (
                        <tr><td colSpan="9" className="text-center py-10 text-slate-400 italic">No hay colaboradores activos en el directorio.</td></tr>
                      ) : empleadosActivos.map(emp => {
                        const sched = emp.horarioSemanal || {}
                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/50">
                            <td className="px-4 py-3 font-bold text-slate-700 whitespace-nowrap">{emp.nombre}</td>
                            <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{emp.area}</td>
                            {DIAS_SEMANA.map(d => {
                              const cellVal = sched[d.id] || '—'
                              return (
                                <td key={d.id} className="px-2 py-2 text-center no-print">
                                  <select
                                    value={cellVal}
                                    onChange={e => handleCellScheduleChange(emp.id, d.id, e.target.value)}
                                    className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs outline-none focus:border-indigo-400 max-w-[110px]"
                                  >
                                    {TIPOS_TURNO.map(t => (
                                      <option key={t.id} value={t.id}>{t.label}</option>
                                    ))}
                                  </select>
                                </td>
                              )
                            })}
                            {/* Print friendly cells */}
                            {DIAS_SEMANA.map(d => {
                              const cellVal = sched[d.id] || '—'
                              const turnLabel = TIPOS_TURNO.find(t => t.id === cellVal)?.label || '—'
                              return (
                                <td key={d.id + '_print'} className="hidden print:table-cell text-center p-2 border font-medium text-slate-700">
                                  {turnLabel}
                                </td>
                              )
                            })}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SubTab: DAILY ATTENDANCE REGISTER */}
          {horariosSubTab === 'asistencia' && (
            <div className="space-y-4">
              <form onSubmit={handleSaveAttendance} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-800">Pase de Lista Diario</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Registre la entrada de hoy, retardos, inasistencias y horas extras del personal.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">Fecha:</span>
                    <input
                      type="date"
                      value={asistenciaDate}
                      onChange={e => setAsistenciaDate(e.target.value)}
                      className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th className="px-4 py-3 font-bold text-slate-500 uppercase text-xs">Colaborador</th>
                        <th className="px-4 py-3 font-bold text-slate-500 uppercase text-xs">Turno Programado</th>
                        <th className="px-4 py-3 font-bold text-slate-500 uppercase text-xs text-center">Estatus Asistencia</th>
                        <th className="px-4 py-3 font-bold text-slate-500 uppercase text-xs text-center">Horas Extras</th>
                        <th className="px-4 py-3 font-bold text-slate-500 uppercase text-xs">Notas / Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                      {Object.keys(asistenciasLog).length === 0 ? (
                        <tr><td colSpan="5" className="text-center py-10 text-slate-400 italic">Cargando lista de personal...</td></tr>
                      ) : Object.keys(asistenciasLog).map(empId => {
                        const empObj = empleadosActivos.find(e => e.id === empId)
                        const log = asistenciasLog[empId]
                        const turnLabel = TIPOS_TURNO.find(t => t.id === log.turnoProgramado)?.label || 'Descanso'
                        return (
                          <tr key={empId} className="hover:bg-slate-50/50">
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-800">{empObj?.nombre}</p>
                              <p className="text-[10px] text-slate-400">{empObj?.rol} — {empObj?.area}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold">
                                {turnLabel}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <select
                                value={log.estatus}
                                onChange={e => {
                                  const val = e.target.value
                                  setAsistenciasLog(prev => ({
                                    ...prev,
                                    [empId]: { ...prev[empId], estatus: val }
                                  }))
                                }}
                                className={`rounded-xl px-3 py-1.5 text-xs outline-none border font-bold ${
                                  log.estatus === 'a_tiempo' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                                  log.estatus === 'retardo' ? 'bg-amber-50 border-amber-200 text-amber-700' :
                                  log.estatus === 'falta' ? 'bg-red-50 border-red-200 text-red-700' :
                                  log.estatus === 'falta_justificada' ? 'bg-blue-50 border-blue-200 text-blue-700' :
                                  'bg-slate-50 border-slate-200 text-slate-400'
                                }`}
                              >
                                <option value="—">— Marcar —</option>
                                <option value="a_tiempo">A tiempo</option>
                                <option value="retardo">Retardo</option>
                                <option value="falta">Falta</option>
                                <option value="falta_justificada">Falta Justificada</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={log.horasExtra}
                                onChange={e => {
                                  const val = parseFloat(e.target.value) || 0
                                  setAsistenciasLog(prev => ({
                                    ...prev,
                                    [empId]: { ...prev[empId], horasExtra: val }
                                  }))
                                }}
                                className="w-16 border border-slate-200 rounded-lg px-2 py-1 text-center font-bold text-slate-800"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="text"
                                value={log.notas}
                                placeholder="Notas de asistencia"
                                onChange={e => {
                                  const val = e.target.value
                                  setAsistenciasLog(prev => ({
                                    ...prev,
                                    [empId]: { ...prev[empId], notas: val }
                                  }))
                                }}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1 text-xs"
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-4 border-t border-slate-100">
                  <button
                    type="submit"
                    className="bg-indigo-600 text-white font-bold px-6 py-3 rounded-xl hover:bg-indigo-700 transition-all flex items-center gap-1.5 cursor-pointer shadow-md text-xs uppercase tracking-wider"
                  >
                    <Save className="w-4 h-4" /> Registrar Asistencia del Día
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ============ TAB: NÓMINA ============ */}
      {tab === 'nomina' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={handleNewNom} className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors flex items-center gap-2 cursor-pointer shadow-md">
              <Plus className="w-4 h-4" /> Registrar Nómina
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700">Registros de Nómina ({nominasFiltradas.length})</h3>
              <div className="flex gap-2">
                <button onClick={() => printDataTable('nomina-table')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"><Printer className="w-4.5 h-4.5" /></button>
                <button onClick={() => exportTableToExcel('nomina-table', 'nomina')} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"><FileSpreadsheet className="w-4.5 h-4.5" /></button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table id="nomina-table" className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200">
                    <th className="px-4 py-3 text-left font-bold">Colaborador</th>
                    <th className="px-4 py-3 text-left font-bold">Periodo</th>
                    <th className="px-4 py-3 text-center font-bold">Días Trab.</th>
                    <th className="px-4 py-3 text-right font-bold">Sueldo Base</th>
                    <th className="px-4 py-3 text-right font-bold">Hrs. Extra LFT</th>
                    <th className="px-4 py-3 text-right font-bold">Prima Dom.</th>
                    <th className="px-4 py-3 text-right font-bold">Propinas</th>
                    <th className="px-4 py-3 text-right font-bold">Retenciones (ISR+IMSS)</th>
                    <th className="px-4 py-3 text-right font-bold">Total Neto</th>
                    <th className="px-4 py-3 text-right font-bold">Carga Patronal (26%)</th>
                    <th className="px-4 py-3 text-center font-bold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {nominasFiltradas.length === 0 ? (
                    <tr><td colSpan="11" className="text-center py-10 text-slate-400 italic">Sin registros de nómina en este período.</td></tr>
                  ) : nominasFiltradas.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map(n => {
                    const totalRet = (n.retencionIsr || 0) + (n.retencionImss || 0)
                    return (
                      <tr key={n.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-800">{n.empleadoNombre}</p>
                          <span className="text-[9px] uppercase font-bold px-1 py-0.2 bg-slate-100 rounded text-slate-400">
                            {n.sueldoTipo || 'bruto'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500 text-xs">{n.periodo || `${n.fechaInicio} a ${n.fechaFin}`}</td>
                        <td className="px-4 py-3 text-center font-bold text-slate-600">{n.diasTrabajados}</td>
                        <td className="px-4 py-3 text-right text-slate-600 font-semibold">${formatCurrency(n.salarioBase || 0)}</td>
                        <td className="px-4 py-3 text-right text-amber-600 font-semibold">
                          ${formatCurrency((n.pagoHorasExtraDobles || 0) + (n.pagoHorasExtraTriples || 0))}
                          <span className="text-[8px] font-black text-slate-400 block">
                            (D:{n.horasExtraDobles || 0}h / T:{n.horasExtraTriples || 0}h)
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-purple-600 font-semibold">${formatCurrency(n.pagoPrimaDominical || 0)}</td>
                        <td className="px-4 py-3 text-right text-emerald-600 font-bold">${formatCurrency(n.propinas || 0)}</td>
                        <td className="px-4 py-3 text-right text-red-500 font-semibold">
                          -${formatCurrency(totalRet)}
                          <span className="text-[8px] text-slate-400 block">(ISR: ${formatCurrency(n.retencionIsr || 0)} / IMSS: ${formatCurrency(n.retencionImss || 0)})</span>
                        </td>
                        <td className="px-4 py-3 text-right font-black text-slate-800">${formatCurrency(n.totalNeto || 0)}</td>
                        <td className="px-4 py-3 text-right text-rose-600 font-black">
                          ${formatCurrency(n.costoPatronalTotal || 0)}
                          <span className="text-[8px] text-slate-400 block">(IMSS+INF+ISN)</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => handleEditNom(n)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                            <button onClick={() => setDeleteModal({ open: true, id: n.id, type: 'nomina' })} className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                {nominasFiltradas.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-xs text-slate-800">
                      <td className="px-4 py-3" colSpan="3">TOTALES DEL PERÍODO</td>
                      <td className="px-4 py-3 text-right">${formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.salarioBase || 0), 0))}</td>
                      <td className="px-4 py-3 text-right text-amber-600">
                        ${formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.pagoHorasExtraDobles || 0) + (n.pagoHorasExtraTriples || 0), 0))}
                      </td>
                      <td className="px-4 py-3 text-right text-purple-600">${formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.pagoPrimaDominical || 0), 0))}</td>
                      <td className="px-4 py-3 text-right text-emerald-600">${formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.propinas || 0), 0))}</td>
                      <td className="px-4 py-3 text-right text-red-500">
                        -${formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.retencionIsr || 0) + (n.retencionImss || 0), 0))}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-900 font-extrabold">${formatCurrency(nominasFiltradas.reduce((s, n) => s + (n.totalNeto || 0), 0))}</td>
                      <td className="px-4 py-3 text-right text-rose-600 font-extrabold">${formatCurrency(analisis.totalCostoPatronal)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: PROPINAS SEMANALES ============ */}
      {tab === 'propinas' && (
        <div className="space-y-6 animate-in">
          {/* Sub-navigation */}
          <div className="flex gap-2 border-b border-slate-150 pb-3">
            <button
              onClick={() => setTipSubTab('libro')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tipSubTab === 'libro'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> Libro de Propinas Diario
            </button>
            <button
              onClick={() => setTipSubTab('reparto')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tipSubTab === 'reparto'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <HandCoins className="w-3.5 h-3.5" /> Cálculo de Reparto y Distribución
            </button>
          </div>

          {tipSubTab === 'libro' ? (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="glass-card p-4 rounded-2xl border-l-4 border-emerald-500 bg-emerald-50/30">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Recibido (Ventas)</p>
                  <h3 className="text-xl font-black mt-1 text-emerald-600">${formatCurrency(totalPropinasRecibidasPeriodo)}</h3>
                  <p className="text-[9px] text-slate-400 mt-1">Suma acumulada de propinas registradas en tickets.</p>
                </div>
                <div className="glass-card p-4 rounded-2xl border-l-4 border-blue-500 bg-blue-50/20">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Distribuido</p>
                  <h3 className="text-xl font-black mt-1 text-blue-600">${formatCurrency(totalPropinasDistribuidasPeriodo)}</h3>
                  <p className="text-[9px] text-slate-400 mt-1">Suma de repartos aplicados en el período.</p>
                </div>
                <div className="glass-card p-4 rounded-2xl border-l-4 border-amber-500 bg-amber-50/20">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pendiente por Repartir</p>
                  <h3 className="text-xl font-black mt-1 text-amber-600">
                    ${formatCurrency(Math.max(0, totalPropinasRecibidasPeriodo - totalPropinasDistribuidasPeriodo))}
                  </h3>
                  <p className="text-[9px] text-slate-400 mt-1">Diferencia entre lo ingresado y lo distribuido.</p>
                </div>
              </div>

              {/* Tips Book Table */}
              <div className="glass-card p-6 rounded-3xl border border-slate-100 bg-white shadow-md">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-emerald-600" /> Libro Diario de Propinas
                  </h3>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-4">Fecha</th>
                        <th className="py-3 px-4 text-right">Total Propinas</th>
                        <th className="py-3 px-4 text-right">En Efectivo</th>
                        <th className="py-3 px-4 text-right">En Tarjeta</th>
                        <th className="py-3 px-4 text-center">Tickets</th>
                        <th className="py-3 px-4 text-center">Estado</th>
                        <th className="py-3 px-4 text-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 text-xs">
                      {libroPropinasDia.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="py-12 text-center text-slate-400 italic">
                            No se encontraron registros de propinas en este período. Asegúrese de haber ingresado propinas en el punto de venta.
                          </td>
                        </tr>
                      ) : (
                        libroPropinasDia.map((item, idx) => {
                          const repartido = esRepartido(item.fecha)
                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                              <td className="py-3 px-4 font-bold text-slate-700">
                                {formatDateES(item.fecha)}
                              </td>
                              <td className="py-3 px-4 text-right font-black text-emerald-600">
                                +${formatCurrency(item.totalTip)}
                              </td>
                              <td className="py-3 px-4 text-right text-slate-500 font-medium">
                                ${formatCurrency(item.efectivoTip)}
                              </td>
                              <td className="py-3 px-4 text-right text-slate-500 font-medium">
                                ${formatCurrency(item.tarjetaTip)}
                              </td>
                              <td className="py-3 px-4 text-center text-slate-500 font-semibold">
                                {item.ticketsCount} comanda(s)
                              </td>
                              <td className="py-3 px-4 text-center">
                                {repartido ? (
                                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-100 text-emerald-700 tracking-wider">
                                    Repartido
                                  </span>
                                ) : (
                                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-100 text-amber-700 tracking-wider">
                                    Pendiente
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-center">
                                {!repartido ? (
                                  <button
                                    onClick={() => handleQuickRepartir(item.fecha, item.totalTip)}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 mx-auto"
                                  >
                                    <HandCoins className="w-3 h-3" /> Repartir
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic font-medium">Completado</span>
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
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Form tips */}
              <div className="lg:col-span-5">
                <form onSubmit={handleCalculatePropinas} className="glass-card p-6 rounded-3xl shadow-md border border-slate-100 bg-white space-y-4">
                  <h3 className="font-bold text-base text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-2">
                    <HandCoins className="w-5 h-5 text-emerald-500" /> Registro y Reparto de Propinas
                  </h3>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fecha Inicio</label>
                      <input
                        type="date"
                        value={propStart}
                        onChange={e => setPropStart(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-200"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fecha Fin</label>
                      <input
                        type="date"
                        value={propEnd}
                        onChange={e => setPropEnd(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-200"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Monto Total Recopilado ($)</label>
                      <button
                        type="button"
                        onClick={handleObtenerPropinaDeVentas}
                        className="text-[9px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer uppercase tracking-wider"
                      >
                        [ Obtener de Ventas ]
                      </button>
                    </div>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={propTotal}
                      onChange={e => setPropTotal(e.target.value)}
                      placeholder="Total en caja por propinas"
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl text-sm font-black text-slate-800 outline-none focus:ring-2 focus:ring-emerald-200"
                      required
                    />
                  </div>

                  <div className="space-y-3 pt-2">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-1">Distribución por Área (%)</h4>
                    <div className="grid grid-cols-3 gap-3">
                      {AREAS_TRABAJO.map(area => (
                        <div key={area}>
                          <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">{area}</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={propPcts[area]}
                            onChange={e => {
                              const val = parseFloat(e.target.value) || 0
                              setPropPcts(prev => ({ ...prev, [area]: val }))
                            }}
                            className="w-full bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold text-center"
                          />
                        </div>
                      ))}
                    </div>
                    {Object.values(propPcts).reduce((a, b) => a + b, 0) !== 100 && (
                      <p className="text-[10px] text-amber-600 font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Nota: La suma actual de porcentajes es: {Object.values(propPcts).reduce((a, b) => a + b, 0)}% (Debería ser 100%)</span>
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-xl shadow-md shadow-emerald-100 flex items-center justify-center gap-1.5 cursor-pointer text-xs uppercase tracking-wider"
                  >
                    <Calculator className="w-4 h-4" /> Calcular Reparto Equitativo
                  </button>
                </form>
              </div>

              {/* Calculations results */}
              <div className="lg:col-span-7">
                {!calculatedTipReparto ? (
                  <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center text-slate-400 shadow-sm flex flex-col items-center justify-center min-h-[300px]">
                    <HandCoins className="w-12 h-12 text-slate-300 mb-3" />
                    <h4 className="font-bold text-slate-700 text-sm">Distribución de Propinas Calculada</h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs">Ingrese las propinas recolectadas y ejecute el cálculo para visualizar el desglose detallado por colaborador.</p>
                  </div>
                ) : (
                  <div className="glass-card p-6 rounded-3xl shadow-lg border border-slate-100 bg-white space-y-6">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                      <div>
                        <h4 className="font-black text-slate-800 text-base flex items-center gap-2">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Reparto por Colaborador
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">Del {formatDateES(calculatedTipReparto.fechaInicio)} al {formatDateES(calculatedTipReparto.fechaFin)}</p>
                      </div>
                      <button
                        onClick={handleSaveTipReparto}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md shadow-emerald-100 transition-all flex items-center gap-1.5 cursor-pointer uppercase tracking-wider"
                      >
                        <Save className="w-4 h-4" /> Guardar y Aplicar
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1 db-scroll">
                      {calculatedTipReparto.repartoEmpleados.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-slate-50 px-4 py-2.5 rounded-xl text-xs">
                          <div>
                            <p className="font-bold text-slate-800">{item.empleadoNombre}</p>
                            <span className="text-[9px] uppercase font-bold text-indigo-500 bg-indigo-50 px-1.5 py-0.2 rounded mt-0.5 inline-block">
                              {item.area}
                            </span>
                          </div>
                          <span className="font-black text-emerald-600 text-sm">${formatCurrency(item.monto)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-slate-100 pt-4 flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-400 uppercase">Monto Total de Propina Repartida</span>
                      <span className="font-black text-xl text-emerald-600">${formatCurrency(calculatedTipReparto.montoTotal)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============ TAB: ANÁLISIS DE COSTOS ============ */}
      {tab === 'analisis' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Total Bruto</p>
              <p className="text-xl font-bold text-slate-800">{formatCurrency(analisis.totalBruto)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Total Neto (Pagado)</p>
              <p className="text-xl font-bold text-emerald-600">{formatCurrency(analisis.totalNominas)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Costo Laboral Patronal</p>
              <p className="text-xl font-bold text-rose-600">{formatCurrency(analisis.totalCostoPatronal)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center">
              <p className="text-xs text-slate-500 uppercase font-semibold">Deducciones Fiscales (ISR/IMSS)</p>
              <p className="text-xl font-bold text-slate-800">{formatCurrency(analisis.totalDeducciones)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Costo por área */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-700 mb-4">Costo de Personal por Área de Trabajo</h3>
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
                          <span className="text-slate-600 font-semibold">{formatCurrency(monto)} ({pct.toFixed(1)}%)</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2">
                          <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Headcount por rol */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-700 mb-4">Distribución del Personal por Rol</h3>
              <div className="grid grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
                {ROLES.map(rol => {
                  const count = empleadosActivos.filter(e => e.rol === rol).length
                  if (count === 0) return null
                  return (
                    <div key={rol} className="flex items-center justify-between bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
                      <span className="text-xs text-slate-700 font-medium">{rol}</span>
                      <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-0.5 rounded-full">{count}</span>
                    </div>
                  )
                }).filter(Boolean)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODAL: EMPLEADO ============ */}
      {showEmpForm && (
        <div className="fixed inset-0 bg-black/50 z-[110] flex items-start justify-center pt-8 lg:pt-16 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 mb-8 overflow-hidden animate-in">
            <div className="bg-indigo-600 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">{editingEmpId ? 'Editar Colaborador' : 'Nuevo Colaborador'}</h3>
              <button onClick={() => setShowEmpForm(false)} className="p-1 rounded-lg hover:bg-indigo-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitEmp} className="p-6 space-y-4 text-left">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Nombre Completo *</label>
                <input type="text" value={empNombre} onChange={e => setEmpNombre(e.target.value)}
                  placeholder="Nombre y Apellidos"
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Rol / Puesto</label>
                  <select value={empRol} onChange={e => setEmpRol(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none">
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Área Operativa</label>
                  <select value={empArea} onChange={e => setEmpArea(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none">
                    {AREAS_TRABAJO.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Teléfono</label>
                  <input type="tel" value={empTelefono} onChange={e => setEmpTelefono(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Email</label>
                  <input type="email" value={empEmail} onChange={e => setEmpEmail(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none" />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-3">Esquema Laboral & Compensaciones</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Monto Salario ($)</label>
                    <input type="number" value={empSalarioDiario} onChange={e => setEmpSalarioDiario(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none font-bold"
                      min="0" step="0.01" placeholder="$0.00" required />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Frecuencia</label>
                    <select value={empSueldoPeriodo} onChange={e => setEmpSueldoPeriodo(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none">
                      <option value="día">Diario (SD)</option>
                      <option value="semana">Semanal</option>
                      <option value="mes">Mensual</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Tipo de Salario</label>
                  <select value={empSueldoTipo} onChange={e => setEmpSueldoTipo(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none">
                    <option value="bruto">Bruto (Antes de Impuestos)</option>
                    <option value="neto">Neto (Después de Impuestos)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Fecha Ingreso</label>
                  <input type="date" value={empFechaIngreso} onChange={e => setEmpFechaIngreso(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Estatus</label>
                  <select value={empEstatus} onChange={e => setEmpEstatus(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none">
                    {Object.entries(ESTATUS_EMPLEADO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Rango POS</label>
                  <select value={empRango} onChange={e => setEmpRango(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none">
                    <option value="cajero">Cajero</option>
                    <option value="administrador">Administrador</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Contraseña de Acceso POS *</label>
                <input type="password" value={empPassword} onChange={e => setEmpPassword(e.target.value)}
                  placeholder="4-6 números o letras"
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none" required />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Notas / Expediente</label>
                <textarea value={empNotas} onChange={e => setEmpNotas(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-200 outline-none resize-none" rows="2" />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer shadow-md">
                  <Save className="w-4.5 h-4.5 inline mr-1" /> {editingEmpId ? 'Actualizar' : 'Guardar'}
                </button>
                <button type="button" onClick={() => setShowEmpForm(false)} className="py-3.5 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============ MODAL: NÓMINA ============ */}
      {showNomForm && (
        <div className="fixed inset-0 bg-black/50 z-[110] flex items-start justify-center pt-8 lg:pt-12 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl mx-4 mb-8 overflow-hidden animate-in">
            <div className="bg-emerald-600 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold">{editingNomId ? 'Editar Registro Nómina LFT' : 'Nuevo Registro Nómina LFT'}</h3>
              <button onClick={() => setShowNomForm(false)} className="p-1 rounded-lg hover:bg-emerald-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitNom} className="p-6 space-y-4 text-left">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Empleado *</label>
                  <select value={nomEmpleadoId} onChange={e => setNomEmpleadoId(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 outline-none">
                    <option value="">Seleccionar...</option>
                    {empleadosActivos.map(emp => <option key={emp.id} value={emp.id}>{emp.nombre} ({emp.sueldoTipo})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Identificador de Periodo</label>
                  <input type="text" value={nomPeriodo} onChange={e => setNomPeriodo(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 outline-none"
                    placeholder="Ej: Semana 27" />
                </div>
              </div>

              <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-2xl space-y-3">
                <h4 className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Rango de Carga de Asistencias</h4>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">Fecha Inicio</label>
                    <input type="date" value={nomFechaInicio} onChange={e => setNomFechaInicio(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-2 py-1 text-xs" />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">Fecha Fin</label>
                    <input type="date" value={nomFechaFin} onChange={e => setNomFechaFin(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-2 py-1 text-xs" />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleLoadPeriodAssistances}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 rounded-lg text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Cargar Datos
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Días Trabajados</label>
                  <input type="number" value={nomDiasTrabajados} onChange={e => setNomDiasTrabajados(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-200 outline-none"
                    min="0" max="31" step="0.5" required />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">H. Extras Dobles (LFT)</label>
                  <input type="number" value={nomHorasExtraDobles} onChange={e => setNomHorasExtraDobles(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-200 outline-none"
                    min="0" step="0.5" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">H. Extras Triples (LFT)</label>
                  <input type="number" value={nomHorasExtraTriples} onChange={e => setNomHorasExtraTriples(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-200 outline-none"
                    min="0" step="0.5" />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 tracking-tight block mb-1">Prima Dom (días)</label>
                  <input type="number" value={nomPrimaDominical} onChange={e => setNomPrimaDominical(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-200 text-center" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 tracking-tight block mb-1">Bonos ($)</label>
                  <input type="number" value={nomBonos} onChange={e => setNomBonos(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-200" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 tracking-tight block mb-1">Deducción Extra</label>
                  <input type="number" value={nomDeducciones} onChange={e => setNomDeducciones(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-200" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 tracking-tight block mb-1">Propinas ($)</label>
                  <input type="number" value={nomPropinas} onChange={e => setNomPropinas(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-200 font-bold" />
                </div>
              </div>

              {/* LIVE FISCAL CALCULATORS PREVIEW */}
              {nomEmpleadoId && (
                <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 text-xs space-y-4">
                  <div className="border-b border-slate-200 pb-2">
                    <h5 className="font-black text-[10px] text-slate-400 uppercase tracking-widest">Desglose de Nómina LFT ({nomEmp?.sueldoTipo})</h5>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                    <div className="flex justify-between text-slate-500"><span>Sueldo Diario (Efectivo):</span><span className="font-semibold text-slate-700">${formatCurrency(calcBase / (parseFloat(nomDiasTrabajados) || 1))}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Sueldo Base:</span><span className="font-semibold text-slate-700">${formatCurrency(calcBase)}</span></div>
                    
                    <div className="flex justify-between text-slate-500"><span>Hrs Extra Dobles:</span><span className="font-semibold text-amber-600">${formatCurrency(calcExtraDoble)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Hrs Extra Triples:</span><span className="font-semibold text-amber-700">${formatCurrency(calcExtraTriple)}</span></div>
                    
                    <div className="flex justify-between text-slate-500"><span>Prima Dominical (25%):</span><span className="font-semibold text-purple-600">${formatCurrency(calcDominical)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Bonificaciones / Bonos:</span><span className="font-semibold text-slate-700">${formatCurrency(parseFloat(nomBonos) || 0)}</span></div>
                    
                    <div className="col-span-2 border-t border-slate-200/60 my-1"></div>

                    <div className="flex justify-between font-bold text-slate-800"><span>Sueldo Bruto:</span><span>${formatCurrency(calcBruto)}</span></div>
                    <div className="flex justify-between text-rose-500 font-semibold"><span>Deducción ISR:</span><span>-${formatCurrency(calcIsr)}</span></div>
                    <div className="flex justify-between text-rose-500 font-semibold"><span>Deducción IMSS Obr:</span><span>-${formatCurrency(calcImssObrero)}</span></div>
                    <div className="flex justify-between text-slate-500"><span>Deducción Extra:</span><span>-${formatCurrency(parseFloat(nomDeducciones) || 0)}</span></div>
                    
                    <div className="flex justify-between text-emerald-600"><span>Propinas Colaborador:</span><span>+${formatCurrency(parseFloat(nomPropinas) || 0)}</span></div>
                    
                    <div className="col-span-2 border-t border-slate-200/60 my-1"></div>

                    <div className="flex justify-between font-black text-sm text-slate-900"><span>NETO A RECIBIR:</span><span className="text-emerald-700">${formatCurrency(calcNeto)}</span></div>
                  </div>

                  {/* Employer tax break down */}
                  <div className="bg-rose-50/50 p-4 rounded-xl space-y-2 border border-rose-100/50">
                    <p className="font-black text-[9px] text-rose-800 uppercase tracking-widest">Costo Laboral Patronal (A cargo del Patrón)</p>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[11px] text-rose-900">
                      <div className="flex justify-between"><span>IMSS Patronal (18%):</span><span className="font-semibold">${formatCurrency(calcImssPatronal)}</span></div>
                      <div className="flex justify-between"><span>Infonavit (5%):</span><span className="font-semibold">${formatCurrency(calcInfonavit)}</span></div>
                      <div className="flex justify-between"><span>ISN Local (3%):</span><span className="font-semibold">${formatCurrency(calcIsn)}</span></div>
                      <div className="col-span-2 border-t border-rose-200/50 my-0.5"></div>
                      <div className="flex justify-between font-black text-rose-950"><span>TOTAL CARGA PATRONAL (26%):</span><span>${formatCurrency(calcCostoPatronal)}</span></div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Fecha Pago</label>
                <input type="date" value={nomFecha} onChange={e => setNomFecha(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 outline-none" required />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Notas / Incidencias</label>
                <input type="text" value={nomNotas} onChange={e => setNomNotas(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-emerald-200 outline-none" placeholder="Notas" />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" className="flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer shadow-md">
                  <Save className="w-4.5 h-4.5 inline mr-1" /> {editingNomId ? 'Actualizar' : 'Registrar'}
                </button>
                <button type="button" onClick={() => setShowNomForm(false)} className="py-3.5 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer">Cancelar</button>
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
