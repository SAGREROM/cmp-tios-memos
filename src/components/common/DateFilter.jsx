import { useState } from 'react'

export default function DateFilter({ onChange, colorClass = 'focus:ring-blue-400' }) {
  const [filterType, setFilterType] = useState('all')
  const [filterDay, setFilterDay] = useState('')
  const [filterMonth, setFilterMonth] = useState('')
  const [filterYear, setFilterYear] = useState('')
  const [rangeStart, setRangeStart] = useState('')
  const [rangeEnd, setRangeEnd] = useState('')

  function handleTypeChange(type) {
    setFilterType(type)
    if (type === 'all') onChange(null)
  }

  function handleChange(type, val, val2) {
    if (type === 'day') { setFilterDay(val); onChange({ type: 'day', value: val }) }
    if (type === 'month') { setFilterMonth(val); onChange({ type: 'month', value: val }) }
    if (type === 'year') { setFilterYear(val); onChange({ type: 'year', value: val }) }
    if (type === 'range') {
      const start = val !== undefined ? val : rangeStart
      const end = val2 !== undefined ? val2 : rangeEnd
      setRangeStart(start)
      setRangeEnd(end)
      onChange({ type: 'range', start, end })
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-slate-800 font-sans">
      <select
        value={filterType}
        onChange={e => handleTypeChange(e.target.value)}
        className={`text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none bg-white text-slate-800 shadow-sm cursor-pointer ${colorClass}`}
      >
        <option value="all" className="text-slate-900 bg-white font-semibold">📅 Todas las Fechas</option>
        <option value="day" className="text-slate-900 bg-white font-semibold">📆 Día Exacto</option>
        <option value="month" className="text-slate-900 bg-white font-semibold">🗓️ Mes Específico</option>
        <option value="year" className="text-slate-900 bg-white font-semibold">📊 Año Completo</option>
        <option value="range" className="text-slate-900 bg-white font-semibold">⏳ Rango de Fechas (Desde - Hasta)</option>
      </select>

      {filterType === 'day' && (
        <input
          type="date"
          value={filterDay}
          onChange={e => handleChange('day', e.target.value)}
          className={`text-xs font-bold px-3 py-2.5 rounded-xl border border-slate-200 outline-none bg-white text-slate-800 shadow-sm cursor-pointer ${colorClass}`}
        />
      )}

      {filterType === 'month' && (
        <input
          type="month"
          value={filterMonth}
          onChange={e => handleChange('month', e.target.value)}
          className={`text-xs font-bold px-3 py-2.5 rounded-xl border border-slate-200 outline-none bg-white text-slate-800 shadow-sm cursor-pointer ${colorClass}`}
        />
      )}

      {filterType === 'year' && (
        <input
          type="number"
          value={filterYear}
          placeholder="Año (YYYY)"
          onChange={e => handleChange('year', e.target.value)}
          className={`text-xs font-bold px-3 py-2.5 rounded-xl border border-slate-200 outline-none bg-white text-slate-800 shadow-sm w-28 ${colorClass}`}
        />
      )}

      {filterType === 'range' && (
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-sm text-xs font-bold text-slate-700">
          <input
            type="date"
            value={rangeStart}
            onChange={e => handleChange('range', e.target.value, undefined)}
            className="px-2 py-1 bg-transparent text-slate-800 font-bold outline-none cursor-pointer"
          />
          <span className="text-slate-400 font-extrabold">a</span>
          <input
            type="date"
            value={rangeEnd}
            onChange={e => handleChange('range', undefined, e.target.value)}
            className="px-2 py-1 bg-transparent text-slate-800 font-bold outline-none cursor-pointer"
          />
        </div>
      )}
    </div>
  )
}

export function filterByDate(items, dateField, filter) {
  if (!filter) return items
  return items.filter(item => {
    const fecha = item[dateField]
    if (!fecha) return false
    if (filter.type === 'day' && filter.value) return fecha === filter.value
    if (filter.type === 'month' && filter.value) return fecha.startsWith(filter.value)
    if (filter.type === 'year' && filter.value) return fecha.startsWith(filter.value)
    if (filter.type === 'range' && filter.start && filter.end) return fecha >= filter.start && fecha <= filter.end
    return true
  })
}
