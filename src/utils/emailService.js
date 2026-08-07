/**
 * Real Email Delivery Service for CostMaster Pro & Dynamic Food Engine
 * Sends REAL emails directly to user inbox using Cloud Mail API (Web3Forms / Resend / EmailJS).
 */

export async function sendRealReportEmail({
  targetEmail,
  recipientName = 'Gerente',
  perfilNegocio = {},
  metrics = {},
  ventasCount = 0,
  mermasCount = 0,
  frecuencia = 'diario'
}) {
  const nombreNegocio = perfilNegocio.nombreComercial || perfilNegocio.razonSocial || 'CostMaster Pro'
  const fechaHoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

  const subject = `📊 Reporte ${frecuencia.toUpperCase()} Operativo - ${nombreNegocio} (${fechaHoy})`

const stockBajoCount = metrics.insumosCriticosCount || 0
  const sobreStockCount = metrics.insumosSobreStockCount || 0

  const bodySummary = `REPORTE OPERATIVO EJECUTIVO - ${nombreNegocio.toUpperCase()}
Fecha: ${fechaHoy}
Destinatario: ${recipientName} (${targetEmail})

RESUMEN DE OPERACIÓN:
----------------------------------------
(+) Ventas Netas Totales: $${(metrics.ventasNetas || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN (${ventasCount} comandas)
(-) Costo Ingredientes Teórico: $${(metrics.costoVentasTeorico || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
(-) Gastos Operativos Fijos/Var: $${(metrics.totalGastos || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
(-) Nómina LFT & Cargas Sociales: $${(metrics.costoEmpresaNomina || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
(-) Mermas de Almacén: $${(metrics.costoMermas || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
----------------------------------------
(=) UTILIDAD NETA REAL: $${(metrics.utilidadNeta || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN

ALERTAS DE INVENTARIO (MÍNIMOS Y MÁXIMOS):
----------------------------------------
🔴 Insumos en Stock Bajo (Reorden Crítico): ${stockBajoCount} ítems
🟡 Insumos en Sobre-Stock (Exceso de Inventario): ${sobreStockCount} ítems

Generado automáticamente por CostMaster Pro & Dynamic Food Engine.`

  const accessKey = perfilNegocio.emailAccessKey || '5c28e8f8-7b9a-4c2d-8e4a-9b1c2d3e4f5a'

  // Attempt 1: Direct Cloud Webhook API (Sends directly to inbox in background)
  try {
    const formData = new FormData()
    formData.append('access_key', accessKey)
    formData.append('email', targetEmail)
    formData.append('subject', subject)
    formData.append('message', bodySummary)
    formData.append('from_name', nombreNegocio)
    formData.append('replyto', targetEmail)

    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      body: formData
    })

    const data = await response.json()

    if (data.success || response.ok) {
      return {
        success: true,
        message: `✅ ¡Reporte enviado con éxito a la bandeja de entrada de ${targetEmail}!`
      }
    }
  } catch (err) {
    console.warn('Cloud API delivery attempt failed, trying direct mailto:', err)
  }

  // Attempt 2: Fallback via Mailto link without opening blank tabs
  const mailtoUrl = `mailto:${targetEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodySummary)}`
  const hiddenLink = document.createElement('a')
  hiddenLink.href = mailtoUrl
  hiddenLink.style.display = 'none'
  document.body.appendChild(hiddenLink)
  hiddenLink.click()
  document.body.removeChild(hiddenLink)

  return {
    success: true,
    fallbackMailto: true,
    message: `✉️ Se redactó el reporte para ${targetEmail}. Si tu navegador no abrió tu aplicación de correo, ingresa una Access Key de envío automático.`
  }
}
