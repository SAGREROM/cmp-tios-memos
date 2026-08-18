import { useState, useEffect, useMemo } from 'react'
import { useApp } from '../../context/AppContext'
import {
  Monitor,
  Clock,
  CheckCircle2,
  AlertCircle,
  Play,
  Check,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Utensils,
  Flame,
  Coffee,
  Sparkles,
  Filter,
  RefreshCw,
  ChefHat
} from 'lucide-react'
import { doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../../firebase'

export default function KdsSection() {
  const {
    areas = [],
    comandas = [],
    productos = [],
    subRecetas = [],
    showMessage
  } = useApp()

  // KDS Active Areas (areas with kdsActivo !== false)
  const activeKdsAreas = useMemo(() => {
    return areas.filter(a => a.kdsActivo !== false)
  }, [areas])

  // Current selected Area tab
  const [selectedArea, setSelectedArea] = useState('')

  useEffect(() => {
    if (activeKdsAreas.length > 0 && (!selectedArea || !activeKdsAreas.some(a => a.nombre === selectedArea))) {
      setSelectedArea(activeKdsAreas[0].nombre)
    }
  }, [activeKdsAreas, selectedArea])

  // Filter Status tab: 'todos' | 'pendiente' | 'preparando' | 'listo'
  const [filterEstado, setFilterEstado] = useState('todos')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [now, setNow] = useState(Date.now())

  // Sync isFullscreen with native document fullscreen events (e.g. ESC key)
  useEffect(() => {
    const handleFSChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFSChange)
    return () => document.removeEventListener('fullscreenchange', handleFSChange)
  }, [])

  // Real-time clock tick for elapsed order timers
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Fullscreen toggle handler
  function toggleKdsFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => console.error(err))
      setIsFullscreen(true)
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(err => console.error(err))
      }
      setIsFullscreen(false)
    }
  }

  // Audio chime alert helper using Web Audio API synthesizer (no external assets needed)
  function playKdsBeep() {
    if (!soundEnabled) return
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, ctx.currentTime) // A5 note
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3)
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.3)
    } catch (e) {
      console.warn('Audio play prevented:', e)
    }
  }

  // Update item or ticket status in Firestore
  async function updateItemStatus(comandaId, itemIndex, newEstado) {
    try {
      const comanda = comandas.find(c => c.id === comandaId)
      if (!comanda) return

      const updatedItems = (comanda.items || []).map((item, idx) => {
        if (idx === itemIndex) {
          return { ...item, estado: newEstado, horaCambio: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
        }
        return item
      })

      // Check item states
      const allEntregado = updatedItems.every(i => i.estado === 'entregado')
      const allDone = updatedItems.every(i => i.estado === 'listo' || i.estado === 'entregado')
      const hasPreparing = updatedItems.some(i => i.estado === 'preparando')

      let ticketEstado = comanda.estado || 'pendiente'
      if (allEntregado) ticketEstado = 'entregado'
      else if (allDone) ticketEstado = 'listo'
      else if (hasPreparing) ticketEstado = 'preparando'

      await updateDoc(doc(db, 'comandas', comandaId), {
        items: updatedItems,
        estado: ticketEstado
      }).catch(async () => {
        // Fallback setDoc
        await setDoc(doc(db, 'comandas', comandaId), {
          ...comanda,
          items: updatedItems,
          estado: ticketEstado
        })
      })

      if (newEstado === 'listo') {
        playKdsBeep()
      }
    } catch (err) {
      console.error('Error al actualizar estado en KDS:', err)
      showMessage('Ocurrió un error al actualizar la comanda.', 'error')
    }
  }

  // Batch update all items in a ticket for the current area
  async function updateAllTicketItems(comandaId, newEstado) {
    try {
      const comanda = comandas.find(c => c.id === comandaId)
      if (!comanda) return

      const updatedItems = (comanda.items || []).map(item => {
        const itemProd = productos.find(p => p.id === item.prodId || p.nombre === item.nombre)
        const itemArea = item.area || itemProd?.area || 'Cocina'
        if (itemArea === selectedArea) {
          return { ...item, estado: newEstado, horaCambio: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
        }
        return item
      })

      const allEntregado = updatedItems.every(i => i.estado === 'entregado')
      const allDone = updatedItems.every(i => i.estado === 'listo' || i.estado === 'entregado')
      const hasPreparing = updatedItems.some(i => i.estado === 'preparando')

      let ticketEstado = comanda.estado || 'pendiente'
      if (allEntregado) ticketEstado = 'entregado'
      else if (allDone) ticketEstado = 'listo'
      else if (hasPreparing) ticketEstado = 'preparando'

      await updateDoc(doc(db, 'comandas', comandaId), {
        items: updatedItems,
        estado: ticketEstado
      }).catch(async () => {
        await setDoc(doc(db, 'comandas', comandaId), {
          ...comanda,
          items: updatedItems,
          estado: ticketEstado
        })
      })

      if (newEstado === 'listo') playKdsBeep()
      showMessage(`Comanda #${comanda.folio || comanda.mesa || ''} actualizada a ${newEstado.toUpperCase()}.`, 'success')
    } catch (err) {
      console.error('Error batch updating ticket:', err)
    }
  }

  // Calculate elapsed time formatted (mm:ss)
  function getElapsedTime(timestampVal, horaStr) {
    let startMs = now
    if (timestampVal) {
      const parsedMs = typeof timestampVal === 'number' ? timestampVal : (timestampVal.seconds ? timestampVal.seconds * 1000 : new Date(timestampVal).getTime())
      if (!isNaN(parsedMs) && parsedMs > 0) startMs = parsedMs
    } else if (horaStr && typeof horaStr === 'string') {
      const parts = horaStr.split(':')
      if (parts.length >= 2) {
        const d = new Date()
        const h = parseInt(parts[0], 10)
        const m = parseInt(parts[1], 10)
        if (!isNaN(h) && !isNaN(m)) {
          d.setHours(h, m, 0, 0)
          startMs = d.getTime()
        }
      }
    }
    const safeStart = isNaN(startMs) ? now : startMs
    const diffMs = Math.max(0, now - safeStart)
    const totalSecs = Math.floor(diffMs / 1000)
    const mins = isNaN(totalSecs) ? 0 : Math.floor(totalSecs / 60)
    const secs = isNaN(totalSecs) ? 0 : (totalSecs % 60)
    return {
      formatted: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      mins: isNaN(mins) ? 0 : mins,
      totalSecs: isNaN(totalSecs) ? 0 : totalSecs
    }
  }

  // Filter tickets for current selected area
  const areaComandas = useMemo(() => {
    if (!selectedArea) return []
    return comandas.filter(c => {
      // Must contain at least 1 item matching selectedArea
      const areaItems = (c.items || []).filter(item => {
        const itemProd = productos.find(p => p.id === item.prodId || p.nombre === item.nombre)
        const itemArea = item.area || itemProd?.area || 'Cocina'
        return itemArea === selectedArea
      })
      if (areaItems.length === 0) return false

      // Check if all items for THIS area are already delivered
      const allAreaItemsDelivered = areaItems.every(i => i.estado === 'entregado')
      if (allAreaItemsDelivered) return false

      // Filter status
      if (filterEstado === 'todos') {
        return c.estado !== 'entregado' && c.estado !== 'archivado'
      }
      return c.estado === filterEstado
    })
  }, [comandas, selectedArea, productos, filterEstado])

  if (activeKdsAreas.length === 0) {
    return (
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 shadow-sm space-y-4 max-w-xl mx-auto my-12">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <Monitor className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-extrabold text-slate-800">No hay Pantallas KDS Activas</h3>
        <p className="text-sm text-slate-500 font-medium">
          Para utilizar la pantalla de comandas en vivo (KDS), habilite el switch <b>KDS Pantalla</b> en una o más áreas operativas (Cocina, Barra, etc.) en la sección de <b>Perfil / Configuración de Áreas</b>.
        </p>
      </div>
    )
  }

  return (
    <div className={`space-y-6 animate-in ${isFullscreen ? 'fixed inset-0 z-50 bg-slate-950 p-6 overflow-y-auto' : ''}`}>
      {/* Top Header & Navigation Bar */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-slate-900 text-white p-6 rounded-3xl shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 rounded-2xl text-white shadow-md">
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">
              KDS Pantalla de Cocina & Barra
            </h2>
            <p className="text-xs text-slate-400 font-semibold">
              Control de comandas en tiempo real por área operativa.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              soundEnabled ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
            title="Activar / Desactivar Sonido de Alerta de Nuevos Pedidos"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{soundEnabled ? 'Sonido ON' : 'Mute'}</span>
          </button>

          {/* Fullscreen / Menu Toggle */}
          <button
            onClick={toggleKdsFullscreen}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer border shadow-md ${
              isFullscreen 
                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-400' 
                : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
            }`}
            title={isFullscreen ? 'Salir de Pantalla Completa y volver a la Barra Lateral' : 'Maximizar a Pantalla Completa'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span>{isFullscreen ? '◀ Volver a la Barra Lateral' : 'Pantalla Completa KDS'}</span>
          </button>
        </div>
      </div>

      {/* Tabs by Active KDS Area */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-3">
        {/* Areas Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1">
          {activeKdsAreas.map(area => {
            const isSelected = area.nombre === selectedArea
            const areaTicketsCount = comandas.filter(c => {
              if (c.estado === 'entregado' || c.estado === 'archivado') return false
              const areaItems = (c.items || []).filter(item => {
                const itemProd = productos.find(p => p.id === item.prodId || p.nombre === item.nombre)
                const itemArea = item.area || itemProd?.area || 'Cocina'
                return itemArea === area.nombre
              })
              if (areaItems.length === 0) return false
              const allAreaItemsDelivered = areaItems.every(i => i.estado === 'entregado')
              return !allAreaItemsDelivered
            }).length

            return (
              <button
                key={area.id}
                onClick={() => setSelectedArea(area.nombre)}
                className={`px-5 py-3 rounded-2xl font-black text-sm transition-all flex items-center gap-2.5 cursor-pointer whitespace-nowrap ${
                  isSelected 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 scale-105' 
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Monitor className="w-4 h-4" />
                <span>{area.nombre}</span>
                {areaTicketsCount > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                    isSelected ? 'bg-white text-indigo-700' : 'bg-indigo-100 text-indigo-700'
                  }`}>
                    {areaTicketsCount}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 text-xs font-bold">
          <button
            onClick={() => setFilterEstado('todos')}
            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
              filterEstado === 'todos' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Todos
          </button>
          <button
            onClick={() => setFilterEstado('pendiente')}
            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
              filterEstado === 'pendiente' ? 'bg-amber-500 text-white shadow-xs' : 'text-amber-700 hover:bg-amber-100'
            }`}
          >
            Pendientes
          </button>
          <button
            onClick={() => setFilterEstado('preparando')}
            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
              filterEstado === 'preparando' ? 'bg-indigo-600 text-white shadow-xs' : 'text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            En Preparación
          </button>
          <button
            onClick={() => setFilterEstado('listo')}
            className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
              filterEstado === 'listo' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            Listos
          </button>
        </div>
      </div>

      {/* Tickets Display Grid */}
      {areaComandas.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-2xs space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h4 className="text-lg font-bold text-slate-800">¡Pantalla {selectedArea} al día!</h4>
          <p className="text-xs text-slate-400 font-semibold max-w-md mx-auto">
            No hay comandas pendientes ni en preparación registradas para la área de <b>{selectedArea}</b> en este momento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {areaComandas.map(comanda => {
            const itemsArea = (comanda.items || []).filter(item => {
              const itemProd = productos.find(p => p.id === item.prodId || p.nombre === item.nombre)
              const itemArea = item.area || itemProd?.area || 'Cocina'
              return itemArea === selectedArea
            })

            const elapsed = getElapsedTime(comanda.timestamp || comanda.createdAt, comanda.hora)
            const isDelayed = elapsed.mins >= 15
            const isWarning = elapsed.mins >= 10 && elapsed.mins < 15

            const allItemsReady = itemsArea.every(i => i.estado === 'listo')
            const isPreparing = itemsArea.some(i => i.estado === 'preparando')

            let ticketBorder = 'border-amber-400 bg-amber-50/20'
            let badgeBg = 'bg-amber-100 text-amber-800 border-amber-300'
            let statusLabel = 'PENDIENTE'

            if (allItemsReady) {
              ticketBorder = 'border-emerald-500 bg-emerald-50/20'
              badgeBg = 'bg-emerald-100 text-emerald-800 border-emerald-300'
              statusLabel = 'LISTO PARA SERVIR'
            } else if (isPreparing) {
              ticketBorder = 'border-indigo-500 bg-indigo-50/20'
              badgeBg = 'bg-indigo-100 text-indigo-800 border-indigo-300'
              statusLabel = 'EN PREPARACIÓN'
            }

            return (
              <div
                key={comanda.id}
                className={`rounded-3xl border-2 shadow-lg bg-white overflow-hidden flex flex-col justify-between transition-all ${ticketBorder} ${
                  isDelayed ? 'ring-4 ring-rose-500/50 animate-pulse' : ''
                }`}
              >
                {/* Ticket Top Header */}
                <div className="p-4 bg-slate-900 text-white flex justify-between items-center border-b border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-lg text-amber-400">
                        {comanda.mesa ? `Mesa: ${comanda.mesa}` : `Ticket #${comanda.folio || comanda.id.slice(-4)}`}
                      </span>
                      {comanda.tipo && (
                        <span className="px-2 py-0.5 rounded text-[9px] font-extrabold uppercase bg-slate-800 text-slate-300 border border-slate-700">
                          {comanda.tipo}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 block font-semibold">
                      Mesero: {comanda.mesero || 'General'} | Hora: {comanda.hora || 'Reciente'}
                    </span>
                  </div>

                  {/* Elapsed Timer Counter */}
                  <div className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-sm ${
                    isDelayed 
                      ? 'bg-rose-600 text-white animate-bounce' 
                      : (isWarning ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-emerald-400')
                  }`}>
                    <Clock className="w-3.5 h-3.5" />
                    <span>{elapsed.formatted}</span>
                  </div>
                </div>

                {/* Status Sub-Header */}
                <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex justify-between items-center">
                  <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold border tracking-wider uppercase ${badgeBg}`}>
                    {statusLabel}
                  </span>
                  <span className="text-[10px] text-slate-500 font-bold uppercase">
                    {itemsArea.length} item(s) en {selectedArea}
                  </span>
                </div>

                {/* Order Line Items List */}
                <div className="p-4 space-y-3 flex-1 overflow-y-auto max-h-[300px]">
                  {itemsArea.map((item, idx) => {
                    const originalIdx = (comanda.items || []).findIndex(i => i === item)
                    const itemState = item.estado || 'pendiente'
                    const isItemDone = itemState === 'listo'
                    const isItemPrep = itemState === 'preparando'

                    return (
                      <div
                        key={idx}
                        onClick={() => updateItemStatus(comanda.id, originalIdx, isItemDone ? 'pendiente' : (isItemPrep ? 'listo' : 'preparando'))}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer flex justify-between items-start gap-3 ${
                          isItemDone 
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950' 
                            : (isItemPrep ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950' : 'bg-slate-50 border-slate-200 hover:bg-slate-100')
                        }`}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-slate-900 text-white font-black text-xs flex items-center justify-center flex-shrink-0">
                              {item.qty || item.cantidad || 1}x
                            </span>
                            <span className={`font-extrabold text-sm ${isItemDone ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                              {item.nombre || item.name}
                            </span>
                          </div>
                          {item.notas && (
                            <p className="text-xs font-bold text-amber-700 mt-1 pl-8 bg-amber-50 p-1.5 rounded-lg border border-amber-200">
                              ⚠️ Nota: {item.notas}
                            </p>
                          )}
                        </div>

                        {/* Individual Item Action Checkbox */}
                        <div className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all ${
                          isItemDone 
                            ? 'bg-emerald-600 text-white shadow-sm' 
                            : (isItemPrep ? 'bg-indigo-600 text-white shadow-sm' : 'border-2 border-slate-300 bg-white text-transparent')
                        }`}>
                          <Check className="w-4 h-4 stroke-[3]" />
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Ticket Action Footer */}
                <div className="p-4 bg-slate-50 border-t border-slate-200 grid grid-cols-2 gap-2">
                  {!isPreparing && !allItemsReady && (
                    <button
                      onClick={() => updateAllTicketItems(comanda.id, 'preparando')}
                      className="col-span-2 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" /> INICIAR PREPARACIÓN
                    </button>
                  )}

                  {isPreparing && !allItemsReady && (
                    <button
                      onClick={() => updateAllTicketItems(comanda.id, 'listo')}
                      className="col-span-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" /> MARCAR TODO LISTO
                    </button>
                  )}

                  {allItemsReady && (
                    <button
                      onClick={() => updateAllTicketItems(comanda.id, 'entregado')}
                      className="col-span-2 py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" /> DESPACHAR / ENTREGAR
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
