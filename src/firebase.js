import { initializeApp } from 'firebase/app';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBBUQ9XKciA5yEkHBJ3qHEXCs6ojS53DKM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "soft2-4498b.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "soft2-4498b",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "soft2-4498b.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "188112444686",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:188112444686:web:ca7a7374cdb4c2e4c28b5f",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-MFKH8Z3J03"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Enable offline persistence so data stays locally in IndexedDB and syncs with cloud
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Firestore persistence notice: multiple tabs open');
  } else if (err.code === 'unimplemented') {
    console.warn('Firestore persistence is not supported in this browser');
  }
});
