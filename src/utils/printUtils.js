import { formatCurrency } from './formatters';
import { getDisplayFolio } from '../context/AppContext';

function getPrintContainer() {
  return document.getElementById('print-container');
}

export function printDataTable(tableContainerId, title, options = {}) {
  const container = document.getElementById(tableContainerId);
  if (!container) return;
  const table = container.querySelector('table');
  if (!table) return;

  const tableClone = table.cloneNode(true);

  // Remove elements with class no-print, print-hide, interactive elements
  tableClone.querySelectorAll('.no-print, .print-hide, button, svg, script, style').forEach(el => el.remove());

  // Replace inputs and selects with text content
  tableClone.querySelectorAll('input, select, textarea').forEach(input => {
    let val = '';
    if (input.tagName.toLowerCase() === 'select') {
      val = input.options[input.selectedIndex]?.text || '';
    } else {
      val = input.value || input.placeholder || '';
    }
    const textNode = document.createTextNode(val);
    input.replaceWith(textNode);
  });

  // Identify Acciones column and remove it across all rows
  const headerCells = Array.from(tableClone.querySelectorAll('thead th, thead td'));
  const actionCols = [];
  headerCells.forEach((th, idx) => {
    const text = th.textContent.trim().toLowerCase();
    if (text === 'acciones' || text === 'acción' || text === 'accion' || text === 'acciónes') {
      actionCols.push(idx);
    }
  });

  if (actionCols.length > 0) {
    actionCols.sort((a, b) => b - a);

    headerCells.forEach((th, idx) => {
      if (actionCols.includes(idx)) th.remove();
    });

    tableClone.querySelectorAll('tr').forEach(tr => {
      const cells = Array.from(tr.children);
      actionCols.forEach(colIdx => {
        if (cells[colIdx]) cells[colIdx].remove();
      });
    });
  }

  // Format table cells and inline styles cleanly for print document
  tableClone.querySelectorAll('th, td').forEach(cell => {
    const isRight = cell.classList.contains('text-right') || cell.getAttribute('align') === 'right';
    const isCenter = cell.classList.contains('text-center') || cell.getAttribute('align') === 'center';
    
    cell.removeAttribute('class');
    cell.style.padding = '8px 10px';
    cell.style.border = '1px solid #cbd5e1';
    cell.style.fontSize = '11px';
    cell.style.color = '#0f172a';

    if (isRight) cell.style.textAlign = 'right';
    else if (isCenter) cell.style.textAlign = 'center';
    else cell.style.textAlign = 'left';
  });

  tableClone.querySelectorAll('th').forEach(th => {
    th.style.backgroundColor = '#f1f5f9';
    th.style.fontWeight = 'bold';
    th.style.textTransform = 'uppercase';
    th.style.color = '#334155';
    th.style.fontSize = '10px';
    th.style.letterSpacing = '0.5px';
  });

  tableClone.querySelectorAll('tbody tr').forEach((tr, index) => {
    if (index % 2 === 1) {
      tr.querySelectorAll('td').forEach(td => {
        td.style.backgroundColor = '#f8fafc';
      });
    }
  });

  tableClone.style.width = '100%';
  tableClone.style.borderCollapse = 'collapse';
  tableClone.style.marginTop = '12px';

  const printContainer = getPrintContainer();
  const dateStr = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
  const perfil = options.perfilNegocio || {};
  const businessName = perfil.nombreComercial || perfil.razonSocial || 'CostMaster Pro';
  const logoHtml = perfil.logo ? `<img src="${perfil.logo}" style="max-height: 50px; max-width: 160px; object-fit: contain; margin-bottom: 4px;" />` : '';
  const subtitleStr = options.subtitle ? `<p style="margin: 2px 0 0 0; font-size: 11px; color: #2563eb; font-weight: bold;">${options.subtitle}</p>` : '';

  printContainer.innerHTML = `
    <style>
      @page { size: auto; margin: 10mm 12mm; }
      body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #0f172a; background: #fff; margin: 0; padding: 0; }
      .print-box { width: 100%; max-width: 900px; margin: 0 auto; }
      .print-header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 15px; }
      .print-brand { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }
      .print-title { font-size: 18px; font-weight: 900; text-transform: uppercase; color: #0f172a; margin: 0; }
      .print-meta { text-align: right; font-size: 10px; color: #475569; }
      .print-footer { margin-top: 25px; padding-top: 8px; border-top: 1px solid #cbd5e1; text-align: center; font-size: 10px; color: #64748b; font-style: italic; }
    </style>
    <div class="print-box">
      <div class="print-header">
        <div>
          ${logoHtml}
          <div class="print-brand">${businessName}</div>
          <h1 class="print-title">${title}</h1>
          ${subtitleStr}
        </div>
        <div class="print-meta">
          <p style="margin: 0;"><strong>Fecha de Impresión:</strong> ${dateStr}</p>
        </div>
      </div>
      <div>
        ${tableClone.outerHTML}
      </div>
      <div class="print-footer">
        <p style="margin: 0;">CostMaster Pro — Sistema de Gestión Integral & Arquitectura de Costos</p>
      </div>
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

export function printComandaCocina(cartItems = [], mesaInfo = null, mesero = 'General', perfilNegocio = {}) {
  const printContainer = getPrintContainer();
  const timeStr = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  const dateStr = new Date().toLocaleDateString('es-MX');

  const mesaNombre = mesaInfo?.numero || (mesaInfo ? `Mesa (${mesaInfo})` : 'Comanda Directa / Barra');

  const itemsHtml = cartItems.map(item => {
    const prod = item.product || {}
    const extras = (item.extras || []).map(e => `+ ${e.nombre}`).join(', ')
    const cambios = (item.substitutions || []).map(c => `SIN ${c}`).join(', ')
    const prefs = (item.preferences || []).join(', ')

    return `
      <div style="border-bottom: 1px dashed #000; padding: 6px 0; font-size: 14px;">
        <div style="display: flex; justify-content: space-between; font-weight: bold;">
          <span style="font-size: 18px; width: 30px;">${item.quantity}x</span>
          <span style="flex: 1; text-transform: uppercase;">${prod.nombre || item.prodNombre || 'Platillo'}</span>
        </div>
        ${extras ? `<div style="font-size: 11px; padding-left: 30px; font-weight: bold; color: #333;">${extras}</div>` : ''}
        ${cambios ? `<div style="font-size: 11px; padding-left: 30px; font-weight: bold; color: #d32f2f;">${cambios}</div>` : ''}
        ${prefs ? `<div style="font-size: 11px; padding-left: 30px; font-style: italic;">Pref: ${prefs}</div>` : ''}
      </div>
    `
  }).join('')

  printContainer.innerHTML = `
    <div style="font-family: 'Courier New', monospace; width: 280px; margin: 0 auto; padding: 10px; color: #000;">
      <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 8px;">
        <h2 style="font-size: 18px; font-weight: bold; margin: 0;">*** COMANDA DE COCINA ***</h2>
        <p style="margin: 3px 0 0 0; font-size: 14px; font-weight: bold; text-transform: uppercase;">${perfilNegocio.nombreComercial || 'CostMaster Pro'}</p>
      </div>

      <div style="border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 8px; font-size: 12px;">
        <div><strong>UBICACIÓN:</strong> <span style="font-size: 15px; font-weight: bold;">${mesaNombre}</span></div>
        <div><strong>MESERO/CAJERO:</strong> ${mesero}</div>
        <div><strong>FECHA/HORA:</strong> ${dateStr} - ${timeStr}</div>
      </div>

      <div style="margin-bottom: 10px;">
        ${itemsHtml}
      </div>

      <div style="text-align: center; border-top: 2px solid #000; pt: 5px; font-size: 11px; margin-top: 10px;">
        <p style="margin: 3px 0;">--- COSTMASTER KDS COMMAND ---</p>
      </div>
    </div>
  `

  printContainer.style.display = 'block';
  setTimeout(() => {
    window.print();
    printContainer.style.display = 'none';
  }, 300);
}

export function printPrecuentaTicket(cartItems = [], cartTotals = {}, mesaInfo = null, mesero = 'General', perfilNegocio = {}) {
  const printContainer = getPrintContainer();
  const timeStr = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  const dateStr = new Date().toLocaleDateString('es-MX');

  const mesaNombre = mesaInfo?.numero || (mesaInfo ? `Mesa (${mesaInfo})` : 'Mostrador / Para Llevar');

  const itemsHtml = cartItems.map(item => {
    const prod = item.product || {}
    const price = item.customPrice !== undefined ? item.customPrice : (prod.precio || 0)
    const itemSub = price * item.quantity

    return `
      <tr>
        <td style="padding: 3px 0; text-align: center; vertical-align: top;">${item.quantity}</td>
        <td style="padding: 3px 0; text-align: left; vertical-align: top;">${prod.nombre || item.prodNombre}</td>
        <td style="padding: 3px 0; text-align: right; vertical-align: top;">$${formatCurrency(itemSub)}</td>
      </tr>
    `
  }).join('')

  const subtotal = cartTotals.subtotal || 0
  const iva = cartTotals.ivaCollected || 0
  const total = cartTotals.total || 0

  // Calculate dynamic effective IVA rate from items or fallback to percentage ratio
  let effectiveIvaPct = '16'
  if (subtotal > 0 && iva >= 0) {
    const calculatedRate = Math.round((iva / subtotal) * 100)
    effectiveIvaPct = calculatedRate.toString()
  }

  printContainer.innerHTML = `
    <div style="font-family: 'Courier New', monospace; width: 280px; margin: 0 auto; padding: 10px; color: #000; font-size: 12px;">
      <div style="text-align: center; border-bottom: 1px dashed #000; padding-bottom: 8px; margin-bottom: 8px;">
        <h3 style="margin: 0; font-size: 16px; font-weight: bold; text-transform: uppercase;">${perfilNegocio.nombreComercial || 'CostMaster Pro'}</h3>
        ${perfilNegocio.direccion ? `<p style="margin: 2px 0;">${perfilNegocio.direccion}</p>` : ''}
        ${perfilNegocio.rfc ? `<p style="margin: 2px 0;">RFC: ${perfilNegocio.rfc}</p>` : ''}
        <h4 style="margin: 6px 0 0 0; font-size: 14px; font-weight: bold; border-top: 1px solid #000; padding-top: 4px;">*** PRE-CUENTA ***</h4>
      </div>

      <div style="border-bottom: 1px dashed #000; padding-bottom: 6px; margin-bottom: 6px;">
        <div><strong>Mesa/Origen:</strong> ${mesaNombre}</div>
        <div><strong>Atendió:</strong> ${mesero}</div>
        <div><strong>Fecha:</strong> ${dateStr} ${timeStr}</div>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
        <thead>
          <tr style="border-bottom: 1px solid #000;">
            <th style="text-align: center; width: 15%;">Cant</th>
            <th style="text-align: left;">Descripción</th>
            <th style="text-align: right; width: 30%;">Importe</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <div style="border-top: 1px dashed #000; padding-top: 6px; margin-top: 6px;">
        <div style="display: flex; justify-content: space-between;">
          <span>Subtotal:</span>
          <span>$${formatCurrency(subtotal)}</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span>IVA (${effectiveIvaPct}%):</span>
          <span>$${formatCurrency(iva)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 16px; font-weight: bold; margin-top: 4px; border-top: 1px solid #000; padding-top: 4px;">
          <span>TOTAL:</span>
          <span>$${formatCurrency(total)}</span>
        </div>
      </div>

      <div style="border-top: 1px dashed #000; margin-top: 10px; padding-top: 8px; text-align: center; font-size: 10px;">
        <p style="margin: 0 0 4px 0; font-weight: bold;">Guía de Propinas Voluntarias:</p>
        <div>10%: $${formatCurrency(total * 0.10)} | 15%: $${formatCurrency(total * 0.15)} | 20%: $${formatCurrency(total * 0.20)}</div>
        <p style="margin-top: 10px;">¡Gracias por su preferencia!</p>
      </div>
    </div>
  `

  printContainer.style.display = 'block';
  setTimeout(() => {
    window.print();
    printContainer.style.display = 'none';
  }, 300);
}

export function printRequisicionDoc(selectedReq, editingItems, totalCalculado, perfilNegocio = {}, usuarioLogueado = {}, requisiciones = []) {
  if (!selectedReq) return;
  const printContainer = getPrintContainer();

  const businessName = perfilNegocio?.nombreComercial || perfilNegocio?.razonSocial || 'CostMaster Pro';
  const logoHtml = perfilNegocio?.logo ? `<img src="${perfilNegocio.logo}" style="max-height:60px; max-width:180px; object-fit:contain; margin-bottom:8px;" />` : '';
  const dateStr = selectedReq.fecha || new Date().toISOString().split('T')[0];
  const reqTitle = selectedReq.titulo || selectedReq.nombre || 'Requisición de Compra';
  const reqGroup = selectedReq.grupo || 'General';
  const reqArea = selectedReq.area || 'Cocina';
  const isGenericChef = !selectedReq.chef || selectedReq.chef === 'Marketplace' || selectedReq.chef === 'por platillo/produccion' || selectedReq.chef === 'Sistema';
  const reqChef = !isGenericChef ? selectedReq.chef : (usuarioLogueado?.nombre || usuarioLogueado?.name || usuarioLogueado?.email || 'Usuario Activo');
  const reqFolio = getDisplayFolio(selectedReq, requisiciones);

  const sortedItems = [...(editingItems || [])].sort((a, b) => 
    (a.proveedor || 'Sin Proveedor').localeCompare(b.proveedor || 'Sin Proveedor')
  );

  let currentProv = '';
  const rowsHtml = sortedItems.map(it => {
    const provName = it.proveedor || 'Sin Proveedor';
    let provHeader = '';
    if (provName !== currentProv) {
      currentProv = provName;
      provHeader = `
        <tr style="background-color: #f1f5f9; font-weight: bold;">
          <td colSpan="6" style="padding: 6px 10px; border: 1px solid #cbd5e1; font-size: 11px; color: #0f172a; text-transform: uppercase;">
            🛒 Proveedor: <span style="color: #1d4ed8; font-weight: 800;">${provName}</span>
          </td>
        </tr>`;
    }

    const lineTotal = (it.precio || 0) * (it.qty || 0);

    return `
      ${provHeader}
      <tr>
        <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-size: 11px; color: #64748b;">${provName}</td>
        <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-size: 11px; font-weight: bold; color: #1e293b;">
          ${it.name}
        </td>
        <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-size: 11px; text-align: center; font-weight: bold; color: #0f172a;">${it.qty}</td>
        <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-size: 11px; color: #475569;">${it.unit}</td>
        <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-size: 11px; text-align: right; color: #475569;">$${formatCurrency(it.precio || 0)}</td>
        <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-size: 11px; text-align: right; font-weight: 800; color: #0f172a;">$${formatCurrency(lineTotal)}</td>
      </tr>`;
  }).join('');

  printContainer.innerHTML = `
    <style>
      @page { size: auto; margin: 8mm 12mm; }
      body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1e293b; background: #fff; margin: 0; padding: 0; }
      .print-box { width: 100%; max-width: 800px; margin: 0 auto; page-break-inside: avoid; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; }
      th { background-color: #f8fafc; font-size: 10px; text-transform: uppercase; color: #475569; padding: 6px 8px; border: 1px solid #cbd5e1; letter-spacing: 0.5px; }
    </style>
    <div class="print-box">
      <table style="width: 100%; border: none; margin-top: 0; margin-bottom: 12px;">
        <tr style="border: none;">
          <td style="border: none; vertical-align: top; width: 60%;">
            ${logoHtml}
            <h2 style="font-size: 18px; font-weight: 900; margin: 0; color: #0f172a; text-transform: uppercase;">${businessName}</h2>
            <h3 style="font-size: 14px; font-weight: 800; margin: 4px 0 0 0; color: #2563eb;">REQUISICIÓN DE COMPRA DE INSUMOS</h3>
            <p style="font-size: 11px; font-weight: bold; color: #334155; margin: 4px 0 0 0;">${reqTitle}</p>
          </td>
          <td style="border: none; vertical-align: top; text-align: right; width: 40%;">
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 10px 14px; border-radius: 8px; display: inline-block; text-align: right;">
              <p style="margin: 0; font-size: 10px; font-weight: bold; color: #64748b; text-transform: uppercase;">FOLIO REQUISICIÓN</p>
              <p style="margin: 2px 0 6px 0; font-size: 14px; font-weight: 900; color: #0f172a;">#${reqFolio}</p>
              <p style="margin: 0; font-size: 10px; color: #475569;"><strong>Fecha:</strong> ${dateStr}</p>
              <p style="margin: 2px 0 0 0; font-size: 10px; color: #475569;"><strong>Área Destino:</strong> ${reqArea}</p>
              <p style="margin: 2px 0 0 0; font-size: 10px; color: #475569;"><strong>Agrupador:</strong> ${reqGroup}</p>
              <p style="margin: 2px 0 0 0; font-size: 10px; color: #475569;"><strong>Solicitante:</strong> ${reqChef}</p>
            </div>
          </td>
        </tr>
      </table>

      <table>
        <thead>
          <tr>
            <th style="text-align: left; width: 20%;">Proveedor</th>
            <th style="text-align: left; width: 38%;">Artículo / Insumo</th>
            <th style="text-align: center; width: 10%;">Cant</th>
            <th style="text-align: left; width: 10%;">Unidad</th>
            <th style="text-align: right; width: 11%;">P. Unit</th>
            <th style="text-align: right; width: 11%;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
        <tfoot>
          <tr style="background-color: #f1f5f9; font-weight: 900; border-top: 2px solid #0f172a;">
            <td colSpan="4" style="padding: 10px; border: 1px solid #cbd5e1; text-align: right; font-size: 12px; text-transform: uppercase; color: #0f172a;">
              TOTAL ESTIMADO REQUISICIÓN:
            </td>
            <td colSpan="2" style="padding: 10px; border: 1px solid #cbd5e1; text-align: right; font-size: 15px; font-weight: 900; color: #1d4ed8;">
              $${formatCurrency(totalCalculado)}
            </td>
          </tr>
        </tfoot>
      </table>

      <div style="margin-top: 25px; padding-top: 8px; border-top: 1px solid #cbd5e1;">
        <p style="font-size: 9px; color: #64748b; font-style: italic; margin: 0 0 10px 0; text-align: center;">
          Documento oficial de requisición para departamento de compras. No modifica existencias de almacén hasta su recepción.
        </p>

        <table style="width: 100%; border: none; margin-top: 35px;">
          <tr style="border: none;">
            <td style="border: none; text-align: center; width: 50%; vertical-align: bottom;">
              <div style="border-top: 1.5px solid #0f172a; width: 220px; margin: 0 auto; padding-top: 4px; font-size: 10px; font-weight: bold; color: #0f172a;">
                Solicitante (${reqChef})
              </div>
            </td>
            <td style="border: none; text-align: center; width: 50%; vertical-align: bottom;">
              <div style="border-top: 1.5px solid #0f172a; width: 220px; margin: 0 auto; padding-top: 4px; font-size: 10px; font-weight: bold; color: #0f172a;">
                Aprobó (Gerencia / Compras)
              </div>
            </td>
          </tr>
        </table>
      </div>
    </div>`;

  printContainer.style.display = 'block';
  setTimeout(() => {
    window.print();
    printContainer.style.display = 'none';
  }, 300);
}

export function printSalesPresentationPDF(contactoVendedor = {}) {
  const printContainer = getPrintContainer();
  if (!printContainer) return;

  const nombreVendedor = contactoVendedor.nombre || 'Asesor Comercial Dynamic Food'
  const telVendedor = contactoVendedor.tel || '(55) 8439-2010'
  const emailVendedor = contactoVendedor.email || 'contacto@dynamicfood.mx'

  printContainer.innerHTML = `
    <div style="font-family: Arial, Helvetica, sans-serif; background: #ffffff; color: #0f172a; padding: 30px; max-width: 850px; margin: 0 auto; line-height: 1.5;">
      
      <!-- HEADER / PORTADA CORPORATIVA DYNAMIC FOOD -->
      <div style="background: linear-gradient(135deg, #090d16 0%, #1e1b4b 50%, #090d16 100%); color: #ffffff; padding: 40px 30px; border-radius: 24px; text-align: center; margin-bottom: 30px; border: 1px solid #334155; position: relative;">
        <div style="display: inline-block; background: rgba(16, 185, 129, 0.2); border: 1px solid rgba(16, 185, 129, 0.4); border-radius: 50px; padding: 4px 18px; font-size: 11px; font-weight: bold; color: #34d399; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 12px;">
          SOFTWARE 100% HECHO A LA MEDIDA DE TU EMPRESA
        </div>
        <h1 style="font-size: 38px; font-weight: 900; margin: 0 0 8px 0; letter-spacing: -1px; color: #ffffff;">
          DYNAMIC FOOD
        </h1>
        <p style="font-size: 15px; color: #cbd5e1; max-width: 680px; margin: 0 auto 16px auto; font-weight: 500; line-height: 1.6;">
          Creación de <strong>ERPs, CRMs y Plataformas Digitales hechas a la medida de tu operación y administración</strong>. Si buscas un sistema prefabricado genérico, <em>no lo encontrarás con nosotros</em>.
        </p>
        <div style="display: flex; justify-content: center; gap: 15px; font-size: 12px; font-weight: bold; color: #60a5fa; flex-wrap: wrap;">
          <span>🛠️ Desarrollo 100% Custom</span> • <span>🏢 ERPs Multi-Sucursal</span> • <span>🤝 CRMs Comerciales</span> • <span>🧠 Asesoría en Gestión</span>
        </div>
      </div>

      <!-- SECCIÓN 1: COSTMASTER PRO COMO PRUEBA VIVA / PROTOTIPO -->
      <div style="background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 18px; padding: 22px; margin-bottom: 30px;">
        <div style="display: flex; justify-content: space-between; items-center; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; pb-2;">
          <div>
            <span style="font-size: 10px; font-weight: 900; color: #6366f1; text-transform: uppercase; letter-spacing: 1px; block">Laboratorio & Demostración Técnica Viva</span>
            <h3 style="font-size: 20px; font-weight: 900; color: #0f172a; margin: 0;">CostMaster Pro</h3>
          </div>
          <span style="background: #e0e7ff; color: #3730a3; font-size: 11px; font-weight: 900; padding: 4px 12px; border-radius: 20px;">
            Prototipo Funcional de Demostración
          </span>
        </div>
        <p style="font-size: 12px; color: #475569; margin: 0 0 14px 0; line-height: 1.6;">
          <strong>CostMaster Pro</strong> no se comercializa como una plantilla rígida. Es la <strong>prueba viva y prototipo funcional</strong> que demuestra el nivel de velocidad, precisión en costeo, explosión de insumos y automatización CFDI 4.0 que <strong>Dynamic Food</strong> construirá exclusivamente para tu negocio:
        </p>

        <table style="width: 100%; border-collapse: separate; border-spacing: 8px; margin-left: -8px; margin-right: -8px;">
          <tr>
            <td style="width: 33.3%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; vertical-align: top;">
              <div style="font-size: 12px; font-weight: 900; color: #1d4ed8;">⚡ Punto de Venta POS Custom</div>
              <p style="font-size: 10px; color: #64748b; margin: 4px 0 0 0;">Cobro ultra-rápido, desglose de billetes y compatibilidad TPV.</p>
            </td>
            <td style="width: 33.3%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; vertical-align: top;">
              <div style="font-size: 12px; font-weight: 900; color: #1d4ed8;">📦 Explosión de Insumos & Recetas</div>
              <p style="font-size: 10px; color: #64748b; margin: 4px 0 0 0;">Descuento automático de inventario e ingeniería de menú.</p>
            </td>
            <td style="width: 33.3%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; vertical-align: top;">
              <div style="font-size: 12px; font-weight: 900; color: #1d4ed8;">🧾 Autofacturación QR SAT</div>
              <p style="font-size: 10px; color: #64748b; margin: 4px 0 0 0;">Autofacturación en segundos escaneando el código QR del ticket.</p>
            </td>
          </tr>
          <tr>
            <td style="width: 33.3%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; vertical-align: top;">
              <div style="font-size: 12px; font-weight: 900; color: #1d4ed8;">👥 Nómina LFT e Impuestos</div>
              <p style="font-size: 10px; color: #64748b; margin: 4px 0 0 0;">Sueldos netos, retenciones de ISR/IMSS y carga patronal LFT.</p>
            </td>
            <td style="width: 33.3%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; vertical-align: top;">
              <div style="font-size: 12px; font-weight: 900; color: #1d4ed8;">🧮 Arqueo Z-Report & Mermas</div>
              <p style="font-size: 10px; color: #64748b; margin: 4px 0 0 0;">Conteo guiado de efectivo y control de desperdicios en almacén.</p>
            </td>
            <td style="width: 33.3%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; vertical-align: top;">
              <div style="font-size: 12px; font-weight: 900; color: #1d4ed8;">📊 Estado P&L & Reportes Mail</div>
              <p style="font-size: 10px; color: #64748b; margin: 4px 0 0 0;">Utilidad neta real y envíos automáticos periódicos por email.</p>
            </td>
          </tr>
        </table>
      </div>

      <!-- SECCIÓN 2: EL MANIFIESTO Y PROCESO DE DYNAMIC FOOD -->
      <div style="margin-bottom: 30px; page-break-inside: avoid;">
        <h2 style="font-size: 18px; font-weight: 900; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 15px; text-transform: uppercase; letter-spacing: 0.5px;">
          🛠️ Modelo de Trabajo: Pagas ÚNICAMENTE por lo que Necesitas
        </h2>
        <div style="background: #eef2ff; border: 1.5px solid #6366f1; border-radius: 16px; padding: 18px; margin-bottom: 15px;">
          <h3 style="font-size: 15px; font-weight: 900; color: #312e81; margin: 0 0 6px 0;">
            ⭐ Cotización a Medida Previa Reunión de Diagnóstico
          </h3>
          <p style="font-size: 11px; color: #3730a3; margin: 0; line-height: 1.6;">
            En <strong>Dynamic Food</strong> iniciamos cada proyecto con una <strong>Reunión de Diagnóstico Operativo</strong> para analizar la estructura, flujos de cocina, sucursales y reglas de negocio de tu empresa. Con base en este análisis, cotizamos y desarrollamos los módulos exactos que tu operación requiere.
          </p>
        </div>

        <div style="display: flex; gap: 12px; margin-bottom: 15px;">
          <div style="width: 33.3%; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 14px; padding: 14px;">
            <div style="font-size: 13px; font-weight: 900; color: #1e40af; margin-bottom: 4px;">
              🏢 ERPs a la Medida
            </div>
            <p style="font-size: 10px; color: #1e3a8a; margin: 0; line-height: 1.5;">
              Comisariatos centrales, compras multinivel, timbrado masivo CFDI 4.0 e inventarios multi-sucursal.
            </p>
          </div>

          <div style="width: 33.3%; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 14px; padding: 14px;">
            <div style="font-size: 13px; font-weight: 900; color: #166534; margin-bottom: 4px;">
              🤝 CRMs Comerciales
            </div>
            <p style="font-size: 10px; color: #14532d; margin: 0; line-height: 1.5;">
              Monedero electrónico, programas de puntos, bots de WhatsApp para pedidos e historial de consumo.
            </p>
          </div>

          <div style="width: 33.3%; background: #fefce8; border: 1px solid #fef08a; border-radius: 14px; padding: 14px;">
            <div style="font-size: 13px; font-weight: 900; color: #854d0e; margin-bottom: 4px;">
              🧠 Asesoría en Gestión
            </div>
            <p style="font-size: 10px; color: #713f12; margin: 0; line-height: 1.5;">
              Consultoría experta en costeo de recetas, estandarización de mermas y rentabilidad restaurantera.
            </p>
          </div>
        </div>
      </div>

      <!-- SECCIÓN 3: PROCESO COMERCIAL DE PROYECTO CUSTOM -->
      <div style="margin-bottom: 30px; page-break-inside: avoid;">
        <h2 style="font-size: 18px; font-weight: 900; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 15px; text-transform: uppercase; letter-spacing: 0.5px;">
          📋 Pasos para Construir Tu Sistema A La Medida
        </h2>

        <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; font-size: 12px;">
          <thead>
            <tr style="background: #0f172a; color: #ffffff; text-transform: uppercase; font-size: 11px; letter-spacing: 0.5px;">
              <th style="padding: 10px; text-align: left; width: 25%;">Paso</th>
              <th style="padding: 10px; text-align: left; width: 35%;">Actividad</th>
              <th style="padding: 10px; text-align: left; width: 40%;">Entregable / Resultado</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom: 1px solid #e2e8f0; background: #ffffff;">
              <td style="padding: 10px; font-weight: bold; color: #0f172a;">1. Reunión Diagnóstico</td>
              <td style="padding: 10px; color: #475569;">Sesión de consultoría para evaluar tu operación.</td>
              <td style="padding: 10px; color: #1e40af; font-weight: bold;">Mapa de procesos y alcance de módulos.</td>
            </tr>
            <tr style="border-bottom: 1px solid #e2e8f0; background: #f8fafc;">
              <td style="padding: 10px; font-weight: bold; color: #0f172a;">2. Propuesta & Cotización</td>
              <td style="padding: 10px; color: #475569;">Desglose modular exacto sin pagar de más.</td>
              <td style="padding: 10px; color: #16a34a; font-weight: bold;">Presupuesto transparente y cronograma.</td>
            </tr>
            <tr style="background: #ffffff;">
              <td style="padding: 10px; font-weight: bold; color: #0f172a;">3. Desarrollo & Acompañamiento</td>
              <td style="padding: 10px; color: #475569;">Construcción custom + Asesoría en Gestión.</td>
              <td style="padding: 10px; color: #6366f1; font-weight: bold;">Sistema exclusivo desplegado en tu empresa.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- FOOTER DE CONTACTO CORPORATIVO -->
      <div style="background: #0f172a; color: #ffffff; border-radius: 20px; padding: 22px; text-align: center;">
        <h3 style="font-size: 16px; font-weight: 900; color: #ffffff; margin: 0 0 6px 0;">
          🌐 DYNAMIC FOOD — Soluciones en Software & Ingeniería Gastronómica
        </h3>
        <p style="font-size: 12px; color: #94a3b8; margin: 0 0 15px 0;">
          Agenda una sesión de consultoría técnica o demostración de CostMaster Pro sin compromiso.
        </p>

        <div style="display: flex; justify-content: space-around; flex-wrap: wrap; font-size: 12px; font-weight: bold; color: #38bdf8; border-top: 1px solid #334155; padding-top: 12px;">
          <span>👤 Consultor: ${nombreVendedor}</span>
          <span>📞 WhatsApp: ${telVendedor}</span>
          <span>✉️ Email: ${emailVendedor}</span>
        </div>
      </div>

    </div>`;

  printContainer.style.display = 'block';
  setTimeout(() => {
    window.print();
    printContainer.style.display = 'none';
  }, 300);
}

