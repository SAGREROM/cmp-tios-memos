import { useState, useEffect, useRef } from 'react'
import { useApp } from '../../context/AppContext'
import { Pencil, Camera, Download, Upload, AlertTriangle } from 'lucide-react'

export default function PerfilSection() {
  const {
    perfilNegocio,
    setPerfilNegocio,
    exportarDatos,
    importarDatos,
    showMessage
  } = useApp()

  const [viewOnly, setViewOnly] = useState(true)

  const [nombre, setNombre] = useState('')
  const [razon, setRazon] = useState('')
  const [rfc, setRfc] = useState('')
  const [dir, setDir] = useState('')
  const [tel, setTel] = useState('')
  const [email, setEmail] = useState('')
  const [logo, setLogo] = useState('')
  const [banco, setBanco] = useState('')
  const [comisionBancaria, setComisionBancaria] = useState('0')

  const fileInputRef = useRef(null)
  const importInputRef = useRef(null)

  useEffect(() => {
    setNombre(perfilNegocio.nombreComercial || '')
    setRazon(perfilNegocio.razonSocial || '')
    setRfc(perfilNegocio.rfc || '')
    setDir(perfilNegocio.direccion || '')
    setTel(perfilNegocio.tel || '')
    setEmail(perfilNegocio.email || '')
    setLogo(perfilNegocio.logo || '')
    setBanco(perfilNegocio.banco || '')
    setComisionBancaria((perfilNegocio.comisionBancaria || 0).toString())
  }, [perfilNegocio, viewOnly])

  function handleEdit() {
    setViewOnly(false)
  }

  function handleCancel() {
    setViewOnly(true)
  }

  function handleLogoUpload(e) {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setLogo(event.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  function handleRemoveLogo() {
    setLogo('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleSubmit(e) {
    e.preventDefault()
    const data = {
      nombreComercial: nombre,
      razonSocial: razon,
      rfc,
      direccion: dir,
      tel,
      email,
      logo,
      banco,
      comisionBancaria: parseFloat(comisionBancaria) || 0
    }
    setPerfilNegocio(data)
    showMessage('Perfil guardado.')
    setViewOnly(true)
  }

  function handleImport(e) {
    const file = e.target.files[0]
    if (file) {
      importarDatos(file)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold">Datos de Empresa</h2>
          <p className="text-slate-500">Configuración global e Identidad de Marca PDF.</p>
        </div>
        {viewOnly && (
          <button
            onClick={handleEdit}
            className="bg-slate-900 text-white font-bold px-6 py-3 rounded-xl hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 cursor-pointer"
          >
            <Pencil className="w-4 h-4" /> EDITAR INFORMACIÓN
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Info Form */}
          <div className="lg:col-span-8">
            <div className="glass-card p-8 rounded-3xl">
              <h3 className="font-bold text-xl text-slate-800 mb-6 border-b border-slate-100 pb-4">
                Info Fiscal / Legal
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Nombre Comercial</label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Nombre comercial del restaurante"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-bold transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Razón Social</label>
                  <input
                    type="text"
                    value={razon}
                    onChange={e => setRazon(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Razón Social S.A. de C.V."
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">RFC</label>
                  <input
                    type="text"
                    value={rfc}
                    onChange={e => setRfc(e.target.value.toUpperCase())}
                    disabled={viewOnly}
                    placeholder="RFC de la empresa"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 uppercase transition-colors"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Dirección Corporativa</label>
                  <input
                    type="text"
                    value={dir}
                    onChange={e => setDir(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Calle, No, Colonia, Ciudad"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Teléfono Principal</label>
                  <input
                    type="tel"
                    value={tel}
                    onChange={e => setTel(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Teléfono de contacto"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
                 <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Mail de Ventas</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    disabled={viewOnly}
                    placeholder="correo@negocio.com"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Banco Principal</label>
                  <input
                    type="text"
                    value={banco}
                    onChange={e => setBanco(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Ej. BBVA, Banorte"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-semibold transition-colors"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">Comisión Bancaria Tarjeta (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={comisionBancaria}
                    onChange={e => setComisionBancaria(e.target.value)}
                    disabled={viewOnly}
                    placeholder="Ej. 2.5"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-blue-200 text-slate-700 font-semibold transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Logo Upload Panel */}
          <div className="lg:col-span-4">
            <div className="glass-card p-8 rounded-3xl flex flex-col items-center justify-center text-center h-full">
              <h3 className="font-bold text-xl text-slate-800 mb-2">Logotipo</h3>
              <p className="text-xs text-slate-500 mb-6 font-semibold">Logo Membrete PDF.</p>
              <div
                onClick={() => {
                  if (!viewOnly && fileInputRef.current) {
                    fileInputRef.current.click()
                  }
                }}
                className={`w-48 h-48 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center relative overflow-hidden mb-6 transition-colors group ${
                  viewOnly ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-slate-100'
                }`}
              >
                {logo ? (
                  <img src={logo} alt="Logo" className="absolute inset-0 w-full h-full object-contain p-2 bg-white" />
                ) : (
                  <div className="flex flex-col items-center justify-center">
                    <Camera className="w-8 h-8 mb-2 text-slate-400 group-hover:text-blue-500 transition-colors" />
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400 group-hover:text-blue-500 transition-colors">Subir Imagen</span>
                  </div>
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </div>
              {logo && !viewOnly && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="text-xs font-bold text-slate-400 hover:text-red-500 uppercase tracking-widest mb-6 transition-colors cursor-pointer"
                >
                  Desvincular Logo
                </button>
              )}
            </div>
          </div>

          {/* Actions panel */}
          {!viewOnly && (
            <div className="lg:col-span-12 flex justify-end gap-4">
              <button
                type="button"
                onClick={handleCancel}
                className="bg-slate-200 text-slate-700 font-bold px-10 py-4 rounded-xl hover:bg-slate-300 transition-all shadow-sm cursor-pointer"
              >
                CANCELAR
              </button>
              <button
                type="submit"
                className="bg-blue-600 text-white font-bold px-10 py-4 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 cursor-pointer"
              >
                APLICAR CAMBIOS
              </button>
            </div>
          )}

          {/* System Backups */}
          <div className="lg:col-span-12">
            <div className="glass-card p-8 rounded-3xl border-t-4 border-slate-800 shadow-lg">
              <h3 className="font-bold text-xl text-slate-800 mb-2">Archivos Sistema (Copia de Seguridad)</h3>
              <p className="text-sm text-slate-500 mb-6 font-semibold">
                Importe y Exporte JSON crudos de su BD completa. Ideal para migraciones Offline.
              </p>
              <div className="flex flex-wrap gap-4 mb-4">
                <button
                  type="button"
                  onClick={exportarDatos}
                  className="bg-slate-900 text-white font-bold px-8 py-3 rounded-xl hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> DESCARGAR RESPALDO
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (importInputRef.current) {
                      importInputRef.current.click()
                    }
                  }}
                  className="bg-white border border-slate-300 text-slate-700 font-bold px-8 py-3 rounded-xl hover:bg-slate-50 transition-all shadow-sm flex items-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" /> CARGAR RESPALDO (.json)
                </button>
                <input
                  type="file"
                  ref={importInputRef}
                  accept=".json"
                  className="hidden"
                  onChange={handleImport}
                />
              </div>
              <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-lg border border-amber-200 inline-flex items-center font-medium">
                <AlertTriangle className="w-4 h-4 mr-2 text-amber-600 flex-shrink-0" /> <span><b>Cuidado:</b> Importar reescribe su memoria actual local al instante.</span>
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
