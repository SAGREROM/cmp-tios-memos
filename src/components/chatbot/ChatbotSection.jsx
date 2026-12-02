import { useState, useEffect, useRef, useCallback } from 'react'
import { useApp } from '../../context/AppContext'
import { toolDeclarations, executeTool } from './chatbotTools'
import {
  Bot, Sparkles, Send, Trash2, Lightbulb, TrendingUp, DollarSign,
  AlertTriangle, HelpCircle, Package, ShoppingCart, ChefHat, Loader2,
  CheckCircle2, XCircle, Wrench
} from 'lucide-react'

const MAX_TOOL_ROUNDS = 6

export default function ChatbotSection() {
  const appCtx = useApp()
  const {
    insumos, productos, subRecetas, gastos, compras, ventasLog,
    perfilNegocio, proveedores, presentaciones, servicios, eventos,
    showMessage,
    fetchVentasLog, fetchCompras, fetchGastos,
  } = appCtx

  // Load transactional data needed for chatbot analysis
  useEffect(() => {
    fetchVentasLog()
    fetchCompras()
    fetchGastos()
  }, [fetchVentasLog, fetchCompras, fetchGastos])

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      text: "¡Hola! Soy **CMP Tío Memo's AI**, tu asistente inteligente. Puedo ayudarte a:\n\n- **Crear, editar y eliminar** insumos, productos, sub-recetas, proveedores, compras, gastos, ventas, servicios y eventos\n- **Analizar** costos, márgenes, food cost y rentabilidad\n- **Generar reportes** financieros y de ventas\n\nSimplemente dime qué necesitas en lenguaje natural. Por ejemplo:\n*\"Agrega un insumo de Filete de Res a $350 el kg\"* o *\"¿Cuáles productos tienen food cost mayor al 35%?\"*",
      timestamp: new Date(),
      actions: [],
    }
  ])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [conversationHistory, setConversationHistory] = useState([])
  const messagesEndRef = useRef(null)

  const [localApiKey, setLocalApiKey] = useState(() => localStorage.getItem('cmp_gemini_api_key') || '')
  const fallbackClientKey = import.meta.env.VITE_GEMINI_API_KEY || localApiKey
  const initialConfigured = Boolean(import.meta.env.GEMINI_CONFIGURED || fallbackClientKey)
  const initialModel = import.meta.env.GEMINI_MODEL || import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash'

  const [serverStatus, setServerStatus] = useState({
    configured: initialConfigured,
    model: initialModel,
  })

  useEffect(() => {
    // Static hosts like GitHub Pages do not expose /api/gemini serverless functions
    if (window.location.hostname.endsWith('github.io')) return

    let cancelled = false
    fetch('/api/gemini')
      .then(async (res) => {
        if (!res.ok) return null
        const contentType = res.headers.get('content-type') || ''
        if (!contentType.includes('application/json')) return null
        return res.json()
      })
      .then((data) => {
        if (!cancelled && data && typeof data.configured === 'boolean') {
          setServerStatus({
            configured: data.configured || Boolean(fallbackClientKey),
            model: data.model || initialModel,
          })
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [fallbackClientKey, initialModel])

  const systemModel = serverStatus.model
  const isKeySaved = serverStatus.configured

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const buildSystemPrompt = useCallback(() => {
    const perfil = perfilNegocio || {}
    const stats = {
      insumos: insumos.length,
      productos: productos.length,
      subRecetas: subRecetas.length,
      proveedores: proveedores.length,
      servicios: servicios.length,
      eventos: eventos.length,
      compras: compras.length,
      gastos: gastos.length,
      ventas: ventasLog.length,
    }
    const totalVentas = ventasLog.reduce((s, v) => s + (v.total || 0), 0)
    const totalGastos = gastos.reduce((s, g) => s + (g.monto || 0), 0)
    const totalCompras = compras.reduce((s, c) => s + (c.total || 0), 0)

    return `Eres CostMaster AI, el asistente inteligente de CostMaster Pro — una plataforma de gestión de costos gastronómicos.

PERFIL DEL NEGOCIO:
- Nombre: ${perfil.nombre || 'Sin configurar'}
- Concepto: ${perfil.concepto || 'Gastronomía'}
- Divisa: ${perfil.divisa || 'MXN'}

ESTADO ACTUAL DE LA BASE DE DATOS:
- ${stats.insumos} insumos, ${stats.productos} productos, ${stats.subRecetas} sub-recetas
- ${stats.proveedores} proveedores, ${stats.servicios} servicios, ${stats.eventos} eventos
- ${stats.compras} compras, ${stats.gastos} gastos, ${stats.ventas} ventas registradas
- Ventas totales: $${totalVentas.toFixed(2)}, Gastos totales: $${totalGastos.toFixed(2)}, Compras totales: $${totalCompras.toFixed(2)}

INSTRUCCIONES:
1. Usa las herramientas (functions) disponibles para ejecutar acciones CRUD y generar análisis.
2. Cuando el usuario pida crear algo y falten datos obligatorios, PREGÚNTALE los datos faltantes en lugar de inventarlos.
3. Antes de ELIMINAR cualquier cosa, confirma con el usuario.
4. Para acciones que modifican datos (crear, editar, eliminar), siempre confirma el resultado al usuario.
5. Responde siempre en español, de forma profesional, concisa y accionable.
6. Usa markdown para formatear: **negritas**, listas con -, tablas cuando sea útil.
7. Para búsquedas por nombre, usa las funciones list_* para encontrar elementos.
8. Cuando reportes datos financieros, formatea números como moneda con 2 decimales.
9. Si necesitas encadenar varias operaciones, hazlas una por una y reporta el progreso.`
  }, [insumos, productos, subRecetas, proveedores, servicios, eventos, compras, gastos, ventasLog, perfilNegocio])

  const parseMarkdown = (text) => {
    if (!text) return ''
    let html = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>')
    html = html.replace(/```([\s\S]*?)```/g, '<pre class="bg-slate-800 text-white p-3 rounded-lg my-2 font-mono text-xs overflow-x-auto">$1</pre>')
    html = html.replace(/`(.*?)`/g, '<code class="bg-slate-100 text-red-600 px-1 rounded font-mono text-xs">$1</code>')

    html = html.split('\n').map(line => {
      const trimmed = line.trim()
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return `<li class="ml-4 list-disc my-1">${trimmed.substring(2)}</li>`
      }
      if (/^\d+\.\s/.test(trimmed)) {
        return `<li class="ml-4 list-decimal my-1">${trimmed.replace(/^\d+\.\s/, '')}</li>`
      }
      return line
    }).join('\n')

    html = html.split('\n').map(line => {
      if (line.trim() === '') return '<div class="h-2"></div>'
      if (line.startsWith('<li') || line.startsWith('<pre') || line.startsWith('<div')) return line
      return `<p class="my-1 leading-relaxed">${line}</p>`
    }).join('\n')

    return html
  }

  const callGeminiWithTools = async (history) => {
    const payload = {
      model: systemModel,
      contents: history,
      systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
      tools: [{ functionDeclarations: toolDeclarations }],
      toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
    }

    if (!window.location.hostname.endsWith('github.io')) {
      const proxyResponse = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const contentType = proxyResponse.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        const data = await proxyResponse.json().catch(() => ({}))
        if (!proxyResponse.ok) {
          throw new Error(data?.error?.message || `Error ${proxyResponse.status} de la API de Gemini`)
        }
        return data
      }
    }

    if (fallbackClientKey) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${systemModel}:generateContent?key=${fallbackClientKey.trim()}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: payload.contents,
            systemInstruction: payload.systemInstruction,
            tools: payload.tools,
            toolConfig: payload.toolConfig,
          }),
        }
      )

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData?.error?.message || `Error ${response.status} de la API de Gemini`)
      }

      return response.json()
    }

    throw new Error(`No se pudo conectar con el servicio de IA (código ${proxyResponse.status}).`)
  }

  const handleSendMessage = async (textToSend) => {
    const queryText = textToSend || inputValue
    if (!queryText.trim()) return
    if (!textToSend) setInputValue('')

    const userMsg = {
      id: 'msg_' + Date.now(),
      sender: 'user',
      text: queryText,
      timestamp: new Date(),
      actions: [],
    }
    setMessages(prev => [...prev, userMsg])
    setIsLoading(true)

    try {
      if (!isKeySaved) {
        await new Promise(r => setTimeout(r, 800))
        setMessages(prev => [...prev, {
          id: 'reply_' + Date.now(), sender: 'bot', timestamp: new Date(), actions: [],
          text: '⚠️ **API Key no configurada**\n\nPara usar el asistente con todas sus capacidades (crear insumos, generar reportes, etc.), configura la variable `GEMINI_API_KEY` en tu archivo `.env` o en las variables de entorno de Vercel.\n\nPuedes obtener una clave gratuita en [Google AI Studio](https://aistudio.google.com/).',
        }])
        setIsLoading(false)
        return
      }

      const newHistory = [
        ...conversationHistory,
        { role: 'user', parts: [{ text: queryText }] },
      ]

      let currentHistory = [...newHistory]
      let executedActions = []
      let finalText = ''

      for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
        const data = await callGeminiWithTools(currentHistory)
        const candidate = data.candidates?.[0]
        if (!candidate?.content?.parts) break

        const parts = candidate.content.parts
        currentHistory.push({ role: 'model', parts })

        const functionCalls = parts.filter(p => p.functionCall)
        const textParts = parts.filter(p => p.text).map(p => p.text).join('\n')

        if (functionCalls.length === 0) {
          finalText = textParts
          break
        }

        const functionResponses = []
        for (const fc of functionCalls) {
          const { name, args } = fc.functionCall
          const actionEntry = { tool: name, args: { ...args }, status: 'running' }
          executedActions.push(actionEntry)

          setMessages(prev => {
            const last = prev[prev.length - 1]
            if (last?.id === 'actions_progress') {
              return [...prev.slice(0, -1), { ...last, actions: [...executedActions] }]
            }
            return [...prev, {
              id: 'actions_progress', sender: 'bot', text: '',
              timestamp: new Date(), actions: [...executedActions],
            }]
          })

          try {
            const result = await executeTool(name, args || {}, appCtx)
            actionEntry.status = result.success ? 'success' : 'error'
            actionEntry.message = result.message
            functionResponses.push({
              functionResponse: { name, response: result },
            })
          } catch (err) {
            actionEntry.status = 'error'
            actionEntry.message = err.message
            functionResponses.push({
              functionResponse: { name, response: { success: false, message: err.message } },
            })
          }

          setMessages(prev => {
            const idx = prev.findIndex(m => m.id === 'actions_progress')
            if (idx >= 0) {
              const updated = [...prev]
              updated[idx] = { ...updated[idx], actions: [...executedActions] }
              return updated
            }
            return prev
          })
        }

        currentHistory.push({ role: 'user', parts: functionResponses })

        if (textParts) {
          finalText = textParts
        }
      }

      setMessages(prev => prev.filter(m => m.id !== 'actions_progress'))

      setMessages(prev => [...prev, {
        id: 'reply_' + Date.now(),
        sender: 'bot',
        text: finalText || 'Listo, las acciones se ejecutaron correctamente.',
        timestamp: new Date(),
        actions: executedActions,
      }])

      setConversationHistory(currentHistory)

    } catch (error) {
      console.error('Chatbot error:', error)
      setMessages(prev => prev.filter(m => m.id !== 'actions_progress'))
      setMessages(prev => [...prev, {
        id: 'error_' + Date.now(), sender: 'bot', timestamp: new Date(), actions: [],
        text: `**Error al procesar tu solicitud:**\n${error.message}\n\nPor favor verifica tu conexión y la validez de tu API Key.`,
      }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleClearHistory = () => {
    setMessages([{
      id: 'welcome', sender: 'bot', timestamp: new Date(), actions: [],
      text: 'Historial borrado. ¡Hola de nuevo! ¿En qué te puedo ayudar?',
    }])
    setConversationHistory([])
    showMessage('Conversación reiniciada.')
  }

  const suggestedQueries = [
    { title: 'Nuevo insumo', desc: 'Agrega un ingrediente', icon: Package, color: 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100', query: 'Quiero agregar un nuevo insumo' },
    { title: 'Alertas Food Cost', desc: 'Productos con costo > 35%', icon: AlertTriangle, color: 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100', query: '¿Qué productos tienen un Food Cost mayor al 35%?' },
    { title: 'Registrar venta', desc: 'Agrega una venta rápida', icon: ShoppingCart, color: 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100', query: 'Quiero registrar una venta' },
    { title: 'Crear producto', desc: 'Nuevo platillo del menú', icon: ChefHat, color: 'bg-purple-50 text-purple-600 border-purple-200 hover:bg-purple-100', query: 'Quiero crear un nuevo producto para el menú' },
    { title: 'Reporte financiero', desc: 'Resumen de ingresos y egresos', icon: TrendingUp, color: 'bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100', query: 'Genera un reporte financiero completo de mi negocio' },
    { title: 'Matriz BCG', desc: 'Clasificar productos', icon: Lightbulb, color: 'bg-cyan-50 text-cyan-600 border-cyan-200 hover:bg-cyan-100', query: 'Haz un análisis de rentabilidad BCG de mis productos' },
  ]

  const toolDisplayName = (name) => {
    const map = {
      add_insumo: 'Crear insumo', update_insumo: 'Actualizar insumo', delete_insumo: 'Eliminar insumo', list_insumos: 'Listar insumos',
      add_proveedor: 'Crear proveedor', update_proveedor: 'Actualizar proveedor', delete_proveedor: 'Eliminar proveedor', list_proveedores: 'Listar proveedores',
      add_presentacion: 'Crear presentación', delete_presentacion: 'Eliminar presentación',
      add_subreceta: 'Crear sub-receta', delete_subreceta: 'Eliminar sub-receta', list_subrecetas: 'Listar sub-recetas',
      add_producto: 'Crear producto', update_producto: 'Actualizar producto', delete_producto: 'Eliminar producto', list_productos: 'Listar productos',
      add_compra: 'Registrar compra', delete_compra: 'Eliminar compra', list_compras: 'Listar compras',
      add_gasto: 'Registrar gasto', delete_gasto: 'Eliminar gasto', list_gastos: 'Listar gastos',
      add_venta: 'Registrar venta', delete_venta: 'Eliminar venta', list_ventas: 'Listar ventas',
      add_servicio: 'Crear servicio', delete_servicio: 'Eliminar servicio', list_servicios: 'Listar servicios',
      add_evento: 'Crear evento', list_eventos: 'Listar eventos',
      reporte_financiero: 'Reporte financiero', analisis_food_cost: 'Análisis food cost',
      analisis_ventas: 'Análisis de ventas', analisis_rentabilidad: 'Análisis BCG',
    }
    return map[name] || name
  }

  return (
    <section className="section-content animate-in lg:h-[calc(100vh-80px)] h-[600px] flex flex-col">
      {/* Header */}
      <div className="mb-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900 text-white p-6 rounded-3xl shadow-lg relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="z-10 flex items-center gap-4">
          <div className="bg-amber-500 p-3 rounded-2xl shadow-lg">
            <Bot className="w-8 h-8 text-slate-900" />
          </div>
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              CostMaster AI
              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] uppercase font-bold tracking-widest px-2.5 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1">
                <Wrench className="w-3 h-3" />
                Function Calling
              </span>
              <span className="bg-amber-500/20 text-amber-400 text-[10px] uppercase font-bold tracking-widest px-2.5 py-1 rounded-full border border-amber-500/30 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                {systemModel}
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Crea, edita, elimina y analiza todo tu negocio con lenguaje natural.</p>
          </div>
        </div>
      </div>

      {/* Main Chat */}
      <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-3xl shadow-sm flex flex-col lg:flex-row overflow-hidden">

        {/* Sidebar */}
        <div className="w-full lg:w-80 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 p-6 flex flex-col gap-4 overflow-y-auto">
          <div>
            <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-slate-400" />
              Acciones Rápidas
            </h4>
            <p className="text-[11px] text-slate-500">Toca una acción o escribe lo que necesites.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            {suggestedQueries.map((sug, idx) => {
              const QIcon = sug.icon
              return (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(sug.query)}
                  disabled={isLoading}
                  className={`w-full p-4 text-left border rounded-2xl transition-all duration-300 disabled:opacity-50 flex gap-3 ${sug.color} hover:scale-[1.02] shadow-sm`}
                >
                  <div className="p-2 bg-white rounded-xl shadow-sm self-start">
                    <QIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs block mb-0.5">{sug.title}</span>
                    <span className="text-[10px] opacity-80 block leading-tight">{sug.desc}</span>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="mt-auto pt-6 border-t border-slate-200 hidden lg:block">
            <div className="bg-slate-100/50 p-4 rounded-2xl border border-slate-200/50">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Capacidades</span>
              <ul className="text-[10px] text-slate-500 space-y-1">
                <li>• CRUD completo de todas las entidades</li>
                <li>• Reportes financieros y de ventas</li>
                <li>• Análisis de food cost y Matriz BCG</li>
                <li>• Búsqueda inteligente por nombre</li>
                <li>• Conversación con memoria de contexto</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Chat area */}
        <div className="flex-1 flex flex-col min-h-0">

          {/* Status bar */}
          <div className="bg-slate-50 border-b border-slate-200 px-6 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-2.5 h-2.5 rounded-full ${isKeySaved ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
              <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                {isKeySaved ? `IA Activa — ${insumos.length} insumos, ${productos.length} productos` : 'API Key no configurada'}
              </span>
            </div>
            <button
              onClick={handleClearHistory}
              className="text-slate-400 hover:text-red-500 transition-colors text-xs font-bold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((msg) => {
              const isBot = msg.sender === 'bot'
              return (
                <div key={msg.id} className={`flex gap-3 max-w-[88%] ${isBot ? 'mr-auto' : 'ml-auto flex-row-reverse'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm ${isBot ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-white'}`}>
                    {isBot ? <Bot className="w-4 h-4" /> : <span className="text-xs font-bold">U</span>}
                  </div>
                  <div className={`p-4 rounded-3xl ${isBot ? 'bg-slate-100 text-slate-800 rounded-tl-sm border border-slate-200/50' : 'bg-amber-100 text-slate-800 rounded-tr-sm'}`}>
                    {/* Actions executed */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mb-3 space-y-1.5">
                        {msg.actions.map((action, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-[11px] bg-white/70 px-3 py-1.5 rounded-xl border border-slate-200/50">
                            {action.status === 'running' && <Loader2 className="w-3 h-3 text-blue-500 animate-spin flex-shrink-0" />}
                            {action.status === 'success' && <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />}
                            {action.status === 'error' && <XCircle className="w-3 h-3 text-red-500 flex-shrink-0" />}
                            <span className="font-semibold text-slate-600">{toolDisplayName(action.tool)}</span>
                            {action.message && (
                              <span className="text-slate-400 truncate max-w-[200px]">— {action.message}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.text && (
                      <div className="text-sm markdown-body" dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.text) }} />
                    )}
                    <span className="text-[9px] text-slate-400 mt-2 block text-right font-medium">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              )
            })}

            {isLoading && (
              <div className="flex gap-3 max-w-[88%] mr-auto">
                <div className="w-8 h-8 rounded-full bg-amber-500 text-slate-900 flex items-center justify-center shadow-sm">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-slate-100 text-slate-800 p-4 rounded-3xl rounded-tl-sm border border-slate-200/50 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />
                  <span className="text-xs font-bold text-slate-500">Procesando...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => { e.preventDefault(); handleSendMessage() }}
            className="p-4 border-t border-slate-200 bg-slate-50 flex gap-3 items-center"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={isLoading ? 'Procesando...' : 'Escribe lo que necesitas: crear, buscar, analizar...'}
              disabled={isLoading}
              className="flex-1 bg-white border border-slate-200 px-5 py-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-amber-200 transition-all text-sm text-slate-700 shadow-sm"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="bg-amber-500 text-slate-900 p-3.5 rounded-2xl hover:bg-amber-600 transition-colors shadow-md disabled:opacity-30 flex-shrink-0"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
