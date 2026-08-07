/**
 * Utilidades para cálculo avanzado de comisiones bancarias y de agregadores de pago.
 * Soporta cuota fija por transacción ($), porcentaje (%), IVA sobre comisiones (16%),
 * reglas por tipo de tarjeta y escalas por volumen de ventas mensual.
 */

export const TIPOS_TARJETA_DEFAULT = [
  { id: 'general', nombre: 'Todas las tarjetas (General)' },
  { id: 'debito', nombre: 'Tarjeta de Débito' },
  { id: 'credito', nombre: 'Tarjeta de Crédito' },
  { id: 'amex', nombre: 'American Express' },
  { id: 'internacional', nombre: 'Tarjetas Internacionales' }
]

/**
 * Obtiene la terminal bancaria predeterminada o la primera disponible.
 */
export function getTerminalPredeterminada(perfilNegocio) {
  const config = perfilNegocio?.configComisionesBancarias || perfilNegocio?.configComisiones
  const terminales = config?.terminales || []
  if (terminales.length === 0) return null

  const defaultId = config?.terminalPredeterminadaId
  const foundDefault = terminales.find(t => t.id === defaultId)
  return foundDefault || terminales[0]
}

/**
 * Calcula la comisión bancaria detallada para un monto de venta dado.
 *
 * @param {number} monto - Monto cobrado
 * @param {Object} options - Parámetros de cálculo
 * @param {string} [options.metodoPago] - 'tarjeta', 'efectivo', 'transferencia', etc.
 * @param {string} [options.tipoTarjeta] - 'debito', 'credito', 'amex', 'general'
 * @param {Object} [options.terminal] - Objeto terminal bancaria específica
 * @param {Object} [options.perfilNegocio] - Perfil de negocio global
 * @param {number} [options.volumenVentasMes] - Volumen acumulado de ventas en el mes
 * @returns {Object} Desglose completo de la comisión
 */
export function calculateBankFee(monto = 0, options = {}) {
  const amount = parseFloat(monto) || 0
  const {
    metodoPago = 'tarjeta',
    tipoTarjeta = 'general',
    terminal: inputTerminal,
    perfilNegocio,
    volumenVentasMes = 0
  } = options

  // Si el método no es tarjeta o el monto es 0, comisión es 0
  if (metodoPago !== 'tarjeta' && metodoPago !== 'card' && amount <= 0) {
    return {
      monto: amount,
      porcentaje: 0,
      cuotaFija: 0,
      comisionPorcentajeMonto: 0,
      subtotalComision: 0,
      ivaComision: 0,
      totalComision: 0,
      netoRecibido: amount,
      tasaEfectivaPct: 0,
      terminalNombre: 'N/A'
    }
  }

  const config = perfilNegocio?.configComisionesBancarias || perfilNegocio?.configComisiones
  const terminal = inputTerminal || getTerminalPredeterminada(perfilNegocio)

  // FALLBACK MODO SIMPLE (Si no hay terminales configuradas)
  if (!terminal) {
    const fallbackPct = parseFloat(perfilNegocio?.comisionBancaria || 0)
    const comisionPorcentajeMonto = (amount * fallbackPct) / 100
    return {
      monto: amount,
      porcentaje: fallbackPct,
      cuotaFija: 0,
      comisionPorcentajeMonto,
      subtotalComision: comisionPorcentajeMonto,
      ivaComision: 0,
      totalComision: comisionPorcentajeMonto,
      netoRecibido: amount - comisionPorcentajeMonto,
      tasaEfectivaPct: fallbackPct,
      terminalNombre: 'Tasa Global'
    }
  }

  let porcentaje = 0
  let cuotaFija = 0
  const aplicaIva = terminal.aplicaIva !== undefined ? terminal.aplicaIva : true

  // 1. Verificar si la terminal usa escalas por volumen mensual
  if (terminal.aplicaVolumen && Array.isArray(terminal.escalasVolumen) && terminal.escalasVolumen.length > 0) {
    // Buscar la escala correspondiente al volumen del mes
    const escalaCoincidente = terminal.escalasVolumen.find(e => {
      const desde = parseFloat(e.montoDesde) || 0
      const hasta = parseFloat(e.montoHasta) || Infinity
      return volumenVentasMes >= desde && (hasta === 0 || volumenVentasMes <= hasta)
    }) || terminal.escalasVolumen[0]

    // Buscar regla dentro de la escala por tipo de tarjeta
    const reglaCard = (escalaCoincidente.reglas || []).find(r => r.tipoTarjeta === tipoTarjeta) ||
                      (escalaCoincidente.reglas || []).find(r => r.tipoTarjeta === 'general') ||
                      escalaCoincidente.reglas?.[0]

    if (reglaCard) {
      porcentaje = parseFloat(reglaCard.porcentaje) || 0
      cuotaFija = parseFloat(reglaCard.cuotaFija) || 0
    }
  } else {
    // 2. Tarifa plana estándar o por tipo de tarjeta
    const reglas = terminal.reglas || []
    const reglaCard = reglas.find(r => r.tipoTarjeta === tipoTarjeta) ||
                      reglas.find(r => r.tipoTarjeta === 'general') ||
                      reglas[0]

    if (reglaCard) {
      porcentaje = parseFloat(reglaCard.porcentaje) || 0
      cuotaFija = parseFloat(reglaCard.cuotaFija) || 0
    } else {
      porcentaje = parseFloat(terminal.porcentajeDefault || 0)
      cuotaFija = parseFloat(terminal.cuotaFijaDefault || 0)
    }
  }

  // CÁLCULO FÓRMULA BANCARIA
  const comisionPorcentajeMonto = (amount * porcentaje) / 100
  const subtotalComision = comisionPorcentajeMonto + cuotaFija
  const ivaComision = aplicaIva ? subtotalComision * 0.16 : 0
  const totalComision = subtotalComision + ivaComision
  const netoRecibido = amount - totalComision
  const tasaEfectivaPct = amount > 0 ? (totalComision / amount) * 100 : 0

  return {
    monto: amount,
    porcentaje: Math.round(porcentaje * 1000) / 1000,
    cuotaFija: Math.round(cuotaFija * 100) / 100,
    comisionPorcentajeMonto: Math.round(comisionPorcentajeMonto * 100) / 100,
    subtotalComision: Math.round(subtotalComision * 100) / 100,
    ivaComision: Math.round(ivaComision * 100) / 100,
    totalComision: Math.round(totalComision * 100) / 100,
    netoRecibido: Math.round(netoRecibido * 100) / 100,
    tasaEfectivaPct: Math.round(tasaEfectivaPct * 100) / 100,
    terminalNombre: terminal.nombre || 'Terminal Bancaria'
  }
}
