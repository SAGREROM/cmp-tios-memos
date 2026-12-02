import { initializeApp } from 'firebase/app';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDivltrPRnrO5v6ObSCYqTMzTlimf7Z1zE",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "cmp-tios-memos.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "cmp-tios-memos",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "cmp-tios-memos.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "525617398890",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:525617398890:web:766595bd246ecc070bf613"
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
