import { calcEventoTotals, calcEventoNeeded } from '../../utils/calculations'

// ── Tool declarations for Gemini function calling ──────────────────────────

export const toolDeclarations = [
  // ─── INSUMOS ───
  {
    name: 'add_insumo',
    description: 'Agrega un nuevo insumo (ingrediente base) al catálogo. Pide al usuario los campos que no te haya dado.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre:    { type: 'STRING', description: 'Nombre del insumo (ej. "Filete de Res")' },
        grupo:     { type: 'STRING', description: 'Categoría: Proteinas, Mariscos, Abarrotes, Lacteos, Vegetales, Bebidas o Empaque y Desechable', enum: ['Proteinas','Mariscos','Abarrotes','Lacteos','Vegetales','Bebidas','Empaque y Desechable'] },
        unidad:    { type: 'STRING', description: 'Unidad mínima de medida', enum: ['kg','gr','lt','ml','oz'] },
        costoBase: { type: 'NUMBER', description: 'Costo base por unidad (antes de merma e IVA)' },
        merma:     { type: 'NUMBER', description: 'Porcentaje de merma (0-99). Si no se especifica, usar 0' },
        iva:       { type: 'NUMBER', description: 'Porcentaje de IVA. Si no se especifica, usar 16' },
      },
      required: ['nombre', 'grupo', 'unidad', 'costoBase'],
    },
  },
  {
    name: 'update_insumo',
    description: 'Actualiza un insumo existente. Busca por nombre si no se proporciona ID.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:        { type: 'STRING', description: 'ID del insumo (si se conoce)' },
        nombre:    { type: 'STRING', description: 'Nombre del insumo para buscarlo (si no se tiene ID)' },
        updates:   {
          type: 'OBJECT',
          description: 'Campos a actualizar',
          properties: {
            nombre:    { type: 'STRING' },
            grupo:     { type: 'STRING' },
            unidad:    { type: 'STRING' },
            costoBase: { type: 'NUMBER' },
            merma:     { type: 'NUMBER' },
            iva:       { type: 'NUMBER' },
          },
        },
      },
      required: ['updates'],
    },
  },
  {
    name: 'delete_insumo',
    description: 'Elimina un insumo del catálogo. Pide confirmación al usuario antes de eliminar.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:     { type: 'STRING', description: 'ID del insumo' },
        nombre: { type: 'STRING', description: 'Nombre del insumo (para buscar si no hay ID)' },
      },
    },
  },
  {
    name: 'list_insumos',
    description: 'Lista los insumos registrados, opcionalmente filtrados por grupo o nombre.',
    parameters: {
      type: 'OBJECT',
      properties: {
        grupo:  { type: 'STRING', description: 'Filtrar por categoría' },
        nombre: { type: 'STRING', description: 'Filtrar por nombre (búsqueda parcial)' },
        limit:  { type: 'NUMBER', description: 'Máximo de resultados a mostrar (default 10)' },
      },
    },
  },

  // ─── PROVEEDORES ───
  {
    name: 'add_proveedor',
    description: 'Agrega un nuevo proveedor.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING', description: 'Nombre comercial' },
        razon:  { type: 'STRING', description: 'Razón social (opcional)' },
        rfc:    { type: 'STRING', description: 'RFC (opcional)' },
        dir:    { type: 'STRING', description: 'Dirección (opcional)' },
        email:  { type: 'STRING', description: 'Email (opcional)' },
        tel:    { type: 'STRING', description: 'Teléfono (opcional)' },
        grupo:  { type: 'STRING', description: 'Grupo principal', enum: ['Proteinas','Mariscos','Abarrotes','Lacteos','Vegetales','Bebidas','Servicios','Varios'] },
      },
      required: ['nombre', 'grupo'],
    },
  },
  {
    name: 'update_proveedor',
    description: 'Actualiza un proveedor existente.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:      { type: 'STRING' },
        nombre:  { type: 'STRING', description: 'Nombre para buscarlo' },
        updates: {
          type: 'OBJECT',
          properties: {
            nombre: { type: 'STRING' }, razon: { type: 'STRING' }, rfc: { type: 'STRING' },
            dir: { type: 'STRING' }, email: { type: 'STRING' }, tel: { type: 'STRING' },
            grupo: { type: 'STRING' },
          },
        },
      },
      required: ['updates'],
    },
  },
  {
    name: 'delete_proveedor',
    description: 'Elimina un proveedor.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:     { type: 'STRING' },
        nombre: { type: 'STRING' },
      },
    },
  },
  {
    name: 'list_proveedores',
    description: 'Lista proveedores registrados.',
    parameters: {
      type: 'OBJECT',
      properties: {
        grupo:  { type: 'STRING' },
        nombre: { type: 'STRING' },
        limit:  { type: 'NUMBER' },
      },
    },
  },

  // ─── PRESENTACIONES ───
  {
    name: 'add_presentacion',
    description: 'Agrega una presentación comercial ligada a un insumo existente.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre:      { type: 'STRING', description: 'Nombre de la presentación (ej. "Saco 50kg")' },
        insumoNombre:{ type: 'STRING', description: 'Nombre del insumo al que pertenece' },
        prov:        { type: 'STRING', description: 'Nombre del proveedor' },
        rend:        { type: 'NUMBER', description: 'Rendimiento/contenido de la presentación' },
        costo:       { type: 'NUMBER', description: 'Costo de compra (sin IVA)' },
        iva:         { type: 'NUMBER', description: 'Porcentaje de IVA (default 16)' },
      },
      required: ['nombre', 'insumoNombre', 'rend', 'costo'],
    },
  },
  {
    name: 'delete_presentacion',
    description: 'Elimina una presentación.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:     { type: 'STRING' },
        nombre: { type: 'STRING' },
      },
    },
  },

  // ─── SUB-RECETAS ───
  {
    name: 'add_subreceta',
    description: 'Crea una nueva sub-receta/mix. Los items son insumos con sus cantidades.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING', description: 'Nombre de la sub-receta' },
        rend:   { type: 'NUMBER', description: 'Rendimiento/producción total' },
        unidad: { type: 'STRING', description: 'Unidad del rendimiento', enum: ['kg','gr','lt','ml','oz'] },
        area:   { type: 'STRING', description: 'Área de producción', enum: ['Cocina','Barra'] },
        procedimiento: { type: 'STRING', description: 'Procedimiento de preparación (opcional)' },
        items:  {
          type: 'ARRAY',
          description: 'Lista de insumos con cantidades',
          items: {
            type: 'OBJECT',
            properties: {
              insumoNombre: { type: 'STRING', description: 'Nombre del insumo' },
              cantidad:     { type: 'NUMBER', description: 'Cantidad a usar' },
            },
            required: ['insumoNombre', 'cantidad'],
          },
        },
      },
      required: ['nombre', 'rend', 'unidad', 'items'],
    },
  },
  {
    name: 'delete_subreceta',
    description: 'Elimina una sub-receta.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:     { type: 'STRING' },
        nombre: { type: 'STRING' },
      },
    },
  },
  {
    name: 'list_subrecetas',
    description: 'Lista sub-recetas registradas.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING' },
        limit:  { type: 'NUMBER' },
      },
    },
  },

  // ─── PRODUCTOS ───
  {
    name: 'add_producto',
    description: 'Crea un nuevo producto/platillo del menú. Los items pueden ser insumos o sub-recetas.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING', description: 'Nombre del platillo' },
        precio: { type: 'NUMBER', description: 'Precio de venta (con IVA)' },
        iva:    { type: 'NUMBER', description: 'Porcentaje de IVA (default 16)' },
        area:   { type: 'STRING', enum: ['Cocina','Barra'] },
        procedimiento: { type: 'STRING', description: 'Procedimiento (opcional)' },
        items:  {
          type: 'ARRAY',
          description: 'Ingredientes: insumos y/o sub-recetas con cantidades',
          items: {
            type: 'OBJECT',
            properties: {
              nombre:   { type: 'STRING', description: 'Nombre del insumo o sub-receta' },
              tipo:     { type: 'STRING', description: 'Tipo: "ins" para insumo, "sub" para sub-receta', enum: ['ins','sub'] },
              cantidad: { type: 'NUMBER', description: 'Cantidad a usar en la receta' },
            },
            required: ['nombre', 'tipo', 'cantidad'],
          },
        },
      },
      required: ['nombre', 'precio', 'items'],
    },
  },
  {
    name: 'update_producto',
    description: 'Actualiza un producto existente (precio, nombre, etc.).',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:      { type: 'STRING' },
        nombre:  { type: 'STRING' },
        updates: {
          type: 'OBJECT',
          properties: {
            nombre: { type: 'STRING' }, precio: { type: 'NUMBER' }, iva: { type: 'NUMBER' },
            area: { type: 'STRING' }, procedimiento: { type: 'STRING' },
          },
        },
      },
      required: ['updates'],
    },
  },
  {
    name: 'delete_producto',
    description: 'Elimina un producto del catálogo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:     { type: 'STRING' },
        nombre: { type: 'STRING' },
      },
    },
  },
  {
    name: 'list_productos',
    description: 'Lista productos/platillos del menú con sus costos y márgenes.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING' },
        area:   { type: 'STRING' },
        limit:  { type: 'NUMBER' },
      },
    },
  },

  // ─── COMPRAS ───
  {
    name: 'add_compra',
    description: 'Registra una nueva compra/factura.',
    parameters: {
      type: 'OBJECT',
      properties: {
        fecha:    { type: 'STRING', description: 'Fecha de la compra (YYYY-MM-DD)' },
        prov:     { type: 'STRING', description: 'Nombre del proveedor' },
        concepto: { type: 'STRING', description: 'Concepto/referencia de la factura' },
        monto:    { type: 'NUMBER', description: 'Monto subtotal (antes de IVA)' },
        iva:      { type: 'NUMBER', description: 'Porcentaje de IVA (default 0)' },
        notas:    { type: 'STRING', description: 'Notas adicionales (opcional)' },
      },
      required: ['fecha', 'prov', 'concepto', 'monto'],
    },
  },
  {
    name: 'delete_compra',
    description: 'Elimina una compra registrada.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
      },
      required: ['id'],
    },
  },
  {
    name: 'list_compras',
    description: 'Lista las compras registradas, opcionalmente filtradas por proveedor o fecha.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prov:      { type: 'STRING' },
        fechaDesde:{ type: 'STRING', description: 'Fecha desde (YYYY-MM-DD)' },
        fechaHasta:{ type: 'STRING', description: 'Fecha hasta (YYYY-MM-DD)' },
        limit:     { type: 'NUMBER' },
      },
    },
  },

  // ─── GASTOS ───
  {
    name: 'add_gasto',
    description: 'Registra un nuevo gasto operativo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        concepto: { type: 'STRING', description: 'Descripción del gasto (ej. "Renta Local")' },
        monto:    { type: 'NUMBER', description: 'Monto del gasto' },
        fecha:    { type: 'STRING', description: 'Fecha (YYYY-MM-DD)' },
        tipo:     { type: 'STRING', description: 'Tipo de gasto', enum: ['Fijo','Variable'] },
        notas:    { type: 'STRING', description: 'Notas adicionales (opcional)' },
      },
      required: ['concepto', 'monto', 'fecha', 'tipo'],
    },
  },
  {
    name: 'delete_gasto',
    description: 'Elimina un gasto registrado.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
      },
      required: ['id'],
    },
  },
  {
    name: 'list_gastos',
    description: 'Lista los gastos operativos.',
    parameters: {
      type: 'OBJECT',
      properties: {
        tipo:      { type: 'STRING' },
        fechaDesde:{ type: 'STRING' },
        fechaHasta:{ type: 'STRING' },
        limit:     { type: 'NUMBER' },
      },
    },
  },

  // ─── VENTAS ───
  {
    name: 'add_venta',
    description: 'Registra una nueva venta.',
    parameters: {
      type: 'OBJECT',
      properties: {
        fecha:          { type: 'STRING', description: 'Fecha de la venta (YYYY-MM-DD)' },
        productoNombre: { type: 'STRING', description: 'Nombre del producto vendido' },
        cantidad:       { type: 'NUMBER', description: 'Cantidad vendida' },
      },
      required: ['fecha', 'productoNombre', 'cantidad'],
    },
  },
  {
    name: 'delete_venta',
    description: 'Elimina un registro de venta.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: { type: 'STRING' },
      },
      required: ['id'],
    },
  },
  {
    name: 'list_ventas',
    description: 'Lista el historial de ventas.',
    parameters: {
      type: 'OBJECT',
      properties: {
        productoNombre: { type: 'STRING' },
        fechaDesde:     { type: 'STRING' },
        fechaHasta:     { type: 'STRING' },
        limit:          { type: 'NUMBER' },
      },
    },
  },

  // ─── SERVICIOS ───
  {
    name: 'add_servicio',
    description: 'Agrega un nuevo servicio extra (ej. renta de vajilla, músico).',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING', description: 'Nombre del servicio' },
        desc:   { type: 'STRING', description: 'Descripción (opcional)' },
        costo:  { type: 'NUMBER', description: 'Costo para la empresa' },
        precio: { type: 'NUMBER', description: 'Precio de venta al cliente' },
      },
      required: ['nombre', 'costo', 'precio'],
    },
  },
  {
    name: 'delete_servicio',
    description: 'Elimina un servicio.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id:     { type: 'STRING' },
        nombre: { type: 'STRING' },
      },
    },
  },
  {
    name: 'list_servicios',
    description: 'Lista los servicios extra registrados.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING' },
        limit:  { type: 'NUMBER' },
      },
    },
  },

  // ─── EVENTOS ───
  {
    name: 'add_evento',
    description: 'Crea un nuevo evento/cotización de banquete.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre:     { type: 'STRING', description: 'Nombre del evento' },
        fecha:      { type: 'STRING', description: 'Fecha del evento (YYYY-MM-DD)' },
        tipo:       { type: 'STRING', description: 'Tipo: Boda, Graduacion, Corporativo, Conferencia, Social, XV Años, Bautizo, Baby Shower, Otro' },
        pax:        { type: 'NUMBER', description: 'Número de invitados' },
        cliente:    { type: 'STRING', description: 'Nombre del cliente' },
        tel:        { type: 'STRING', description: 'Teléfono del cliente (opcional)' },
        email:      { type: 'STRING', description: 'Email del cliente (opcional)' },
        direccion:  { type: 'STRING', description: 'Dirección del evento (opcional)' },
        estadoPago: { type: 'STRING', enum: ['Pendiente','Anticipo','Pagado 100%'] },
        servicio:   { type: 'NUMBER', description: 'Porcentaje de servicio (default 0)' },
        impuesto:   { type: 'NUMBER', description: 'Porcentaje de impuesto (default 0)' },
        descuento:  { type: 'NUMBER', description: 'Porcentaje de descuento (default 0)' },
        items:      {
          type: 'ARRAY',
          description: 'Productos y servicios del evento',
          items: {
            type: 'OBJECT',
            properties: {
              nombre:   { type: 'STRING', description: 'Nombre del producto o servicio' },
              itemType: { type: 'STRING', enum: ['prod','serv'] },
              qty:      { type: 'NUMBER', description: 'Cantidad' },
            },
            required: ['nombre', 'itemType', 'qty'],
          },
        },
      },
      required: ['nombre', 'fecha', 'tipo', 'pax', 'cliente'],
    },
  },
  {
    name: 'list_eventos',
    description: 'Lista los eventos/cotizaciones registradas.',
    parameters: {
      type: 'OBJECT',
      properties: {
        nombre: { type: 'STRING' },
        limit:  { type: 'NUMBER' },
      },
    },
  },

  // ─── ANÁLISIS Y REPORTES ───
  {
    name: 'reporte_financiero',
    description: 'Genera un reporte financiero completo del negocio con ingresos, egresos, márgenes y métricas clave.',
    parameters: {
      type: 'OBJECT',
      properties: {
        fechaDesde: { type: 'STRING', description: 'Fecha inicio del periodo (YYYY-MM-DD, opcional)' },
        fechaHasta: { type: 'STRING', description: 'Fecha fin del periodo (YYYY-MM-DD, opcional)' },
      },
    },
  },
  {
    name: 'analisis_food_cost',
    description: 'Analiza el food cost de todos los productos, identifica alertas y oportunidades de mejora.',
    parameters: {
      type: 'OBJECT',
      properties: {
        umbral: { type: 'NUMBER', description: 'Umbral de alerta de food cost % (default 35)' },
      },
    },
  },
  {
    name: 'analisis_ventas',
    description: 'Analiza las ventas: productos más vendidos, ingresos por producto, tendencias.',
    parameters: {
      type: 'OBJECT',
      properties: {
        fechaDesde: { type: 'STRING' },
        fechaHasta: { type: 'STRING' },
        top:        { type: 'NUMBER', description: 'Cantidad de productos top a mostrar (default 10)' },
      },
    },
  },
  {
    name: 'analisis_rentabilidad',
    description: 'Clasifica productos por rentabilidad usando la Matriz BCG (Estrella, Vaca, Interrogación, Perro) cruzando volumen de ventas con margen.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
]


// ── Tool execution engine ──────────────────────────────────────────────────

function findByName(list, name) {
  if (!name) return null
  const lower = name.toLowerCase().trim()
  return list.find(item => (item.nombre || '').toLowerCase().trim() === lower)
    || list.find(item => (item.nombre || '').toLowerCase().includes(lower))
}

function filterByDate(list, dateField, desde, hasta) {
  let filtered = [...list]
  if (desde) filtered = filtered.filter(item => (item[dateField] || '') >= desde)
  if (hasta) filtered = filtered.filter(item => (item[dateField] || '') <= hasta)
  return filtered
}

export async function executeTool(name, args, ctx) {
  const {
    insumos, presentaciones, subRecetas, productos, proveedores,
    compras, gastos, ventasLog, servicios, eventos, perfilNegocio,
    addInsumo, updateInsumo, addPresentacion, addSubReceta,
    addProducto, updateProducto, addProveedor, updateProveedor,
    addCompra, addGasto, addVenta, addServicio, addEvento,
    deleteItem,
  } = ctx

  switch (name) {

    // ─── INSUMOS ─────────────────────────────────────
    case 'add_insumo': {
      const merma = args.merma ?? 0
      const iva = args.iva ?? 16
      const mermaFactor = merma >= 100 ? 0.99 : merma / 100
      const costo = args.costoBase / (1 - mermaFactor)
      const total = costo * (1 + iva / 100)
      const result = await addInsumo({
        nombre: args.nombre, grupo: args.grupo, unidad: args.unidad,
        costoBase: args.costoBase, costoPromedio: args.costoBase,
        merma, iva, costo, total,
      })
      return { success: true, message: `Insumo "${args.nombre}" creado con ID ${result.id}. Costo neto: $${costo.toFixed(2)}, Total con IVA: $${total.toFixed(2)}` }
    }

    case 'update_insumo': {
      const insumo = args.id ? insumos.find(i => i.id === args.id) : findByName(insumos, args.nombre)
      if (!insumo) return { success: false, message: `No se encontró el insumo "${args.nombre || args.id}".` }
      const updated = { ...insumo, ...args.updates }
      const mermaFactor = (updated.merma || 0) >= 100 ? 0.99 : (updated.merma || 0) / 100
      updated.costo = (updated.costoBase || 0) / (1 - mermaFactor)
      updated.total = updated.costo * (1 + ((updated.iva || 0) / 100))
      updated.costoPromedio = updated.costoPromedio || updated.costoBase
      await updateInsumo(insumo.id, updated)
      return { success: true, message: `Insumo "${updated.nombre}" actualizado correctamente.` }
    }

    case 'delete_insumo': {
      const insumo = args.id ? insumos.find(i => i.id === args.id) : findByName(insumos, args.nombre)
      if (!insumo) return { success: false, message: `No se encontró el insumo "${args.nombre || args.id}".` }
      await deleteItem('insumo', insumo.id)
      return { success: true, message: `Insumo "${insumo.nombre}" eliminado.` }
    }

    case 'list_insumos': {
      let list = [...insumos]
      if (args.grupo) list = list.filter(i => i.grupo === args.grupo)
      if (args.nombre) list = list.filter(i => (i.nombre || '').toLowerCase().includes(args.nombre.toLowerCase()))
      list = list.slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(i => ({
          id: i.id, nombre: i.nombre, grupo: i.grupo, unidad: i.unidad,
          costoBase: i.costoBase, costo: i.costo, total: i.total, merma: i.merma,
        })),
        message: `Se encontraron ${list.length} insumos.`,
      }
    }

    // ─── PROVEEDORES ─────────────────────────────────
    case 'add_proveedor': {
      const result = await addProveedor({
        nombre: args.nombre, razon: args.razon || '', rfc: args.rfc || '',
        dir: args.dir || '', email: args.email || '', tel: args.tel || '',
        grupo: args.grupo,
      })
      return { success: true, message: `Proveedor "${args.nombre}" creado con ID ${result.id}.` }
    }

    case 'update_proveedor': {
      const prov = args.id ? proveedores.find(p => p.id === args.id) : findByName(proveedores, args.nombre)
      if (!prov) return { success: false, message: `No se encontró el proveedor "${args.nombre || args.id}".` }
      await updateProveedor(prov.id, { ...prov, ...args.updates })
      return { success: true, message: `Proveedor "${prov.nombre}" actualizado.` }
    }

    case 'delete_proveedor': {
      const prov = args.id ? proveedores.find(p => p.id === args.id) : findByName(proveedores, args.nombre)
      if (!prov) return { success: false, message: `No se encontró el proveedor "${args.nombre || args.id}".` }
      await deleteItem('proveedor', prov.id)
      return { success: true, message: `Proveedor "${prov.nombre}" eliminado.` }
    }

    case 'list_proveedores': {
      let list = [...proveedores]
      if (args.grupo) list = list.filter(p => p.grupo === args.grupo)
      if (args.nombre) list = list.filter(p => (p.nombre || '').toLowerCase().includes(args.nombre.toLowerCase()))
      list = list.slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(p => ({ id: p.id, nombre: p.nombre, grupo: p.grupo, tel: p.tel, email: p.email })),
        message: `Se encontraron ${list.length} proveedores.`,
      }
    }

    // ─── PRESENTACIONES ──────────────────────────────
    case 'add_presentacion': {
      const insumo = findByName(insumos, args.insumoNombre)
      if (!insumo) return { success: false, message: `No se encontró el insumo "${args.insumoNombre}". Registra el insumo primero.` }
      const iva = args.iva ?? 16
      const total = args.costo * (1 + iva / 100)
      const result = await addPresentacion({
        nombre: args.nombre, insumoId: insumo.id, grupo: insumo.grupo,
        unidad: insumo.unidad, prov: args.prov || '',
        rend: args.rend, costo: args.costo, iva, total,
      })
      return { success: true, message: `Presentación "${args.nombre}" creada para insumo "${insumo.nombre}". Total: $${total.toFixed(2)}` }
    }

    case 'delete_presentacion': {
      const pres = args.id ? presentaciones.find(p => p.id === args.id) : findByName(presentaciones, args.nombre)
      if (!pres) return { success: false, message: `No se encontró la presentación "${args.nombre || args.id}".` }
      await deleteItem('presentacion', pres.id)
      return { success: true, message: `Presentación "${pres.nombre}" eliminada.` }
    }

    // ─── SUBRECETAS ──────────────────────────────────
    case 'add_subreceta': {
      const items = []
      const notFound = []
      for (const item of (args.items || [])) {
        const ins = findByName(insumos, item.insumoNombre)
        if (!ins) { notFound.push(item.insumoNombre); continue }
        items.push({ insumoId: ins.id, cantidad: item.cantidad })
      }
      if (notFound.length > 0) {
        return { success: false, message: `No se encontraron estos insumos: ${notFound.join(', ')}. Regístralos primero.` }
      }
      const result = await addSubReceta({
        nombre: args.nombre, rend: args.rend, unidad: args.unidad,
        area: args.area || 'Cocina', procedimiento: args.procedimiento || '',
        items,
      })
      return { success: true, message: `Sub-receta "${args.nombre}" creada con ${items.length} insumos.` }
    }

    case 'delete_subreceta': {
      const sub = args.id ? subRecetas.find(s => s.id === args.id) : findByName(subRecetas, args.nombre)
      if (!sub) return { success: false, message: `No se encontró la sub-receta "${args.nombre || args.id}".` }
      await deleteItem('subreceta', sub.id)
      return { success: true, message: `Sub-receta "${sub.nombre}" eliminada.` }
    }

    case 'list_subrecetas': {
      let list = [...subRecetas]
      if (args.nombre) list = list.filter(s => (s.nombre || '').toLowerCase().includes(args.nombre.toLowerCase()))
      list = list.slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(s => ({
          id: s.id, nombre: s.nombre, rend: s.rend, unidad: s.unidad,
          costoTotal: s.costoTotal, costoUnitario: s.costoUnitario,
          numItems: (s.items || []).length,
        })),
        message: `Se encontraron ${list.length} sub-recetas.`,
      }
    }

    // ─── PRODUCTOS ───────────────────────────────────
    case 'add_producto': {
      const items = []
      const notFound = []
      for (const item of (args.items || [])) {
        if (item.tipo === 'ins') {
          const ins = findByName(insumos, item.nombre)
          if (!ins) { notFound.push(item.nombre); continue }
          items.push({ id: ins.id, tipo: 'ins', cantidad: item.cantidad })
        } else {
          const sub = findByName(subRecetas, item.nombre)
          if (!sub) { notFound.push(item.nombre); continue }
          items.push({ id: sub.id, tipo: 'sub', cantidad: item.cantidad })
        }
      }
      if (notFound.length > 0) {
        return { success: false, message: `No se encontraron: ${notFound.join(', ')}. Registra estos elementos primero.` }
      }
      const iva = args.iva ?? 16
      const result = await addProducto({
        nombre: args.nombre, precio: args.precio, iva,
        area: args.area || 'Cocina', procedimiento: args.procedimiento || '',
        items, ventas: 0,
      })
      return { success: true, message: `Producto "${args.nombre}" creado a $${args.precio.toFixed(2)} con ${items.length} ingredientes.` }
    }

    case 'update_producto': {
      const prod = args.id ? productos.find(p => p.id === args.id) : findByName(productos, args.nombre)
      if (!prod) return { success: false, message: `No se encontró el producto "${args.nombre || args.id}".` }
      await updateProducto(prod.id, { ...prod, ...args.updates })
      return { success: true, message: `Producto "${prod.nombre}" actualizado.` }
    }

    case 'delete_producto': {
      const prod = args.id ? productos.find(p => p.id === args.id) : findByName(productos, args.nombre)
      if (!prod) return { success: false, message: `No se encontró el producto "${args.nombre || args.id}".` }
      await deleteItem('producto', prod.id)
      return { success: true, message: `Producto "${prod.nombre}" eliminado.` }
    }

    case 'list_productos': {
      let list = [...productos]
      if (args.nombre) list = list.filter(p => (p.nombre || '').toLowerCase().includes(args.nombre.toLowerCase()))
      if (args.area) list = list.filter(p => p.area === args.area)
      list = list.slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(p => ({
          id: p.id, nombre: p.nombre, precio: p.precio, area: p.area,
          costoReceta: p.costoReceta, foodCost: p.foodCost, margen: p.margen,
        })),
        message: `Se encontraron ${list.length} productos.`,
      }
    }

    // ─── COMPRAS ─────────────────────────────────────
    case 'add_compra': {
      const iva = args.iva ?? 0
      const total = args.monto + (args.monto * iva / 100)
      const result = await addCompra({
        fecha: args.fecha, prov: args.prov, concepto: args.concepto,
        monto: args.monto, iva, total, notas: args.notas || '',
      })
      return { success: true, message: `Compra registrada: "${args.concepto}" por $${total.toFixed(2)} de ${args.prov}.` }
    }

    case 'delete_compra': {
      const compra = compras.find(c => c.id === args.id)
      if (!compra) return { success: false, message: `No se encontró la compra con ID "${args.id}".` }
      await deleteItem('compra', args.id)
      return { success: true, message: `Compra eliminada.` }
    }

    case 'list_compras': {
      let list = filterByDate(compras, 'fecha', args.fechaDesde, args.fechaHasta)
      if (args.prov) list = list.filter(c => (c.prov || '').toLowerCase().includes(args.prov.toLowerCase()))
      list = list.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(c => ({ id: c.id, fecha: c.fecha, prov: c.prov, concepto: c.concepto, monto: c.monto, total: c.total })),
        message: `Se encontraron ${list.length} compras.`,
      }
    }

    // ─── GASTOS ──────────────────────────────────────
    case 'add_gasto': {
      const result = await addGasto({
        concepto: args.concepto, monto: args.monto, fecha: args.fecha,
        tipo: args.tipo, notas: args.notas || '',
      })
      return { success: true, message: `Gasto "${args.concepto}" de $${args.monto.toFixed(2)} registrado como ${args.tipo}.` }
    }

    case 'delete_gasto': {
      const gasto = gastos.find(g => g.id === args.id)
      if (!gasto) return { success: false, message: `No se encontró el gasto con ID "${args.id}".` }
      await deleteItem('gasto', args.id)
      return { success: true, message: `Gasto eliminado.` }
    }

    case 'list_gastos': {
      let list = filterByDate(gastos, 'fecha', args.fechaDesde, args.fechaHasta)
      if (args.tipo) list = list.filter(g => g.tipo === args.tipo)
      list = list.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(g => ({ id: g.id, fecha: g.fecha, concepto: g.concepto, monto: g.monto, tipo: g.tipo })),
        message: `Se encontraron ${list.length} gastos.`,
      }
    }

    // ─── VENTAS ──────────────────────────────────────
    case 'add_venta': {
      const prod = findByName(productos, args.productoNombre)
      if (!prod) return { success: false, message: `No se encontró el producto "${args.productoNombre}".` }
      const total = (prod.precio || 0) * args.cantidad
      const result = await addVenta({
        fecha: args.fecha, prodId: prod.id, prodNombre: prod.nombre,
        cantidad: args.cantidad, precioUnitario: prod.precio,
        costoUnitario: prod.costoReceta || 0, iva: prod.iva || 16, total,
      })
      return { success: true, message: `Venta registrada: ${args.cantidad}x "${prod.nombre}" por $${total.toFixed(2)}.` }
    }

    case 'delete_venta': {
      const venta = ventasLog.find(v => v.id === args.id)
      if (!venta) return { success: false, message: `No se encontró la venta con ID "${args.id}".` }
      await deleteItem('venta', args.id)
      return { success: true, message: `Venta eliminada.` }
    }

    case 'list_ventas': {
      let list = filterByDate(ventasLog, 'fecha', args.fechaDesde, args.fechaHasta)
      if (args.productoNombre) list = list.filter(v => (v.prodNombre || '').toLowerCase().includes(args.productoNombre.toLowerCase()))
      list = list.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(v => ({ id: v.id, fecha: v.fecha, prodNombre: v.prodNombre, cantidad: v.cantidad, total: v.total })),
        message: `Se encontraron ${list.length} ventas.`,
      }
    }

    // ─── SERVICIOS ───────────────────────────────────
    case 'add_servicio': {
      const result = await addServicio({
        nombre: args.nombre, desc: args.desc || '',
        costo: args.costo, precio: args.precio,
      })
      return { success: true, message: `Servicio "${args.nombre}" creado. Costo: $${args.costo.toFixed(2)}, Precio: $${args.precio.toFixed(2)}, Margen: ${(((args.precio - args.costo) / args.precio) * 100).toFixed(1)}%` }
    }

    case 'delete_servicio': {
      const serv = args.id ? servicios.find(s => s.id === args.id) : findByName(servicios, args.nombre)
      if (!serv) return { success: false, message: `No se encontró el servicio "${args.nombre || args.id}".` }
      await deleteItem('servicio', serv.id)
      return { success: true, message: `Servicio "${serv.nombre}" eliminado.` }
    }

    case 'list_servicios': {
      let list = [...servicios]
      if (args.nombre) list = list.filter(s => (s.nombre || '').toLowerCase().includes(args.nombre.toLowerCase()))
      list = list.slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(s => ({
          id: s.id, nombre: s.nombre, costo: s.costo, precio: s.precio,
          margen: s.precio > 0 ? (((s.precio - s.costo) / s.precio) * 100).toFixed(1) + '%' : '0%',
        })),
        message: `Se encontraron ${list.length} servicios.`,
      }
    }

    // ─── EVENTOS ─────────────────────────────────────
    case 'add_evento': {
      const items = []
      const notFound = []
      for (const item of (args.items || [])) {
        if (item.itemType === 'prod') {
          const prod = findByName(productos, item.nombre)
          if (!prod) { notFound.push(item.nombre); continue }
          items.push({ id: 'evit_' + Date.now() + Math.random(), prodId: prod.id, itemType: 'prod', qty: item.qty })
        } else {
          const serv = findByName(servicios, item.nombre)
          if (!serv) { notFound.push(item.nombre); continue }
          items.push({ id: 'evit_' + Date.now() + Math.random(), prodId: serv.id, itemType: 'serv', qty: item.qty })
        }
      }
      if (notFound.length > 0) {
        return { success: false, message: `No se encontraron: ${notFound.join(', ')}. Registra estos elementos primero.` }
      }
      const folio = 'COT-' + String(Date.now()).slice(-6)
      const result = await addEvento({
        nombre: args.nombre, folio, fecha: args.fecha, tipo: args.tipo,
        pax: args.pax, cliente: args.cliente, tel: args.tel || '', email: args.email || '',
        direccion: args.direccion || '', estadoPago: args.estadoPago || 'Pendiente',
        servicio: args.servicio || 0, impuesto: args.impuesto || 0, descuento: args.descuento || 0,
        items, ventasGeneradas: false,
      })
      return { success: true, message: `Evento "${args.nombre}" creado con folio ${folio} para ${args.pax} personas.` }
    }

    case 'list_eventos': {
      let list = [...eventos]
      if (args.nombre) list = list.filter(e => (e.nombre || '').toLowerCase().includes(args.nombre.toLowerCase()))
      list = list.slice(0, args.limit || 10)
      return {
        success: true,
        data: list.map(e => ({
          id: e.id, nombre: e.nombre, folio: e.folio, fecha: e.fecha,
          tipo: e.tipo, pax: e.pax, cliente: e.cliente, estadoPago: e.estadoPago,
        })),
        message: `Se encontraron ${list.length} eventos.`,
      }
    }

    // ─── ANÁLISIS Y REPORTES ─────────────────────────
    case 'reporte_financiero': {
      let ventas = [...ventasLog]
      let gastosF = [...gastos]
      let comprasF = [...compras]
      if (args.fechaDesde) {
        ventas = ventas.filter(v => (v.fecha || '') >= args.fechaDesde)
        gastosF = gastosF.filter(g => (g.fecha || '') >= args.fechaDesde)
        comprasF = comprasF.filter(c => (c.fecha || '') >= args.fechaDesde)
      }
      if (args.fechaHasta) {
        ventas = ventas.filter(v => (v.fecha || '') <= args.fechaHasta)
        gastosF = gastosF.filter(g => (g.fecha || '') <= args.fechaHasta)
        comprasF = comprasF.filter(c => (c.fecha || '') <= args.fechaHasta)
      }
      const totalVentas = ventas.reduce((s, v) => s + (v.total || 0), 0)
      const costoVentas = ventas.reduce((s, v) => s + ((v.costoUnitario || 0) * (v.cantidad || 0)), 0)
      const totalGastos = gastosF.reduce((s, g) => s + (g.monto || 0), 0)
      const gastosFijos = gastosF.filter(g => g.tipo === 'Fijo').reduce((s, g) => s + (g.monto || 0), 0)
      const gastosVars = gastosF.filter(g => g.tipo === 'Variable').reduce((s, g) => s + (g.monto || 0), 0)
      const totalCompras = comprasF.reduce((s, c) => s + (c.total || 0), 0)
      const utilidadBruta = totalVentas - costoVentas
      const utilidadNeta = utilidadBruta - totalGastos
      return {
        success: true,
        data: {
          periodo: { desde: args.fechaDesde || 'Todo', hasta: args.fechaHasta || 'Todo' },
          ingresos: { ventasTotales: totalVentas, numTransacciones: ventas.length },
          costos: { costoDeVentas: costoVentas, comprasTotales: totalCompras },
          gastos: { total: totalGastos, fijos: gastosFijos, variables: gastosVars },
          utilidad: { bruta: utilidadBruta, neta: utilidadNeta, margenBruto: totalVentas > 0 ? ((utilidadBruta / totalVentas) * 100) : 0, margenNeto: totalVentas > 0 ? ((utilidadNeta / totalVentas) * 100) : 0 },
          catalogo: { insumos: insumos.length, productos: productos.length, subRecetas: subRecetas.length, proveedores: proveedores.length },
        },
        message: 'Reporte financiero generado.',
      }
    }

    case 'analisis_food_cost': {
      const umbral = args.umbral || 35
      const alertas = productos.filter(p => (p.foodCost || 0) > umbral)
        .sort((a, b) => (b.foodCost || 0) - (a.foodCost || 0))
      const saludables = productos.filter(p => (p.foodCost || 0) <= umbral && (p.foodCost || 0) > 0)
      const promedioFC = productos.length > 0
        ? productos.reduce((s, p) => s + (p.foodCost || 0), 0) / productos.length : 0
      return {
        success: true,
        data: {
          promedioFoodCost: promedioFC,
          umbralAlerta: umbral,
          productosEnAlerta: alertas.map(p => ({
            nombre: p.nombre, foodCost: p.foodCost, precio: p.precio,
            costoReceta: p.costoReceta, margen: p.margen,
          })),
          productosSaludables: saludables.length,
          totalProductos: productos.length,
        },
        message: `Análisis completo. ${alertas.length} productos superan el ${umbral}% de food cost.`,
      }
    }

    case 'analisis_ventas': {
      let ventas = filterByDate(ventasLog, 'fecha', args.fechaDesde, args.fechaHasta)
      const porProducto = {}
      ventas.forEach(v => {
        const key = v.prodNombre || v.prodId
        if (!porProducto[key]) porProducto[key] = { nombre: key, cantidad: 0, ingresos: 0, costo: 0 }
        porProducto[key].cantidad += v.cantidad || 0
        porProducto[key].ingresos += v.total || 0
        porProducto[key].costo += (v.costoUnitario || 0) * (v.cantidad || 0)
      })
      const ranking = Object.values(porProducto)
        .sort((a, b) => b.ingresos - a.ingresos)
        .slice(0, args.top || 10)
        .map(p => ({ ...p, utilidad: p.ingresos - p.costo, margen: p.ingresos > 0 ? ((p.ingresos - p.costo) / p.ingresos * 100) : 0 }))
      return {
        success: true,
        data: {
          totalVentas: ventas.reduce((s, v) => s + (v.total || 0), 0),
          totalTransacciones: ventas.length,
          ranking,
        },
        message: `Análisis de ventas completo: ${ventas.length} transacciones.`,
      }
    }

    case 'analisis_rentabilidad': {
      const ventasPorProd = {}
      ventasLog.forEach(v => {
        if (!ventasPorProd[v.prodId]) ventasPorProd[v.prodId] = 0
        ventasPorProd[v.prodId] += v.cantidad || 0
      })
      const avgVentas = Object.values(ventasPorProd).length > 0
        ? Object.values(ventasPorProd).reduce((a, b) => a + b, 0) / Object.values(ventasPorProd).length : 0
      const avgMargen = productos.length > 0
        ? productos.reduce((s, p) => s + (p.margen || 0), 0) / productos.length : 0
      const clasificacion = productos.map(p => {
        const unidadesVendidas = ventasPorProd[p.id] || 0
        const altaVenta = unidadesVendidas >= avgVentas
        const altoMargen = (p.margen || 0) >= avgMargen
        let categoria
        if (altaVenta && altoMargen) categoria = 'Estrella'
        else if (altaVenta && !altoMargen) categoria = 'Vaca'
        else if (!altaVenta && altoMargen) categoria = 'Interrogación'
        else categoria = 'Perro'
        return {
          nombre: p.nombre, categoria, margen: p.margen, foodCost: p.foodCost,
          precio: p.precio, unidadesVendidas,
        }
      })
      return {
        success: true,
        data: {
          promedioMargen: avgMargen,
          promedioVentas: avgVentas,
          estrellas: clasificacion.filter(c => c.categoria === 'Estrella'),
          vacas: clasificacion.filter(c => c.categoria === 'Vaca'),
          interrogacion: clasificacion.filter(c => c.categoria === 'Interrogación'),
          perros: clasificacion.filter(c => c.categoria === 'Perro'),
        },
        message: 'Análisis BCG completado.',
      }
    }

    default:
      return { success: false, message: `Herramienta "${name}" no reconocida.` }
  }
}
