const STOP_WORDS = new Set([
  'kg', 'kilo', 'kilos', 'gr', 'g', 'lt', 'l', 'ml', 'pz', 'pza', 'pzas', 'piezas',
  'cartera', '30pz', 'mz', 'manojo', 'caja', 'cajas', 'botella', 'lb', 'bolsa', 'bolsas',
  'paq', 'paquete', 'de', 'del', 'con', 'sin', 'para', 'el', 'la', 'los', 'las', 'un',
  'una', 'en', 'por', 'n/a', 'fresco', 'saladett', 'compras'
])

/**
 * Extracts meaningful lowercase keywords from a product or ingredient name.
 */
export function extractCoreWords(nameStr) {
  if (!nameStr) return []
  return nameStr
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñ\s]/gi, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOP_WORDS.has(w))
}
