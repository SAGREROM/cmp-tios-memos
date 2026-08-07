import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { recalcularCostosInsumo, recalcularCascada } from '../utils/calculations';
import { db } from '../firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot, getDocs, query, where, orderBy, limit, getDoc } from 'firebase/firestore';

const AppContext = createContext();

// ── Cache to avoid redundant fetches within the same session ──
const fetchCache = {};
const sortByNombre = (arr) => {
  return [...arr].sort((a, b) => {
    const nameA = (a.nombre || a.nombrePresentacion || a.name || '').toString().toLowerCase().trim();
    const nameB = (b.nombre || b.nombrePresentacion || b.name || '').toString().toLowerCase().trim();
    return nameA.localeCompare(nameB, 'es', { sensitivity: 'base' });
  });
};

function cacheKey(collName, dateFrom, dateTo) {
  return `${collName}|${dateFrom || ''}|${dateTo || ''}`;
}

export function getDisplayFolio(reqOrId, allRequisiciones = []) {
  if (!reqOrId) return 'AA0001';
  
  const idStr = typeof reqOrId === 'object' 
    ? String(reqOrId.folio || reqOrId.id || '').toUpperCase().trim()
    : String(reqOrId).toUpperCase().trim();

  if (/^[A-Z]{2}\d{4}$/.test(idStr)) {
    return idStr;
  }
  
  // Format legacy timestamp IDs (req_1234567, REQ_REC_123456)
  const targetId = typeof reqOrId === 'object' ? reqOrId.id : reqOrId;
  const legacyItems = (allRequisiciones || []).filter(r => !/^[A-Z]{2}\d{4}$/i.test(r.id || ''));
  const legacyIdx = legacyItems.findIndex(r => r.id === targetId);
  const targetIdx = legacyIdx >= 0 ? legacyIdx + 1 : 1;

  const letterVal = Math.floor((targetIdx - 1) / 9999);
  const numVal = ((targetIdx - 1) % 9999) + 1;

  const l1 = String.fromCharCode(65 + Math.floor(letterVal / 26));
  const l2 = String.fromCharCode(65 + (letterVal % 26));
  const digitsStr = String(numVal).padStart(4, '0');

  return `${l1}${l2}${digitsStr}`;
}

export function generateNextFolioRequisicion(existingRequisiciones = []) {
  let maxIndex = 0;

  existingRequisiciones.forEach(r => {
    const folioStr = (r.id || '').toUpperCase().trim();
    const match = folioStr.match(/^([A-Z]{2})(\d{4})$/);
    if (match) {
      const letters = match[1];
      const digits = parseInt(match[2], 10);
      const l1 = letters.charCodeAt(0) - 65;
      const l2 = letters.charCodeAt(1) - 65;
      if (l1 >= 0 && l1 < 26 && l2 >= 0 && l2 < 26 && !isNaN(digits) && digits >= 1 && digits <= 9999) {
        const letterVal = l1 * 26 + l2;
        const totalIndex = letterVal * 9999 + digits;
        if (totalIndex > maxIndex) {
          maxIndex = totalIndex;
        }
      }
    }
  });

  const nextIndex = maxIndex + 1;
  const letterVal = Math.floor((nextIndex - 1) / 9999);
  const numVal = ((nextIndex - 1) % 9999) + 1;

  const l1 = String.fromCharCode(65 + Math.floor(letterVal / 26));
  const l2 = String.fromCharCode(65 + (letterVal % 26));
  const digitsStr = String(numVal).padStart(4, '0');

  return `${l1}${l2}${digitsStr}`;
}

export function AppProvider({ children }) {
  // ── CORE CATALOG (onSnapshot - small, always needed) ──
  const [insumos, setInsumos] = useState([]);
  const [presentaciones, setPresentaciones] = useState([]);
  const [subRecetas, setSubRecetas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [areas, setAreas] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [empleados, setEmpleados] = useState([]);
  const [descuentos, setDescuentos] = useState([]);
  const [perfilNegocio, setPerfilNegocio] = useState({});
  const [configMermas, setConfigMermas] = useState({});
  const [configFinanzas, setConfigFinanzas] = useState({});
  const [configPiso, setConfigPiso] = useState({});

  // ── ON-DEMAND DATA (getDocs - large/transactional, loaded lazily) ──
  const [compras, setCompras] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [ventasLog, setVentasLog] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [formatosInventario, setFormatosInventario] = useState([]);
  const [mermas, setMermas] = useState([]);
  const [descuentosAplicados, setDescuentosAplicados] = useState([]);
  const [comandas, setComandas] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [nominas, setNominas] = useState([]);
  // ── WMS / Almacén (nuevas colecciones) ──
  const [ordenesCompra, setOrdenesCompra] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [recepciones, setRecepciones] = useState([]);
  const [requisiciones, setRequisiciones] = useState([]);
  const [producciones, setProducciones] = useState([]);

  const [toasts, setToasts] = useState([]);
  const [repartosPropinas, setRepartosPropinas] = useState([]);
  const [cortesCaja, setCortesCaja] = useState([]);

  // Authentication states
  const [usuarioLogueado, setUsuarioLogueado] = useState(() => {
    const saved = localStorage.getItem('costmaster_usuario')
    return saved ? JSON.parse(saved) : null
  })

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem('costmaster_sidebar_collapsed') === 'true'
  })

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev
      localStorage.setItem('costmaster_sidebar_collapsed', String(next))
      return next
    })
  }, [])

  // ═══════════════════════════════════════════════════════════════
  // CORE: Real-time listeners ONLY for small catalog collections
  // (12 listeners instead of 22 — saves ~10 collection-wide reads
  //  on every single document change)
  // ═══════════════════════════════════════════════════════════════
  useEffect(() => {
    const unsubs = [
      onSnapshot(collection(db, 'insumos'), (snap) => setInsumos(sortByNombre(snap.docs.map(d => d.data())))),
      onSnapshot(collection(db, 'presentaciones'), (snap) => setPresentaciones(sortByNombre(snap.docs.map(d => d.data())))),
      onSnapshot(collection(db, 'subRecetas'), (snap) => setSubRecetas(sortByNombre(snap.docs.map(d => d.data())))),
      onSnapshot(collection(db, 'productos'), (snap) => setProductos(sortByNombre(snap.docs.map(d => d.data())))),
      onSnapshot(collection(db, 'proveedores'), (snap) => setProveedores(sortByNombre(snap.docs.map(d => d.data())))),
      onSnapshot(collection(db, 'clientes'), (snap) => setClientes(sortByNombre(snap.docs.map(d => d.data())))),
      onSnapshot(collection(db, 'areas'), (snap) => {
        const list = snap.docs.map(d => d.data());
        if (list.length === 0) {
          const defaults = ['Cocina', 'Barra', 'Cafetería', 'Repostería'];
          defaults.forEach((name, i) => {
            const id = 'area_default_' + i;
            setDoc(doc(db, 'areas', id), { id, nombre: name, descripcion: `Área por defecto de ${name}.` });
          });
        }
        setAreas(sortByNombre(list));
      }),
      onSnapshot(collection(db, 'servicios'), (snap) => setServicios(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'eventos'), (snap) => setEventos(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'empleados'), (snap) => setEmpleados(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'descuentos'), (snap) => setDescuentos(snap.docs.map(d => d.data()))),
      // Real-time listeners for WMS / Requisiciones
      onSnapshot(collection(db, 'requisiciones'), (snap) => setRequisiciones(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'ordenesCompra'), (snap) => setOrdenesCompra(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'lotes'), (snap) => setLotes(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'recepciones'), (snap) => setRecepciones(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'producciones'), (snap) => setProducciones(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'cortesCaja'), (snap) => setCortesCaja(snap.docs.map(d => d.data()))),
      // Single-doc listeners (1 read each, negligible)
      onSnapshot(doc(db, 'config', 'mermas'), (docSnap) => setConfigMermas(docSnap.exists() ? docSnap.data() : {})),
      onSnapshot(doc(db, 'config', 'finanzas'), (docSnap) => setConfigFinanzas(docSnap.exists() ? docSnap.data() : {})),
      onSnapshot(doc(db, 'config', 'piso'), (docSnap) => setConfigPiso(docSnap.exists() ? docSnap.data() : {})),
      onSnapshot(doc(db, 'perfil', 'negocio'), (docSnap) => setPerfilNegocio(docSnap.exists() ? docSnap.data() : {})),
    ];
    return () => unsubs.forEach(fn => fn());
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // ON-DEMAND: Fetch functions for transactional/historical data.
  // Called by components when they mount or when date filters change.
  // Each fetch replaces the previous state (no accumulation).
  // Uses getDocs (single read) instead of onSnapshot (continuous).
  // ═══════════════════════════════════════════════════════════════

  // Generic fetcher with optional date-range filter and in-memory cache
  const fetchCollection = useCallback(async (collName, setter, dateField, dateFrom, dateTo, maxDocs) => {
    const key = cacheKey(collName, dateFrom, dateTo);
    // Return cached if fetched within the last 30 seconds
    if (fetchCache[key] && (Date.now() - fetchCache[key].ts < 30000)) {
      setter(fetchCache[key].data);
      return fetchCache[key].data;
    }

    let q;
    const constraints = [];
    if (dateField && dateFrom) constraints.push(where(dateField, '>=', dateFrom));
    if (dateField && dateTo) constraints.push(where(dateField, '<=', dateTo));
    if (dateField) constraints.push(orderBy(dateField, 'desc'));
    if (maxDocs) constraints.push(limit(maxDocs));

    q = constraints.length > 0
      ? query(collection(db, collName), ...constraints)
      : query(collection(db, collName));

    const snap = await getDocs(q);
    const data = snap.docs.map(d => d.data());
    fetchCache[key] = { data, ts: Date.now() };
    setter(data);
    return data;
  }, []);

  // Specific fetch helpers that components call
  const fetchCompras = useCallback((dateFrom, dateTo) =>
    fetchCollection('compras', setCompras, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchGastos = useCallback((dateFrom, dateTo) =>
    fetchCollection('gastos', setGastos, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchVentasLog = useCallback((dateFrom, dateTo) =>
    fetchCollection('ventasLog', setVentasLog, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchInventarios = useCallback(() =>
    fetchCollection('inventarios', setInventarios), [fetchCollection]);

  const fetchFormatosInventario = useCallback(() =>
    fetchCollection('formatosInventario', setFormatosInventario), [fetchCollection]);

  const fetchMermas = useCallback((dateFrom, dateTo) =>
    fetchCollection('mermas', setMermas, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchDescuentosAplicados = useCallback((dateFrom, dateTo) =>
    fetchCollection('descuentosAplicados', setDescuentosAplicados, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchComandas = useCallback((dateFrom, dateTo) =>
    fetchCollection('comandas', setComandas, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchTurnos = useCallback((dateFrom, dateTo) =>
    fetchCollection('turnos', setTurnos, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchNominas = useCallback((dateFrom, dateTo) =>
    fetchCollection('nominas', setNominas, 'fecha', dateFrom, dateTo), [fetchCollection]);

  // ── WMS / Almacén fetchers ──
  const fetchOrdenesCompra = useCallback(() =>
    fetchCollection('ordenesCompra', setOrdenesCompra), [fetchCollection]);

  const fetchLotes = useCallback(() =>
    fetchCollection('lotes', setLotes), [fetchCollection]);

  const fetchRecepciones = useCallback((dateFrom, dateTo) =>
    fetchCollection('recepciones', setRecepciones, 'fecha', dateFrom, dateTo), [fetchCollection]);

  const fetchRequisiciones = useCallback(() =>
    fetchCollection('requisiciones', setRequisiciones), [fetchCollection]);

  const fetchProducciones = useCallback(() =>
    fetchCollection('producciones', setProducciones), [fetchCollection]);

  const fetchRepartosPropinas = useCallback(() =>
    fetchCollection('repartosPropinas', setRepartosPropinas), [fetchCollection]);

  // Invalidate cache for a collection (called after add/update/delete)
  const invalidateCache = useCallback((collName) => {
    Object.keys(fetchCache).forEach(key => {
      if (key.startsWith(collName + '|')) delete fetchCache[key];
    });
  }, []);

  const showMessage = useCallback((msg) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, msg }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const insumosRef = useRef([]);
  const presentacionesRef = useRef([]);
  const requisicionesRef = useRef([]);
  useEffect(() => { insumosRef.current = insumos; }, [insumos]);
  useEffect(() => { presentacionesRef.current = presentaciones; }, [presentaciones]);
  useEffect(() => { requisicionesRef.current = requisiciones; }, [requisiciones]);

  const { subRecetas: activeSubRecetas, productos: activeProductos } = useMemo(() => {
    return recalcularCascada(insumos, subRecetas, productos);
  }, [insumos, subRecetas, productos]);

  // CRUD helpers writing directly to Firestore
  const addInsumo = useCallback(async (data) => {
    const id = 'ins_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'insumos', id), newItem).catch(err => console.error("Error adding insumo:", err));
    showMessage('Insumo guardado.');
    return newItem;
  }, [showMessage]);

  const updateInsumo = useCallback(async (id, data) => {
    const updatedData = { ...data, id, completado: true };
    setDoc(doc(db, 'insumos', id), updatedData).catch(err => console.error("Error updating insumo:", err));

    if (data.grupo) {
      const linkedPres = (presentacionesRef.current || []).filter(p => p.insumoId === id);
      linkedPres.forEach(p => {
        setDoc(doc(db, 'presentaciones', p.id), { ...p, grupo: data.grupo, completado: true })
          .catch(err => console.error("Error updating presentacion grupo:", err));
      });
    }

    showMessage('Insumo actualizado exitosamente.');
  }, [showMessage]);

  const addPresentacion = useCallback(async (data) => {
    const id = 'pres_' + Date.now();
    const newItem = { ...data, id };
    const updatedPres = [...presentacionesRef.current, newItem];
    const updatedInsumos = recalcularCostosInsumo(data.insumoId, insumosRef.current, updatedPres);
    const updatedInsumoItem = updatedInsumos.find(i => i.id === data.insumoId);

    setDoc(doc(db, 'presentaciones', id), newItem).catch(err => console.error(err));
    if (updatedInsumoItem) {
      setDoc(doc(db, 'insumos', data.insumoId), updatedInsumoItem).catch(err => console.error(err));
    }
    showMessage('Presentación guardada.');
    return newItem;
  }, [showMessage]);

  const updatePresentacion = useCallback(async (id, data) => {
    const updatedPres = presentacionesRef.current.map(p => p.id === id ? { ...data, id } : p);
    const updatedInsumos = recalcularCostosInsumo(data.insumoId, insumosRef.current, updatedPres);
    const updatedInsumoItem = updatedInsumos.find(i => i.id === data.insumoId);

    setDoc(doc(db, 'presentaciones', id), { ...data, id }).catch(err => console.error(err));
    if (updatedInsumoItem) {
      setDoc(doc(db, 'insumos', data.insumoId), updatedInsumoItem).catch(err => console.error(err));
    }
    showMessage('Presentación actualizada.');
  }, [showMessage]);

  const addSubReceta = useCallback(async (data) => {
    const id = 'sub_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'subRecetas', id), newItem).catch(err => console.error(err));
    showMessage('Sub-receta guardada.');
    return newItem;
  }, [showMessage]);

  const updateSubReceta = useCallback(async (id, data) => {
    setDoc(doc(db, 'subRecetas', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Sub-receta actualizada.');
  }, [showMessage]);

  const addProducto = useCallback(async (data) => {
    const id = 'prod_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'productos', id), newItem).catch(err => console.error(err));
    showMessage('Producto guardado.');
    return newItem;
  }, [showMessage]);

  const updateProducto = useCallback(async (id, data) => {
    setDoc(doc(db, 'productos', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Producto actualizado.');
  }, [showMessage]);

  const addProveedor = useCallback(async (data, silent = false) => {
    const id = 'prov_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'proveedores', id), newItem).catch(err => console.error(err));
    if (!silent) {
      showMessage('Proveedor guardado.');
    }
    return newItem;
  }, [showMessage]);

  const updateProveedor = useCallback(async (id, data) => {
    setDoc(doc(db, 'proveedores', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Proveedor actualizado.');
  }, [showMessage]);

  const addCliente = useCallback(async (data) => {
    const id = 'cli_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'clientes', id), newItem).catch(err => console.error(err));
    showMessage('Cliente guardado.');
    return newItem;
  }, [showMessage]);

  const updateCliente = useCallback(async (id, data) => {
    setDoc(doc(db, 'clientes', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Cliente actualizado.');
  }, [showMessage]);

  const addCompra = useCallback(async (data) => {
    const id = 'comp_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'compras', id), newItem).catch(err => console.error(err));
    invalidateCache('compras');
    setCompras(prev => [newItem, ...prev]);
    showMessage('Compra registrada.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateCompra = useCallback(async (id, data) => {
    setDoc(doc(db, 'compras', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('compras');
    setCompras(prev => prev.map(c => c.id === id ? { ...data, id } : c));
    showMessage('Compra actualizada.');
  }, [showMessage, invalidateCache]);

  const addGasto = useCallback(async (data) => {
    const id = 'gasto_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'gastos', id), newItem).catch(err => console.error(err));
    invalidateCache('gastos');
    setGastos(prev => [newItem, ...prev]);
    showMessage('Gasto guardado.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateGasto = useCallback(async (id, data) => {
    setDoc(doc(db, 'gastos', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('gastos');
    setGastos(prev => prev.map(g => g.id === id ? { ...data, id } : g));
    showMessage('Gasto actualizado.');
  }, [showMessage, invalidateCache]);

  const addProduccion = useCallback(async (data) => {
    const id = 'prodBatch_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'producciones', id), newItem).catch(err => console.error(err));
    invalidateCache('producciones');
    setProducciones(prev => [newItem, ...prev]);
    showMessage('Producción registrada con éxito.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateProduccion = useCallback(async (id, data) => {
    setDoc(doc(db, 'producciones', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('producciones');
    setProducciones(prev => prev.map(p => p.id === id ? { ...data, id } : p));
    showMessage('Estado de producción actualizado.');
  }, [showMessage, invalidateCache]);

  const addVenta = useCallback(async (data, silent = false) => {
    const id = 'vlog_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'ventasLog', id), newItem).catch(err => console.error(err));
    invalidateCache('ventasLog');
    setVentasLog(prev => [newItem, ...prev]);
    if (!silent) {
      showMessage('Venta registrada.');
    }
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateVenta = useCallback(async (id, data) => {
    setDoc(doc(db, 'ventasLog', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('ventasLog');
    setVentasLog(prev => prev.map(v => v.id === id ? { ...data, id } : v));
    showMessage('Venta actualizada.');
  }, [showMessage, invalidateCache]);

  const addServicio = useCallback(async (data) => {
    const id = 'serv_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'servicios', id), newItem).catch(err => console.error(err));
    showMessage('Servicio guardado.');
    return newItem;
  }, [showMessage]);

  const updateServicio = useCallback(async (id, data) => {
    setDoc(doc(db, 'servicios', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Servicio actualizado.');
  }, [showMessage]);

  const addArea = useCallback(async (data) => {
    const id = 'area_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'areas', id), newItem).catch(err => console.error(err));
    showMessage('Área registrada.');
    return newItem;
  }, [showMessage]);

  const updateArea = useCallback(async (id, data) => {
    await setDoc(doc(db, 'areas', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Área actualizada.');
  }, [showMessage]);

  const addInventario = useCallback(async (data) => {
    const id = 'inv_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'inventarios', id), newItem).catch(err => console.error(err));
    invalidateCache('inventarios');
    setInventarios(prev => [newItem, ...prev]);
    showMessage('Inventario guardado.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateInventario = useCallback(async (id, data) => {
    setDoc(doc(db, 'inventarios', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('inventarios');
    setInventarios(prev => prev.map(i => i.id === id ? { ...data, id } : i));
    showMessage('Inventario actualizado.');
  }, [showMessage, invalidateCache]);

  const addFormatoInventario = useCallback(async (data) => {
    const id = 'fmt_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'formatosInventario', id), newItem).catch(err => console.error(err));
    invalidateCache('formatosInventario');
    setFormatosInventario(prev => [newItem, ...prev]);
    showMessage('Formato de inventario guardado.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateFormatoInventario = useCallback(async (id, data) => {
    setDoc(doc(db, 'formatosInventario', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('formatosInventario');
    setFormatosInventario(prev => prev.map(f => f.id === id ? { ...data, id } : f));
    showMessage('Formato actualizado.');
  }, [showMessage, invalidateCache]);

  const addMerma = useCallback(async (data) => {
    const id = 'merma_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'mermas', id), newItem).catch(err => console.error(err));
    invalidateCache('mermas');
    setMermas(prev => [newItem, ...prev]);
    showMessage('Merma registrada.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateMerma = useCallback(async (id, data) => {
    setDoc(doc(db, 'mermas', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('mermas');
    setMermas(prev => prev.map(m => m.id === id ? { ...data, id } : m));
    showMessage('Merma actualizada.');
  }, [showMessage, invalidateCache]);

  const addDescuento = useCallback(async (data) => {
    const id = 'desc_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'descuentos', id), newItem).catch(err => console.error(err));
    showMessage('Descuento guardado.');
    return newItem;
  }, [showMessage]);

  const updateDescuento = useCallback(async (id, data) => {
    setDoc(doc(db, 'descuentos', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Descuento actualizado.');
  }, [showMessage]);

  const addDescuentoAplicado = useCallback(async (data) => {
    const id = 'dapp_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'descuentosAplicados', id), newItem).catch(err => console.error(err));
    invalidateCache('descuentosAplicados');
    setDescuentosAplicados(prev => [newItem, ...prev]);
    showMessage('Descuento aplicado registrado.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateDescuentoAplicado = useCallback(async (id, data) => {
    setDoc(doc(db, 'descuentosAplicados', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('descuentosAplicados');
    setDescuentosAplicados(prev => prev.map(d => d.id === id ? { ...data, id } : d));
    showMessage('Registro actualizado.');
  }, [showMessage, invalidateCache]);

  const setConfigMermasWrapper = useCallback(async (data) => {
    setDoc(doc(db, 'config', 'mermas'), data).catch(err => console.error(err));
    showMessage('Configuración de mermas guardada.');
  }, [showMessage]);

  const addComanda = useCallback(async (data) => {
    const id = 'cmd_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'comandas', id), newItem).catch(err => console.error(err));
    invalidateCache('comandas');
    setComandas(prev => [newItem, ...prev]);
    showMessage('Comanda creada.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateComanda = useCallback(async (id, data) => {
    setDoc(doc(db, 'comandas', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('comandas');
    setComandas(prev => prev.map(c => c.id === id ? { ...data, id } : c));
  }, [invalidateCache]);

  const setConfigPisoWrapper = useCallback(async (data) => {
    setDoc(doc(db, 'config', 'piso'), data).catch(err => console.error(err));
    showMessage('Configuración de piso guardada.');
  }, [showMessage]);

  const addEmpleado = useCallback(async (data) => {
    const id = 'emp_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'empleados', id), newItem).catch(err => console.error(err));
    showMessage('Empleado guardado.');
    return newItem;
  }, [showMessage]);

  const updateEmpleado = useCallback(async (id, data) => {
    setDoc(doc(db, 'empleados', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Empleado actualizado.');
  }, [showMessage]);

  const addTurno = useCallback(async (data) => {
    const id = 'turno_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'turnos', id), newItem).catch(err => console.error(err));
    invalidateCache('turnos');
    setTurnos(prev => [newItem, ...prev]);
    showMessage('Turno registrado.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateTurno = useCallback(async (id, data) => {
    setDoc(doc(db, 'turnos', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('turnos');
    setTurnos(prev => prev.map(t => t.id === id ? { ...data, id } : t));
    showMessage('Turno actualizado.');
  }, [showMessage, invalidateCache]);

  const addNomina = useCallback(async (data) => {
    const id = 'nom_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'nominas', id), newItem).catch(err => console.error(err));
    invalidateCache('nominas');
    setNominas(prev => [newItem, ...prev]);
    showMessage('Nómina registrada.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateNomina = useCallback(async (id, data) => {
    setDoc(doc(db, 'nominas', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('nominas');
    setNominas(prev => prev.map(n => n.id === id ? { ...data, id } : n));
    showMessage('Nómina actualizada.');
  }, [showMessage, invalidateCache]);

  const addRepartoPropinas = useCallback(async (data) => {
    const id = 'rep_prop_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'repartosPropinas', id), newItem).catch(err => console.error(err));
    invalidateCache('repartosPropinas');
    setRepartosPropinas(prev => [newItem, ...prev]);
    showMessage('Reparto de propinas registrado.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateRepartoPropinas = useCallback(async (id, data) => {
    setDoc(doc(db, 'repartosPropinas', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('repartosPropinas');
    setRepartosPropinas(prev => prev.map(r => r.id === id ? { ...data, id } : r));
    showMessage('Reparto de propinas actualizado.');
  }, [showMessage, invalidateCache]);

  const addCorteCaja = useCallback(async (data) => {
    const id = data.id || 'corte_' + Date.now();
    const newItem = { ...data, id, fechaCreacion: new Date().toISOString() };
    setDoc(doc(db, 'cortesCaja', id), newItem).catch(err => console.error(err));
    invalidateCache('cortesCaja');
    setCortesCaja(prev => [newItem, ...prev.filter(c => c.id !== id)]);
    showMessage('Corte y arqueo de caja Z-Report registrado exitosamente.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const setConfigFinanzasWrapper = useCallback(async (data) => {
    setDoc(doc(db, 'config', 'finanzas'), data).catch(err => console.error(err));
    showMessage('Configuración financiera guardada.');
  }, [showMessage]);

  // ═══════════════════════════════════════════════════════════════
  // WMS / ALMACÉN: CRUD para órdenes de compra, lotes, recepciones
  // y requisiciones (surtido interno).
  // ═══════════════════════════════════════════════════════════════
  const addOrdenCompra = useCallback(async (data) => {
    const id = data.id || 'oc_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'ordenesCompra', id), newItem).catch(err => console.error(err));
    invalidateCache('ordenesCompra');
    setOrdenesCompra(prev => [newItem, ...prev.filter(o => o.id !== id)]);
    showMessage('Orden de compra registrada.');
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateOrdenCompra = useCallback(async (id, data) => {
    setDoc(doc(db, 'ordenesCompra', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('ordenesCompra');
    setOrdenesCompra(prev => prev.map(o => o.id === id ? { ...data, id } : o));
  }, [invalidateCache]);

  const addLote = useCallback(async (data) => {
    const id = data.id || 'lot_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'lotes', id), newItem).catch(err => console.error(err));
    invalidateCache('lotes');
    setLotes(prev => [newItem, ...prev]);
    return newItem;
  }, [invalidateCache]);

  const updateLote = useCallback(async (id, data) => {
    setDoc(doc(db, 'lotes', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('lotes');
    setLotes(prev => prev.map(l => l.id === id ? { ...data, id } : l));
  }, [invalidateCache]);

  const addRecepcion = useCallback(async (data) => {
    const id = 'rec_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'recepciones', id), newItem).catch(err => console.error(err));
    invalidateCache('recepciones');
    setRecepciones(prev => [newItem, ...prev]);
    return newItem;
  }, [invalidateCache]);

  const addRequisicion = useCallback(async (data) => {
    let id = data.id;
    if (!id || id.startsWith('req_') || id.startsWith('REQ_REC_') || !/^[A-Z]{2}\d{4}$/i.test(id)) {
      id = generateNextFolioRequisicion(requisicionesRef.current);
    } else {
      id = id.toUpperCase();
    }
    const newItem = { ...data, id };
    setDoc(doc(db, 'requisiciones', id), newItem).catch(err => console.error(err));
    invalidateCache('requisiciones');
    setRequisiciones(prev => [newItem, ...prev.filter(r => r.id !== id)]);
    showMessage(`Requisición registrada (Folio #${id}).`);
    return newItem;
  }, [showMessage, invalidateCache]);

  const updateRequisicion = useCallback(async (id, data) => {
    setDoc(doc(db, 'requisiciones', id), { ...data, id }).catch(err => console.error(err));
    invalidateCache('requisiciones');
    setRequisiciones(prev => prev.map(r => r.id === id ? { ...data, id } : r));
  }, [invalidateCache]);

  // Recibe una OC: crea lotes, registra recepción valorizada y cierra la OC.
  const recibirOrdenCompra = useCallback(async (oc, lineas) => {
    let valorEntrada = 0;
    const promises = [];
    const newLotes = [];
    for (const ln of lineas) {
      const qty = parseFloat(ln.qty) || 0;
      if (qty <= 0) continue;
      const ins = insumosRef.current.find(i => i.id === ln.insumoId);
      
      const matchedPres = presentacionesRef.current.find(p => 
        p.insumoId === ln.insumoId && 
        (p.nombre.toLowerCase().includes(ln.name.toLowerCase()) || 
         ln.name.toLowerCase().includes(p.nombre.toLowerCase()) ||
         p.nombre.toLowerCase().includes(ln.unit.toLowerCase()) ||
         ln.unit.toLowerCase().includes(p.nombre.toLowerCase()))
      ) || presentacionesRef.current.find(p => p.insumoId === ln.insumoId);

      const contentFactor = matchedPres ? (parseFloat(matchedPres.contenido || matchedPres.rendimiento || matchedPres.rend) || 1) : 1;
      const qtyBase = qty * contentFactor;
      const unitBase = ins ? ins.unidad : ln.unit;
      
      const costoUnit = matchedPres 
        ? (parseFloat(matchedPres.costoUnitario) || (parseFloat(ln.precio) / contentFactor) || 0)
        : ((ins && (ins.costo || ins.costoBase)) || parseFloat(ln.precio) || 0);

      valorEntrada += qtyBase * costoUnit;
      const id = 'lot_' + Date.now() + '_' + Math.floor(Math.random() * 9999);
      const lote = {
        id, insumoId: ln.insumoId || '', insumo: ln.name, qty: qtyBase,
        unidad: unitBase, zona: ln.zona || '', expDate: ln.expDate || '',
        costoUnit,
        code: 'L-' + Math.floor(1000 + Math.random() * 9000),
        ocId: oc.id, fecha: new Date().toISOString().split('T')[0],
      };
      promises.push(setDoc(doc(db, 'lotes', id), lote));
      newLotes.push(lote);
    }
    setLotes(prev => [...newLotes, ...prev]);

    const recId = 'rec_' + Date.now();
    const rec = {
      id: recId, ocId: oc.id, prov: oc.prov,
      fecha: new Date().toISOString().split('T')[0],
      timestamp: new Date().toISOString(), valor: valorEntrada,
    };
    promises.push(setDoc(doc(db, 'recepciones', recId), rec));
    setRecepciones(prev => [rec, ...prev]);

    if (oc.id) {
      const updatedOc = { ...oc, status: 'Recibida', recibidaEn: rec.timestamp };
      promises.push(setDoc(doc(db, 'ordenesCompra', oc.id), updatedOc));
      setOrdenesCompra(prev => prev.map(o => o.id === oc.id ? updatedOc : o));
    }
    
    Promise.all(promises).catch(err => console.error(err));

    invalidateCache('lotes'); invalidateCache('recepciones'); invalidateCache('ordenesCompra');
    showMessage('📦 Mercancía ingresada y loteada correctamente.');
    return rec;
  }, [showMessage, invalidateCache]);

  const addEvento = useCallback(async (data) => {
    const id = 'ev_' + Date.now();
    const newItem = { ...data, id };
    setDoc(doc(db, 'eventos', id), newItem).catch(err => console.error(err));
    showMessage('Evento guardado.');
    return newItem;
  }, [showMessage]);

  const updateEvento = useCallback(async (id, data) => {
    setDoc(doc(db, 'eventos', id), { ...data, id }).catch(err => console.error(err));
    showMessage('Evento actualizado.');
  }, [showMessage]);

  const deleteItem = useCallback(async (type, id, silent = false) => {
    const collectionMap = {
      insumo: 'insumos',
      presentacion: 'presentaciones',
      subreceta: 'subRecetas',
      producto: 'productos',
      proveedor: 'proveedores',
      cliente: 'clientes',
      area: 'areas',
      evento: 'eventos',
      compra: 'compras',
      gasto: 'gastos',
      venta: 'ventasLog',
      servicio: 'servicios',
      inventario: 'inventarios',
      formatoInventario: 'formatosInventario',
      merma: 'mermas',
      descuento: 'descuentos',
      descuentoAplicado: 'descuentosAplicados',
      comanda: 'comandas',
      empleado: 'empleados',
      turno: 'turnos',
      nomina: 'nominas',
      ordenCompra: 'ordenesCompra',
      lote: 'lotes',
      recepcion: 'recepciones',
      requisicion: 'requisiciones',
      produccion: 'producciones',
    };

    const onDemandSetters = {
      compra: setCompras, gasto: setGastos, venta: setVentasLog,
      inventario: setInventarios, formatoInventario: setFormatosInventario,
      merma: setMermas, descuentoAplicado: setDescuentosAplicados,
      comanda: setComandas, turno: setTurnos, nomina: setNominas,
      ordenCompra: setOrdenesCompra, lote: setLotes,
      recepcion: setRecepciones, requisicion: setRequisiciones,
      produccion: setProducciones,
    };

    const collName = collectionMap[type];
    if (!collName) return;

    if (type === 'presentacion') {
      const pres = presentacionesRef.current.find(p => p.id === id);
      if (pres) {
        const updatedPres = presentacionesRef.current.filter(p => p.id !== id);
        const updatedInsumos = recalcularCostosInsumo(pres.insumoId, insumosRef.current, updatedPres);
        const updatedInsumoItem = updatedInsumos.find(i => i.id === pres.insumoId);

        deleteDoc(doc(db, 'presentaciones', id)).catch(err => console.error(err));
        if (updatedInsumoItem) {
          setDoc(doc(db, 'insumos', pres.insumoId), updatedInsumoItem).catch(err => console.error(err));
        }
      }
    } else {
      deleteDoc(doc(db, collName, id)).catch(err => console.error(err));
    }

    // Invalidate cache & update local state for on-demand collections
    if (onDemandSetters[type]) {
      invalidateCache(collName);
      onDemandSetters[type](prev => prev.filter(item => item.id !== id));
    }

    if (!silent) showMessage('Elemento eliminado.');
  }, [showMessage, invalidateCache]);

  const setPerfilNegocioWrapper = useCallback(async (data) => {
    setDoc(doc(db, 'perfil', 'negocio'), data).catch(err => console.error(err));
    showMessage('Perfil guardado.');
  }, [showMessage]);

  const exportarDatos = useCallback(() => {
    const data = { insumos, presentaciones, subRecetas, productos, proveedores, clientes, eventos, gastos, compras, ventasLog, perfilNegocio, servicios, inventarios, formatosInventario, mermas, configMermas, descuentos, descuentosAplicados, configFinanzas, comandas, configPiso, empleados, turnos, nominas };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = 'costmaster_respaldo_' + new Date().toISOString().split('T')[0] + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showMessage('Datos exportados.');
  }, [insumos, presentaciones, subRecetas, productos, proveedores, clientes, eventos, gastos, compras, ventasLog, perfilNegocio, servicios, inventarios, formatosInventario, mermas, configMermas, descuentos, descuentosAplicados, configFinanzas, comandas, configPiso, empleados, turnos, nominas, showMessage]);

  const importarDatos = useCallback(async (file) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const imp = JSON.parse(e.target.result);
        if (imp.insumos !== undefined) {
          const promises = [];
          
          if (imp.insumos) imp.insumos.forEach(i => promises.push(setDoc(doc(db, 'insumos', i.id), i)));
          if (imp.presentaciones) imp.presentaciones.forEach(p => promises.push(setDoc(doc(db, 'presentaciones', p.id), p)));
          if (imp.subRecetas) imp.subRecetas.forEach(s => promises.push(setDoc(doc(db, 'subRecetas', s.id), s)));
          if (imp.productos) imp.productos.forEach(p => promises.push(setDoc(doc(db, 'productos', p.id), p)));
          if (imp.proveedores) imp.proveedores.forEach(p => promises.push(setDoc(doc(db, 'proveedores', p.id), p)));
          if (imp.clientes) imp.clientes.forEach(c => promises.push(setDoc(doc(db, 'clientes', c.id), c)));
          if (imp.eventos) imp.eventos.forEach(ev => promises.push(setDoc(doc(db, 'eventos', ev.id), ev)));
          if (imp.compras) imp.compras.forEach(c => promises.push(setDoc(doc(db, 'compras', c.id), c)));
          if (imp.gastos) imp.gastos.forEach(g => promises.push(setDoc(doc(db, 'gastos', g.id), g)));
          if (imp.ventasLog) imp.ventasLog.forEach(v => promises.push(setDoc(doc(db, 'ventasLog', v.id), v)));
          if (imp.servicios) imp.servicios.forEach(s => promises.push(setDoc(doc(db, 'servicios', s.id), s)));
          if (imp.inventarios) imp.inventarios.forEach(i => promises.push(setDoc(doc(db, 'inventarios', i.id), i)));
          if (imp.formatosInventario) imp.formatosInventario.forEach(f => promises.push(setDoc(doc(db, 'formatosInventario', f.id), f)));
          if (imp.mermas) imp.mermas.forEach(m => promises.push(setDoc(doc(db, 'mermas', m.id), m)));
          if (imp.configMermas) promises.push(setDoc(doc(db, 'config', 'mermas'), imp.configMermas));
          if (imp.descuentos) imp.descuentos.forEach(d => promises.push(setDoc(doc(db, 'descuentos', d.id), d)));
          if (imp.descuentosAplicados) imp.descuentosAplicados.forEach(d => promises.push(setDoc(doc(db, 'descuentosAplicados', d.id), d)));
          if (imp.configFinanzas) promises.push(setDoc(doc(db, 'config', 'finanzas'), imp.configFinanzas));
          if (imp.comandas) imp.comandas.forEach(c => promises.push(setDoc(doc(db, 'comandas', c.id), c)));
          if (imp.configPiso) promises.push(setDoc(doc(db, 'config', 'piso'), imp.configPiso));
          if (imp.empleados) imp.empleados.forEach(e => promises.push(setDoc(doc(db, 'empleados', e.id), e)));
          if (imp.turnos) imp.turnos.forEach(t => promises.push(setDoc(doc(db, 'turnos', t.id), t)));
          if (imp.nominas) imp.nominas.forEach(n => promises.push(setDoc(doc(db, 'nominas', n.id), n)));
          if (imp.perfilNegocio) promises.push(setDoc(doc(db, 'perfil', 'negocio'), imp.perfilNegocio));

          await Promise.all(promises);
          // Invalidate all on-demand caches after bulk import
          ['compras','gastos','ventasLog','inventarios','formatosInventario','mermas','descuentosAplicados','comandas','turnos','nominas'].forEach(c => invalidateCache(c));
          showMessage('Datos importados exitosamente.');
        } else {
          showMessage('El archivo no tiene el formato correcto.');
        }
      } catch {
        showMessage('Error al leer el archivo.');
      }
    };
    reader.readAsText(file);
  }, [showMessage, invalidateCache]);

  const login = useCallback((nombre, password) => {
    const emp = empleados.find(e => e.nombre.toLowerCase() === nombre.trim().toLowerCase() && e.password === password)
    if (emp) {
      localStorage.setItem('costmaster_usuario', JSON.stringify(emp))
      setUsuarioLogueado(emp)
      return { success: true, user: emp }
    }
    return { success: false, message: 'Usuario o contraseña incorrectos.' }
  }, [empleados])

  const logout = useCallback(() => {
    localStorage.removeItem('costmaster_usuario')
    setUsuarioLogueado(null)
  }, [])

  const registrarPrimerAdmin = useCallback(async (nombre, password) => {
    const id = 'emp_' + Date.now()
    const newAdmin = {
      id,
      nombre: nombre.trim(),
      rol: 'Director General',
      area: 'Administracion',
      estatus: 'activo',
      rango: 'administrador',
      password,
      fechaIngreso: new Date().toISOString().split('T')[0],
      salarioDiario: 0
    }
    setDoc(doc(db, 'empleados', id), newAdmin).catch(err => console.error(err))
    setEmpleados(prev => [newAdmin, ...prev])
    localStorage.setItem('costmaster_usuario', JSON.stringify(newAdmin))
    setUsuarioLogueado(newAdmin)
    showMessage('Administrador registrado e inicio de sesión automático.')
    return newAdmin
  }, [showMessage])

  const value = {
    // State
    insumos, presentaciones, subRecetas: activeSubRecetas, productos: activeProductos, proveedores, clientes, areas, eventos,
    perfilNegocio, compras, gastos, ventasLog, servicios, inventarios, formatosInventario, mermas, configMermas, descuentos, descuentosAplicados, configFinanzas, comandas, configPiso, empleados, turnos, nominas,
    ordenesCompra, lotes, recepciones, requisiciones, producciones, toasts, repartosPropinas, cortesCaja,
    // States
    usuarioLogueado, sidebarCollapsed, toggleSidebar,
    // Setters
    setInsumos, setPresentaciones, setSubRecetas, setProductos, setProveedores, setClientes, setAreas,
    setEventos, setPerfilNegocio: setPerfilNegocioWrapper, setCompras, setGastos, setVentasLog, setServicios,
    setInventarios, setFormatosInventario, setMermas, setConfigMermas: setConfigMermasWrapper,
    setDescuentos, setDescuentosAplicados, setConfigFinanzas: setConfigFinanzasWrapper,
    setComandas, setConfigPiso: setConfigPisoWrapper,
    setEmpleados, setTurnos, setNominas, setProducciones, setRepartosPropinas, setCortesCaja,
    // CRUD
    addInsumo, updateInsumo, addPresentacion, updatePresentacion,
    addSubReceta, updateSubReceta, addProducto, updateProducto,
    addProveedor, updateProveedor, addCliente, updateCliente, addCompra, updateCompra,
    addGasto, updateGasto, addVenta, updateVenta, addProduccion, updateProduccion,
    addServicio, updateServicio, addArea, updateArea, addEvento, updateEvento,
    addInventario, updateInventario, addFormatoInventario, updateFormatoInventario,
    addMerma, updateMerma,
    addDescuento, updateDescuento, addDescuentoAplicado, updateDescuentoAplicado,
    addComanda, updateComanda,
    addEmpleado, updateEmpleado, addTurno, updateTurno, addNomina, updateNomina, addRepartoPropinas, updateRepartoPropinas, addCorteCaja,
    // Auth helpers
    login, logout, registrarPrimerAdmin,
    // WMS / Almacén CRUD
    addOrdenCompra, updateOrdenCompra, addLote, updateLote, addRecepcion,
    addRequisicion, updateRequisicion, recibirOrdenCompra,
    deleteItem, showMessage,
    // On-demand fetch functions (call these when entering a section)
    fetchCompras, fetchGastos, fetchVentasLog, fetchInventarios, fetchFormatosInventario,
    fetchMermas, fetchDescuentosAplicados, fetchComandas, fetchTurnos, fetchNominas,
    fetchOrdenesCompra, fetchLotes, fetchRecepciones, fetchRequisiciones, fetchProducciones, fetchRepartosPropinas,
    // System
    exportarDatos, importarDatos, doRecalcInsumo: (insumoId) => recalcularCostosInsumo(insumoId, insumosRef.current, presentacionesRef.current)
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be inside AppProvider');
  return ctx;
}
