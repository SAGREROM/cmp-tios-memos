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
  const memoSub = {};

  function getSubCostoUnitario(subId) {
    if (memoSub[subId] !== undefined) return memoSub[subId].costoUnitario;
    
    const sub = subRecetas.find(s => s.id === subId);
    if (!sub) return 0;
    
    // To prevent infinite loop in case there's an existing cycle:
    memoSub[subId] = { costoTotal: 0, costoUnitario: 0, calculating: true };

    let costoTotal = 0;
    if (sub.items) {
      sub.items.forEach(item => {
        const itemId = item.id || item.insumoId;
        const itemTipo = item.tipo || 'ins';
        
        if (itemTipo === 'sub') {
          const subDep = memoSub[itemId];
          if (subDep && subDep.calculating) {
            // Cycle detected
            return;
          }
          const costoUnitDep = getSubCostoUnitario(itemId);
          costoTotal += (costoUnitDep * item.cantidad);
        } else {
          const ins = insumos.find(i => i.id === itemId);
          if (ins) {
            costoTotal += ((ins.costo || 0) * item.cantidad);
          }
        }
      });
    }

    const costoUnitario = sub.rend > 0 ? (costoTotal / sub.rend) : 0;
    memoSub[subId] = { costoTotal, costoUnitario };
    return costoUnitario;
  }

  // Calculate for all subRecetas
  const updatedSub = subRecetas.map(sub => {
    getSubCostoUnitario(sub.id);
    const calculated = memoSub[sub.id] || { costoTotal: 0, costoUnitario: 0 };
    return { ...sub, costoTotal: calculated.costoTotal, costoUnitario: calculated.costoUnitario };
  });

  // Calculate for products
  const updatedProd = productos.map(prod => {
    let costoReceta = 0;
    (prod.items || []).forEach(item => {
      const itemId = item.id || item.insumoId;
      const itemTipo = item.tipo || item.type || 'ins';
      if (itemTipo === 'ins') {
        const ins = insumos.find(i => i.id === itemId);
        if (ins) costoReceta += (ins.costo || 0) * item.cantidad;
      } else if (itemTipo === 'sub') {
        const sub = updatedSub.find(s => s.id === itemId);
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

  function addSubIngredients(subId, multiplier) {
    const sub = subRecetas.find(s => s.id === subId);
    if (!sub || !sub.items || sub.rend <= 0) return;
    const ratioDeUso = multiplier / sub.rend;
    sub.items.forEach(item => {
      const itemId = item.id || item.insumoId;
      const itemTipo = item.tipo || 'ins';
      if (itemTipo === 'sub') {
        addSubIngredients(itemId, item.cantidad * ratioDeUso);
      } else {
        needed[itemId] = (needed[itemId] || 0) + (item.cantidad * ratioDeUso);
      }
    });
  }

  (items || []).forEach(eItem => {
    if (eItem.itemType === 'serv') return;
    const p = productos.find(x => x.id === eItem.prodId);
    if (!p || !p.items) return;
    p.items.forEach(recetaItem => {
      if (recetaItem.tipo === 'ins') {
        needed[recetaItem.id] = (needed[recetaItem.id] || 0) + (recetaItem.cantidad * eItem.qty);
      } else if (recetaItem.tipo === 'sub') {
        addSubIngredients(recetaItem.id, recetaItem.cantidad * eItem.qty);
      }
    });
  });
  return needed;
}

// Calculate evento totals
export function calcEventoTotals(items, productos, servicios, descuentoPct = 0, impuestoPct = 0, servicioPct = 0) {
  let subtotal = 0;
  (items || []).forEach(item => {
    let price = 0;
    if (item.itemType === 'serv') {
      const s = servicios.find(x => x.id === item.prodId);
      if (s) price = s.precio || 0;
    } else {
      const p = productos.find(x => x.id === item.prodId);
      if (p) price = p.precio || 0;
    }
    const itemDesc = item.descuento || 0;
    const itemTotalOriginal = price * item.qty;
    const itemTotalConDescuento = itemTotalOriginal * (1 - itemDesc / 100);
    subtotal += itemTotalConDescuento;
  });

  const descuentoMonto = subtotal * (descuentoPct / 100);
  const subtotalConDescuento = subtotal - descuentoMonto;
  const impuestoMonto = subtotalConDescuento * (impuestoPct / 100);
  const servicioMonto = subtotalConDescuento * (servicioPct / 100);
  const totalGeneral = subtotalConDescuento + impuestoMonto + servicioMonto;

  return { subtotal, descuentoMonto, subtotalConDescuento, impuestoMonto, servicioMonto, totalGeneral };
}
