import { safeParseFloat } from './formatters';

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
      if (!ins.costoUltimo || ins.costoUltimo > maxUnitCost * 2.5) {
        ins.costoUltimo = maxUnitCost;
      }
      if (!ins.costoPromedio || ins.costoPromedio > maxUnitCost * 2.5) {
        ins.costoPromedio = maxUnitCost;
      }
    }
  }

  if (!ins.costoPromedio && ins.costoBase) {
    ins.costoPromedio = ins.costoBase;
  }

  const mermaFactor = (ins.merma || 0) >= 100 ? 0.99 : ((ins.merma || 0) / 100);
  let baseCost = (presRelacionadas.length > 0 && ins.costoBase !== undefined) ? ins.costoBase : (ins.costoPromedio || ins.costoBase || ins.costoUltimo || ins.costo || 0);
  
  if (presRelacionadas.length > 0 && ins.costoBase > 0 && baseCost > ins.costoBase * 2.5) {
    baseCost = ins.costoBase;
  }

  ins.costo = baseCost / (1 - mermaFactor);
  ins.total = ins.costo * (1 + ((ins.iva || 0) / 100));

  updated[insIndex] = ins;
  return updated;
}

// Cascade recalculation for sub-recipes and products (Calculates both latest and average costs)
export function recalcularCascada(insumos, subRecetas, productos) {
  const memoSub = {};

  function getSanitizedInsumoCosts(ins) {
    if (!ins) return { costUlt: 0, costProm: 0 };
    const mermaFactor = (ins.merma || 0) >= 100 ? 0.99 : ((ins.merma || 0) / 100);
    const baseCost = parseFloat(ins.costoBase || 0);

    let costUlt = parseFloat(ins.costoUltimo || ins.costoPromedio || ins.costoBase || ins.costoNeto || ins.costo || 0);
    let costProm = parseFloat(ins.costoPromedio || ins.costoBase || ins.costoUltimo || ins.costoNeto || ins.costo || costUlt);

    if (baseCost > 0) {
      if (costUlt > baseCost * 2.5) costUlt = baseCost / (1 - mermaFactor);
      if (costProm > baseCost * 2.5) costProm = baseCost / (1 - mermaFactor);
    }
    return { costUlt, costProm };
  }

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
        const itemId = item.id || item.insumoId || item.subRecetaId;
        const isSub = item.tipo === 'subreceta' || item.tipo === 'sub' || Boolean(item.subRecetaId);
        const cant = parseFloat(item.cantidad) || 0;
        
        if (isSub) {
          const subDep = memoSub[itemId];
          if (subDep && subDep.calculating) return;
          let calculatedDep = getSubCostoUnitario(itemId);
          if (!calculatedDep || (!calculatedDep.costoUnitario && item.nombre)) {
            const matchedSub = subRecetas.find(s => (s.nombre || '').trim().toLowerCase() === (item.nombre || '').trim().toLowerCase());
            if (matchedSub) calculatedDep = getSubCostoUnitario(matchedSub.id);
          }
          if (calculatedDep) {
            costoTotal += (calculatedDep.costoUnitario * cant);
            costoTotalPromedio += (calculatedDep.costoUnitarioPromedio * cant);
          }
        } else {
          let ins = insumos.find(i => i.id === itemId || i.id === item.insumoId);
          if (!ins && (item.nombre || item.name)) {
            const targetName = (item.nombre || item.name || '').trim().toLowerCase();
            ins = insumos.find(i => (i.nombre || '').trim().toLowerCase() === targetName);
          }
          if (!ins && itemId && typeof itemId === 'string') {
            const targetIdLower = itemId.trim().toLowerCase();
            ins = insumos.find(i => (i.nombre || '').trim().toLowerCase() === targetIdLower);
          }
          if (ins) {
            const { costUlt, costProm } = getSanitizedInsumoCosts(ins);
            costoTotal += (costUlt * cant);
            costoTotalPromedio += (costProm * cant);
          }
        }
      });
    }

    const rend = parseFloat(sub.rend ?? sub.rendimiento) || 1;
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
      const itemId = item.id || item.insumoId || item.subRecetaId;
      const cant = parseFloat(item.cantidad) || 0;

      let sub = updatedSub.find(s => String(s.id).trim() === String(itemId).trim() || String(s.id).trim() === String(item.subRecetaId).trim());
      if (!sub && (item.nombre || item.name || itemId)) {
        const targetName = (item.nombre || item.name || itemId || '').trim().toLowerCase();
        sub = updatedSub.find(s => (s.nombre || '').trim().toLowerCase() === targetName);
      }

      const isSub = item.tipo === 'sub' || item.tipo === 'subreceta' || Boolean(item.subRecetaId) || Boolean(sub);

      if (isSub && sub) {
        costoReceta += (sub.costoUnitario || 0) * cant;
        costoRecetaPromedio += (sub.costoUnitarioPromedio || 0) * cant;
      } else {
        let ins = insumos.find(i => String(i.id).trim() === String(itemId).trim() || String(i.id).trim() === String(item.insumoId).trim());
        if (!ins && (item.nombre || item.name || itemId)) {
          const targetName = (item.nombre || item.name || itemId || '').trim().toLowerCase();
          ins = insumos.find(i => (i.nombre || '').trim().toLowerCase() === targetName);
        }
        if (ins) {
          const { costUlt, costProm } = getSanitizedInsumoCosts(ins);
          costoReceta += (costUlt * cant);
          costoRecetaPromedio += (costProm * cant);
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
      const cant = safeParseFloat(item.cantidad);
      if (itemTipo === 'sub') {
        addSubIngredients(itemId, cant * ratioDeUso);
      } else {
        needed[itemId] = (needed[itemId] || 0) + (cant * ratioDeUso);
      }
    });
  }

  (items || []).forEach(eItem => {
    if (eItem.itemType === 'serv') return;
    const p = productos.find(x => String(x.id) === String(eItem.prodId));
    if (!p || !p.items) return;
    const itemQty = safeParseFloat(eItem.qty);
    p.items.forEach(recetaItem => {
      const cant = safeParseFloat(recetaItem.cantidad);
      if (recetaItem.tipo === 'ins') {
        needed[recetaItem.id] = (needed[recetaItem.id] || 0) + (cant * itemQty);
      } else if (recetaItem.tipo === 'sub') {
        addSubIngredients(recetaItem.id, cant * itemQty);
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
    const qty = safeParseFloat(eItem.qty) || 1;

    p.items.forEach(recetaItem => {
      const id = recetaItem.id || recetaItem.insumoId;
      const tipo = recetaItem.tipo || 'ins';
      const cant = safeParseFloat(recetaItem.cantidad) * qty;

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
  let subtotalBruto = 0;
  let descuentoItemsMonto = 0;
  let subtotal = 0;

  (items || []).forEach(item => {
    let price = 0;
    if (item.itemType === 'serv') {
      const s = servicios.find(x => x.id === item.prodId);
      if (s) price = safeParseFloat(s.precio);
    } else {
      const p = productos.find(x => x.id === item.prodId);
      if (p) price = safeParseFloat(p.precio);
    }
    const itemDesc = safeParseFloat(item.descuento);
    const itemQty = safeParseFloat(item.qty);
    const itemTotalOriginal = price * itemQty;
    const itemDiscountVal = itemTotalOriginal * (itemDesc / 100);
    const itemTotalConDescuento = itemTotalOriginal - itemDiscountVal;

    subtotalBruto += itemTotalOriginal;
    descuentoItemsMonto += itemDiscountVal;
    subtotal += itemTotalConDescuento;
  });

  const dPct = safeParseFloat(descuentoPct);
  const iPct = safeParseFloat(impuestoPct);
  const sPct = safeParseFloat(servicioPct);

  const descuentoMonto = subtotal * (dPct / 100);
  const descuentoTotalMonto = descuentoItemsMonto + descuentoMonto;
  const subtotalConDescuento = subtotal - descuentoMonto;
  const impuestoMonto = subtotalConDescuento * (iPct / 100);
  const servicioMonto = subtotalConDescuento * (sPct / 100);
  const totalGeneral = subtotalConDescuento + impuestoMonto + servicioMonto;

  return {
    subtotalBruto,
    descuentoItemsMonto,
    subtotal,
    descuentoMonto,
    descuentoTotalMonto,
    subtotalConDescuento,
    impuestoMonto,
    servicioMonto,
    totalGeneral
  };
}
