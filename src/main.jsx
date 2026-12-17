import { render } from "preact";
import { useState, useEffect, useRef } from "preact/hooks";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "./estilo.css";
import { iniciarDatos, db, auth, esDemo } from "./datos/index.js";
import { AJUSTES } from "./config.js";
import { Icono, Toasts, Cargando, useVer } from "./ui.jsx";
import { botonAtras, avisar } from "./nativo.js";
import { ETIQUETA } from "./negocio.js";
import { Inicio, MapaTiendas, Tienda, Pagar, Carrera, Historial, VerOrden } from "./vistas/cliente.jsx";
import { Comercio } from "./vistas/comercio.jsx";
import { Chofer } from "./vistas/chofer.jsx";
import { Admin } from "./vistas/admin.jsx";
import { Cuenta, Entrar } from "./vistas/cuenta.jsx";

const MENU = {
  cliente: [["inicio", "Inicio", "casa"], ["mapa", "Mapa", "mapa"], ["historial", "Pedidos", "recibo"], ["cuenta", "Cuenta", "persona"]],
  comercio: [["pedidos", "Pedidos", "recibo"], ["productos", "Productos", "bolsa"], ["local", "Local", "tienda"], ["cuentas", "Dinero", "dinero"], ["cuenta", "Cuenta", "persona"]],
  chofer: [["servicios", "Servicios", "moto"], ["ganancias", "Ganancias", "dinero"], ["cuenta", "Cuenta", "persona"]],
  admin: [["resumen", "Resumen", "grafica"], ["comercios", "Comercios", "tienda"], ["choferes", "Choferes", "gente"], ["cobros", "Cobros", "dinero"], ["ajustes", "Ajustes", "ajustes"], ["cuenta", "Cuenta", "persona"]],
};
const guardado = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };

function App() {
  const [u, setU] = useState(undefined), [modo, setModo_] = useState(() => esDemo ? "cliente" : guardado("urao-modo", "cliente"));
  const [pila, setPila] = useState(() => { const t = new URLSearchParams(location.search).get("tienda"); return t ? [{ v: "inicio" }, { v: "tienda", id: t }] : [{ v: MENU[esDemo ? "cliente" : guardado("urao-modo", "cliente")]?.[0][0] || "inicio" }]; });
  const [carrito, setCarrito_] = useState(() => guardado("urao-carrito", { store: null, items: [] })), setCarrito = (x) => { setCarrito_(x); guardar("urao-carrito", x); };
  useEffect(() => auth.escuchar(setU), []);
  const aj0 = useVer((f) => db.ver("config/app", f), []), aj = aj0 ? { ...AJUSTES, ...aj0 } : AJUSTES;
  const yo = useVer((f) => (u ? db.ver(`users/${u.uid}`, f) : f(null)), [u?.uid]), admin = useVer((f) => (u ? db.ver(`admins/${u.uid}`, f) : f(null)), [u?.uid]);
  const tiendas = useVer((f) => db.lista("stores", [["estado", "==", "activo"]], f), []);
  const mias = useVer((f) => (u ? db.lista("stores", [["owner", "==", u.uid]], f) : f([])), [u?.uid]), chofer = useVer((f) => (u ? db.ver(`drivers/${u.uid}`, f) : f(null)), [u?.uid]);
  const activas = useVer((f) => (u ? db.lista("orders", [["cliente", "==", u.uid], ["activo", "==", true]], f) : f([])), [u?.uid]) || [];
  const previo = useRef({});
  useEffect(() => { if (modo !== "cliente") return; activas.forEach((o) => { if (previo.current[o.id] && previo.current[o.id] !== o.estado) avisar(o.tipo === "carrera" ? "Tu carrera" : o.storeNombre, ETIQUETA[o.estado]); previo.current[o.id] = o.estado; }); }, [activas]);
  const top = pila[pila.length - 1];
  const ir = (v, id, reemplazar) => { scrollTo(0, 0); setPila((p) => MENU[modo].some((m) => m[0] === v) ? [{ v, id }] : [...(reemplazar ? p.slice(0, 1) : p), { v, id }]); };
  const atras = () => { scrollTo(0, 0); setPila((p) => (p.length > 1 ? p.slice(0, -1) : [{ v: MENU[modo][0][0] }])); };
  const setModo = (m) => { setModo_(m); if (!esDemo) guardar("urao-modo", m); setPila([{ v: MENU[m][0][0] }]); scrollTo(0, 0); };
  const est = useRef(); est.current = { pila, modo, atras };
  useEffect(() => { botonAtras(() => { const { pila: p, modo: m, atras: a } = est.current; if (p.length > 1 || p[0].v !== MENU[m][0][0]) { a(); return true; } return false; }); }, []);
  if (u === undefined || aj0 === undefined || (u && yo === undefined)) return <Cargando />;
  const c = { u, yo, aj, admin: !!admin, tiendas, activas, carrito, setCarrito, tieneTienda: mias?.length > 0, esChofer: !!chofer };
  const v = top.v, conNav = MENU[modo].some((m) => m[0] === v);
  let cuerpo;
  if (v === "orden") cuerpo = <VerOrden key={top.id} id={top.id} rol={modo} c={c} atras={atras} />;
  else if (v === "entrar") cuerpo = <Entrar c={c} listo={atras} atras={atras} />;
  else if (v === "cuenta" || (modo !== "cliente" && (!u || !yo))) cuerpo = <Cuenta c={c} ir={ir} modo={modo} setModo={setModo} />;
  else if (modo === "comercio") cuerpo = <Comercio c={c} vista={v} ir={ir} />;
  else if (modo === "chofer") cuerpo = <Chofer c={c} vista={v} ir={ir} />;
  else if (modo === "admin") cuerpo = admin ? <Admin c={c} vista={v} /> : <Cargando />;
  else cuerpo = v === "mapa" ? <MapaTiendas c={c} ir={ir} /> : v === "historial" ? <Historial c={c} ir={ir} /> : v === "tienda" ? <Tienda key={top.id} id={top.id} c={c} ir={ir} atras={atras} /> : v === "pagar" ? <Pagar id={top.id} c={c} ir={ir} atras={atras} /> : v === "carrera" ? <Carrera c={c} ir={ir} atras={atras} /> : <Inicio c={c} ir={ir} />;
  return <div class={"marco " + (modo === "admin" || modo === "comercio" ? "ancho" : "")}>
    {esDemo && <div class="demo"><b>Demostración</b><label>Ver como <select value={modo} onChange={(e) => { const m = e.currentTarget.value; auth.comoDemo("demo-" + m); setModo(m); }}><option value="cliente">Cliente</option><option value="comercio">Comercio</option><option value="chofer">Chofer</option><option value="admin">Administrador</option></select></label><button type="button" style={{ textDecoration: "underline", minHeight: "30px" }} onClick={() => { auth.reiniciar(); setCarrito({ store: null, items: [] }); setModo(modo); }}>Reiniciar</button></div>}
    <div style={{ flex: 1, display: "flex", flexDirection: "column" }} key={modo + (u?.uid || "")}>{cuerpo}</div>
    {conNav && <nav class="nav" aria-label="Menú">{MENU[modo].map(([k, t, i]) => <button type="button" key={k} class={v === k ? "on" : ""} aria-current={v === k ? "page" : undefined} onClick={() => ir(k)}><Icono n={i} />{t}{k === "historial" && activas.length > 0 && <span class="cuenta">{activas.length}</span>}</button>)}</nav>}
    <Toasts /></div>;
}

iniciarDatos().then(() => render(<App />, document.getElementById("app"))).catch((e) => { console.error(e); document.getElementById("app").textContent = "No se pudo abrir la app. Revisa tu conexión e intenta de nuevo."; });
