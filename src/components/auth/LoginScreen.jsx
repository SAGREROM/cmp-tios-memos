import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { Lock, User, Key, Shield, UserCheck } from 'lucide-react'

export default function LoginScreen() {
  const { empleados, login, registrarPrimerAdmin, showMessage } = useApp()
  const [isAdminRegister, setIsAdminRegister] = useState(empleados.length === 0)
  
  // Login fields
  const [selectedUser, setSelectedUser] = useState('')
  const [password, setPassword] = useState('')
  
  // Registration fields (for initial admin)
  const [regName, setRegName] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirmPassword, setRegConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const activeEmployees = empleados.filter(e => e.estatus === 'activo')

  async function handleLoginSubmit(e) {
    e.preventDefault()
    if (!selectedUser) {
      showMessage('Seleccione un usuario de la lista.')
      return
    }
    if (!password) {
      showMessage('Ingrese su contraseña.')
      return
    }
    
    setLoading(true)
    const res = login(selectedUser, password)
    setLoading(false)
    
    if (res.success) {
      showMessage(`¡Bienvenido de vuelta, ${res.user.nombre}!`, 'success')
    } else {
      showMessage(res.message, 'error')
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault()
    if (!regName.trim()) {
      showMessage('Ingrese el nombre completo.')
      return
    }
    if (regPassword.length < 4) {
      showMessage('La contraseña debe tener al menos 4 caracteres.')
      return
    }
    if (regPassword !== regConfirmPassword) {
      showMessage('Las contraseñas no coinciden.')
      return
    }

    setLoading(true)
    try {
      await registrarPrimerAdmin(regName, regPassword)
    } catch (err) {
      console.error(err)
      showMessage('Error al registrar administrador inicial.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-950 relative overflow-hidden px-4">
      {/* Premium background decorations */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[120px]"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[120px]"></div>
      
      <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-8 shadow-2xl relative z-10 animate-in fade-in duration-300">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-500/20">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">CostMaster Pro</h2>
          <p className="text-slate-400 text-xs mt-1.5 font-medium">Gestión Integral de Alimentos, Bebidas y Costos</p>
        </div>

        {isAdminRegister ? (
          /* REGISTRO ADMINISTRADOR INICIAL */
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-4 text-xs text-indigo-300 font-semibold leading-relaxed mb-6">
              ⚠️ No se detectan usuarios en el sistema. Registre el Administrador Inicial para comenzar a utilizar CostMaster Pro.
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Nombre Completo</label>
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
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Contraseña Administrador</label>
              <div className="relative">
                <Key className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3 rounded-xl outline-none font-medium text-sm transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Confirmar Contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={regConfirmPassword}
                  onChange={e => setRegConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3 rounded-xl outline-none font-medium text-sm transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/10 active:scale-[0.98] cursor-pointer text-sm flex items-center justify-center gap-2 mt-6"
            >
              <UserCheck className="w-4 h-4" /> Registrar Administrador
            </button>
          </form>
        ) : (
          /* LOGIN PRINCIPAL */
          <form onSubmit={handleLoginSubmit} className="space-y-5">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Seleccionar Usuario</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <select
                  value={selectedUser}
                  onChange={e => setSelectedUser(e.target.value)}
                  required
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3.5 rounded-xl outline-none font-semibold text-sm transition-all appearance-none cursor-pointer"
                >
                  <option value="" className="text-slate-600 bg-slate-900">-- Seleccione su cuenta --</option>
                  {activeEmployees.map(emp => (
                    <option key={emp.id} value={emp.nombre} className="text-white bg-slate-900 uppercase">
                      {emp.nombre} ({emp.rango || 'cajero'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-white pl-11 pr-4 py-3.5 rounded-xl outline-none font-medium text-sm transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/10 active:scale-[0.98] cursor-pointer text-sm flex items-center justify-center gap-2 mt-6"
            >
              <Lock className="w-4 h-4" /> Iniciar Sesión
            </button>
            
            {activeEmployees.length === 0 && (
              <div className="text-center mt-4">
                <button
                  type="button"
                  onClick={() => setIsAdminRegister(true)}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold underline cursor-pointer"
                >
                  Registrar Administrador Inicial
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
