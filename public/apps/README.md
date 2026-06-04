# Apps de Piso (operación)

Apps estáticas que se sirven junto al SPA admin y comparten el mismo backend
Firebase (proyecto `soft2-4498b`). Corren en tablets/pantallas de cocina.

```
public/apps/
├── pos/index.html      → POS / Comandero (meseros)   · ruta: /apps/pos/
├── kds/index.html      → KDS / Cocina (chef)         · ruta: /apps/kds/
└── shared/
    └── firebase-floor.js → init Firebase + helpers (listen/save/fetchAll/remove)
```

Se abren desde el sidebar del admin (grupo **Apps de Piso**) en una pestaña nueva,
o directamente en el dispositivo de piso vía su URL.

## Estado

- ✅ Montadas en la estructura híbrida y desplegadas con el SPA.
- ✅ `firebase-floor.js` listo para compartir colecciones (`comandas`, `productos`…).
- ⏳ Pendiente: reemplazar la mock data interna de cada app por lecturas/escrituras
  reales vía `firebase-floor.js` (ver roadmap en `ARCHITECTURE.md`).

## Cómo cablear una app de piso a Firestore

Dentro del `<script>` de la app, cambiar el bloque de mock data por:

```html
<script type="module">
  import { listen, save } from '../shared/firebase-floor.js'
  // Comandas en tiempo real (compartidas con admin y KDS):
  listen('comandas', comandas => renderComandas(comandas))
  // Crear/actualizar comanda:
  // await save('comandas', { mesa: 5, items: [...], estado: 'abierta' })
</script>
```
