// Recalculate insumo costs based on linked presentaciones
export function recalcularCostosInsumo(insumoId, insumos, presentaciones) {
  const insIndex = insumos.findIndex(i => i.id === insumoId);
  if (insIndex === -1) return insumos;

  const updated = [...insumos];
  const ins = { ...updated[insIndex] };
  const presRelacionadas = presentaciones.filter(p => p.insumoId === insumoId);

  if (presRelacionadas.length > 0) {
    const unitCosts = presRelacionadas.map(p => {
      const c = parseFloat(p.costo ?? p.precioCompra ?? p.costoCompra ?? p.total ?? 0);
      const r = parseFloat(p.rend ?? p.rendimiento ?? 1) || 1;
      return c / r;
    }).filter(c => c > 0);

    if (unitCosts.length > 0) {
      const maxUnitCost = Math.max(...unitCosts);
      ins.costoBase = maxUnitCost;
      ins.costoUltimo = unitCosts[unitCosts.length - 1];
      // Only default costoPromedio if no real purchase history exists yet
      if (!ins.costoPromedio || !Array.isArray(ins.historialPrecios) || ins.historialPrecios.length === 0) {
        ins.costoPromedio = maxUnitCost;
      }
    }
  }

  if (!ins.costoPromedio && ins.costoBase) {
    ins.costoPromedio = ins.costoBase;
  }

  const mermaFactor = (ins.merma || 0) >= 100 ? 0.99 : ((ins.merma || 0) / 100);
  const baseCost = (presRelacionadas.length > 0 && ins.costoBase !== undefined) ? ins.costoBase : (ins.costoPromedio || ins.costoBase || ins.costoUltimo || ins.costo || 0);
  ins.costo = baseCost / (1 - mermaFactor);
  ins.total = ins.costo * (1 + ((ins.iva || 0) / 100));

  updated[insIndex] = ins;
  return updated;
}

// Cascade recalculation for sub-recipes and products (Calculates both latest and average costs)
export function recalcularCascada(insumos, subRecetas, productos) {
  const memoSub = {};

  function getSubCostoUnitario(subId) {
    if (memoSub[subId] !== undefined && !memoSub[subId].calculating) {
      return memoSub[subId];
    }
    
    const sub = subRecetas.find(s => s.id === subId);
    if (!sub) return { costoTotal: 0, costoUnitario: 0, costoTotalPromedio: 0, costoUnitarioPromedio: 0 };
    
    // Cycle protection
    memoSub[subId] = { costoTotal: 0, costoUnitario: 0, costoTotalPromedio: 0, costoUnitarioPromedio: 0, calculating: true };

    let costoTotal = 0;
    let costoTotalPromedio = 0;

    if (sub.items) {
      sub.items.forEach(item => {
        const itemId = item.id || item.insumoId;
        const itemTipo = item.tipo || 'ins';
        const cant = parseFloat(item.cantidad) || 0;
        
        if (itemTipo === 'sub') {
          const subDep = memoSub[itemId];
          if (subDep && subDep.calculating) return;
          const calculatedDep = getSubCostoUnitario(itemId);
          costoTotal += (calculatedDep.costoUnitario * cant);
          costoTotalPromedio += (calculatedDep.costoUnitarioPromedio * cant);
        } else {
          const ins = insumos.find(i => i.id === itemId);
          if (ins) {
            const costUlt = parseFloat(ins.costoUltimo ?? ins.costo ?? 0);
            const costProm = parseFloat(ins.costoPromedio ?? ins.costo ?? costUlt);
            costoTotal += (costUlt * cant);
            costoTotalPromedio += (costProm * cant);
          }
        }
      });
    }

    const rend = parseFloat(sub.rend) || 1;
    const costoUnitario = rend > 0 ? (costoTotal / rend) : 0;
    const costoUnitarioPromedio = rend > 0 ? (costoTotalPromedio / rend) : 0;

    const result = { costoTotal, costoUnitario, costoTotalPromedio, costoUnitarioPromedio, calculating: false };
    memoSub[subId] = result;
    return result;
  }

  // Calculate for all subRecetas
  const updatedSub = subRecetas.map(sub => {
    const calculated = getSubCostoUnitario(sub.id);
    return {
      ...sub,
      costoTotal: calculated.costoTotal,
      costoUnitario: calculated.costoUnitario,
      costoTotalPromedio: calculated.costoTotalPromedio,
      costoUnitarioPromedio: calculated.costoUnitarioPromedio
    };
  });

  // Calculate for products
  const updatedProd = productos.map(prod => {
    let costoReceta = 0;
    let costoRecetaPromedio = 0;

    (prod.items || []).forEach(item => {
      const itemId = item.id || item.insumoId;
      const itemTipo = item.tipo || item.type || 'ins';
      const cant = parseFloat(item.cantidad) || 0;

      if (itemTipo === 'ins') {
        const ins = insumos.find(i => i.id === itemId);
        if (ins) {
          const cUlt = parseFloat(ins.costoUltimo ?? ins.costo ?? 0);
          const cProm = parseFloat(ins.costoPromedio ?? ins.costo ?? cUlt);
          costoReceta += (cUlt * cant);
          costoRecetaPromedio += (cProm * cant);
        }
      } else if (itemTipo === 'sub') {
        const sub = updatedSub.find(s => s.id === itemId);
        if (sub) {
          costoReceta += (sub.costoUnitario || 0) * cant;
          costoRecetaPromedio += (sub.costoUnitarioPromedio || 0) * cant;
        }
      }
    });

    const precioSinIva = prod.precio / (1 + ((prod.iva || 0) / 100));
    const foodCost = precioSinIva > 0 ? (costoReceta / precioSinIva) * 100 : 0;
    const foodCostPromedio = precioSinIva > 0 ? (costoRecetaPromedio / precioSinIva) * 100 : 0;
    const margen = 100 - foodCost;
    const margenPromedio = 100 - foodCostPromedio;

    return {
      ...prod,
      costoReceta,
      costoRecetaPromedio,
      precioSinIva,
      foodCost,
      foodCostPromedio,
      margen,
      margenPromedio
    };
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
    const p = productos.find(x => String(x.id) === String(eItem.prodId));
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

export function calcEventoPrepList(items, productos, subRecetas, insumos) {
  const subRecetasNeeded = {};
  const insumosNeeded = {};

  (items || []).forEach(eItem => {
    if (eItem.itemType === 'serv') return;
    const p = productos.find(x => String(x.id) === String(eItem.prodId));
    if (!p || !p.items) return;
    const qty = parseFloat(eItem.qty) || 1;

    p.items.forEach(recetaItem => {
      const id = recetaItem.id || recetaItem.insumoId;
      const tipo = recetaItem.tipo || 'ins';
      const cant = (parseFloat(recetaItem.cantidad) || 0) * qty;

      if (tipo === 'sub') {
        subRecetasNeeded[id] = (subRecetasNeeded[id] || 0) + cant;
      } else {
        insumosNeeded[id] = (insumosNeeded[id] || 0) + cant;
      }
    });
  });

  return { subRecetasNeeded, insumosNeeded };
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
