// Todas las acciones que cambian datos. Las reglas de Firestore (firestore.rules) comprueban lo mismo en el servidor.
import { db } from "./datos/index.js";
import { comision, pctVigente, kmVia, tarifa, mesDe, diaDe } from "./negocio.js";

const pin4 = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000);
const base = (u, yo) => ({ cliente: u.uid, clienteNombre: yo.nombre, clienteTel: yo.telefono, chofer: null, choferInfo: null, pctChofer: 0, pos: null,
  activo: true, creado: Date.now(), mes: mesDe(), dia: diaDe(), motivo: "", pinDado: "" });

export async function crearPedido({ u, yo, store, items, modo, destino, pago, pagoRef, nota, aj }) {
  const id = db.nuevoId(), origen = { lat: store.lat, lng: store.lng, ref: store.referencia };
  const propia = modo === "delivery" && !!store.deliveryPropio;
  const km = modo === "delivery" ? kmVia(store, destino, aj) : 0;
  const envio = modo === "retiro" ? 0 : propia ? store.envioPropio || 0 : tarifa("delivery", km, aj);
  const subtotal = items.reduce((s, i) => s + i.precio * i.cant, 0);
  await db.lote([
    ["set", `orders/${id}`, { ...base(u, yo), tipo: "pedido", store: store.id, storeOwner: store.owner, storeNombre: store.nombre, storeTel: store.telefono,
      items, subtotal, envio, precio: 0, modo, entregaPropia: propia, origen, destino: modo === "delivery" ? destino : null, km, pago, pagoRef: pagoRef || "",
      pagoOk: false, nota: nota || "", pctTienda: pctVigente(store), estado: "nuevo", buscaChofer: false, servicio: "delivery", tasa: aj.tasa, tiempos: { nuevo: Date.now() } }],
    ["set", `pins/${id}`, { pin: pin4(), cliente: u.uid }],
  ]);
  return id;
}

export async function crearCarrera({ u, yo, servicio, origen, destino, pago, nota, aj }) {
  const id = db.nuevoId(), km = kmVia(origen, destino, aj);
  await db.lote([
    ["set", `orders/${id}`, { ...base(u, yo), tipo: "carrera", store: null, storeOwner: null, storeNombre: "", items: [], subtotal: 0, envio: 0, modo: "carrera",
      entregaPropia: false, precio: tarifa(servicio, km, aj), servicio, origen, destino, km, pago, pagoRef: "", pagoOk: false, nota: nota || "", pctTienda: 0, estado: "buscando", buscaChofer: true,
      tasa: aj.tasa, tiempos: { buscando: Date.now() } }],
    ["set", `pins/${id}`, { pin: pin4(), cliente: u.uid }],
  ]);
  return id;
}

const paso = (estado, extra = {}) => ({ estado, activo: !["completado", "cancelado", "rechazado"].includes(estado), [`tiempos.${estado}`]: Date.now(), ...extra });
export const montoChofer = (o) => (o.tipo === "carrera" ? o.precio : o.envio);

export const aceptarTrabajo = (o, d, uid) => db.lote([["update", `orders/${o.id}`, {
  chofer: uid, buscaChofer: false, pctChofer: pctVigente(d),
  choferInfo: { nombre: d.nombre, tel: d.telefono, placa: d.placa, modelo: d.modelo, color: d.color, tipo: d.tipo, foto: d.foto || "" },
  ...(o.tipo === "carrera" ? paso("asignado") : { "tiempos.asignado": Date.now() }),
}, (x) => x && x.buscaChofer && !x.chofer]]).catch((e) => { throw new Error(/permission/.test(e.code || e.message) ? "Otro chofer tomó este servicio primero." : "No se pudo aceptar. Revisa tu conexión."); });

export const soltarTrabajo = (o) => db.lote([["update", `orders/${o.id}`, { chofer: null, choferInfo: null, pctChofer: 0, pos: null, buscaChofer: true, ...(o.tipo === "carrera" ? paso("buscando") : {}) }]]);
export const mover = (o, estado, extra) => db.lote([["update", `orders/${o.id}`, paso(estado, extra)]]);
export const buscarChofer = (o) => db.lote([["update", `orders/${o.id}`, { buscaChofer: true, entregaPropia: false }]]);
export const llevarYo = (o) => db.lote([["update", `orders/${o.id}`, { buscaChofer: false, entregaPropia: true }]]);
export const cancelar = (o, motivo, estado = "cancelado") => mover(o, estado, { motivo, buscaChofer: false });
export const guardarPos = (o, p) => db.lote([["update", `orders/${o.id}`, { pos: { lat: p.lat, lng: p.lng, ts: Date.now() } }]]);

async function conPin(o, pin, ops) {
  if (!/^\d{4}$/.test(pin)) throw new Error("El código tiene 4 números.");
  try { await db.lote([...ops, ["update", `pins/${o.id}`, { usado: true }, (x) => x.pin === pin]]); }
  catch (e) { throw new Error(/permission/.test(e.code || e.message) ? "El código no coincide. Pídeselo de nuevo al cliente." : "No se pudo guardar. Revisa tu conexión."); }
}
export const iniciarViaje = (o, pin) => conPin(o, pin, [["update", `orders/${o.id}`, paso("en_curso", { pinDado: pin })]]);

function cargosDe(o) {
  const c = [], comun = { orden: o.id, pagado: false, creado: Date.now(), mes: mesDe() };
  if (o.tipo === "pedido") c.push(["set", `cargos/${o.id}_t`, { ...comun, dueno: o.storeOwner, cuenta: o.store, clase: "tienda", monto: comision(o.subtotal, o.pctTienda), concepto: "Pedido" }]);
  if (o.chofer) c.push(["set", `cargos/${o.id}_c`, { ...comun, dueno: o.chofer, cuenta: o.chofer, clase: "chofer", monto: comision(montoChofer(o), o.pctChofer), concepto: o.tipo === "carrera" ? "Carrera" : "Delivery" }]);
  return c;
}
export const completar = (o, pin) => o.tipo === "carrera"
  ? db.lote([["update", `orders/${o.id}`, paso("completado")], ...cargosDe(o)])
  : conPin(o, pin, [["update", `orders/${o.id}`, paso("completado", { pinDado: pin })], ...cargosDe(o)]);

export const calificar = (o, uid, estrellas, comentario, nombre) => db.lote([
  ["set", `resenas/${o.id}`, { cliente: uid, nombre: nombre.split(" ")[0], store: o.store, chofer: o.chofer, estrellas, comentario: comentario.slice(0, 300), creado: Date.now() }],
  ["update", `orders/${o.id}`, { calif: estrellas }],
]);

// --- Cuentas: saldo = lo abonado - comisiones pendientes ---
export function verSaldo(dueno, cuenta, cb) {
  let c = null, cargos = null;
  const f = () => c !== null && cargos && cb({ saldo: (c.saldo || 0) - cargos.reduce((s, x) => s + x.monto, 0), cargos });
  const a = db.ver(`cuentas/${cuenta}`, (d) => { c = d || {}; f(); });
  const b = db.lista("cargos", [["dueno", "==", dueno], ["cuenta", "==", cuenta], ["pagado", "==", false]], (l) => { cargos = l; f(); });
  return () => { a(); b(); };
}
export const reportarPago = (p) => db.lote([["set", `pagos/${db.nuevoId()}`, { ...p, estado: "pendiente", creado: Date.now() }]]);

export async function aprobarPago(p) {
  const cuenta = (await db.leer(`cuentas/${p.cuenta}`)) || { saldo: 0 };
  const cargos = (await db.leerLista("cargos", [["cuenta", "==", p.cuenta], ["pagado", "==", false]])).sort((a, b) => a.creado - b.creado).slice(0, 450);
  const saldo = (cuenta.saldo || 0) + p.monto - cargos.reduce((s, c) => s + c.monto, 0);
  await db.lote([
    ["update", `pagos/${p.id}`, { estado: "aprobado", revisado: Date.now() }, (x) => x.estado === "pendiente"],
    ["set", `cuentas/${p.cuenta}`, { dueno: p.dueno, saldo, actualizado: Date.now() }],
    ...cargos.map((c) => ["update", `cargos/${c.id}`, { pagado: true }]),
  ]);
}
export const cobrarMensualidad = (s, monto) => db.lote([["set", `cargos/mens_${s.id}_${mesDe()}`, { orden: "", pagado: false, creado: Date.now(), mes: mesDe(), dueno: s.owner, cuenta: s.id, clase: "tienda", monto, concepto: "Mensualidad " + mesDe() }]]);
