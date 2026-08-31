import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

// 1) Ve a https://console.firebase.google.com
// 2) Crea un proyecto (gratis)
// 3) Configuración del proyecto (icono de engranaje) -> tus apps -> Web (</>)
// 4) Copia aquí el objeto "firebaseConfig" que te da Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDvtD40orCLSPYDHtWIHRNv5dd9bO9-NjQ",
  authDomain: "gymtrack-721e8.firebaseapp.com",
  projectId: "gymtrack-721e8",
  storageBucket: "gymtrack-721e8.firebasestorage.app",
  messagingSenderId: "271188143891",
  appId: "1:271188143891:web:ffa48521b62a0dbaa534e6",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const googleProvider = new GoogleAuthProvider();
// El proveedor de Apple solo funcionará si activas "Apple" en
// Firebase > Authentication > Sign-in method, lo cual requiere
// una cuenta de pago en developer.apple.com.
export const appleProvider = new OAuthProvider("apple.com");

export { signInWithPopup, signOut, onAuthStateChanged, doc, getDoc, setDoc };
