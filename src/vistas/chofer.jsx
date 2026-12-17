import { useState, useEffect, useRef } from "preact/hooks";
import { db } from "../datos/index.js";
import { Icono, Boton, Campo, Vacio, Cargando, Chips, Cabeza, Interruptor, useVer, toast, fallo } from "../ui.jsx";
import { usd, bs, SERVICIO, kmRecto, kmT, mesDe, diaDe, comision, telValido, pctVigente } from "../negocio.js";
import { aceptarTrabajo, guardarPos, montoChofer, verSaldo } from "../servicios.js";
import { seguirGPS, avisar, pedirAvisos, pantallaEncendida } from "../nativo.js";
import { FilaOrden, Saldo, Orden } from "./comunes.jsx";
import { FotoCampo } from "./comercio.jsx";

export function Chofer({ c, vista, ir }) {
  const { u } = c, d = useVer((f) => db.ver(`drivers/${u.uid}`, f), [u.uid]);
  if (d === undefined) return <Cargando />;
  if (!d || d.estado === "rechazado") return <Registro c={c} previo={d} />;
  if (d.estado !== "activo") return <><Cabeza t="Tu registro" /><main><Vacio icono="reloj" t={d.estado === "pendiente" ? "Estamos revisando tus documentos" : "Tu cuenta está suspendida"}>{d.estado === "pendiente" ? "Te contactamos por WhatsApp para ver el vehículo y activarte." : "Revisa si tienes comisiones pendientes o escribe a soporte."}</Vacio>{d.estado === "suspendido" && <Saldo dueno={u.uid} cuenta={u.uid} clase="chofer" nombre={d.nombre} aj={c.aj} />}</main></>;
  return <>{vista === "ganancias" ? <Ganancias c={c} d={d} ir={ir} /> : null}<div hidden={vista === "ganancias"}><Trabajo c={c} d={d} ir={ir} /></div></>;
}

function Trabajo({ c, d, ir }) {
  const { u, aj } = c, [linea, setLinea] = useState(() => { try { return localStorage.getItem("urao-linea") === "1"; } catch { return false; } }), [pos, setPos] = useState(null);
  const mios = useVer((f) => db.lista("orders", [["chofer", "==", u.uid], ["activo", "==", true]], f), [u.uid]);
  const libres = useVer((f) => (linea ? db.lista("orders", [["buscaChofer", "==", true]], f, 60) : f([])), [linea]);
  const cuenta = useVer((f) => verSaldo(u.uid, u.uid, f), [u.uid]);
  const debe = -(cuenta?.saldo || 0) >= aj.limiteDeuda, actual = mios?.[0], act = useRef(); act.current = mios;
  const sirve = (o) => (o.tipo === "pedido" ? d.delivery && d.tipo === "moto" : d.carreras && (o.servicio === "carro" ? d.tipo === "carro" : d.tipo === "moto")) && o.cliente !== u.uid;
  const lista = (libres || []).filter(sirve).map((o) => ({ ...o, lejos: pos ? kmRecto(pos, o.origen) : null })).sort((a, b) => (a.lejos ?? 0) - (b.lejos ?? 0) || a.creado - b.creado);
  const vistos = useRef(new Set());
  useEffect(() => { if (!linea || actual || debe) return; const n = lista.filter((o) => !vistos.current.has(o.id)); if (n.length) { avisar(n[0].tipo === "carrera" ? "Carrera nueva" : "Delivery nuevo", `${n[0].origen.ref}. Ganas ${usd(montoChofer(n[0]))}`); n.forEach((o) => vistos.current.add(o.id)); } }, [lista.map((o) => o.id).join()]);
  useEffect(() => {
    try { localStorage.setItem("urao-linea", linea ? "1" : "0"); } catch { /* */ }
    if (!linea) { db.lote([["delete", `online/${u.uid}`]]).catch(() => {}); return; }
    const latir = () => db.lote([["set", `online/${u.uid}`, { tipo: d.tipo, ts: Date.now() }]]).catch(() => {}); latir();
    const t = setInterval(latir, 5 * 60000); let ult = null, soltar; pantallaEncendida().then((x) => { soltar = x; });
    const parar = seguirGPS((p) => { setPos(p); const ahora = Date.now(); if (ult && (ahora - ult.ts < 12000 || kmRecto(ult, p) < 0.025)) return; if (act.current?.length) { ult = { ...p, ts: ahora }; act.current.forEach((o) => guardarPos(o, p).catch(() => {})); } }, fallo);
    return () => { clearInterval(t); parar(); soltar?.(); };
  }, [linea]);
  return <><Cabeza t="Servicios" /><main>
    <div class="linea"><span><b>{linea ? "Estás en línea" : "Estás desconectado"}</b><small>{linea ? "Te avisamos cuando salga un servicio" : "Conéctate para recibir servicios"}</small></span><input type="checkbox" role="switch" aria-label="En línea" checked={linea} onChange={(e) => { pedirAvisos(); setLinea(e.currentTarget.checked); }} /></div>
    {debe && <p class="carta mal">Debes {usd(-cuenta.saldo)} en comisiones. Ponte al día en Ganancias para aceptar servicios.</p>}
    {actual ? <Orden id={actual.id} rol="chofer" yo={c.yo} u={u} aj={aj} atras={() => {}} /> : linea && !debe && (libres === undefined ? <Cargando /> : lista.length ? <div class="pila">{lista.map((o) => { const g = montoChofer(o); return <section class="carta pila" key={o.id}><div class="total g"><span class="fila"><Icono n={o.tipo === "carrera" ? o.servicio : "bolsa"} />{o.tipo === "carrera" ? SERVICIO[o.servicio] : "Delivery"}</span><span class="num">{usd(g)}</span></div>
      <p><small>Buscar en</small><br />{o.tipo === "pedido" ? `${o.storeNombre}, ` : ""}{o.origen.ref} {o.lejos != null && <small>(a {kmT(o.lejos)} km)</small>}</p><p><small>Llevar a</small><br />{o.destino.ref} <small>({kmT(o.km)} km)</small></p>{o.nota && o.tipo === "carrera" && <p class="s">Nota: {o.nota}</p>}
      <p class="s">Comisión {usd(comision(g, pctVigente(d)))}. Te quedan {usd(g - comision(g, pctVigente(d)))}, unos {bs(g - comision(g, pctVigente(d)), aj.tasa)}.</p>
      <Boton clase="todo sol" onClick={async () => { await aceptarTrabajo(o, d, u.uid); if (pos) guardarPos(o, pos).catch(() => {}); }}>Aceptar</Boton></section>; })}</div> : <Vacio icono="moto" t="Esperando servicios">Quédate cerca de la plaza o de los negocios con más pedidos. Suena cuando salga uno.</Vacio>)}
  </main></>;
}

function Ganancias({ c, d, ir }) {
  const { u, aj } = c, [m, setM] = useState(mesDe()), l = useVer((f) => db.lista("orders", [["chofer", "==", u.uid], ["mes", "==", m]], f), [u.uid, m]);
  const h = (l || []).filter((o) => o.estado === "completado"), neto = (x) => x.reduce((t, o) => t + montoChofer(o) - comision(montoChofer(o), o.pctChofer), 0);
  return <><Cabeza t="Ganancias" /><main><div class="cifras"><div class="carta"><small>Hoy, libre de comisión</small><b class="num">{usd(neto(h.filter((o) => o.dia === diaDe())))}</b></div><div class="carta"><small>Este mes</small><b class="num">{usd(neto(h))}</b></div><div class="carta"><small>Servicios</small><b class="num">{h.length}</b></div></div>
    {Date.now() < d.gratisHasta && <p class="carta">Chofer fundador: <b>0% de comisión hasta el {new Date(d.gratisHasta).toLocaleDateString("es-VE")}</b>.</p>}
    <Saldo dueno={u.uid} cuenta={u.uid} clase="chofer" nombre={d.nombre} aj={aj} />
    <section class="pila"><div class="fila entre"><h2>Historial</h2><input type="month" aria-label="Mes" value={m} style={{ width: "170px" }} onChange={(e) => e.currentTarget.value && setM(e.currentTarget.value)} /></div>{l?.length ? <div class="lista">{l.sort((a, b) => b.creado - a.creado).map((o) => <FilaOrden key={o.id} o={o} quien="chofer" onClick={() => ir("orden", o.id)} />)}</div> : <p class="s">Sin servicios en este mes.</p>}</section></main></>;
}

function Registro({ c, previo }) {
  const { u, yo, aj } = c, [d, setD] = useState({ tipo: "moto", placa: "", modelo: "", color: "", delivery: true, carreras: true, foto: "" }), [x, setX] = useState({ cedula: "", licencia: "", vehiculo: "", nro: "" }), [ok, setOk] = useState(false);
  const set = (k) => (e) => setD({ ...d, [k]: e.currentTarget.value });
  const falta = !d.foto ? "Falta tu foto" : d.placa.trim().length < 5 || !d.modelo || !d.color ? "Completa los datos del vehículo" : !x.nro || !x.cedula || !x.licencia || !x.vehiculo ? "Faltan documentos" : !ok ? "Acepta las condiciones" : "";
  return <><Cabeza t="Maneja con Urao" /><main>{previo?.estado === "rechazado" && <p class="carta mal">Tu registro anterior no pasó la revisión. Corrige los datos y envíalo de nuevo.</p>}
    <p>Tú decides cuándo conectarte. Cobras directo al cliente y pagas {aj.pctChofer}% de comisión cada semana.</p>
    <Chips v={d.tipo} on={(tipo) => setD({ ...d, tipo, delivery: tipo === "moto" })} ops={[["moto", "Moto", "moto"], ["carro", "Carro", "carro"]]} />
    <FotoCampo t="Foto tuya, de frente" v={d.foto} max={240} on={(foto) => setD({ ...d, foto })} />
    <div class="dos"><Campo t="Placa"><input value={d.placa} maxLength={8} onInput={(e) => setD({ ...d, placa: e.currentTarget.value.toUpperCase() })} /></Campo><Campo t="Color"><input value={d.color} maxLength={20} onInput={set("color")} /></Campo></div>
    <Campo t="Marca, modelo y año"><input value={d.modelo} maxLength={40} onInput={set("modelo")} /></Campo>
    {d.tipo === "moto" && <div class="carta"><Interruptor t="Llevar pedidos" v={d.delivery} on={(v) => setD({ ...d, delivery: v })} /><Interruptor t="Llevar pasajeros" d="Necesitas un segundo casco" v={d.carreras} on={(v) => setD({ ...d, carreras: v })} /></div>}
    <section class="pila"><h2>Documentos</h2><p class="s">Solo los ve el administrador, para verificar tu identidad.</p><Campo t="Número de cédula"><input inputMode="numeric" maxLength={12} value={x.nro} onInput={(e) => setX({ ...x, nro: e.currentTarget.value })} /></Campo>
      {[["cedula", "Foto de la cédula"], ["licencia", "Licencia vigente"], ["vehiculo", "Título o carnet de circulación"]].map(([k, t]) => <FotoCampo key={k} t={t} v={x[k]} max={1000} calidad={0.55} on={(v) => setX({ ...x, [k]: v })} />)}</section>
    <label class="fila"><input type="checkbox" style={{ width: "24px", height: "24px", flex: "none" }} checked={ok} onChange={(e) => setOk(e.currentTarget.checked)} /><span>Soy mayor de edad, tengo licencia, certificado médico y RCV vigentes, y usaré casco siempre.</span></label>
    <Boton clase="todo sol" disabled={!!falta} onClick={async () => { await db.lote([["set", `driverDocs/${u.uid}`, { ...x, creado: Date.now() }], ["set", `drivers/${u.uid}`, { ...d, nombre: yo.nombre, telefono: yo.telefono, estado: "pendiente", pct: aj.pctChofer, gratisHasta: 0, creado: Date.now() }]]); toast("Registro enviado"); }}>{falta || "Enviar registro"}</Boton></main></>;
}
