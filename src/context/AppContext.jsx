import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { recalcularCostosInsumo, recalcularCascada } from '../utils/calculations';
import { db } from '../firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [insumos, setInsumos] = useState([]);
  const [presentaciones, setPresentaciones] = useState([]);
  const [subRecetas, setSubRecetas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [perfilNegocio, setPerfilNegocio] = useState({});
  const [compras, setCompras] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [ventasLog, setVentasLog] = useState([]);
  const [servicios, setServicios] = useState([]);

  const [toasts, setToasts] = useState([]);

  // Real-time synchronization with Firestore
  useEffect(() => {
    const unsubInsumos = onSnapshot(collection(db, 'insumos'), (snap) => {
      setInsumos(snap.docs.map(d => d.data()));
    });
    const unsubPresentaciones = onSnapshot(collection(db, 'presentaciones'), (snap) => {
      setPresentaciones(snap.docs.map(d => d.data()));
    });
    const unsubSubRecetas = onSnapshot(collection(db, 'subRecetas'), (snap) => {
      setSubRecetas(snap.docs.map(d => d.data()));
    });
    const unsubProductos = onSnapshot(collection(db, 'productos'), (snap) => {
      setProductos(snap.docs.map(d => d.data()));
    });
    const unsubProveedores = onSnapshot(collection(db, 'proveedores'), (snap) => {
      setProveedores(snap.docs.map(d => d.data()));
    });
    const unsubEventos = onSnapshot(collection(db, 'eventos'), (snap) => {
      setEventos(snap.docs.map(d => d.data()));
    });
    const unsubCompras = onSnapshot(collection(db, 'compras'), (snap) => {
      setCompras(snap.docs.map(d => d.data()));
    });
    const unsubGastos = onSnapshot(collection(db, 'gastos'), (snap) => {
      setGastos(snap.docs.map(d => d.data()));
    });
    const unsubVentasLog = onSnapshot(collection(db, 'ventasLog'), (snap) => {
      setVentasLog(snap.docs.map(d => d.data()));
    });
    const unsubServicios = onSnapshot(collection(db, 'servicios'), (snap) => {
      setServicios(snap.docs.map(d => d.data()));
    });
    const unsubPerfil = onSnapshot(doc(db, 'perfil', 'negocio'), (docSnap) => {
      setPerfilNegocio(docSnap.exists() ? docSnap.data() : {});
    });

    return () => {
      unsubInsumos();
      unsubPresentaciones();
      unsubSubRecetas();
      unsubProductos();
      unsubProveedores();
      unsubEventos();
      unsubCompras();
      unsubGastos();
      unsubVentasLog();
      unsubServicios();
      unsubPerfil();
    };
  }, []);

  const showMessage = useCallback((msg) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, msg }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  // Refs for latest state in cascade calculations and presentations
  const insumosRef = useRef([]);
  const presentacionesRef = useRef([]);
  useEffect(() => { insumosRef.current = insumos; }, [insumos]);
  useEffect(() => { presentacionesRef.current = presentaciones; }, [presentaciones]);

  // Derived state computed in real-time
  const { subRecetas: activeSubRecetas, productos: activeProductos } = useMemo(() => {
    return recalcularCascada(insumos, subRecetas, productos);
  }, [insumos, subRecetas, productos]);

  // CRUD helpers writing directly to Firestore
  const addInsumo = useCallback(async (data) => {
    const id = 'ins_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'insumos', id), newItem);
    showMessage('Insumo guardado.');
    return newItem;
  }, [showMessage]);

  const updateInsumo = useCallback(async (id, data) => {
    await setDoc(doc(db, 'insumos', id), { ...data, id });
    showMessage('Insumo actualizado.');
  }, [showMessage]);

  const addPresentacion = useCallback(async (data) => {
    const id = 'pres_' + Date.now();
    const newItem = { ...data, id };
    const updatedPres = [...presentacionesRef.current, newItem];
    const updatedInsumos = recalcularCostosInsumo(data.insumoId, insumosRef.current, updatedPres);
    const updatedInsumoItem = updatedInsumos.find(i => i.id === data.insumoId);

    await setDoc(doc(db, 'presentaciones', id), newItem);
    if (updatedInsumoItem) {
      await setDoc(doc(db, 'insumos', data.insumoId), updatedInsumoItem);
    }
    showMessage('Presentación guardada.');
    return newItem;
  }, [showMessage]);

  const updatePresentacion = useCallback(async (id, data) => {
    const updatedPres = presentacionesRef.current.map(p => p.id === id ? { ...data, id } : p);
    const updatedInsumos = recalcularCostosInsumo(data.insumoId, insumosRef.current, updatedPres);
    const updatedInsumoItem = updatedInsumos.find(i => i.id === data.insumoId);

    await setDoc(doc(db, 'presentaciones', id), { ...data, id });
    if (updatedInsumoItem) {
      await setDoc(doc(db, 'insumos', data.insumoId), updatedInsumoItem);
    }
    showMessage('Presentación actualizada.');
  }, [showMessage]);

  const addSubReceta = useCallback(async (data) => {
    const id = 'sub_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'subRecetas', id), newItem);
    showMessage('Sub-receta guardada.');
    return newItem;
  }, [showMessage]);

  const updateSubReceta = useCallback(async (id, data) => {
    await setDoc(doc(db, 'subRecetas', id), { ...data, id });
    showMessage('Sub-receta actualizada.');
  }, [showMessage]);

  const addProducto = useCallback(async (data) => {
    const id = 'prod_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'productos', id), newItem);
    showMessage('Producto guardado.');
    return newItem;
  }, [showMessage]);

  const updateProducto = useCallback(async (id, data) => {
    await setDoc(doc(db, 'productos', id), { ...data, id });
    showMessage('Producto actualizado.');
  }, [showMessage]);

  const addProveedor = useCallback(async (data) => {
    const id = 'prov_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'proveedores', id), newItem);
    showMessage('Proveedor guardado.');
    return newItem;
  }, [showMessage]);

  const updateProveedor = useCallback(async (id, data) => {
    await setDoc(doc(db, 'proveedores', id), { ...data, id });
    showMessage('Proveedor actualizado.');
  }, [showMessage]);

  const addCompra = useCallback(async (data) => {
    const id = 'comp_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'compras', id), newItem);
    showMessage('Compra registrada.');
    return newItem;
  }, [showMessage]);

  const updateCompra = useCallback(async (id, data) => {
    await setDoc(doc(db, 'compras', id), { ...data, id });
    showMessage('Compra actualizada.');
  }, [showMessage]);

  const addGasto = useCallback(async (data) => {
    const id = 'gasto_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'gastos', id), newItem);
    showMessage('Gasto guardado.');
    return newItem;
  }, [showMessage]);

  const updateGasto = useCallback(async (id, data) => {
    await setDoc(doc(db, 'gastos', id), { ...data, id });
    showMessage('Gasto actualizado.');
  }, [showMessage]);

  const addVenta = useCallback(async (data) => {
    const id = 'vlog_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'ventasLog', id), newItem);
    showMessage('Venta registrada.');
    return newItem;
  }, [showMessage]);

  const updateVenta = useCallback(async (id, data) => {
    await setDoc(doc(db, 'ventasLog', id), { ...data, id });
    showMessage('Venta actualizada.');
  }, [showMessage]);

  const addServicio = useCallback(async (data) => {
    const id = 'serv_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'servicios', id), newItem);
    showMessage('Servicio guardado.');
    return newItem;
  }, [showMessage]);

  const updateServicio = useCallback(async (id, data) => {
    await setDoc(doc(db, 'servicios', id), { ...data, id });
    showMessage('Servicio actualizado.');
  }, [showMessage]);

  const addEvento = useCallback(async (data) => {
    const id = 'ev_' + Date.now();
    const newItem = { ...data, id };
    await setDoc(doc(db, 'eventos', id), newItem);
    showMessage('Evento guardado.');
    return newItem;
  }, [showMessage]);

  const updateEvento = useCallback(async (id, data) => {
    await setDoc(doc(db, 'eventos', id), { ...data, id });
    showMessage('Evento actualizado.');
  }, [showMessage]);

  const deleteItem = useCallback(async (type, id) => {
    const collectionMap = {
      insumo: 'insumos',
      presentacion: 'presentaciones',
      subreceta: 'subRecetas',
      producto: 'productos',
      proveedor: 'proveedores',
      evento: 'eventos',
      compra: 'compras',
      gasto: 'gastos',
      venta: 'ventasLog',
      servicio: 'servicios',
    };

    const collName = collectionMap[type];
    if (!collName) return;

    if (type === 'presentacion') {
      const pres = presentacionesRef.current.find(p => p.id === id);
      if (pres) {
        const updatedPres = presentacionesRef.current.filter(p => p.id !== id);
        const updatedInsumos = recalcularCostosInsumo(pres.insumoId, insumosRef.current, updatedPres);
        const updatedInsumoItem = updatedInsumos.find(i => i.id === pres.insumoId);
        
        await deleteDoc(doc(db, 'presentaciones', id));
        if (updatedInsumoItem) {
          await setDoc(doc(db, 'insumos', pres.insumoId), updatedInsumoItem);
        }
      }
    } else {
      await deleteDoc(doc(db, collName, id));
    }

    showMessage('Elemento eliminado.');
  }, [showMessage]);

  const setPerfilNegocioWrapper = useCallback(async (data) => {
    await setDoc(doc(db, 'perfil', 'negocio'), data);
    showMessage('Perfil guardado.');
  }, [showMessage]);

  const exportarDatos = useCallback(() => {
    const data = { insumos, presentaciones, subRecetas, productos, proveedores, eventos, gastos, compras, ventasLog, perfilNegocio, servicios };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = 'costmaster_respaldo_' + new Date().toISOString().split('T')[0] + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showMessage('Datos exportados.');
  }, [insumos, presentaciones, subRecetas, productos, proveedores, eventos, gastos, compras, ventasLog, perfilNegocio, servicios, showMessage]);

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
          if (imp.eventos) imp.eventos.forEach(ev => promises.push(setDoc(doc(db, 'eventos', ev.id), ev)));
          if (imp.compras) imp.compras.forEach(c => promises.push(setDoc(doc(db, 'compras', c.id), c)));
          if (imp.gastos) imp.gastos.forEach(g => promises.push(setDoc(doc(db, 'gastos', g.id), g)));
          if (imp.ventasLog) imp.ventasLog.forEach(v => promises.push(setDoc(doc(db, 'ventasLog', v.id), v)));
          if (imp.servicios) imp.servicios.forEach(s => promises.push(setDoc(doc(db, 'servicios', s.id), s)));
          if (imp.perfilNegocio) promises.push(setDoc(doc(db, 'perfil', 'negocio'), imp.perfilNegocio));

          await Promise.all(promises);
          showMessage('Datos importados exitosamente.');
        } else {
          showMessage('El archivo no tiene el formato correcto.');
        }
      } catch {
        showMessage('Error al leer el archivo.');
      }
    };
    reader.readAsText(file);
  }, [showMessage]);

  const value = {
    // State
    insumos, presentaciones, subRecetas: activeSubRecetas, productos: activeProductos, proveedores, eventos,
    perfilNegocio, compras, gastos, ventasLog, servicios, toasts,
    // Setters
    setInsumos, setPresentaciones, setSubRecetas, setProductos, setProveedores,
    setEventos, setPerfilNegocio: setPerfilNegocioWrapper, setCompras, setGastos, setVentasLog, setServicios,
    // CRUD
    addInsumo, updateInsumo, addPresentacion, updatePresentacion,
    addSubReceta, updateSubReceta, addProducto, updateProducto,
    addProveedor, updateProveedor, addCompra, updateCompra,
    addGasto, updateGasto, addVenta, updateVenta,
    addServicio, updateServicio, addEvento, updateEvento,
    deleteItem, showMessage,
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
