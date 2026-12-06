import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCggDBUEi0KwyX0JoCWfZNLtoIHDt4I18M",
  authDomain: "surface-erp.firebaseapp.com",
  projectId: "surface-erp",
  storageBucket: "surface-erp.firebasestorage.app",
  messagingSenderId: "1023211340910",
  appId: "1:1023211340910:web:504b17efae167c7911927f",
  measurementId: "G-N18W1VWQ8J"
};

export const IS_FIREBASE_CONFIGURED =
  Boolean(firebaseConfig.projectId) &&
  !firebaseConfig.projectId.startsWith('YOUR_');

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
