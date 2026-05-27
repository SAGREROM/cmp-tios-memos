// Recalculate insumo costs based on linked presentaciones
export function recalcularCostosInsumo(insumoId, insumos, presentaciones) {
  const insIndex = insumos.findIndex(i => i.id === insumoId);
  if (insIndex === -1) return insumos;

  const updated = [...insumos];
  const ins = { ...updated[insIndex] };
  const presRelacionadas = presentaciones.filter(p => p.insumoId === insumoId);

  if (presRelacionadas.length > 0) {
    const unitCosts = presRelacionadas.map(p => (parseFloat(p.costo) || 0) / (parseFloat(p.rend) || 1));
    ins.costoBase = Math.max(...unitCosts);
    ins.costoPromedio = unitCosts.reduce((a, b) => a + b, 0) / unitCosts.length;
  } else {
    ins.costoPromedio = ins.costoBase;
  }

  const mermaFactor = (ins.merma || 0) >= 100 ? 0.99 : ((ins.merma || 0) / 100);
  ins.costo = ins.costoBase / (1 - mermaFactor);
  ins.total = ins.costo * (1 + ((ins.iva || 0) / 100));

  updated[insIndex] = ins;
  return updated;
}

// Cascade recalculation for sub-recipes and products
export function recalcularCascada(insumos, subRecetas, productos) {
  const updatedSub = subRecetas.map(sub => {
    let costoTotal = 0;
    sub.items.forEach(item => {
      const ins = insumos.find(i => i.id === item.insumoId);
      if (ins) costoTotal += ((ins.costo || 0) * item.cantidad);
    });
    const costoUnitario = sub.rend > 0 ? (costoTotal / sub.rend) : 0;
    return { ...sub, costoTotal, costoUnitario };
  });

  const updatedProd = productos.map(prod => {
    let costoReceta = 0;
    (prod.items || []).forEach(item => {
      if (item.tipo === 'ins') {
        const ins = insumos.find(i => i.id === item.id);
        if (ins) costoReceta += (ins.costo || 0) * item.cantidad;
      } else if (item.tipo === 'sub') {
        const sub = updatedSub.find(s => s.id === item.id);
        if (sub) costoReceta += (sub.costoUnitario || 0) * item.cantidad;
      }
    });
    const precioSinIva = prod.precio / (1 + ((prod.iva || 0) / 100));
    const foodCost = precioSinIva > 0 ? (costoReceta / precioSinIva) * 100 : 0;
    const margen = 100 - foodCost;
    return { ...prod, costoReceta, precioSinIva, foodCost, margen };
  });

  return { subRecetas: updatedSub, productos: updatedProd };
}

// Calculate needed ingredients for event items
export function calcEventoNeeded(items, productos, subRecetas, insumos, servicios) {
  const needed = {};
  (items || []).forEach(eItem => {
    if (eItem.itemType === 'serv') return;
    const p = productos.find(x => x.id === eItem.prodId);
    if (!p || !p.items) return;
    p.items.forEach(recetaItem => {
      if (recetaItem.tipo === 'ins') {
        needed[recetaItem.id] = (needed[recetaItem.id] || 0) + (recetaItem.cantidad * eItem.qty);
      } else if (recetaItem.tipo === 'sub') {
        const sub = subRecetas.find(s => s.id === recetaItem.id);
        if (sub && sub.items && sub.rend > 0) {
          const ratioDeUso = recetaItem.cantidad / sub.rend;
          sub.items.forEach(subItem => {
            needed[subItem.insumoId] = (needed[subItem.insumoId] || 0) + (subItem.cantidad * ratioDeUso * eItem.qty);
          });
        }
      }
    });
  });
  return needed;
}

// Calculate evento totals
export function calcEventoTotals(items, productos, servicios, descuentoPct = 0, impuestoPct = 0, servicioPct = 0) {
  let subtotal = 0;
  (items || []).forEach(item => {
    if (item.itemType === 'serv') {
      const s = servicios.find(x => x.id === item.prodId);
      if (s) subtotal += (s.precio || 0) * item.qty;
    } else {
      const p = productos.find(x => x.id === item.prodId);
      if (p) subtotal += (p.precio || 0) * item.qty;
    }
  });

  const descuentoMonto = subtotal * (descuentoPct / 100);
  const subtotalConDescuento = subtotal - descuentoMonto;
  const impuestoMonto = subtotalConDescuento * (impuestoPct / 100);
  const servicioMonto = subtotalConDescuento * (servicioPct / 100);
  const totalGeneral = subtotalConDescuento + impuestoMonto + servicioMonto;

  return { subtotal, descuentoMonto, subtotalConDescuento, impuestoMonto, servicioMonto, totalGeneral };
}
