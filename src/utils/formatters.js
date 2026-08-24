export function safeParseFloat(num) {
  if (num === undefined || num === null || num === '') return 0;
  if (typeof num === 'number') return isNaN(num) ? 0 : num;
  const str = String(num).replace(/,/g, '').replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(str);
  return isNaN(parsed) ? 0 : parsed;
}

export function formatCurrency(num, decimals = 2) {
  const val = safeParseFloat(num);
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatNumber(num, minDecimals = 0, maxDecimals = 2) {
  const val = safeParseFloat(num);
  return val.toLocaleString('en-US', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatPercentage(num, decimals = 2) {
  const val = safeParseFloat(num);
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }) + '%';
}

export function formatInputNumber(val) {
  if (val === undefined || val === null || val === '') return '';
  const str = val.toString().replace(/[^0-9.]/g, '');
  if (!str) return '';
  const parts = str.split('.');
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (parts.length > 1) {
    return `${integerPart}.${parts[1].slice(0, 4)}`;
  }
  return integerPart;
}

export function getYYYYMM(dateStr) {
  if (!dateStr) return '';
  return dateStr.substring(0, 7);
}

export function getGroupBadgeClass(grupo) {
  switch (grupo) {
    case 'Proteinas': return 'bg-red-100 text-red-700';
    case 'Mariscos': return 'bg-cyan-100 text-cyan-700';
    case 'Abarrotes': return 'bg-amber-100 text-amber-700';
    case 'Lacteos': return 'bg-blue-100 text-blue-700';
    case 'Vegetales': return 'bg-emerald-100 text-emerald-700';
    case 'Bebidas': return 'bg-purple-100 text-purple-700';
    case 'Empaque y Desechable': return 'bg-orange-100 text-orange-700 border border-orange-200';
    default: return 'bg-slate-100 text-slate-700';
  }
}

export function formatDateES(dateInput) {
  if (!dateInput) return '-';
  if (dateInput instanceof Date) {
    const yyyy = dateInput.getFullYear();
    const mm = String(dateInput.getMonth() + 1).padStart(2, '0');
    const dd = String(dateInput.getDate()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy}`;
  }
  let str = String(dateInput);
  if (str.includes('T')) str = str.split('T')[0];
  const parts = str.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return str;
}

export const GRUPOS = ['Proteinas', 'Mariscos', 'Abarrotes', 'Lacteos', 'Vegetales', 'Bebidas', 'Empaque y Desechable'];
export const CONCEPTOS_FINANCIEROS = [
  'Alimentos',
  'Bebidas',
  'Limpieza y Sanitización',
  'Empaque y Desechables',
  'Equipo y Utensilios',
  'Mantenimiento y Operación',
  'Administración',
  'Varios / Otros'
];
export const UNIDADES = ['kg', 'gr', 'lt', 'ml', 'pz', 'oz'];
export const ALERGENOS = [
  { id: 'gluten', label: 'Gluten', icon: '🌾', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { id: 'lacteos', label: 'Lácteos', icon: '🥛', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { id: 'mariscos', label: 'Mariscos / Crustáceos', icon: '🦐', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { id: 'frutos_secos', label: 'Frutos Secos / Nuez', icon: '🥜', color: 'bg-amber-150 text-amber-900 border-amber-400' },
  { id: 'huevo', label: 'Huevo', icon: '🥚', color: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  { id: 'soya', label: 'Soya', icon: '🌱', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { id: 'pescado', label: 'Pescado', icon: '🐟', color: 'bg-cyan-100 text-cyan-800 border-cyan-300' },
  { id: 'vegano', label: 'Apto Vegano', icon: '🍃', color: 'bg-green-100 text-green-800 border-green-300' },
  { id: 'vegetariano', label: 'Apto Vegetariano', icon: '🥗', color: 'bg-teal-100 text-teal-800 border-teal-300' }
];

export function getFoodCostStatus(foodCostPct, targetPct = 30) {
  const pct = parseFloat(foodCostPct) || 0;
  if (pct <= 0) {
    return { level: 'none', label: 'Sin Costo', badge: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
  if (pct <= targetPct - 2) {
    return { level: 'excellent', label: `Excelente (${pct.toFixed(1)}%)`, badge: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  }
  if (pct <= targetPct + 5) {
    return { level: 'acceptable', label: `Aceptable (${pct.toFixed(1)}%)`, badge: 'bg-amber-100 text-amber-800 border-amber-300' };
  }
  return { level: 'high', label: `Alto (${pct.toFixed(1)}%)`, badge: 'bg-rose-100 text-rose-800 border-rose-300' };
}

export const TIPOS_EVENTO = [
  { value: '', label: 'Seleccionar Ramo...' },
  { value: 'Cumpleanos', label: 'Cumpleanos / BDay' },
  { value: 'Brunch', label: 'Coffee Break / Brunch' },
  { value: 'Cena Maridaje', label: 'Maridaje o Carta Abierta' },
  { value: 'Aniversario', label: 'Especiales / Romance' },
  { value: 'Convivencia', label: 'Networking / Corporativo' },
  { value: 'Catering', label: 'Produccion Catering / Box' },
  { value: 'Boda', label: 'Nupcial VIP' },
  { value: 'Otro', label: 'Sin clasificar' },
];

export const CATEGORIAS_GASTO = {
  Fijo: [
    'Nómina Fija y Cargas Sociales LFT',
    'Renta del local y Mantenimiento de Inmueble',
    'Licencias y Permisos (Alcohol, Salubridad, Protección Civil)',
    'Servicios de Telefonía e Internet',
    'Suscripciones de Software (POS, Facturación, Música)',
    'Honorarios Profesionales (Contador, Abogado, Asesores)',
    'Seguros (Responsabilidad Civil, Incendios y Contenidos)',
    'Servicios Recurrentes (Fumigación, Trampa de Grasa, Alarma)',
    'Otro Gasto Fijo'
  ],
  Variable: [
    'Servicios Públicos Operativos (Gas, Luz, Agua)',
    'Productos de Limpieza e Higiene (Detergentes, Papel, Lavandería)',
    'Mantenimiento y Repuestos (Equipos, Loza, Cristalería, Cubiertos)',
    'Publicidad y Marketing Directo (Redes Sociales y Promociones)',
    'Otro Gasto Variable'
  ]
};
