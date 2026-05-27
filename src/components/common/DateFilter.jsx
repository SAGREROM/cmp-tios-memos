import { useState } from 'react'

export default function DateFilter({ onChange, colorClass = 'focus:ring-blue-200' }) {
  const [filterType, setFilterType] = useState('all')
  const [filterDay, setFilterDay] = useState('')
  const [filterMonth, setFilterMonth] = useState('')
  const [filterYear, setFilterYear] = useState('')

  function handleTypeChange(type) {
    setFilterType(type)
    if (type === 'all') onChange(null)
  }

  function handleChange(type, val) {
    if (type === 'day') { setFilterDay(val); onChange({ type: 'day', value: val }) }
    if (type === 'month') { setFilterMonth(val); onChange({ type: 'month', value: val }) }
    if (type === 'year') { setFilterYear(val); onChange({ type: 'year', value: val }) }
  }

  return (
    <div className="flex items-center gap-2">
      <select value={filterType} onChange={e => handleTypeChange(e.target.value)}
        className={`text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none ${colorClass} bg-white`}>
        <option value="all">Todas las fechas</option>
        <option value="day">Dia exacto</option>
        <option value="month">Mes Especifico</option>
        <option value="year">Ano Completo</option>
      </select>
      {filterType === 'day' && (
        <input type="date" value={filterDay} onChange={e => handleChange('day', e.target.value)}
          className={`text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none ${colorClass}`} />
      )}
      {filterType === 'month' && (
        <input type="month" value={filterMonth} onChange={e => handleChange('month', e.target.value)}
          className={`text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none ${colorClass}`} />
      )}
      {filterType === 'year' && (
        <input type="number" value={filterYear} placeholder="Ano" onChange={e => handleChange('year', e.target.value)}
          className={`text-xs px-3 py-2 rounded-lg border border-slate-200 outline-none ${colorClass} w-24`} />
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
    return true
  })
}
