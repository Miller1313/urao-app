import { initializeApp } from "firebase/app";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, query, where, limit, onSnapshot,
  getDoc, getDocs, writeBatch } from "firebase/firestore";
import { firebaseConfig } from "../config.js";

const app = initializeApp(firebaseConfig);
const fs = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  experimentalAutoDetectLongPolling: true,
});
const fa = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });

const con = (d) => (d.exists() ? { id: d.id, ...d.data() } : null);
const q = (col, filtros = [], tope) => {
  const p = filtros.map(([a, b, c]) => where(a, b, c));
  if (tope) p.push(limit(tope));
  return query(collection(fs, col), ...p);
};

export const db = {
  nuevoId: () => doc(collection(fs, "orders")).id,
  leer: async (ruta) => con(await getDoc(doc(fs, ruta))),
  ver: (ruta, cb) => onSnapshot(doc(fs, ruta), (d) => cb(con(d)), (e) => { console.warn(ruta, e.code); cb(null); }),
  leerLista: async (col, filtros, tope) => (await getDocs(q(col, filtros, tope))).docs.map(con),
  lista: (col, filtros, cb, tope) => onSnapshot(q(col, filtros, tope), (s) => cb(s.docs.map(con)), (e) => { console.warn(col, e.code); cb([]); }),
  // ops: [["set"|"update"|"delete", ruta, datos]]. Las condiciones las hacen cumplir las reglas de Firestore.
  lote: async (ops) => {
    const b = writeBatch(fs);
    for (const [op, ruta, datos] of ops) {
      const r = doc(fs, ruta);
      if (op === "set") b.set(r, datos); else if (op === "update") b.update(r, datos); else b.delete(r);
    }
    await b.commit();
  },
};

const MENSAJES = {
  "auth/email-already-in-use": "Ese correo ya tiene una cuenta. Entra con tu clave.",
  "auth/invalid-credential": "El correo o la clave no coinciden.",
  "auth/invalid-email": "Revisa el correo: no está bien escrito.",
  "auth/weak-password": "La clave debe tener al menos 6 caracteres.",
  "auth/network-request-failed": "No hay conexión. Revisa tus datos o el WiFi.",
  "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.",
};
const t = (p) => p.catch((e) => { throw new Error(MENSAJES[e.code] || "No se pudo completar. Intenta de nuevo."); });

export const auth = {
  escuchar: (cb) => onAuthStateChanged(fa, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
  registrar: async (email, clave) => (await t(createUserWithEmailAndPassword(fa, email, clave))).user.uid,
  entrar: (email, clave) => t(signInWithEmailAndPassword(fa, email, clave)),
  recuperar: (email) => t(sendPasswordResetEmail(fa, email)),
  salir: () => signOut(fa),
};
