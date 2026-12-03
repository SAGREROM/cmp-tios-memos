import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { Lock, User, Key, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react'
import logoTioMemos from '../../assets/logo-tio-memos.jpg'

export default function LoginScreen() {
  const { login, showMessage, perfilNegocio } = useApp()
  const brandLogo = perfilNegocio?.logo || logoTioMemos

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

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
            {perfilNegocio?.nombreComercial || "Tío Memo's Pizzería"}
          </h2>
          <p className="text-slate-400 text-xs mt-1.5 font-medium">
            Gestión Integral de Alimentos, Bebidas y Costos
          </p>
        </div>

        {/* Mensaje de error general */}
        {error && (
          <div className="mb-5 bg-red-500/10 border border-red-500/20 rounded-2xl p-3.5 flex items-center gap-2.5 text-xs text-red-300 font-semibold animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* FORMULARIO DE INICIAR SESIÓN */}
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
              Usuario o Correo
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Ingresa tu usuario o nombre"
                required
                disabled={loading}
                autoComplete="username"
                className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3.5 rounded-xl outline-none font-medium text-sm transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Key className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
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

        <div className="text-center mt-6 pt-5 border-t border-slate-800/80">
          <p className="text-[11px] text-slate-500 font-medium">
            Acceso privado · Solicita tu usuario y contraseña al Administrador.
          </p>
        </div>
      </div>
    </div>
  )
}
