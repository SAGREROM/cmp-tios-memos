export function formatCurrency(num) {
  return (parseFloat(num) || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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
    default: return 'bg-slate-100 text-slate-700';
  }
}

export function formatDateES(dateStr) {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const GRUPOS = ['Proteinas', 'Mariscos', 'Abarrotes', 'Lacteos', 'Vegetales', 'Bebidas'];
export const UNIDADES = ['kg', 'gr', 'lt', 'ml', 'pz', 'oz'];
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
