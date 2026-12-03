import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { recalcularCostosInsumo, recalcularCascada } from '../utils/calculations';
import { canUserViewCosts } from '../utils/permissions';
import { extractCoreWords } from '../utils/textUtils';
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
  const [customGrupos, setCustomGrupos] = useState([]);
  const [deletedGrupos, setDeletedGrupos] = useState([]);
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

  // User cost visibility permission
  const canViewCosts = useMemo(() => canUserViewCosts(usuarioLogueado), [usuarioLogueado]);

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
      onSnapshot(collection(db, 'insumos'), (snap) => setInsumos(sortByNombre(snap.docs.map(d => ({ id: d.id, ...d.data() }))))),
      onSnapshot(collection(db, 'presentaciones'), (snap) => setPresentaciones(sortByNombre(snap.docs.map(d => ({ id: d.id, ...d.data() }))))),
      onSnapshot(collection(db, 'subRecetas'), (snap) => setSubRecetas(sortByNombre(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado')))),
      onSnapshot(collection(db, 'productos'), (snap) => setProductos(sortByNombre(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado')))),
      onSnapshot(collection(db, 'proveedores'), (snap) => setProveedores(sortByNombre(snap.docs.map(d => ({ id: d.id, ...d.data() }))))),
      onSnapshot(collection(db, 'clientes'), (snap) => setClientes(sortByNombre(snap.docs.map(d => ({ id: d.id, ...d.data() }))))),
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
      onSnapshot(collection(db, 'grupos'), (snap) => setCustomGrupos(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'grupos_eliminados'), (snap) => setDeletedGrupos(snap.docs.map(d => (d.data().nombre || d.id).toLowerCase().trim()))),
      onSnapshot(collection(db, 'servicios'), (snap) => setServicios(snap.docs.map(d => d.data()))),
      onSnapshot(collection(db, 'eventos'), (snap) => setEventos(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(collection(db, 'empleados'), (snap) => {
        const byId = new Map();
        snap.docs.forEach(d => {
          const item = { id: d.id, ...d.data() };
          if (!item.eliminado && !item.eliminada && item.estado !== 'eliminado') {
            byId.set(d.id, item);
          }
        });
        setEmpleados(sortByNombre(Array.from(byId.values())));
      }),
      onSnapshot(collection(db, 'descuentos'), (snap) => setDescuentos(snap.docs.map(d => d.data()))),
      // Real-time listeners for WMS / Requisiciones & Compras / Gastos (bounded to avoid unbounded reads)
      onSnapshot(query(collection(db, 'requisiciones'), limit(300)), (snap) => setRequisiciones(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'ordenesCompra'), limit(300)), (snap) => setOrdenesCompra(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'lotes'), limit(300)), (snap) => setLotes(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'recepciones'), limit(300)), (snap) => setRecepciones(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'producciones'), limit(300)), (snap) => setProducciones(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'cortesCaja'), limit(300)), (snap) => setCortesCaja(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'comandas'), limit(300)), (snap) => setComandas(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'compras'), limit(300)), (snap) => setCompras(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      onSnapshot(query(collection(db, 'gastos'), limit(300)), (snap) => setGastos(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado'))),
      // Single-doc listeners (1 read each, negligible)
      onSnapshot(doc(db, 'config', 'mermas'), (docSnap) => setConfigMermas(docSnap.exists() ? docSnap.data() : {})),
      onSnapshot(doc(db, 'config', 'finanzas'), (docSnap) => setConfigFinanzas(docSnap.exists() ? docSnap.data() : {})),
      onSnapshot(doc(db, 'config', 'piso'), (docSnap) => setConfigPiso(docSnap.exists() ? docSnap.data() : {})),
      onSnapshot(doc(db, 'perfil', 'negocio'), (docSnap) => setPerfilNegocio(docSnap.exists() ? docSnap.data() : {})),
    ];
    return () => unsubs.forEach(fn => fn());
  }, []);

  // Invalidate cache for a collection (called after add/update/delete)
  const invalidateCache = useCallback((collName) => {
    Object.keys(fetchCache).forEach(key => {
      delete fetchCache[key];
    });
  }, []);

  const showMessage = useCallback((msg, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const cleanDuplicateComprasAndHistory = useCallback(async (silent = false) => {
    let deletedComprasCount = 0
    let cleanedInsumosCount = 0

    try {
      // 1. Clean up duplicate compras
      const comprasSnap = await getDocs(collection(db, 'compras'))
      const allCompras = comprasSnap.docs.map(d => ({ id: d.id, ...d.data() }))
      
      const seenComprasMap = new Map()
      const duplicateCompraIds = []

      allCompras.forEach(c => {
        const key = `${(c.prov || '').toLowerCase().trim()}_${(c.concepto || '').toLowerCase().trim()}_${c.fecha}_${c.total}`
        if (seenComprasMap.has(key)) {
          duplicateCompraIds.push(c.id)
        } else {
          seenComprasMap.set(key, c.id)
        }
      })

      for (const id of duplicateCompraIds) {
        await deleteDoc(doc(db, 'compras', id)).catch(err => console.error(err))
        deletedComprasCount++
      }

      if (duplicateCompraIds.length > 0) {
        setCompras(prev => prev.filter(c => !duplicateCompraIds.includes(c.id)))
        invalidateCache('compras')
      }

      // 2. Delete any empty/nameless insumos & clean duplicate price history
      const insumosSnap = await getDocs(collection(db, 'insumos'))
      const emptyInsumoIds = []
      for (const d of insumosSnap.docs) {
        const ins = { id: d.id, ...d.data() }
        if (!ins.nombre || !ins.nombre.trim()) {
          emptyInsumoIds.push(ins.id)
          await deleteDoc(doc(db, 'insumos', ins.id)).catch(err => console.error(err))
          continue
        }

        if (Array.isArray(ins.historialPrecios) && ins.historialPrecios.length > 0) {
          const seenHistory = new Set()
          const cleanedHistory = []

          ins.historialPrecios.forEach(h => {
            const hKey = `${(h.folio || '').toLowerCase().trim()}_${h.fecha}_${(h.proveedor || '').toLowerCase().trim()}_${parseFloat(h.precio) || 0}_${parseFloat(h.cantidad) || 0}`
            if (!seenHistory.has(hKey)) {
              seenHistory.add(hKey)
              cleanedHistory.push(h)
            }
          })

          if (cleanedHistory.length !== ins.historialPrecios.length) {
            const totalSpent = cleanedHistory.reduce((sum, item) => sum + ((parseFloat(item.precio) || 0) * (parseFloat(item.cantidad) || 1)), 0)
            const totalQty = cleanedHistory.reduce((sum, item) => sum + (parseFloat(item.cantidad) || 1), 0)
            const costoProm = totalQty > 0 ? (totalSpent / totalQty) : (ins.costo || 0)

            const updatedIns = {
              ...ins,
              historialPrecios: cleanedHistory,
              costoPromedio: parseFloat(costoProm.toFixed(2))
            }

            await setDoc(doc(db, 'insumos', ins.id), updatedIns).catch(err => console.error(err))
            cleanedInsumosCount++
          }
        }
      }

      if (emptyInsumoIds.length > 0) {
        setInsumos(prev => prev.filter(i => !emptyInsumoIds.includes(i.id)))
      }

      // 2.5 Delete any orphaned or empty presentaciones whose base insumo was deleted or has empty name
      const presSnap = await getDocs(collection(db, 'presentaciones'))
      const validInsumosList = insumosSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(ins => ins.nombre && ins.nombre.trim() && !emptyInsumoIds.includes(ins.id))
      const validInsumoIds = new Set(validInsumosList.map(i => i.id))
      const emptyPresIds = []

      for (const d of presSnap.docs) {
        const pres = { id: d.id, ...d.data() }
        const pName = (pres.nombre || pres.nombrePresentacion || '').trim()
        if (!pName) {
          emptyPresIds.push(pres.id)
          await deleteDoc(doc(db, 'presentaciones', pres.id)).catch(err => console.error(err))
          continue
        }

        // Try to match base insumo if insumoId is missing or invalid
        let matchingIns = validInsumosList.find(i => i.id === pres.insumoId)
        if (!matchingIns) {
          const pNameLower = pName.toLowerCase()
          matchingIns = validInsumosList.find(i => {
            const iName = (i.nombre || '').trim().toLowerCase()
            return iName && (iName === pNameLower || pNameLower.includes(iName) || iName.includes(pNameLower))
          })
          if (matchingIns) {
            pres.insumoId = matchingIns.id
            await setDoc(doc(db, 'presentaciones', pres.id), { ...pres, insumoId: matchingIns.id }).catch(err => console.error(err))
          }
        }

        if (!pres.insumoId || !validInsumoIds.has(pres.insumoId)) {
          emptyPresIds.push(pres.id)
          await deleteDoc(doc(db, 'presentaciones', pres.id)).catch(err => console.error(err))
        }
      }

      if (emptyPresIds.length > 0) {
        setPresentaciones(prev => prev.filter(p => !emptyPresIds.includes(p.id)))
        invalidateCache('presentaciones')
      }

      // 2.8 Restore missing presentaciones for active insumos that currently have 0 presentaciones
      const freshPresSnap = await getDocs(collection(db, 'presentaciones'))
      const currentPresList = freshPresSnap.docs.map(d => ({ id: d.id, ...d.data() }))
      const insumosWithPres = new Set(currentPresList.map(p => p.insumoId).filter(Boolean))
      
      let restoredPresCount = 0

      for (const d of insumosSnap.docs) {
        const ins = { id: d.id, ...d.data() }
        if (!ins.nombre || !ins.nombre.trim() || emptyInsumoIds.includes(ins.id)) continue

        if (!insumosWithPres.has(ins.id)) {
          // Insumo has NO presentation! Reconstruct from past purchases or master fields
          const matchingCompras = allCompras.filter(c => Array.isArray(c.items) && c.items.some(item => 
            item.insumoId === ins.id || (item.name && item.name.trim().toLowerCase() === ins.nombre.trim().toLowerCase())
          ))

          const createdKeys = new Set()

          if (matchingCompras.length > 0) {
            for (const c of matchingCompras) {
              const items = (c.items || []).filter(item => item.insumoId === ins.id || (item.name && item.name.trim().toLowerCase() === ins.nombre.trim().toLowerCase()))
              for (const item of items) {
                const pName = (item.name || ins.nombre).trim()
                const pProv = (item.prov || c.prov || ins.proveedor || 'Proveedor General').trim()
                const comboKey = `${ins.id}_${pName.toLowerCase()}_${pProv.toLowerCase()}`
                if (!createdKeys.has(comboKey)) {
                  createdKeys.add(comboKey)
                  const newPresId = 'pres_' + Date.now() + '_' + Math.floor(Math.random() * 10000)
                  const restoredPresDoc = {
                    id: newPresId,
                    insumoId: ins.id,
                    nombre: pName,
                    prov: pProv,
                    proveedorId: pProv,
                    rendimiento: 1,
                    costo: parseFloat(item.costoUnitario || item.precio || ins.costoPromedio || ins.costo) || 0,
                    grupo: ins.grupo || 'Por Clasificar',
                    unidad: item.unit || item.unidad || ins.unidad || 'kg',
                    esRegistroRapido: false,
                    completado: true,
                    origen: 'restored_missing'
                  }
                  await setDoc(doc(db, 'presentaciones', newPresId), restoredPresDoc).catch(err => console.error(err))
                  restoredPresCount++
                }
              }
            }
          }

          if (createdKeys.size === 0) {
            // Reconstruct default presentation from insumo master fields
            const newPresId = 'pres_' + Date.now() + '_' + Math.floor(Math.random() * 10000)
            const restoredPresDoc = {
              id: newPresId,
              insumoId: ins.id,
              nombre: ins.nombre.trim(),
              prov: ins.proveedor || 'Proveedor General',
              proveedorId: ins.proveedor || 'Proveedor General',
              rendimiento: 1,
              costo: parseFloat(ins.costoPromedio || ins.costo) || 0,
              grupo: ins.grupo || 'Por Clasificar',
              unidad: ins.unidad || 'kg',
              esRegistroRapido: false,
              completado: true,
              origen: 'restored_missing'
            }
            await setDoc(doc(db, 'presentaciones', newPresId), restoredPresDoc).catch(err => console.error(err))
            restoredPresCount++
          }
        }
      }

      // 2.9 Synchronize Groups between Insumos and Presentaciones
      const syncPresSnap = await getDocs(collection(db, 'presentaciones'))
      const syncInsumosSnap = await getDocs(collection(db, 'insumos'))

      const syncInsumosMap = new Map(syncInsumosSnap.docs.map(d => [d.id, { id: d.id, ...d.data() }]))

      for (const d of syncPresSnap.docs) {
        const pres = { id: d.id, ...d.data() }
        const linkedIns = syncInsumosMap.get(pres.insumoId)

        const presGroup = pres.grupo || pres.categoria
        const insGroup = linkedIns ? (linkedIns.grupo || linkedIns.categoria) : null

        if (insGroup && insGroup !== 'Por Clasificar' && presGroup !== insGroup) {
          await setDoc(doc(db, 'presentaciones', pres.id), { ...pres, grupo: insGroup }).catch(err => console.error(err))
        } else if (presGroup && presGroup !== 'Por Clasificar' && linkedIns && (!insGroup || insGroup === 'Por Clasificar')) {
          const updatedIns = { ...linkedIns, grupo: presGroup, categoria: presGroup }
          syncInsumosMap.set(linkedIns.id, updatedIns)
          await setDoc(doc(db, 'insumos', linkedIns.id), updatedIns).catch(err => console.error(err))
        }
      }

      if (restoredPresCount > 0) {
        invalidateCache('presentaciones')
      }

      // 3. Sync all insumo price histories with recorded purchases matching their presentations
      await syncInsumoPriceHistory(null, null, allCompras)

      if (!silent) {
        if (deletedComprasCount > 0 || cleanedInsumosCount > 0 || emptyInsumoIds.length > 0 || restoredPresCount > 0) {
          showMessage(`🧹 Limpieza realizada: ${restoredPresCount} presentaciones recuperadas, ${deletedComprasCount} compras duplicadas, ${emptyInsumoIds.length} insumos vacíos eliminados.`, 'success')
        } else {
          showMessage('No se encontraron compras ni historiales duplicados y todas las presentaciones están intactas.', 'info')
        }
      }
    } catch (err) {
      console.error('Error durante la limpieza de duplicados:', err)
      if (!silent) showMessage('Ocurrió un error al limpiar duplicados.', 'error')
    }
  }, [showMessage, invalidateCache])

  const resetCatalogDataAndPurchases = useCallback(async () => {
    try {
      // 1. Delete all docs in 'presentaciones' collection
      const presSnap = await getDocs(collection(db, 'presentaciones'))
      for (const d of presSnap.docs) {
        await deleteDoc(doc(db, 'presentaciones', d.id)).catch(err => console.error(err))
      }
      setPresentaciones([])

      // 2. Reset prices & history for all insumos, removing quick-created test insumos if nameless/redundant
      const insSnap = await getDocs(collection(db, 'insumos'))
      const insDocs = insSnap.docs.map(d => ({ id: d.id, ...d.data() }))
      
      const updatedInsumos = []
      for (const insData of insDocs) {
        if (insData.esRegistroRapido && (!insData.unidad || insData.grupo === 'Por Clasificar')) {
          await deleteDoc(doc(db, 'insumos', insData.id)).catch(err => console.error(err))
        } else {
          const resetIns = {
            ...insData,
            costo: 0,
            costoUltimo: 0,
            costoPromedio: 0,
            costoBase: 0,
            historialPrecios: [],
            proveedoresList: [],
            prov: ''
          }
          await setDoc(doc(db, 'insumos', insData.id), resetIns).catch(err => console.error(err))
          updatedInsumos.push(resetIns)
        }
      }
      setInsumos(sortByNombre(updatedInsumos))

      // 3. Delete test purchase invoices in 'compras' collection
      const comprasSnap = await getDocs(collection(db, 'compras'))
      for (const d of comprasSnap.docs) {
        await deleteDoc(doc(db, 'compras', d.id)).catch(err => console.error(err))
      }
      setCompras([])

      await invalidateCache()
      showMessage('✨ Reinicio completado: Se conservó tu lista de Insumos Base, se reiniciaron sus precios a $0.00 y se eliminaron las presentaciones e historiales de prueba.', 'success')
    } catch (err) {
      console.error('Error al reiniciar datos de catálogo:', err)
      showMessage('Ocurrió un error al reiniciar la información.', 'error')
    }
  }, [showMessage, invalidateCache])

  const syncInsumoPriceHistory = useCallback(async (targetInsumoId, customPresentaciones = null, customCompras = null) => {
    try {
      const presSnap = customPresentaciones ? null : await getDocs(collection(db, 'presentaciones'))
      const allPres = customPresentaciones || (presSnap ? presSnap.docs.map(d => ({ id: d.id, ...d.data() })) : presentacionesRef.current)
      
      let allComp = customCompras
      if (!allComp) {
        const snap = await getDocs(collection(db, 'compras'))
        allComp = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      }

      const insSnap = await getDocs(collection(db, 'insumos'))
      const allInsumos = insSnap.docs.map(d => ({ id: d.id, ...d.data() }))

      const insumosToSync = targetInsumoId 
        ? allInsumos.filter(i => i.id === targetInsumoId)
        : allInsumos

      for (const ins of insumosToSync) {
        if (!ins.nombre || !ins.nombre.trim()) continue // Skip empty/nameless insumos

        const presList = allPres.filter(p => p.insumoId === ins.id)
        if (presList.length === 0 && (!ins.historialPrecios || ins.historialPrecios.length === 0)) continue

        const insNameLower = (ins.nombre || '').toLowerCase().trim()
        const insWords = extractCoreWords(ins.nombre)

        const freshHistory = []

        // Helper to check core word match
        const checkWordsMatch = (textA) => {
          if (!textA) return false
          const wordsA = extractCoreWords(textA)
          if (wordsA.length === 0 || insWords.length === 0) return false
          return wordsA.some(w => insWords.includes(w))
        }

        // Scan all compras for items matching any presentation of this insumo (or directly matching core words)
        allComp.forEach(compra => {
          const rawItems = Array.isArray(compra.extractedItems) && compra.extractedItems.length > 0
            ? compra.extractedItems
            : (Array.isArray(compra.items) ? compra.items : [])

          rawItems.forEach(item => {
            const itemPresId = item.presentacionId
            const itemInsumoId = item.insumoId
            const itemNameLower = (item.name || '').toLowerCase().trim()

            // Find matching presentation
            let matchingPres = null
            if (itemPresId) {
              matchingPres = presList.find(p => String(p.id) === String(itemPresId))
            }
            if (!matchingPres && itemNameLower) {
              matchingPres = presList.find(p => (p.nombre || '').toLowerCase().trim() === itemNameLower)
            }
            if (!matchingPres && itemNameLower) {
              matchingPres = presList.find(p => {
                const pName = (p.nombre || '').toLowerCase().trim()
                return pName && (pName.includes(itemNameLower) || itemNameLower.includes(pName))
              })
            }

            let isDirectInsumoMatch = false
            if (itemInsumoId && String(itemInsumoId) === String(ins.id)) {
              if (matchingPres || !itemNameLower || checkWordsMatch(itemNameLower)) {
                isDirectInsumoMatch = true
              }
            }

            const isNameInsumoMatch = itemNameLower && insNameLower && (insNameLower === itemNameLower || checkWordsMatch(itemNameLower))

            if (matchingPres || isDirectInsumoMatch || isNameInsumoMatch) {
              const rend = matchingPres ? (parseFloat(matchingPres.rend || matchingPres.rendimiento || 1) || 1) : 1
              const rawPrice = parseFloat(item.costoUnitario || item.precioUnitario || item.precio || item.costo || 0)
              const rawQty = parseFloat(item.cantidad || item.qty || 1) || 1

              let basePriceUnit = rawPrice
              let baseQtyTotal = rawQty

              if (matchingPres && rend > 1) {
                basePriceUnit = rawPrice / rend
                baseQtyTotal = rawQty < rend ? rawQty * rend : rawQty
              }

              const folioVal = compra.concepto || compra.folio || compra.id || ''
              const provVal = compra.prov || compra.proveedor || ''
              const fechaVal = compra.fecha || ''
              const presDisplayName = matchingPres 
                ? (matchingPres.nombre || matchingPres.nombrePresentacion || ins.nombre)
                : (item.name || ins.nombre)

              freshHistory.push({
                fecha: fechaVal,
                precio: parseFloat(basePriceUnit.toFixed(2)),
                cantidad: baseQtyTotal,
                cantidadOriginal: rawQty,
                unidadOriginal: item.unit || item.unidad || (matchingPres ? matchingPres.unidad : ins.unidad) || 'pza',
                presentacion: presDisplayName,
                proveedor: provVal,
                folio: folioVal,
                unidad: ins.unidad || ins.unidadBase || 'kg'
              })
            }
          })
        })

        // Sort fresh history by date ascending
        freshHistory.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))

        // Deduplicate entries by folio + fecha + proveedor
        const deduplicatedHistory = []
        const seenKeys = new Set()
        freshHistory.forEach(entry => {
          const key = `${(entry.folio || '').toLowerCase().trim()}_${entry.fecha}_${(entry.proveedor || '').toLowerCase().trim()}`
          if (!seenKeys.has(key)) {
            seenKeys.add(key)
            deduplicatedHistory.push(entry)
          }
        })

        // Clean up any stale history entries where raw package price was saved instead of unit price
        if (presList.length > 0) {
          const maxPresUnitCost = Math.max(...presList.map(p => {
            const c = parseFloat(p.costo ?? p.precioCompra ?? p.costoCompra ?? p.total ?? 0)
            const r = parseFloat(p.rend ?? p.rendimiento ?? 1) || 1
            return c / r
          }).filter(c => c > 0))

          if (maxPresUnitCost > 0) {
            deduplicatedHistory.forEach(h => {
              if (h.precio > maxPresUnitCost * 2.5) {
                const matchingPres = presList.find(p => parseFloat(p.costo || 0) === h.precio) || presList[0]
                const rend = parseFloat(matchingPres?.rend || matchingPres?.rendimiento || 1) || 1
                if (rend > 1) {
                  const rawPkgPrice = h.precio
                  h.precio = parseFloat((rawPkgPrice / rend).toFixed(2))
                  if ((parseFloat(h.cantidad) || 1) < rend) {
                    h.cantidad = (parseFloat(h.cantidad) || 1) * rend
                  }
                }
              }
            })
          }
        }

        // Sort history by date ascending
        deduplicatedHistory.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))

        let maxBaseCost = ins.costoBase || 0
        if (presList.length > 0) {
          const unitCosts = presList.map(p => {
            const c = parseFloat(p.costo ?? p.precioCompra ?? p.costoCompra ?? p.total ?? 0)
            const r = parseFloat(p.rend ?? p.rendimiento ?? 1) || 1
            return c / r
          }).filter(c => c > 0)
          if (unitCosts.length > 0) {
            maxBaseCost = Math.max(...unitCosts)
          }
        }

        const totalSpent = deduplicatedHistory.reduce((sum, h) => sum + ((parseFloat(h.precio) || 0) * (parseFloat(h.cantidad) || 1)), 0)
        const totalQty = deduplicatedHistory.reduce((sum, h) => sum + (parseFloat(h.cantidad) || 1), 0)
        
        // Strict weighted average from real purchase invoices (or reference cost fallback if no invoices exist)
        let costoProm = (deduplicatedHistory.length > 0 && totalQty > 0) 
          ? parseFloat((totalSpent / totalQty).toFixed(2)) 
          : (maxBaseCost || ins.costo || 0)

        let costoUlt = deduplicatedHistory.length > 0 ? deduplicatedHistory[deduplicatedHistory.length - 1].precio : (maxBaseCost || ins.costo || 0)

        // Auto-classify insumo group if it's "Por Clasificar", but a linked presentation has a group
        let finalGrupo = ins.grupo || ins.categoria || 'Por Clasificar'
        if ((finalGrupo === 'Por Clasificar' || !finalGrupo) && presList.length > 0) {
          const presWithGroup = presList.find(p => p.grupo && p.grupo !== 'Por Clasificar')
          if (presWithGroup) {
            finalGrupo = presWithGroup.grupo
          }
        }

        // Sanity check: average & last unit cost should match max base unit cost when presentations exist
        if (presList.length > 0 && maxBaseCost > 0) {
          if (costoProm > maxBaseCost * 2 || costoProm < maxBaseCost * 0.2) costoProm = maxBaseCost
          if (costoUlt > maxBaseCost * 2 || costoUlt < maxBaseCost * 0.2) costoUlt = maxBaseCost
        }

        const mermaFactor = (ins.merma || 0) >= 100 ? 0.99 : ((ins.merma || 0) / 100)
        const finalCostoNeto = maxBaseCost / (1 - mermaFactor)
        const finalTotal = finalCostoNeto * (1 + ((ins.iva || 0) / 100))

        const updatedIns = {
          ...ins,
          grupo: finalGrupo,
          categoria: finalGrupo,
          costoBase: parseFloat(maxBaseCost.toFixed(2)),
          costoUltimo: parseFloat(costoUlt.toFixed(2)),
          costoPromedio: parseFloat(costoProm.toFixed(2)),
          costo: parseFloat(finalCostoNeto.toFixed(2)),
          total: parseFloat(finalTotal.toFixed(2)),
          historialPrecios: deduplicatedHistory
        }

        await setDoc(doc(db, 'insumos', ins.id), updatedIns).catch(err => console.error(err))
        setInsumos(prev => prev.map(i => i.id === ins.id ? updatedIns : i))
      }
    } catch (err) {
      console.error('Error al sincronizar historial de precios de insumos:', err)
    }
  }, [])

  // One-time auto-cleanup of duplicate purchases and price history
  useEffect(() => {
    const timer = setTimeout(() => {
      cleanDuplicateComprasAndHistory(true)
    }, 2000)
    return () => clearTimeout(timer)
  }, [cleanDuplicateComprasAndHistory])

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
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.eliminado && !d.eliminada && d.estado !== 'eliminado');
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



  const insumosRef = useRef([]);
  const presentacionesRef = useRef([]);
  const requisicionesRef = useRef([]);
  useEffect(() => { insumosRef.current = insumos; }, [insumos]);
  useEffect(() => { presentacionesRef.current = presentaciones; }, [presentaciones]);
  useEffect(() => { requisicionesRef.current = requisiciones; }, [requisiciones]);

  const { subRecetas: activeSubRecetas, productos: activeProductos } = useMemo(() => {
    return recalcularCascada(insumos, subRecetas, productos);
  }, [insumos, subRecetas, productos]);

  // ── Auto-heal recipe items (Productos & SubRecetas) whose ID changed or is missing ──
  useEffect(() => {
    if (!insumos.length && !subRecetas.length) return;

    productos.forEach(prod => {
      if (!Array.isArray(prod.items) || prod.items.length === 0) return;
      let prodChanged = false;
      const healedItems = prod.items.map(item => {
        const itemId = item.id || item.subRecetaId || item.insumoId;
        const targetName = (item.nombre || item.name || itemId || '').trim().toLowerCase();

        // Try direct subReceta match
        let matchedSub = subRecetas.find(s => String(s.id).trim() === String(itemId).trim() || String(s.id).trim() === String(item.subRecetaId).trim());
        if (!matchedSub && targetName) {
          matchedSub = subRecetas.find(s => (s.nombre || '').trim().toLowerCase() === targetName);
        }

        if (matchedSub) {
          if (item.id !== matchedSub.id || item.subRecetaId !== matchedSub.id || item.tipo !== 'sub' || item.nombre !== matchedSub.nombre) {
            prodChanged = true;
            const newItem = {
              ...item,
              id: matchedSub.id,
              subRecetaId: matchedSub.id,
              nombre: matchedSub.nombre,
              tipo: 'sub'
            };
            delete newItem.insumoId;
            return newItem;
          }
          return item;
        }

        // Try direct insumo match
        let matchedIns = insumos.find(i => String(i.id).trim() === String(itemId).trim() || String(i.id).trim() === String(item.insumoId).trim());
        if (!matchedIns && targetName) {
          matchedIns = insumos.find(i => (i.nombre || '').trim().toLowerCase() === targetName);
        }

        if (matchedIns) {
          if (item.id !== matchedIns.id || item.insumoId !== matchedIns.id || item.tipo !== 'ins' || item.nombre !== matchedIns.nombre) {
            prodChanged = true;
            const newItem = {
              ...item,
              id: matchedIns.id,
              insumoId: matchedIns.id,
              nombre: matchedIns.nombre,
              tipo: 'ins'
            };
            delete newItem.subRecetaId;
            return newItem;
          }
          return item;
        }

        return item;
      });

      if (prodChanged) {
        setDoc(doc(db, 'productos', prod.id), { ...prod, items: healedItems }).catch(err => console.error('Error auto-healing product recipe:', err));
      }
    });

    subRecetas.forEach(sub => {
      if (!Array.isArray(sub.items) || sub.items.length === 0) return;
      let subChanged = false;
      const healedItems = sub.items.map(item => {
        const itemId = item.id || item.insumoId || item.subRecetaId;
        const targetName = (item.nombre || item.name || itemId || '').trim().toLowerCase();

        let matchedSub = subRecetas.find(s => String(s.id).trim() === String(itemId).trim() || String(s.id).trim() === String(item.subRecetaId).trim());
        if (!matchedSub && targetName) {
          matchedSub = subRecetas.find(s => (s.nombre || '').trim().toLowerCase() === targetName);
        }
        if (matchedSub) {
          if (item.id !== matchedSub.id || item.subRecetaId !== matchedSub.id || item.tipo !== 'sub' || item.nombre !== matchedSub.nombre) {
            subChanged = true;
            const newItem = {
              ...item,
              id: matchedSub.id,
              subRecetaId: matchedSub.id,
              nombre: matchedSub.nombre,
              tipo: 'sub'
            };
            delete newItem.insumoId;
            return newItem;
          }
          return item;
        }

        let matchedIns = insumos.find(i => String(i.id).trim() === String(itemId).trim() || String(i.id).trim() === String(item.insumoId).trim());
        if (!matchedIns && targetName) {
          matchedIns = insumos.find(i => (i.nombre || '').trim().toLowerCase() === targetName);
        }
        if (matchedIns) {
          if (item.id !== matchedIns.id || item.insumoId !== matchedIns.id || item.tipo !== 'ins' || item.nombre !== matchedIns.nombre) {
            subChanged = true;
            const newItem = {
              ...item,
              id: matchedIns.id,
              insumoId: matchedIns.id,
              nombre: matchedIns.nombre,
              tipo: 'ins'
            };
            delete newItem.subRecetaId;
            return newItem;
          }
          return item;
        }

        return item;
      });

      if (subChanged) {
        setDoc(doc(db, 'subRecetas', sub.id), { ...sub, items: healedItems }).catch(err => console.error('Error auto-healing subrecipe:', err));
      }
    });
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
    const existingIns = (insumosRef.current || []).find(i => i.id === id) || {};
    const finalGroup = data.grupo || data.categoria || existingIns.grupo || existingIns.categoria || 'Abarrotes';
    const updatedData = { 
      ...existingIns, 
      ...data, 
      id, 
      grupo: finalGroup, 
      categoria: finalGroup, 
      completado: true, 
      esRegistroRapido: false 
    };
    await setDoc(doc(db, 'insumos', id), updatedData).catch(err => console.error("Error updating insumo:", err));

    const targetName = (existingIns.nombre || data.nombre || '').trim().toLowerCase();
    const linkedPres = (presentacionesRef.current || []).filter(p => 
      p.insumoId === id || 
      (targetName && (p.nombre || '').trim().toLowerCase() === targetName) ||
      (targetName && (p.nombre || '').trim().toLowerCase().includes(targetName)) ||
      (targetName && targetName.includes((p.nombre || '').trim().toLowerCase()))
    );

    linkedPres.forEach(p => {
      setDoc(doc(db, 'presentaciones', p.id), { 
        ...p, 
        insumoId: id, 
        grupo: finalGroup, 
        categoria: finalGroup, 
        completado: true, 
        esRegistroRapido: false 
      }).catch(err => console.error("Error updating presentacion grupo:", err));
    });

    showMessage('Insumo actualizado exitosamente.');
  }, [showMessage]);

  const addPresentacion = useCallback(async (data) => {
    const id = 'pres_' + Date.now();
    const newItem = { ...data, id, completado: true, esRegistroRapido: false };
    const updatedPres = [...presentacionesRef.current, newItem];
    let updatedInsumos = recalcularCostosInsumo(data.insumoId, insumosRef.current, updatedPres);
    let updatedInsumoItem = updatedInsumos.find(i => i.id === data.insumoId);

    if (data.grupo && data.grupo !== 'Por Clasificar' && updatedInsumoItem) {
      updatedInsumoItem = { ...updatedInsumoItem, grupo: data.grupo, categoria: data.grupo, completado: true, esRegistroRapido: false };
    }

    setDoc(doc(db, 'presentaciones', id), newItem).catch(err => console.error(err));
    if (updatedInsumoItem) {
      setDoc(doc(db, 'insumos', data.insumoId), updatedInsumoItem).catch(err => console.error(err));
    }
    await syncInsumoPriceHistory(data.insumoId, updatedPres);
    showMessage('Presentación guardada.');
    return newItem;
  }, [showMessage, syncInsumoPriceHistory]);

  const updatePresentacion = useCallback(async (id, data) => {
    const existingPres = (presentacionesRef.current || []).find(p => p.id === id) || {};
    const finalGroup = data.grupo || data.categoria || existingPres.grupo || existingPres.categoria || 'Abarrotes';
    const fullPres = { 
      ...existingPres, 
      ...data, 
      id, 
      grupo: finalGroup, 
      categoria: finalGroup, 
      completado: true, 
      esRegistroRapido: false 
    };

    let targetInsumo = (insumosRef.current || []).find(i => i.id === fullPres.insumoId);
    if (!targetInsumo && fullPres.nombre) {
      const pName = fullPres.nombre.trim().toLowerCase();
      targetInsumo = (insumosRef.current || []).find(i => {
        const iName = (i.nombre || '').trim().toLowerCase();
        return iName && (iName === pName || pName.includes(iName) || iName.includes(pName));
      });
      if (targetInsumo) {
        fullPres.insumoId = targetInsumo.id;
      }
    }

    if (targetInsumo) {
      targetInsumo = { 
        ...targetInsumo, 
        grupo: finalGroup, 
        categoria: finalGroup, 
        completado: true, 
        esRegistroRapido: false 
      };
      await setDoc(doc(db, 'insumos', targetInsumo.id), targetInsumo).catch(err => console.error(err));
    }

    const updatedPres = (presentacionesRef.current || []).map(p => p.id === id ? fullPres : p);
    const targetInsumoId = fullPres.insumoId;
    let updatedInsumos = targetInsumoId ? recalcularCostosInsumo(targetInsumoId, insumosRef.current, updatedPres) : insumosRef.current;
    let updatedInsumoItem = targetInsumoId ? updatedInsumos.find(i => i.id === targetInsumoId) : null;

    if (updatedInsumoItem) {
      updatedInsumoItem = { 
        ...updatedInsumoItem, 
        grupo: finalGroup, 
        categoria: finalGroup, 
        completado: true, 
        esRegistroRapido: false 
      };
    }

    await setDoc(doc(db, 'presentaciones', id), fullPres).catch(err => console.error(err));
    if (updatedInsumoItem && targetInsumoId) {
      await setDoc(doc(db, 'insumos', targetInsumoId), updatedInsumoItem).catch(err => console.error(err));
    }
    if (targetInsumoId) {
      await syncInsumoPriceHistory(targetInsumoId, updatedPres);
    }
    showMessage('Presentación actualizada.');
  }, [showMessage, syncInsumoPriceHistory]);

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

  const DEFAULT_GRUPOS = useMemo(() => ['Proteinas', 'Mariscos', 'Abarrotes', 'Lacteos', 'Vegetales', 'Bebidas', 'Empaque y Desechable'], []);

  const grupos = useMemo(() => {
    const set = new Set(DEFAULT_GRUPOS);
    customGrupos.forEach(g => { if (g.nombre) set.add(g.nombre.trim()); });
    insumos.forEach(i => { if (i.grupo) set.add(i.grupo.trim()); if (i.categoria) set.add(i.categoria.trim()); });
    presentaciones.forEach(p => { if (p.grupo) set.add(p.grupo.trim()); });
    proveedores.forEach(pr => { if (pr.grupo) set.add(pr.grupo.trim()); });
    
    const list = Array.from(set).filter(Boolean);
    const activeList = list.filter(gName => !deletedGrupos.includes(gName.toLowerCase().trim()));
    return activeList.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [DEFAULT_GRUPOS, customGrupos, deletedGrupos, insumos, presentaciones, proveedores]);

  const getConceptoForGrupo = useCallback((grupoNombre) => {
    if (!grupoNombre) return 'Alimentos';
    const cleanG = grupoNombre.trim().toLowerCase();
    const found = customGrupos.find(g => (g.nombre || '').trim().toLowerCase() === cleanG);
    if (found && found.concepto) return (found.concepto || '').replace(' de Cocina', '');

    if (cleanG.includes('bebida') || cleanG.includes('bar') || cleanG.includes('licor') || cleanG.includes('vino')) return 'Bebidas';
    if (cleanG.includes('limpieza') || cleanG.includes('sanit')) return 'Limpieza y Sanitización';
    if (cleanG.includes('empaque') || cleanG.includes('desechable') || cleanG.includes('caja') || cleanG.includes('bolsa')) return 'Empaque y Desechables';
    if (cleanG.includes('equipo') || cleanG.includes('utensilio') || cleanG.includes('herramienta')) return 'Equipo y Utensilios';
    if (cleanG.includes('mantenimiento') || cleanG.includes('reparación')) return 'Mantenimiento y Operación';
    if (cleanG.includes('admin') || cleanG.includes('oficina') || cleanG.includes('contab') || cleanG.includes('papelería')) return 'Administración';
    return 'Alimentos';
  }, [customGrupos]);

  const addGrupo = useCallback(async (dataOrNombre, conceptoInput) => {
    const name = typeof dataOrNombre === 'object' ? dataOrNombre.nombre : dataOrNombre;
    const cleanName = (name || '').trim();
    if (!cleanName) return;
    const concept = (typeof dataOrNombre === 'object' ? dataOrNombre.concepto : conceptoInput) || getConceptoForGrupo(cleanName);
    
    const delId = 'del_grp_' + cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    await deleteDoc(doc(db, 'grupos_eliminados', delId)).catch(() => {});

    const existing = customGrupos.find(g => (g.nombre || '').toLowerCase().trim() === cleanName.toLowerCase());
    if (existing) {
      if (concept && existing.concepto !== concept) {
        await setDoc(doc(db, 'grupos', existing.id), { ...existing, concepto: concept }).catch(err => console.error(err));
      }
      return { ...existing, concepto: concept };
    }
    
    const id = 'grupo_' + Date.now();
    const newItem = { id, nombre: cleanName, concepto: concept, descripcion: `Grupo de insumos ${cleanName}` };
    await setDoc(doc(db, 'grupos', id), newItem).catch(err => console.error(err));
    showMessage(`Grupo "${cleanName}" registrado (${concept}).`);
    return newItem;
  }, [customGrupos, getConceptoForGrupo, showMessage]);

  const deleteGrupo = useCallback(async (idOrNombre) => {
    const name = typeof idOrNombre === 'object' ? idOrNombre.nombre : idOrNombre;
    const cleanName = (name || '').trim();
    if (!cleanName) return;

    const item = customGrupos.find(g => g.id === cleanName || (g.nombre || '').toLowerCase().trim() === cleanName.toLowerCase());
    if (item) {
      await deleteDoc(doc(db, 'grupos', item.id)).catch(err => console.error(err));
    }

    const delId = 'del_grp_' + cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    await setDoc(doc(db, 'grupos_eliminados', delId), { id: delId, nombre: cleanName }).catch(err => console.error(err));

    showMessage(`Grupo "${cleanName}" eliminado.`);
  }, [customGrupos, showMessage]);

  const updateGrupo = useCallback(async (oldNombre, newNombre, newConcepto) => {
    const oldClean = (oldNombre || '').trim();
    const newClean = (newNombre || '').trim();
    if (!oldClean || !newClean) return;

    const existingDoc = customGrupos.find(g => (g.nombre || '').toLowerCase().trim() === oldClean.toLowerCase());
    const finalConcepto = newConcepto || (existingDoc ? existingDoc.concepto : getConceptoForGrupo(newClean));

    if (existingDoc) {
      await setDoc(doc(db, 'grupos', existingDoc.id), { ...existingDoc, nombre: newClean, concepto: finalConcepto }).catch(err => console.error(err));
    } else {
      const id = 'grupo_' + Date.now();
      await setDoc(doc(db, 'grupos', id), { id, nombre: newClean, concepto: finalConcepto }).catch(err => console.error(err));
    }

    if (oldClean.toLowerCase() !== newClean.toLowerCase()) {
      // Suppress old name so default system list doesn't re-introduce it
      const oldDelId = 'del_grp_' + oldClean.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await setDoc(doc(db, 'grupos_eliminados', oldDelId), { id: oldDelId, nombre: oldClean }).catch(err => console.error(err));

      // Enable new name if it was deleted previously
      const newDelId = 'del_grp_' + newClean.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await deleteDoc(doc(db, 'grupos_eliminados', newDelId)).catch(() => {});

      insumos.forEach(ins => {
        if ((ins.grupo || ins.categoria || '').toLowerCase().trim() === oldClean.toLowerCase()) {
          setDoc(doc(db, 'insumos', ins.id), { ...ins, grupo: newClean, categoria: newClean }).catch(err => console.error(err));
        }
      });

      presentaciones.forEach(pres => {
        if ((pres.grupo || '').toLowerCase().trim() === oldClean.toLowerCase()) {
          setDoc(doc(db, 'presentaciones', pres.id), { ...pres, grupo: newClean }).catch(err => console.error(err));
        }
      });

      proveedores.forEach(prov => {
        if ((prov.grupo || '').toLowerCase().trim() === oldClean.toLowerCase()) {
          setDoc(doc(db, 'proveedores', prov.id), { ...prov, grupo: newClean }).catch(err => console.error(err));
        }
      });
    }

    showMessage(`Grupo "${newClean}" actualizado (${finalConcepto}).`);
  }, [customGrupos, getConceptoForGrupo, insumos, presentaciones, proveedores, showMessage]);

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
    setDoc(doc(db, 'empleados', id), { ...data, id }, { merge: true }).catch(err => console.error(err));
    setEmpleados(prev => prev.map(e => e.id === id ? { ...e, ...data } : e));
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
      insumos: 'insumos',
      presentacion: 'presentaciones',
      presentaciones: 'presentaciones',
      subreceta: 'subRecetas',
      subRecetas: 'subRecetas',
      producto: 'productos',
      productos: 'productos',
      proveedor: 'proveedores',
      proveedores: 'proveedores',
      cliente: 'clientes',
      clientes: 'clientes',
      area: 'areas',
      areas: 'areas',
      evento: 'eventos',
      eventos: 'eventos',
      compra: 'compras',
      compras: 'compras',
      gasto: 'gastos',
      gastos: 'gastos',
      venta: 'ventasLog',
      ventasLog: 'ventasLog',
      servicio: 'servicios',
      servicios: 'servicios',
      inventario: 'inventarios',
      inventarios: 'inventarios',
      formatoInventario: 'formatosInventario',
      formatosInventario: 'formatosInventario',
      merma: 'mermas',
      mermas: 'mermas',
      descuento: 'descuentos',
      descuentos: 'descuentos',
      descuentoAplicado: 'descuentosAplicados',
      descuentosAplicados: 'descuentosAplicados',
      comanda: 'comandas',
      comandas: 'comandas',
      empleado: 'empleados',
      empleados: 'empleados',
      turno: 'turnos',
      turnos: 'turnos',
      nomina: 'nominas',
      nominas: 'nominas',
      ordenCompra: 'ordenesCompra',
      ordenesCompra: 'ordenesCompra',
      lote: 'lotes',
      lotes: 'lotes',
      recepcion: 'recepciones',
      recepciones: 'recepciones',
      requisicion: 'requisiciones',
      requisiciones: 'requisiciones',
      produccion: 'producciones',
      producciones: 'producciones'
    };

    const onDemandSetters = {
      compra: setCompras, compras: setCompras,
      gasto: setGastos, gastos: setGastos,
      venta: setVentasLog, ventasLog: setVentasLog,
      inventario: setInventarios, inventarios: setInventarios,
      formatoInventario: setFormatosInventario, formatosInventario: setFormatosInventario,
      merma: setMermas, mermas: setMermas,
      descuentoAplicado: setDescuentosAplicados, descuentosAplicados: setDescuentosAplicados,
      comanda: setComandas, comandas: setComandas,
      turno: setTurnos, turnos: setTurnos,
      nomina: setNominas, nominas: setNominas,
      ordenCompra: setOrdenesCompra, ordenesCompra: setOrdenesCompra,
      lote: setLotes, lotes: setLotes,
      recepcion: setRecepciones, recepciones: setRecepciones,
      requisicion: setRequisiciones, requisiciones: setRequisiciones,
      produccion: setProducciones, producciones: setProducciones,
      empleado: setEmpleados, empleados: setEmpleados,
    };

    const collName = collectionMap[type];
    if (!collName) return;

    // Inmediata actualización optimista del estado local (0 ms)
    if (onDemandSetters[type]) {
      onDemandSetters[type](prev => prev.filter(item => item.id !== id));
    }
    invalidateCache();

    const softDeletedData = {
      eliminado: true,
      eliminada: true,
      estado: 'eliminado',
      fechaEliminacion: new Date().toISOString()
    };

    if (type === 'empleado' || type === 'empleados') {
      setEmpleados(prev => prev.filter(e => e.id !== id));
      await setDoc(doc(db, 'empleados', id), {
        ...softDeletedData,
        estatus: 'baja'
      }, { merge: true }).catch(err => console.error(err));
    } else if (type === 'presentacion') {
      const pres = presentacionesRef.current.find(p => p.id === id);
      if (pres) {
        const updatedPres = presentacionesRef.current.filter(p => p.id !== id);
        const updatedInsumos = recalcularCostosInsumo(pres.insumoId, insumosRef.current, updatedPres);
        const updatedInsumoItem = updatedInsumos.find(i => i.id === pres.insumoId);

        await setDoc(doc(db, 'presentaciones', id), softDeletedData, { merge: true }).catch(err => console.error(err));
        if (updatedInsumoItem) {
          setDoc(doc(db, 'insumos', pres.insumoId), updatedInsumoItem).catch(err => console.error(err));
        }
      }
    } else {
      await setDoc(doc(db, collName, id), softDeletedData, { merge: true }).catch(err => console.error(err));
    }

    // Cross-deletion for payroll records (If deleting a compra/gasto related to nómina, soft-delete matching nominas, and vice versa)
    if (type === 'compra' || type === 'compras' || type === 'gasto' || type === 'gastos') {
      const targetItem = (type.includes('compra') ? compras : gastos).find(i => i.id === id)
      const conceptStr = (targetItem?.concepto || targetItem?.subcategoria || targetItem?.notas || '').toLowerCase()
      if (conceptStr.includes('nómina') || conceptStr.includes('nomina')) {
        // Soft delete all active nominas matching date or period
        try {
          const nomSnap = await getDocs(collection(db, 'nominas'))
          for (const d of nomSnap.docs) {
            const nData = d.data()
            if (!nData.eliminado && !nData.eliminada && nData.estado !== 'eliminado') {
              if (!targetItem?.fecha || nData.fecha === targetItem.fecha || (targetItem.concepto && targetItem.concepto.includes(nData.periodo))) {
                await setDoc(doc(db, 'nominas', d.id), softDeletedData, { merge: true }).catch(err => console.error(err))
              }
            }
          }
          setNominas(prev => prev.filter(n => !n.eliminado && !n.eliminada && n.estado !== 'eliminado'))
        } catch (err) {
          console.error('Error cross-deleting nominas:', err)
        }
      }
    } else if (type === 'nomina' || type === 'nominas') {
      try {
        const nomItem = nominas.find(n => n.id === id)
        // Soft delete all active nominas in case there are batch entries
        setNominas(prev => prev.filter(n => n.id !== id && !n.eliminado && !n.eliminada && n.estado !== 'eliminado'))
        
        // Also soft-delete any compra or gasto with "Nómina" concept
        const gastosSnap = await getDocs(collection(db, 'gastos'))
        for (const d of gastosSnap.docs) {
          const gData = d.data()
          const cStr = (gData.concepto || gData.subcategoria || '').toLowerCase()
          if ((cStr.includes('nómina') || cStr.includes('nomina')) && !gData.eliminado) {
            await setDoc(doc(db, 'gastos', d.id), softDeletedData, { merge: true }).catch(err => console.error(err))
          }
        }
        setGastos(prev => prev.filter(g => {
          const cStr = (g.concepto || g.subcategoria || '').toLowerCase()
          return !(cStr.includes('nómina') || cStr.includes('nomina'))
        }))
      } catch (err) {
        console.error('Error cross-deleting compras/gastos for nominas:', err)
      }
    }

    // Invalidate cache & update local state for on-demand collections
    invalidateCache();
    if (onDemandSetters[type]) {
      onDemandSetters[type](prev => prev.filter(item => item.id !== id));
    }

    if (type === 'compra' || type === 'compras') {
      try {
        await syncInsumoPriceHistory();
      } catch (err) {
        console.error('Error resyncing price history after purchase deletion:', err);
      }
    }

    if (!silent) showMessage('Elemento eliminado (conservado en respaldo).');
  }, [showMessage, invalidateCache, syncInsumoPriceHistory, compras, gastos, nominas]);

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
    const cleanNombre = (nombre || '').trim().toLowerCase()
    const emp = empleados.find(e => 
      !e.eliminado && !e.eliminada && e.estado !== 'eliminado' && e.estatus !== 'baja' &&
      ((e.nombre && e.nombre.trim().toLowerCase() === cleanNombre) || 
       (e.email && e.email.trim().toLowerCase() === cleanNombre)) && 
      (e.password === password || (!e.password && password === '1234'))
    )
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

  const registerUser = useCallback(async ({ nombre, email = '', password, rol = 'Administrador', area = 'Administracion', telefono = '' }) => {
    if (!nombre || !nombre.trim()) {
      return { success: false, message: 'El nombre es obligatorio.' }
    }
    if (!password || password.length < 4) {
      return { success: false, message: 'La contraseña debe tener al menos 4 caracteres.' }
    }

    const normNombre = nombre.trim()
    const normEmail = email ? email.trim().toLowerCase() : ''

    // Verificar si ya existe un usuario con ese nombre o correo
    const existing = empleados.find(e => 
      !e.eliminado && !e.eliminada && (
        (e.nombre && e.nombre.trim().toLowerCase() === normNombre.toLowerCase()) ||
        (normEmail && e.email && e.email.trim().toLowerCase() === normEmail)
      )
    )
    if (existing) {
      return { success: false, message: 'Ya existe una cuenta con este nombre o correo.' }
    }

    const id = 'emp_' + Date.now()
    const isFirst = empleados.filter(e => !e.eliminado && e.estatus !== 'baja').length === 0
    if (!isFirst) {
      return { success: false, message: 'El registro público está deshabilitado. Solo el administrador puede crear usuarios.' }
    }
    const resolvedRol = isFirst ? 'Director General' : (rol || 'Administrador')
    const resolvedArea = isFirst ? 'Administracion' : (area || 'Administracion')
    const resolvedRango = isFirst || resolvedRol.toLowerCase().includes('admin') ? 'administrador' :
                          resolvedRol.toLowerCase().includes('gerent') ? 'gerente' :
                          resolvedRol.toLowerCase().includes('caj') ? 'cajero' :
                          resolvedRol.toLowerCase().includes('almac') ? 'almacen' : 'mesero'

    const newEmp = {
      id,
      nombre: normNombre,
      email: normEmail,
      telefono: telefono ? telefono.trim() : '',
      rol: resolvedRol,
      area: resolvedArea,
      estatus: 'activo',
      rango: resolvedRango,
      verCostos: resolvedRango === 'administrador' || resolvedRango === 'gerente',
      password,
      fechaIngreso: new Date().toISOString().split('T')[0],
      salarioDiario: 0,
      horarioSemanal: {
        lunes: '—', martes: '—', miercoles: '—', jueves: '—', viernes: '—', sabado: '—', domingo: '—'
      }
    }

    try {
      await setDoc(doc(db, 'empleados', id), newEmp)
      localStorage.setItem('costmaster_usuario', JSON.stringify(newEmp))
      setUsuarioLogueado(newEmp)
      showMessage(`¡Cuenta creada con éxito! Bienvenido, ${newEmp.nombre}.`, 'success')
      return { success: true, user: newEmp }
    } catch (err) {
      console.error('Error registrando usuario:', err)
      return { success: false, message: 'Error al registrar la cuenta en el servidor.' }
    }
  }, [empleados, showMessage])

  const registrarPrimerAdmin = useCallback(async (nombre, password) => {
    const res = await registerUser({ nombre, password, rol: 'Director General', area: 'Administracion' })
    if (!res.success) throw new Error(res.message)
    return res.user
  }, [registerUser])

  const value = {
    // State
    insumos, presentaciones, subRecetas: activeSubRecetas, productos: activeProductos, proveedores, clientes, areas, grupos, customGrupos, eventos,
    perfilNegocio, compras, gastos, ventasLog, servicios, inventarios, formatosInventario, mermas, configMermas, descuentos, descuentosAplicados, configFinanzas, comandas, configPiso, empleados, turnos, nominas,
    ordenesCompra, lotes, recepciones, requisiciones, producciones, toasts, repartosPropinas, cortesCaja,
    // States
    usuarioLogueado, canViewCosts, sidebarCollapsed, toggleSidebar,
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
    addServicio, updateServicio, addArea, updateArea, addGrupo, updateGrupo, deleteGrupo, getConceptoForGrupo, addEvento, updateEvento,
    addInventario, updateInventario, addFormatoInventario, updateFormatoInventario,
    addMerma, updateMerma,
    addDescuento, updateDescuento, addDescuentoAplicado, updateDescuentoAplicado,
    addComanda, updateComanda,
    addEmpleado, updateEmpleado, addTurno, updateTurno, addNomina, updateNomina, addRepartoPropinas, updateRepartoPropinas, addCorteCaja,
    // Auth helpers
    login, logout, registrarPrimerAdmin, registerUser,
    // WMS / Almacén CRUD
    addOrdenCompra, updateOrdenCompra, addLote, updateLote, addRecepcion,
    addRequisicion, updateRequisicion, recibirOrdenCompra,
    deleteItem, showMessage,
    // On-demand fetch functions (call these when entering a section)
    fetchCompras, fetchGastos, fetchVentasLog, fetchInventarios, fetchFormatosInventario,
    fetchMermas, fetchDescuentosAplicados, fetchComandas, fetchTurnos, fetchNominas,
    fetchOrdenesCompra, fetchLotes, fetchRecepciones, fetchRequisiciones, fetchProducciones, fetchRepartosPropinas,
    // System
    exportarDatos, importarDatos, doRecalcInsumo: (insumoId) => recalcularCostosInsumo(insumoId, insumosRef.current, presentacionesRef.current),
    cleanDuplicateComprasAndHistory, syncInsumoPriceHistory, resetCatalogDataAndPurchases
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be inside AppProvider');
  return ctx;
}
