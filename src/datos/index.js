import { firebaseConfig } from "../config.js";
export let db, auth, esDemo = true;

export function hayFirebase() { return !!firebaseConfig.apiKey; }

export async function iniciarDatos() {
  const forzar = new URLSearchParams(location.search).has("demo");
  esDemo = forzar || !hayFirebase();
  const m = esDemo ? await import("./demo.js") : await import("./firebase.js");
  db = m.db; auth = m.auth;
}
