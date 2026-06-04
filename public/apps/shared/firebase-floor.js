// ─────────────────────────────────────────────────────────────────────────
//  Firebase compartido para las APPS DE PISO (POS / KDS)
//  ---------------------------------------------------------------------------
//  Estas apps son estáticas (Tailwind CDN + JS vanilla) y NO pasan por Vite,
//  por eso el config va embebido aquí (son claves cliente públicas de Firebase,
//  las mismas que usa el SPA admin: proyecto soft2-4498b).
//
//  Uso desde un <script type="module"> en la app de piso:
//
//    import { db, listen, save, fetchAll } from '../shared/firebase-floor.js'
//    const stop = listen('comandas', items => render(items))   // tiempo real
//    await save('comandas', { id:'cmd_1', mesa:5, items:[...] })
//    const productos = await fetchAll('productos')
//
//  Comparte exactamente las mismas colecciones que el núcleo admin, de modo
//  que una comanda creada en el POS aparece en el SPA y en la pantalla KDS.
// ─────────────────────────────────────────────────────────────────────────

import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import {
  getFirestore, collection, doc, setDoc, deleteDoc,
  onSnapshot, getDocs, query, where,
} from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBBUQ9XKciA5yEkHBJ3qHEXCs6ojS53DKM',
  authDomain: 'soft2-4498b.firebaseapp.com',
  projectId: 'soft2-4498b',
  storageBucket: 'soft2-4498b.firebasestorage.app',
  messagingSenderId: '188112444686',
  appId: '1:188112444686:web:ca7a7374cdb4c2e4c28b5f',
  measurementId: 'G-MFKH8Z3J03',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Escucha en tiempo real una colección. Devuelve función para cancelar.
export function listen(collName, cb, filters = []) {
  let ref = collection(db, collName);
  if (filters.length) ref = query(ref, ...filters.map(f => where(f.field, f.op, f.value)));
  return onSnapshot(ref, snap => cb(snap.docs.map(d => d.data())));
}

// Lee una colección una sola vez.
export async function fetchAll(collName) {
  const snap = await getDocs(collection(db, collName));
  return snap.docs.map(d => d.data());
}

// Guarda/actualiza un documento (debe traer un campo `id`).
export async function save(collName, data) {
  const id = data.id || `${collName}_${Date.now()}`;
  const item = { ...data, id };
  await setDoc(doc(db, collName, id), item);
  return item;
}

// Elimina un documento por id.
export async function remove(collName, id) {
  await deleteDoc(doc(db, collName, id));
}

export { where };
