# 📋 Guía Completa de Módulos — CostMaster Pro

**CostMaster Pro** es una plataforma integral de gestión gastronómica, costeo de recetas en tiempo real, ingeniería de menú, control de inventarios (WMS), punto de venta (POS) y analítica financiera diseñada para restaurantes, bares, cafeterías y negocios de hospitalidad.

---

## 📑 Índice de Módulos

1. [🏛️ Dirección y Estrategia](#1-dirección-y-estrategia)
   - [1.1 Dashboard & Finanzas (`/dashboard`)](#11-dashboard--finanzas-dashboard)
   - [1.2 Cotizaciones y Eventos (`/eventos`)](#12-cotizaciones-y-eventos-eventos)
   - [1.3 Perfil del Negocio & Fiscal (`/perfil`)](#13-perfil-del-negocio--fiscal-perfil)
2. [🥗 Catálogo, Recetas e Ingeniería de Menú](#2-catálogo-recetas-e-ingeniería-de-menú)
   - [2.1 Insumos & Presentaciones (`/insumos`)](#21-insumos--presentaciones-insumos)
   - [2.2 Catálogo & Recetas (`/catalogo`)](#22-catálogo--recetas-catalogo)
3. [📦 Abastecimiento, Compras y Almacén (WMS)](#3-abastecimiento-compras-y-almacén-wms)
   - [3.1 Compras y Gastos (`/compras`)](#31-compras-y-gastos-compras)
   - [3.2 Almacén & Inventarios (`/almacen`)](#32-almacén--inventarios-almacen)
4. [🍽️ Operación de Piso, Servicio y Cocina](#4-operación-de-piso-servicio-y-cocina)
   - [4.1 Comandero / Punto de Venta POS (`/ventas`)](#41-comandero--punto-de-venta-pos-ventas)
   - [4.2 Pantalla de Cocina KDS (`/kds`)](#42-pantalla-de-cocina-kds-kds)
   - [4.3 Directorio & Recursos Humanos (`/directorio`)](#43-directorio--recursos-humanos-directorio)
5. [🤖 Inteligencia Artificial y Servicios Públicos](#5-inteligencia-artificial-y-servicios-públicos)
   - [5.1 Asistente Chatbot IA (`/chatbot`)](#51-asistente-chatbot-ia-chatbot)
   - [5.2 Portal Público de Autofacturación (`/facturar`)](#52-portal-público-de-autofacturación-facturar)
   - [5.3 Control de Acceso y Registro (`LoginScreen`)](#53-control-de-acceso-y-registro-loginscreen)

---

## 1. Dirección y Estrategia

### 1.1 Dashboard & Finanzas (`/dashboard`)
Panel de control directivo con indicadores clave de rendimiento (KPIs) en tiempo real:
* **Análisis de Operación**:
  - Ventas netas totales (sin IVA).
  - Egresos operativos acumulados (compras, nómina, servicios).
  - IVA retenido (SAT).
  - Ganancia neta real disponible.
  - Food Cost promedio global del catálogo activo.
  - Ranking interactivo: Top 5 platillos con mayor margen de utilidad.
  - Gráfica de distribución de insumos por categoría.
* **Finanzas & Food Cost**:
  - Monitoreo del punto de equilibrio operativo.
  - Desglose de costos fijos vs. costos variables.
  - Semáforos de salud financiera y alertas de platos fuera de margen objetivo.
* **Centro de Reportes Ejecutivos**:
  - Filtro por periodo específico, mensual o rango de fechas.
  - Generación de reportes ejecutivos listos para imprimir en PDF o exportar.

### 1.2 Cotizaciones y Eventos (`/eventos`)
Gestor especializado para banquetes, catering, eventos privados y cotizaciones especiales:
* **Costeo por Comensal**: Cálculo de precio por persona según el paquete o menú seleccionado.
* **Explosión Automática de Insumos**: Calcula la cantidad exacta de ingredientes requeridos para abastecer el evento sin sobrecompras.
* **Control de Cobros**: Seguimiento de anticipos, saldos pendientes y estado de liquidación (*100% Pagado*, *Pendiente*).
* **Impresión de Cotizaciones**: Formatos ejecutivos listos para enviar al cliente.

### 1.3 Perfil del Negocio & Fiscal (`/perfil`)
Centro de identidad y configuración operativa del establecimiento:
* **Datos Fiscales**: Razón social, RFC, régimen fiscal, dirección física, teléfono y logotipo.
* **Configuración de Piso**: Parámetros de servicio y distribución de mesas.
* **Facturación**: Parámetros para la integración de emisión de CFDI 4.0.

---

## 2. Catálogo, Recetas e Ingeniería de Menú

### 2.1 Insumos & Presentaciones (`/insumos`)
Padrón maestro de materias primas con control de rendimiento:
* **Catálogo de Insumos Base**: Registro con unidad de medida mínima base ($kg$, $L$, $pz$).
* **Presentaciones de Compra**:
  - Registro de embalajes comerciales (ej. bulto 25 kg, costal 50 kg, caja 12 latas, botella 750 ml).
  - Factor de rendimiento porcentual o merma de limpieza inicial.
  - Cálculo automático del costo real por unidad base.
* **Historial de Precios**: Trazabilidad de incrementos y cambios de costo a través del tiempo.
* **Registro Rápido**: Bandeja para insumos capturados al vuelo pendientes de clasificar.

### 2.2 Catálogo & Recetas (`/catalogo`)
Ingeniería de menú y costeo en cascada:
* **Sub-Recetas (Bases y Preparaciones Previas)**:
  - Fondos, caldos, salsas madre, marinados, masas y porcionamientos.
  - Rendimiento final de la receta y costo unitario por porción/litro.
* **Platillos y Bebidas de Venta Directa**:
  - Ficha técnica completa con ingredientes y sub-recetas anidadas.
  - Cálculo automático en tiempo real: Costo de Producción, Precio de Venta Sugerido, Precio de Venta Actual, Margen de Contribución ($) y Food Cost (%).
  - Alérgenos, notas de servicio y fotografía del platillo.
* **Agrupadores**: Clasificación por departamentos (Cocina caliente, fría, repostería, coctelería, etc.).

---

## 3. Abastecimiento, Compras y Almacén (WMS)

### 3.1 Compras y Gastos (`/compras`)
Cadena integral de aprovisionamiento:
* **Requisiciones de Compra**:
  - Solicitudes internas por área destino (Cocina, Barra, Limpieza).
  - Agrupación por proveedor para facilitar pedidos.
  - Integración directa con **Google Sheets** (copiado en 1 clic) e impresión limpia.
* **Órdenes de Compra (OC)**:
  - Generación formal de folios de compra dirigidos a proveedores.
  - Seguimiento de estados: *Pendiente*, *Recibida*, *Cancelada*.
* **Recepción y Gastos**:
  - Captura y validación de facturas, tickets de compra y gastos generales (renta, servicios, mantenimiento).
* **Explosión de Insumos**: Proyección de compras requeridas con base en eventos programados o estimaciones de venta.

### 3.2 Almacén & Inventarios (`/almacen`)
Sistema de control de almacén (WMS) multi-área:
* **Inventario Teórico**:
  - Cálculo dinámico de stock en tiempo real según la fórmula:  
    $$\text{Stock Teórico} = \text{Inventario Inicial} + \text{Compras} - \text{Ventas (Recetas)} - \text{Mermas} \pm \text{Producciones}$$
  - Valuación monetaria total del almacén.
* **Auditoría de Inventario Físico**:
  - Formatos de toma física de inventario para conteo ciego o guiado.
  - Comparativa contra teórico, cálculo de diferencias porcentuales y variaciones monetarias (\$).
* **Control de Mermas**:
  - Registro clasificado por causa: caducidad, merma de preparación, accidente o daño.
* **Registro de Producciones (Batches)**:
  - Hojas de elaboración de sub-recetas en cocina.
  - Descuenta materias primas del almacén e incrementa el stock de sub-receta elaborada.
  - Identificación del cocinero/preparador responsable por lote.
* **Trazabilidad de Lotes**: Seguimiento de fechas de ingreso y control de caducidades (FIFO/PEPS).

---

## 4. Operación de Piso, Servicio y Cocina

### 4.1 Comandero / Punto de Venta POS (`/ventas`)
Terminal de punto de venta optimizada para servicio ágil:
* **Mapa de Piso y Mesas**:
  - Vista gráfica interactiva del salón con estados en vivo: *Libre*, *Ocupada*, *Por Cobrar*.
* **Captura de Comandas**:
  - Selección rápida por categorías, búsqueda ágil de platillos.
  - Notas de comanda y especificaciones especiales para cocina.
* **Gestión de Cuentas**:
  - División de cuenta entre comensales (cuentas separadas).
  - Aplicación de descuentos y promociones autorizadas.
* **Cobro Multiforma**:
  - Pagos mixtos (Efectivo, Tarjeta de Crédito/Débito, Transferencia).
  - Registro y cálculo de propinas por turno.
  - Impresión de ticket de cuenta con **Código QR para autofacturación**.
* **Cortes de Caja**: Generación de Corte X (parcial) y Corte Z (cierre final de turno).

### 4.2 Pantalla de Cocina KDS (`/kds`)
*Kitchen Display System* sin papel para cocina y barras:
* **Tiempo Real (`onSnapshot`)**: Las comandas levantadas por los meseros entran de inmediato sin demoras.
* **Semáforo de Prioridad**: Alertas visuales por colores según los minutos de espera del comensal.
* **Interacción Táctil**: Marcado de órdenes en preparación, listas para entrega y despachadas, con alertas sonoras.

### 4.3 Directorio & Recursos Humanos (`/directorio`)
Administración de talento y seguridad del sistema:
* **Padrón de Empleados**: Fichas de colaboradores con puesto, área, contacto y salario diario.
* **Matriz de Permisos y Roles**:
  - *Administrador* (Acceso irrestricto a finanzas, costos y configuración).
  - *Gerente* (Operación, compras, inventarios y cierres de turno).
  - *Chef / Cocina* (Recetas, KDS, producciones e inventario).
  - *Cajero* (Ventas, cobros, comandero y cortes).
  - *Almacén* (Recepción de OC, lotes, mermas e inventarios).
  - *Mesero* (Comandero y estatus de servicio).
* **Control de Privacidad de Costos (`verCostos`)**:
  - Capacidad de ocultar precios de compra, valuaciones de almacén y costos teóricos a usuarios operativos (enmascarado con `••••••`).
* **Seguridad de Acceso**: Visualización de contraseñas con verificación para administradores y cambio de clave.
* **Turnos y Nómina**: Control de asistencia, días laborados y cálculo de nómina periódica.

---

## 5. Inteligencia Artificial y Servicios Públicos

### 5.1 Asistente Chatbot IA (`/chatbot`)
Asistente virtual conversacional impulsado por **Google Gemini**:
* Conexión con los datos del restaurante (insumos, recetas, compras, ventas).
* Respuestas sobre Food Cost, márgenes de utilidad, cálculo de compras sugeridas y sugerencias culinarias.
* Soporte para resolver dudas operativas sobre el sistema en lenguaje natural.

### 5.2 Portal Público de Autofacturación (`/facturar`)
Módulo web público accesible desde navegadores móviles o de escritorio:
* Los comensales escanean el código QR impreso en su ticket de venta.
* Ingresan sus datos fiscales (RFC, Razón Social, Régimen, Uso de CFDI, Correo).
* Generación y timbrado de la factura electrónica CFDI sin requerir intervención del cajero.

### 5.3 Control de Acceso y Registro (`LoginScreen`)
Puerta de acceso segura de la plataforma:
* Formulario de ingreso mediante usuario/correo y contraseña oculta/visible.
* Enlace interactivo: `¿Aún no tienes una cuenta? Regístrate`.
* Formulario de autoregistro de colaboradores con asignación inmediata de rol e inicio de sesión automático.

---

## 🛠️ Resumen de Tecnologías

* **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons.
* **Backend & Base de Datos**: Firebase Firestore (NoSQL, sincronización reactiva en tiempo real).
* **Inteligencia Artificial**: Google Gemini API (modelo 2.5 Flash / Pro).
* **Infraestructura**: Vercel (arquitectura Serverless SPA).

