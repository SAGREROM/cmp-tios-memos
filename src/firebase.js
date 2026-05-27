import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBBUQ9XKciA5yEkHBJ3qHEXCs6ojS53DKM",
  authDomain: "soft2-4498b.firebaseapp.com",
  projectId: "soft2-4498b",
  storageBucket: "soft2-4498b.firebasestorage.app",
  messagingSenderId: "188112444686",
  appId: "1:188112444686:web:ca7a7374cdb4c2e4c28b5f",
  measurementId: "G-MFKH8Z3J03"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
