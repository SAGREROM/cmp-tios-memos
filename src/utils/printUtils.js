import { formatCurrency } from './formatters';

function getPrintContainer() {
  return document.getElementById('print-container');
}

export function printDataTable(tableContainerId, title) {
  const container = document.getElementById(tableContainerId);
  if (!container) return;
  const table = container.querySelector('table');
  if (!table) return;

  const printContainer = getPrintContainer();
  printContainer.innerHTML = `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      <h1 style="font-size: 20px; margin-bottom: 20px;">${title}</h1>
      ${table.outerHTML}
    </div>`;
  printContainer.style.display = 'block';
  setTimeout(() => {
    window.print();
    printContainer.style.display = 'none';
  }, 300);
}

export function exportTableToExcel(tableContainerId, filename) {
  const container = document.getElementById(tableContainerId);
  if (!container) return;
  const table = container.querySelector('table');
  if (!table) return;

  let csv = [];
  const rows = table.querySelectorAll('tr');
  rows.forEach(row => {
    const cols = row.querySelectorAll('td, th');
    const rowData = [];
    cols.forEach(col => rowData.push('"' + col.textContent.trim().replace(/"/g, '""') + '"'));
    csv.push(rowData.join(','));
  });

  const csvString = csv.join('\n');
  const blob = new Blob(['﻿' + csvString], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function printCotizacion(eventoData, productos, servicios, perfilNegocio) {
  const ev = eventoData;
  if (!ev || !ev.items || ev.items.length === 0) return;
  const printContainer = getPrintContainer();

  const clientName = ev.cliente && ev.cliente.trim() !== '' ? ev.cliente : 'Cliente General';
  const dateObj = ev.fecha ? new Date(ev.fecha) : new Date();
  const localDate = new Date(dateObj.getTime() + Math.abs(dateObj.getTimezoneOffset() * 60000));
  const dateStr = localDate.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });

  const descuentoPct = ev.descuento ? parseFloat(ev.descuento) : 0;
  const impuestoPct = ev.impuesto ? parseFloat(ev.impuesto) : 0;
  const servicioPct = ev.servicio ? parseFloat(ev.servicio) : 0;

  const rows = ev.items.map(item => {
    let nombreProd = 'Eliminado', precioProd = 0, isServ = false;
    if (item.itemType === 'serv') {
      const s = servicios.find(x => x.id === item.prodId);
      if (s) { nombreProd = s.nombre; precioProd = s.precio || 0; isServ = true; }
    } else {
      const p = productos.find(x => x.id === item.prodId);
      if (p) { nombreProd = p.nombre; precioProd = p.precio || 0; }
    }
    const itemDesc = item.descuento || 0;
    const subtotalOriginal = precioProd * item.qty;
    const subtotal = subtotalOriginal * (1 - itemDesc / 100);
    const tagServ = isServ ? ' <span style="font-size:10px; color:#888;">[Servicio]</span>' : '';
    const tagDesc = itemDesc > 0 ? ` <span style="font-size:10px; color:#d32f2f; font-weight:bold;">(-${itemDesc}% desc)</span>` : '';
    return `<tr><td style="padding:10px;border-bottom:1px solid #ddd;text-align:left;">${nombreProd}${tagServ}${tagDesc}</td><td style="padding:10px;border-bottom:1px solid #ddd;text-align:center;">${item.qty}</td><td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;">$${formatCurrency(precioProd)}</td><td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-weight:bold;">$${formatCurrency(subtotal)}</td></tr>`;
  }).join('');

  let subtotalGeneral = ev.items.reduce((sum, item) => {
    let precio = 0;
    if (item.itemType === 'serv') { const s = servicios.find(x => x.id === item.prodId); if (s) precio = s.precio || 0; }
    else { const p = productos.find(x => x.id === item.prodId); if (p) precio = p.precio || 0; }
    const itemDesc = item.descuento || 0;
    return sum + ((precio * item.qty) * (1 - itemDesc / 100));
  }, 0);

  const descuentoMonto = subtotalGeneral * (descuentoPct / 100);
  const subtotalDesc = subtotalGeneral - descuentoMonto;
  const impuestoMonto = subtotalDesc * (impuestoPct / 100);
  const servicioMonto = subtotalDesc * (servicioPct / 100);
  const totalGeneral = subtotalDesc + impuestoMonto + servicioMonto;

  const negocioNombre = perfilNegocio.nombreComercial || 'CostMaster Pro';
  const negocioLogo = perfilNegocio.logo ? `<img src="${perfilNegocio.logo}" style="max-height:80px;max-width:200px;margin-bottom:15px;object-fit:contain;">` : '';
  const negocioLegal = perfilNegocio.razonSocial ? `<p style="margin:2px 0;font-size:12px;color:#555;">${perfilNegocio.razonSocial} ${perfilNegocio.rfc ? '| RFC: ' + perfilNegocio.rfc : ''}</p>` : '';
  const negocioDir = perfilNegocio.direccion ? `<p style="margin:2px 0;font-size:12px;color:#555;">${perfilNegocio.direccion}</p>` : '';
  const negocioContacto = (perfilNegocio.tel || perfilNegocio.email) ? `<p style="margin:2px 0;font-size:12px;color:#555;">${perfilNegocio.tel ? 'Tel: ' + perfilNegocio.tel : ''} ${perfilNegocio.email ? '| ' + perfilNegocio.email : ''}</p>` : '';

  const metodoPagoStr = ev.metodoPago === 'tarjeta' ? 'Tarjeta' : ev.metodoPago === 'transferencia' ? 'Transferencia Bancaria' : 'Efectivo';

  printContainer.innerHTML = `
    <div style="font-family:Arial,sans-serif;color:#333;max-width:800px;margin:0 auto;padding:15px;">
      <table style="width:100%;border-bottom:2px solid #000;padding-bottom:20px;margin-bottom:30px;">
        <tr><td style="vertical-align:top;width:50%;">${negocioLogo}<h1 style="font-size:20px;font-weight:bold;margin:0 0 5px 0;text-transform:uppercase;">${negocioNombre}</h1>${negocioLegal}${negocioDir}${negocioContacto}</td>
        <td style="vertical-align:top;text-align:right;width:50%;"><h2 style="font-size:26px;font-weight:bold;margin:0 0 15px 0;text-transform:uppercase;">Cotizacion</h2>
          <table style="width:auto;margin-left:auto;font-size:12px;"><tr><td style="padding:3px 8px 3px 0;font-weight:bold;text-align:right;color:#555;">Folio:</td><td style="text-align:right;font-weight:bold;">${ev.folio || 'N/A'}</td></tr><tr><td style="padding:3px 8px 3px 0;font-weight:bold;text-align:right;color:#555;">Fecha:</td><td style="text-align:right;">${dateStr}</td></tr></table></td></tr>
      </table>
      <table style="width:100%;margin-bottom:30px;font-size:13px;">
        <tr><td style="width:50%;vertical-align:top;padding-right:15px;"><div style="border:1px solid #ccc;padding:15px;"><h3 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #ccc;padding-bottom:5px;color:#555;">Datos del Cliente</h3><p style="font-size:14px;font-weight:bold;">${clientName}</p>${ev.email ? `<p>${ev.email}</p>` : ''}${ev.tel ? `<p>Tel: ${ev.tel}</p>` : ''}</div></td>
        <td style="width:50%;vertical-align:top;padding-left:15px;"><div style="border:1px solid #ccc;padding:15px;"><h3 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #ccc;padding-bottom:5px;color:#555;">Detalles del Evento</h3>${ev.tipo ? `<p><strong>Tipo:</strong> ${ev.tipo}</p>` : ''}${ev.pax ? `<p><strong>Asistentes:</strong> ${ev.pax}</p>` : ''}${ev.direccion ? `<p><strong>Lugar:</strong> ${ev.direccion}</p>` : ''}<p><strong>Método de Pago:</strong> ${metodoPagoStr}</p></div></td></tr>
      </table>
      <table style="width:100%;border-collapse:collapse;margin-bottom:30px;font-size:13px;">
        <thead><tr><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:left;text-transform:uppercase;">Descripcion</th><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:center;width:10%;text-transform:uppercase;">Cant.</th><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:right;width:20%;text-transform:uppercase;">P. Unitario</th><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:right;width:20%;text-transform:uppercase;">Importe</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <table style="width:100%;font-size:13px;">
        <tr><td style="width:50%;"></td><td><table style="width:100%;">
          <tr><td style="padding:6px 10px;text-align:right;font-weight:bold;color:#555;">Subtotal:</td><td style="padding:6px 10px;text-align:right;width:120px;">$${formatCurrency(subtotalGeneral)}</td></tr>
          ${descuentoPct > 0 ? `<tr><td style="padding:6px 10px;text-align:right;font-weight:bold;color:#d32f2f;">Descuento (${descuentoPct}%):</td><td style="padding:6px 10px;text-align:right;color:#d32f2f;">-$${formatCurrency(descuentoMonto)}</td></tr>` : ''}
          ${impuestoPct > 0 ? `<tr><td style="padding:6px 10px;text-align:right;font-weight:bold;color:#555;">Impuestos (${impuestoPct}%):</td><td style="padding:6px 10px;text-align:right;">$${formatCurrency(impuestoMonto)}</td></tr>` : ''}
          ${servicioPct > 0 ? `<tr><td style="padding:6px 10px;text-align:right;font-weight:bold;color:#555;">Servicio (${servicioPct}%):</td><td style="padding:6px 10px;text-align:right;">$${formatCurrency(servicioMonto)}</td></tr>` : ''}
          <tr><td style="padding:15px 10px;text-align:right;font-weight:bold;font-size:16px;border-top:2px solid #000;">TOTAL:</td><td style="padding:15px 10px;text-align:right;font-weight:bold;font-size:18px;border-top:2px solid #000;">$${formatCurrency(totalGeneral)}</td></tr>
        </table></td></tr>
      </table>
      <div style="margin-top:60px;padding-top:15px;border-top:1px solid #ccc;text-align:center;color:#555;font-size:11px;"><p><strong>Condiciones:</strong> Cotizacion valida por 15 dias.</p></div>
    </div>`;
  printContainer.style.display = 'block';
  setTimeout(() => { window.print(); printContainer.style.display = 'none'; }, 500);
}

export function printListaCompras(neededData, totalCosto, titleText, subtitleText, insumos, perfilNegocio) {
  const printContainer = getPrintContainer();
  const keys = Object.keys(neededData).sort((a, b) => {
    const insA = insumos.find(i => i.id === a)?.nombre || '';
    const insB = insumos.find(i => i.id === b)?.nombre || '';
    return insA.localeCompare(insB);
  });

  let rows = keys.map(insId => {
    const ins = insumos.find(i => i.id === insId);
    if (!ins) return '';
    const qty = neededData[insId];
    const estCosto = qty * (ins.costo || 0);
    return `<tr><td style="padding:10px;border-bottom:1px solid #ddd;">${ins.nombre}</td><td style="padding:10px;border-bottom:1px solid #ddd;text-align:center;">${qty.toFixed(2)} ${ins.unidad}</td><td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;">$${formatCurrency(ins.costo)}</td><td style="padding:10px;border-bottom:1px solid #ddd;text-align:right;font-weight:bold;">$${formatCurrency(estCosto)}</td></tr>`;
  }).join('');

  if (keys.length === 0) rows = '<tr><td colspan="4" style="padding:20px;text-align:center;color:#777;">No hay ingredientes calculables.</td></tr>';

  const negocioNombre = perfilNegocio.nombreComercial || 'CostMaster Pro';
  const printDate = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });

  printContainer.innerHTML = `
    <div style="font-family:Arial,sans-serif;max-width:800px;margin:0 auto;padding:15px;">
      <div style="border-bottom:2px solid #000;padding-bottom:10px;margin-bottom:20px;">
        <p style="font-size:12px;text-transform:uppercase;color:#666;margin:0 0 3px 0;">${negocioNombre}</p>
        <h1 style="font-size:22px;font-weight:bold;margin:0;text-transform:uppercase;">${titleText}</h1>
        <p style="margin:5px 0 0 0;font-size:13px;color:#555;">${subtitleText}</p>
        <p style="margin:2px 0 0 0;font-size:11px;color:#888;">Fecha: ${printDate}</p>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead><tr><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:left;text-transform:uppercase;">Insumo</th><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:center;width:15%;text-transform:uppercase;">Cantidad</th><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:right;width:20%;text-transform:uppercase;">Costo Unit.</th><th style="padding:10px;background:#f5f5f5;border-top:1px solid #000;border-bottom:1px solid #000;text-align:right;width:20%;text-transform:uppercase;">Costo Est.</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="3" style="padding:15px 10px;text-align:right;font-weight:bold;font-size:14px;border-top:2px solid #000;">TOTAL ESTIMADO:</td><td style="padding:15px 10px;text-align:right;font-weight:bold;font-size:18px;color:#d32f2f;border-top:2px solid #000;">$${formatCurrency(totalCosto)}</td></tr></tfoot>
      </table>
    </div>`;
  printContainer.style.display = 'block';
  setTimeout(() => { window.print(); printContainer.style.display = 'none'; }, 300);
}
