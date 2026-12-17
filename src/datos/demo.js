// Modo demostración: todo vive en este dispositivo. Los comercios y personas son FICTICIOS.
import { AJUSTES } from "../config.js";
const CLAVE = "urao-demo-2";
let mem = null;
const oyentes = new Set();

function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(mem)); } catch { /* sin almacenamiento: queda en memoria */ } }
function cargar() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(CLAVE)); } catch { mem = null; }
  if (!mem) { mem = semilla(); guardar(); }
  return mem;
}
addEventListener("storage", (e) => { if (e.key === CLAVE) { mem = null; cargar(); avisar(); } });
const avisar = () => [...oyentes].forEach((f) => f());
const copia = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)));
const partir = (ruta) => { const i = ruta.lastIndexOf("/"); return [ruta.slice(0, i), ruta.slice(i + 1)]; };
const leer = (ruta) => { const [c, id] = partir(ruta); const d = cargar()[c]?.[id]; return d ? { id, ...copia(d) } : null; };
const cumple = (d, [k, op, v]) => op === "==" ? d[k] === v : op === ">=" ? d[k] >= v : op === "in" ? v.includes(d[k]) : false;
const lista = (c, f = [], tope = 1e9) => Object.entries(cargar()[c] || {}).filter(([, d]) => f.every((x) => cumple(d, x))).slice(0, tope).map(([id, d]) => ({ id, ...copia(d) }));
const observar = (leerAhora, cb) => {
  let previo; const f = () => { const v = leerAhora(), s = JSON.stringify(v); if (s !== previo) { previo = s; cb(v); } };
  oyentes.add(f); queueMicrotask(f); return () => oyentes.delete(f);
};
export const db = {
  nuevoId: () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36),
  leer: async (r) => leer(r),
  ver: (r, cb) => observar(() => leer(r), cb),
  leerLista: async (c, f, t) => lista(c, f, t),
  lista: (c, f, cb, t) => observar(() => lista(c, f, t), cb),
  lote: async (ops) => {
    cargar();
    for (const [, ruta, , cond] of ops) if (cond && !cond(leer(ruta))) throw new Error("permission-denied");
    for (const [op, ruta, datos] of ops) {
      const [c, id] = partir(ruta); mem[c] ||= {};
      if (op === "delete") delete mem[c][id];
      else if (op === "set") mem[c][id] = copia(datos);
      else {
        const d = mem[c][id]; if (!d) throw new Error("No existe");
        for (const [k, v] of Object.entries(copia(datos))) {
          const p = k.split("."); let o = d; while (p.length > 1) { const x = p.shift(); o = o[x] ||= {}; } o[p[0]] = v;
        }
      }
    }
    guardar(); avisar();
  },
};

let cbAuth = new Set();
const actual = () => { try { return sessionStorage.getItem("urao-demo-uid") || "demo-cliente"; } catch { return cbAuth.uid || "demo-cliente"; } };
export const auth = {
  escuchar: (cb) => { cbAuth.add(cb); const u = actual(); queueMicrotask(() => cb(u === "nadie" ? null : { uid: u, email: u + "@demo" })); return () => cbAuth.delete(cb); },
  comoDemo: (uid) => { cbAuth.uid = uid; try { sessionStorage.setItem("urao-demo-uid", uid); } catch { /* */ } cbAuth.forEach((f) => f(uid === "nadie" ? null : { uid, email: uid + "@demo" })); },
  registrar: async () => { const uid = "demo-" + Date.now().toString(36); setTimeout(() => auth.comoDemo(uid)); return uid; },
  entrar: async () => auth.comoDemo("demo-cliente"),
  recuperar: async () => {},
  salir: async () => auth.comoDemo("nadie"),
  reiniciar: () => { mem = semilla(); guardar(); avisar(); },
};

function semilla() {
  const t = Date.now(), dia = 864e5;
  const S = (id, nombre, categoria, descripcion, lat, lng, referencia, extra = {}) => [id, {
    owner: "demo-tienda-" + id, nombre, categoria, descripcion, lat, lng, referencia, telefono: "04140000000", logo: "", abierto: true,
    abre: "00:00", cierra: "23:59", dias: [0, 1, 2, 3, 4, 5, 6], retiro: true, delivery: true, deliveryPropio: false, envioPropio: 0, prep: 20, minimo: 0,
    metodos: ["pago_movil", "efectivo"], estado: "activo", plan: "fundador", pct: 7, gratisHasta: 0, creado: t - 20 * dia, ...extra }];
  const stores = Object.fromEntries([
    S("brasa", "La Brasa del Cují", "rapida", "Hamburguesas, perros y pepitos a la brasa", 8.5049, -71.3893, "Frente a la plaza, portón verde", { owner: "demo-comercio" }),
    S("trigo", "Panadería Trigo Andino", "panaderia", "Pan recién hecho, acemas y café", 8.5036, -71.3912, "Al lado de la parada"),
    S("esquina", "Bodega Doña Carmen", "bodega", "Víveres, charcutería y bebidas frías", 8.5061, -71.3862, "Esquina de la calle larga", { prep: 10 }),
    S("laguna", "Heladería La Laguna", "dulce", "Helados artesanales y merengadas", 8.5027, -71.3938, "Cerca de la laguna", { deliveryPropio: true, envioPropio: 100 }),
    S("fogon", "El Fogón de San Juan", "restaurante", "Almuerzos caseros, pisca y trucha", 8.5058, -71.3462, "Media cuadra más abajo de la iglesia"),
    S("salud", "Farmacia Bienestar", "farmacia", "Medicinas sin récipe y cuidado personal", 8.5043, -71.3886, "Avenida principal", { prep: 10 }),
    S("conuco", "El Conuco", "carniceria", "Verduras del día, pollo y carne", 8.5049, -71.3441, "Entrada de San Juan", { prep: 15 }),
  ]);
  const P = { brasa: [["Hamburguesa clásica", 450, "Carne a la brasa, queso, tomate y papitas", "Hamburguesas"], ["Hamburguesa doble", 650, "Doble carne, doble queso y tocineta", "Hamburguesas"], ["Perro caliente", 200, "Con todo", "Perros"], ["Pepito mixto", 700, "Carne y pollo, para compartir", "Pepitos"], ["Refresco 1,5 L", 220, "", "Bebidas"]],
    trigo: [["Pan campesino", 130, "", "Pan"], ["Acema andina", 250, "", "Pan"], ["Cachito de jamón", 150, "", "Desayuno"], ["Café con leche", 100, "", "Bebidas"]],
    esquina: [["Harina de maíz 1 kg", 130, "", "Víveres"], ["Arroz 1 kg", 120, "", "Víveres"], ["Queso blanco ½ kg", 320, "", "Charcutería"], ["Cartón de huevos", 580, "", "Víveres"], ["Café molido 250 g", 310, "", "Víveres"]],
    laguna: [["Barquilla doble", 200, "", "Helados"], ["Merengada", 300, "Mantecado, chocolate o fresa", "Bebidas"], ["Litro de helado", 650, "", "Helados"]],
    fogon: [["Almuerzo del día", 400, "Sopa, seco y jugo", "Almuerzos"], ["Pisca andina", 350, "Con arepa de trigo", "Desayuno"], ["Trucha al ajillo", 800, "Con ensalada y papas", "Platos"]],
    salud: [["Suero oral", 180, "", "Cuidado"], ["Alcohol 500 ml", 220, "", "Cuidado"], ["Jabón de baño", 110, "", "Higiene"]],
    conuco: [["Tomate 1 kg", 180, "", "Verduras"], ["Papa 1 kg", 120, "", "Verduras"], ["Pollo entero", 560, "Precio por pieza de 2 kg", "Carnes"], ["Cebolla 1 kg", 190, "", "Verduras"]] };
  const out = { config: { app: copia(AJUSTES) }, stores, storePay: {}, admins: { "demo-admin": { ok: true } }, online: { "demo-chofer": { tipo: "moto", ts: t + dia * 365 }, x1: { tipo: "moto", ts: t + dia * 365 }, x2: { tipo: "carro", ts: t + dia * 365 } },
    users: { "demo-cliente": { nombre: "Ana Prueba", telefono: "04140000001", email: "ana@demo", creado: t, direcciones: [{ nombre: "Casa", lat: 8.5069, lng: -71.3917, ref: "Casa azul, rejas blancas" }] },
      "demo-comercio": { nombre: "Luis Prueba", telefono: "04140000002", email: "luis@demo", creado: t, direcciones: [] },
      "demo-chofer": { nombre: "José Prueba", telefono: "04140000003", email: "jose@demo", creado: t, direcciones: [] },
      "demo-admin": { nombre: "Administrador", telefono: "04140000004", email: "admin@demo", creado: t, direcciones: [] } },
    drivers: { "demo-chofer": { nombre: "José Prueba", telefono: "04140000003", tipo: "moto", placa: "AB1C23D", modelo: "Moto 150", color: "Roja", estado: "activo", delivery: true, carreras: true, pct: 10, gratisHasta: 0, creado: t - 15 * dia, foto: "" },
      "demo-chofer2": { nombre: "Pedro Prueba", telefono: "04140000005", tipo: "carro", placa: "AA000BB", modelo: "Sedán", color: "Gris", estado: "pendiente", delivery: false, carreras: true, pct: 10, gratisHasta: 0, creado: t, foto: "" } },
    driverDocs: {}, orders: {}, pins: {}, cargos: {}, pagos: {}, cuentas: {}, resenas: {} };
  for (const [s, ps] of Object.entries(P)) {
    out.storePay[s] = { banco: "Banco de prueba", telefono: "0414-0000000", cedula: "V-00000000", titular: stores[s].nombre };
    out[`stores/${s}/products`] = Object.fromEntries(ps.map(([nombre, precio, desc, seccion], i) => ["p" + i, { nombre, precio, desc, seccion, foto: "", disponible: true, orden: i }]));
  }
  return out;
}
