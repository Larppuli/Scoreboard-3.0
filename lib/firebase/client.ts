// lib/firebase/client.ts
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAQlGyG1NXjDcCYzoxiEmehbX33PmxjuCw",
  authDomain: "scoreboard3-6c18d.firebaseapp.com",
  projectId: "scoreboard3-6c18d",
  storageBucket: "scoreboard3-6c18d.firebasestorage.app",
  messagingSenderId: "502671591545",
  appId: "1:502671591545:web:570e5e16f5d2c551906ca8",
  measurementId: "G-F80WZZL60N"
};

// Initialize Firebase (preventing duplicate initialization on hot-reloads)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);

// Optional: Initialize Firestore with offline persistence support as discussed earlier
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

