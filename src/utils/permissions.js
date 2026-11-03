import {
  LayoutDashboard,
  Calculator,
  Building2,
  Wheat,
  BookOpen,
  ShoppingCart,
  Boxes,
  Utensils,
  BookUser,
  Bot
} from 'lucide-react'

export const RANGOS_POS = [
  { id: 'cajero', label: 'Cajero' },
  { id: 'cocinero', label: 'Cocinero' },
  { id: 'barra', label: 'Barra' },
  { id: 'administrador', label: 'Administrador' }
]

export const MODULOS_SISTEMA = [
  {
    path: '/dashboard',
    label: 'Dashboard & Finanzas',
    icon: LayoutDashboard,
    subTareas: [
      { id: 'dashboard_general', label: 'Resumen Ejecutivo Dashboard' },
      { id: 'dashboard_finanzas', label: 'Finanzas & Flujo de Caja' },
      { id: 'dashboard_propinas', label: 'Control & Reparto de Propinas' }
    ]
  },
  {
    path: '/eventos',
    label: 'Cotizaciones / Eventos',
    icon: Calculator,
    subTareas: [
      { id: 'eventos_crear', label: 'Crear & Gestionar Eventos' }
    ]
  },
  {
    path: '/perfil',
    label: 'Perfil Negocio',
    icon: Building2,
    subTareas: [
      { id: 'perfil_config', label: 'Configuración General del Negocio' }
    ]
  },
  {
    path: '/insumos',
    label: 'Insumos & Presentaciones',
    icon: Wheat,
    subTareas: [
      { id: 'insumos_ver', label: 'Ver Insumos & Precios' },
      { id: 'insumos_crear', label: 'Crear / Editar Insumos y Presentaciones' }
    ]
  },
  {
    path: '/catalogo',
    label: 'Catálogo & Recetas',
    icon: BookOpen,
    subTareas: [
      { id: 'catalogo_productos', label: 'Menú & Platillos Comerciales' },
      { id: 'catalogo_subrecetas', label: 'Sub-Recetas Base' }
    ]
  },
  {
    path: '/compras',
    label: 'Compras y Requisiciones',
    icon: ShoppingCart,
    subTareas: [
      { id: 'compras_requisiciones', label: 'Planificador y Mis Requisiciones' },
      { id: 'compras_marketplace', label: 'Marketplace B2B (Compras Nube)' },
      { id: 'compras_recetas', label: 'Requisiciones por Platillo / Menú' },
      { id: 'compras_facturas', label: 'Registrar Facturas, Gastos & Tickets' }
    ]
  },
  {
    path: '/almacen',
    label: 'Almacén / WMS & Inventarios',
    icon: Boxes,
    subTareas: [
      { id: 'almacen_existencias', label: 'Inventario Teórico & Existencias' },
      { id: 'almacen_auditoria', label: 'Auditoría Física & Ajustes' },
      { id: 'almacen_recepcion', label: 'Recepción & Check-in de Órdenes' },
      { id: 'almacen_mermas', label: 'Bitácora de Mermas & Pérdidas' },
      { id: 'almacen_lotes', label: 'Control de Lotes & Caducidades' },
      { id: 'almacen_produccion', label: 'Órdenes de Producción' }
    ]
  },
  {
    path: '/ventas',
    label: 'Comandero POS',
    icon: Utensils,
    subTareas: [
      { id: 'ventas_comandero', label: 'Tomar Comandas y Cobro en Caja' },
      { id: 'ventas_historial', label: 'Consultar Historial de Ventas' },
      { id: 'ventas_cortes', label: 'Apertura y Cierre de Caja / Turnos' }
    ]
  },
  {
    path: '/kds',
    label: 'KDS (Kitchen Display System)',
    icon: Utensils,
    subTareas: [
      { id: 'kds_pantalla', label: 'Pantalla de Cocina & Barra KDS' }
    ]
  },
  {
    path: '/directorio',
    label: 'Directorio (Personal, Clientes, Prov.)',
    icon: BookUser,
    subTareas: [
      { id: 'directorio_rh', label: 'Recursos Humanos, Asistencias & Nómina' },
      { id: 'directorio_clientes', label: 'Directorio de Clientes' },
      { id: 'directorio_proveedores', label: 'Directorio de Proveedores' }
    ]
  },
  {
    path: '/chatbot',
    label: 'Chatbot IA',
    icon: Bot,
    subTareas: [
      { id: 'chatbot_usar', label: 'Consultas con Asistente Virtual' }
    ]
  }
]

// All sub-task IDs helper
export const ALL_SUBTASK_IDS = MODULOS_SISTEMA.flatMap(m => [
  m.path,
  ...m.subTareas.map(s => s.id)
])

export function getDefaultPermissionsByRole(rango) {
  switch (rango) {
    case 'administrador':
      return ALL_SUBTASK_IDS
    case 'cocinero':
    case 'barra':
      return [
        '/kds', 'kds_pantalla',
        '/compras', 'compras_requisiciones', 'compras_recetas', 'compras_marketplace',
        '/almacen', 'almacen_existencias', 'almacen_recepcion', 'almacen_mermas', 'almacen_produccion'
      ]
    case 'cajero':
      return [
        '/ventas', 'ventas_comandero', 'ventas_historial', 'ventas_cortes',
        '/kds', 'kds_pantalla',
        '/compras', 'compras_requisiciones'
      ]
    default:
      return ['/ventas', 'ventas_comandero', '/kds', 'kds_pantalla']
  }
}

export function getUserPermissions(user) {
  if (!user) return []
  if (user.rango === 'administrador') return ALL_SUBTASK_IDS
  if (Array.isArray(user.permisos) && user.permisos.length > 0) {
    return user.permisos
  }
  return getDefaultPermissionsByRole(user.rango)
}

/**
 * Check if user has permission for a specific module path OR subtask key
 */
export function hasPermission(user, key) {
  if (!user) return false
  if (user.rango === 'administrador') return true
  const perms = getUserPermissions(user)
  return perms.includes(key)
}

/**
 * Determina si el usuario logueado tiene permisos para ver costos y precios de insumos, recetas y reportes.
 */
export function canUserViewCosts(user) {
  if (!user) return true
  if (user.rango === 'administrador') return true
  if (user.verCostos === true) return true
  if (user.verCostos === false) return false
  const rol = (user.rol || '').toLowerCase()
  const rango = (user.rango || '').toLowerCase()
  return rango === 'administrador' || rol === 'administrador' || rol.includes('gerent')
}
