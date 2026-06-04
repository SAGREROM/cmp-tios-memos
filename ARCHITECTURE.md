# CostMaster Pro — Arquitectura Híbrida por Rol

> Documento vivo. Define cómo conviven el núcleo administrativo (SPA React) y las
> apps operativas de piso, y dónde encaja cada módulo nuevo.
> Última actualización: integración inicial de los 4 módulos nuevos.

## 1. Modelo híbrido por rol

El producto se divide en **dos planos** que comparten el **mismo backend Firebase**
(proyecto `soft2-4498b`) y las mismas colecciones de Firestore:

```
┌────────────────────────────────────────────────────────────────────┐
│                    FIRESTORE (proyecto soft2-4498b)                  │
│   insumos · presentaciones · subRecetas · productos · proveedores    │
│   compras · gastos · ventasLog · inventarios · mermas · comandas …   │
│   + NUEVAS: ordenesCompra · lotes · recepciones · requisiciones      │
└───────────────┬──────────────────────────────────┬──────────────────┘
                │                                   │
   ┌────────────▼─────────────┐         ┌───────────▼──────────────┐
   │   NÚCLEO ADMIN (SPA)      │         │   APPS DE PISO (operación)│
   │   costmaster-pro/ React   │         │   public/apps/  estáticas │
   │   AppContext + Firestore  │         │   Firebase compartido     │
   │                          │         │                           │
   │   • Dirección            │         │   • POS / Comandero        │
   │   • Catálogo & Costos     │         │   • KDS / Cocina (Chef)    │
   │   • Abastecimiento       │         │                           │
   │   • Operación / Control   │         │   Corren en tablets /     │
   │   • Almacén (WMS)         │         │   pantallas de cocina,    │
   │   • IA                    │         │   distinto dispositivo    │
   └──────────────────────────┘         └───────────────────────────┘
```

**Por qué híbrido y no todo-en-uno:** las apps de piso (toma de comandas en mesa,
pantalla de cocina) corren en dispositivos y contextos distintos al back-office.
Mantenerlas como apps ligeras e independientes —pero conectadas al mismo Firestore—
evita arrastrar todo el bundle administrativo a una tablet de mesero y permite
ciclos de despliegue separados. Comparten datos y utilidades, no el árbol de UI.

## 2. Reorganización del núcleo admin (sidebar por rol)

El sidebar pasa de una lista plana a **grupos por rol/función**, para dar orden:

| Grupo | Módulos |
|-------|---------|
| **Dirección** | Dashboard Operativo · Finanzas & Food Cost · Cotizaciones · Perfil Negocio |
| **Catálogo & Costos** | Insumos Base · Presentaciones · Sub-Recetas · Catálogo Productos · Servicios · Descuentos |
| **Abastecimiento** | Proveedores · Compras (Portal B2B) · Almacén / WMS · Gastos Operativos |
| **Operación & Control** | Ventas Reales · Inventarios · Mermas · Piso / Cocina / Barra · Recursos Humanos |
| **Herramientas IA** | Chatbot IA |
| **Apps de Piso** (lanzadores) | POS / Comandero ↗ · KDS / Cocina ↗ |

## 3. Destino de cada módulo nuevo

| HTML original | Rol | Destino | Estado |
|---------------|-----|---------|--------|
| `almacen.html` (WMS) | Jefe de almacén | **Sección React** `components/almacen/` en el SPA | Integrado (Recepción en vivo; resto en construcción) |
| `compras.html` (B2B) | Compras | Evoluciona el módulo **Compras** existente hacia portal B2B | Integrado (Solicitudes, Marketplace, Órdenes y Tickets en vivo; Analítica en construcción) |
| `comandero.html` (POS) | Meseros | **App de piso** `public/apps/pos/` | Montado en estructura híbrida; cableado de datos pendiente |
| `chefapp.html` (KDS) | Cocina | **App de piso** `public/apps/kds/` | Montado en estructura híbrida; cableado de datos pendiente |

## 4. Mapeo de datos a Firestore

Colecciones existentes reutilizadas y nuevas que introduce la integración:

| Concepto del módulo | Colección Firestore | Notas |
|---------------------|---------------------|-------|
| Insumos / costos | `insumos`, `presentaciones` | Ya existen (onSnapshot) |
| Órdenes de compra (con items) | `ordenesCompra` *(nueva)* | Generadas por Compras B2B, recibidas por WMS |
| Lotes físicos con caducidad (PEPS) | `lotes` *(nueva)* | Núcleo del WMS: qty, zona, expDate, code |
| Historial de recepciones | `recepciones` *(nueva)* | Entradas valorizadas al almacén |
| Requisiciones cocina/barra | `requisiciones` *(nueva)* | Surtido interno hacia piso |
| Comandas / cuentas | `comandas` | Ya existe; la usan POS y KDS |
| Conteos de inventario | `inventarios` | Ya existe |

> Reglas de seguridad: `firestore.rules` está abierto en desarrollo. Antes de
> producción se debe restringir por colección/rol.

## 5. Convenciones de integración

- **Toda escritura pasa por `AppContext`** (helpers `addX`/`updateX`/`fetchX`),
  nunca Firestore directo desde un componente.
- Colecciones pequeñas de catálogo → `onSnapshot` (tiempo real).
- Colecciones transaccionales/grandes → `getDocs` bajo demanda con caché de 30s.
- Estilo visual: Tailwind v4, fuente *Plus Jakarta Sans*, acento ámbar (`#b45309`)
  en admin; las apps de piso conservan su acento propio (esmeralda WMS, etc.).
- Las apps de piso leen el config Firebase desde `public/apps/shared/firebase-floor.js`.

## 6. Roadmap de integración

1. ✅ Reorganización del sidebar por rol + esqueleto de rutas.
2. ✅ Módulo **Almacén / WMS** como sección React (Recepción conectada a Firestore).
3. ✅ Apps de piso (POS/KDS) montadas en `public/apps/` con Firebase compartido.
4. ⏳ Completar tabs WMS: Despacho, Auditoría Ciega, Frío/IoT, Flujo de Capital.
5. ✅ Portal **Compras B2B**: Solicitudes (requisiciones) → OC → recepción WMS, Marketplace y seguimiento de Órdenes. Falta el tab de Analítica/presupuesto.
6. ⏳ Cablear POS y KDS a `comandas`/`productos` en Firestore (reemplazar mock data).
7. ⏳ Restringir `firestore.rules` por rol.

### Ciclo cerrado Compras ↔ Almacén

```
Solicitud (cocina)  ─┐
                     ├─►  Orden de Compra (ordenesCompra, "En Tránsito")
Marketplace (carrito)┘                 │
                                       ▼
                         WMS › Recepción › Check-in
                                       │
                                       ▼
                     Lotes (PEPS) + Recepción valorizada + OC "Recibida"
```
