import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { Lock, User, Key, Shield, UserPlus, Eye, EyeOff, Mail, Briefcase, AlertCircle, ArrowRight } from 'lucide-react'
import logoTioMemos from '../../assets/logo-tio-memos.jpg'

export default function LoginScreen() {
  const { empleados, login, registerUser, showMessage, perfilNegocio } = useApp()
  const brandLogo = perfilNegocio?.logo || logoTioMemos
  const activeEmployees = empleados.filter(e => !e.eliminado && !e.eliminada && e.estado !== 'eliminado' && e.estatus !== 'baja')
  
  // Vista activa: Iniciar Sesión (Registro solo permitido si aún no existe ningún usuario)
  const canSelfRegister = activeEmployees.length === 0
  const [isRegister, setIsRegister] = useState(canSelfRegister)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Campos de Iniciar Sesión
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Campos de Registro
  const [regName, setRegName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regRol, setRegRol] = useState('Administrador')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirmPassword, setRegConfirmPassword] = useState('')
  const [showRegPassword, setShowRegPassword] = useState(false)

  async function handleLoginSubmit(e) {
    e.preventDefault()
    setError('')

    const cleanUser = username.trim()
    if (!cleanUser) {
      setError('Por favor ingresa tu usuario o nombre.')
      return
    }
    if (!password) {
      setError('Por favor ingresa tu contraseña.')
      return
    }

    setLoading(true)
    const res = login(cleanUser, password)
    setLoading(false)

    if (res.success) {
      showMessage(`¡Bienvenido de vuelta, ${res.user.nombre}!`, 'success')
    } else {
      setError(res.message || 'Usuario o contraseña incorrectos.')
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault()
    setError('')

    if (!regName.trim()) {
      setError('Por favor ingresa tu nombre completo.')
      return
    }
    if (regPassword.length < 4) {
      setError('La contraseña debe tener al menos 4 caracteres.')
      return
    }
    if (regPassword !== regConfirmPassword) {
      setError('Las contraseñas no coinciden. Verifícalas.')
      return
    }

    setLoading(true)
    try {
      const res = await registerUser({
        nombre: regName,
        email: regEmail,
        password: regPassword,
        rol: regRol,
        area: regRol === 'Chef / Cocina' ? 'Cocina' :
              regRol === 'Almacén / Compras' ? 'Almacen' :
              regRol === 'Mesero / Piso' ? 'Piso' : 'Administracion'
      })

      if (!res.success) {
        setError(res.message)
      }
    } catch (err) {
      console.error(err)
      setError('Ocurrió un error al registrar la cuenta.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-950 relative overflow-hidden px-4 py-8">
      {/* Luces y efectos decorativos de fondo */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md bg-slate-900/70 backdrop-blur-xl border border-slate-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl relative z-10 animate-in fade-in duration-300">
        
        {/* Encabezado */}
        <div className="text-center mb-6">
          <img
            src={brandLogo}
            alt={perfilNegocio?.nombreComercial || "Tío Memo's Pizzería"}
            className="w-24 h-24 rounded-full object-cover mx-auto mb-4 shadow-lg border-2 border-red-500/40 bg-[#faf7f0]"
          />
          <h2 className="text-2xl font-black text-white tracking-tight">
            {isRegister ? 'Crear Cuenta' : "Tío Memo's Pizzería"}
          </h2>
          <p className="text-slate-400 text-xs mt-1.5 font-medium">
            {isRegister
              ? "Regístrate para comenzar a usar CMP Tío Memo's"
              : 'Gestión Integral de Alimentos, Bebidas y Costos'}
          </p>
        </div>

        {/* Mensaje de error general */}
        {error && (
          <div className="mb-5 bg-red-500/10 border border-red-500/20 rounded-2xl p-3.5 flex items-center gap-2.5 text-xs text-red-300 font-semibold animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isRegister ? (
          /* FORMULARIO DE REGISTRO */
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            {activeEmployees.length === 0 && (
              <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-3.5 text-xs text-indigo-300 font-semibold leading-relaxed mb-4">
                ⚠️ No se detectan usuarios en el sistema. Tu cuenta se registrará como <strong>Administrador Principal</strong>.
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                Nombre Completo *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  placeholder="Ej. Miguel Sagrero"
                  required
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3 rounded-xl outline-none font-medium text-sm transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                Correo o Usuario (Opcional)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  placeholder="ejemplo@negocio.com o usuario"
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3 rounded-xl outline-none font-medium text-sm transition-all"
                />
              </div>
            </div>

            {activeEmployees.length > 0 && (
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  Cargo / Rol *
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                  <select
                    value={regRol}
                    onChange={e => setRegRol(e.target.value)}
                    disabled={loading}
                    className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3 rounded-xl outline-none font-medium text-sm transition-all appearance-none cursor-pointer"
                  >
                    <option value="Administrador" className="bg-slate-900 text-white">Administrador (Acceso Total)</option>
                    <option value="Gerente General" className="bg-slate-900 text-white">Gerente General</option>
                    <option value="Chef / Cocina" className="bg-slate-900 text-white">Chef / Cocina</option>
                    <option value="Cajero / Ventas" className="bg-slate-900 text-white">Cajero / Ventas</option>
                    <option value="Almacén / Compras" className="bg-slate-900 text-white">Almacén / Compras</option>
                    <option value="Mesero / Piso" className="bg-slate-900 text-white">Mesero / Piso</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                Contraseña *
              </label>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  placeholder="Mínimo 4 caracteres"
                  required
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-11 py-3 rounded-xl outline-none font-medium text-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword(!showRegPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1 cursor-pointer"
                  tabIndex={-1}
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                Confirmar Contraseña *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  value={regConfirmPassword}
                  onChange={e => setRegConfirmPassword(e.target.value)}
                  placeholder="Repite tu contraseña"
                  required
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3 rounded-xl outline-none font-medium text-sm transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/20 active:scale-[0.98] cursor-pointer text-sm flex items-center justify-center gap-2 mt-6 disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" /> Registrarme y Comenzar
                </>
              )}
            </button>
          </form>
        ) : (
          /* FORMULARIO DE INICIAR SESIÓN */
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                Usuario o Correo
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  list="usuarios-sugeridos"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="Ingresa tu usuario o nombre"
                  required
                  disabled={loading}
                  autoComplete="username"
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3.5 rounded-xl outline-none font-semibold text-sm transition-all"
                />
                <datalist id="usuarios-sugeridos">
                  {activeEmployees.map(emp => (
                    <option key={emp.id} value={emp.nombre}>
                      {emp.rol || emp.rango || 'Colaborador'}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  autoComplete="current-password"
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-11 py-3.5 rounded-xl outline-none font-medium text-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1 cursor-pointer"
                  tabIndex={-1}
                  title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/20 active:scale-[0.98] cursor-pointer text-sm flex items-center justify-center gap-2 mt-6 disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <Lock className="w-4 h-4" /> Iniciar Sesión <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Leyenda inferior: solo permitir registro inicial cuando no hay usuarios */}
        <div className="text-center mt-6 pt-5 border-t border-slate-800/80">
          {canSelfRegister ? (
            isRegister ? (
              <p className="text-xs text-slate-400">
                ¿Ya tienes una cuenta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister(false)
                    setError('')
                  }}
                  className="text-indigo-400 hover:text-indigo-300 font-bold underline transition-colors cursor-pointer ml-1"
                >
                  Inicia sesión
                </button>
              </p>
            ) : (
              <p className="text-xs text-slate-400">
                ¿Aún no tienes una cuenta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsRegister(true)
                    setError('')
                  }}
                  className="text-indigo-400 hover:text-indigo-300 font-bold underline transition-colors cursor-pointer ml-1"
                >
                  Regístrate
                </button>
              </p>
            )
          ) : (
            <p className="text-[11px] text-slate-500 font-medium">
              Acceso privado · Solicita tu usuario y contraseña al Administrador.
            </p>
          )}
        </div>

      </div>
    </div>
  )
}
