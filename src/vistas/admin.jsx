import { useState, useEffect } from "preact/hooks";
import { db } from "../datos/index.js";
import { Icono, Boton, Campo, Vacio, Cargando, Chips, Hoja, Cabeza, Interruptor, Foto, useVer, toast, fallo } from "../ui.jsx";
import { usd, bs, mesDe, diaDe, wa, SERVICIO, ETIQUETA, comision } from "../negocio.js";
import { aprobarPago, cobrarMensualidad, montoChofer } from "../servicios.js";
import { EditarTienda } from "./comercio.jsx";
import { Orden, FilaOrden } from "./comunes.jsx";

const DIA = 864e5, fecha = (t) => new Date(t).toLocaleDateString("es-VE");
export function Admin({ c, vista }) {
  return vista === "comercios" ? <Comercios c={c} /> : vista === "choferes" ? <Choferes c={c} /> : vista === "cobros" ? <Cobros c={c} /> : vista === "ajustes" ? <Ajustes c={c} /> : <Resumen c={c} />;
}

function Resumen({ c }) {
  const [d, setD] = useState(diaDe()), [id, setId] = useState(null), os = useVer((f) => db.lista("orders", [["dia", "==", d]], f), [d]), m = mesDe(), cs = useVer((f) => db.lista("cargos", [["mes", "==", m]], f), [m]);
  const viejo = Date.now() - c.aj.tasaFecha > 30 * 36e5;
  if (id) return <><Cabeza t="Servicio" atras={() => setId(null)} /><main><Orden id={id} rol="admin" yo={c.yo} u={c.u} aj={c.aj} atras={() => setId(null)} /></main></>;
  if (!os || !cs) return <Cargando />;
  const h = os.filter((o) => o.estado === "completado"), mov = h.reduce((t, o) => t + (o.tipo === "carrera" ? o.precio : o.subtotal + o.envio), 0);
  return <><Cabeza t="Resumen"><input type="date" aria-label="Día" value={d} style={{ width: "160px" }} onChange={(e) => e.currentTarget.value && setD(e.currentTarget.value)} /></Cabeza><main>
    {viejo && <p class="carta alerta">La tasa del dólar es del {fecha(c.aj.tasaFecha)}. Actualízala en Ajustes.</p>}
    <div class="cifras"><div class="carta"><small>Tu comisión del mes</small><b class="num">{usd(cs.reduce((t, x) => t + x.monto, 0))}</b></div><div class="carta"><small>Movido en el día</small><b class="num">{usd(mov)}</b></div><div class="carta"><small>Pedidos</small><b class="num">{h.filter((o) => o.tipo === "pedido").length}</b></div><div class="carta"><small>Carreras</small><b class="num">{h.filter((o) => o.tipo === "carrera").length}</b></div><div class="carta"><small>Caídos</small><b class="num">{os.filter((o) => ["cancelado", "rechazado"].includes(o.estado)).length}</b></div></div>
    {["En curso", "Cerrados"].map((t, i) => { const l = os.filter((o) => o.activo === !i).sort((a, b) => b.creado - a.creado); return <section class="pila" key={t}><h2>{t}</h2>{l.length ? <div class="lista">{l.map((o) => <FilaOrden key={o.id} o={o} onClick={() => setId(o.id)} />)}</div> : <p class="s">Nada por aquí.</p>}</section>; })}</main></>;
}

function Comercios({ c }) {
  const { aj } = c, l = useVer((f) => db.lista("stores", [], f), []), [f, setF] = useState("todos"), [ed, setEd] = useState(null), [nuevo, setNuevo] = useState(false), [correo, setCorreo] = useState("");
  if (nuevo) return <EditarTienda c={c} nueva dueno={c.u.uid} atras={() => setNuevo(false)} listo={() => setNuevo(false)} />;
  if (!l) return <Cargando />;
  const up = (d, m) => db.lote([["update", `stores/${ed.id}`, d]]).then(() => { setEd({ ...ed, ...d }); toast(m); }), fund = l.filter((s) => s.plan === "fundador").length;
  return <><Cabeza t="Comercios"><Boton clase="chico" icono="mas" onClick={() => setNuevo(true)}>Cargar</Boton></Cabeza><main>
    <p class="carta">Cupos de fundador usados: <b>{fund} de 15</b></p><Chips v={f} on={setF} ops={[["todos", "Todos"], ["pendiente", `Por aprobar (${l.filter((s) => s.estado === "pendiente").length})`], ["activo", "Activos"], ["suspendido", "Suspendidos"]]} />
    <div class="lista">{l.filter((s) => f === "todos" || s.estado === f).sort((a, b) => b.creado - a.creado).map((s) => <button type="button" class="fila" key={s.id} onClick={() => { setCorreo(""); setEd(s); }}><Foto src={s.logo} n={s.categoria} t="c" /><span class="llena"><b>{s.nombre}</b><br /><small>{s.plan === "fijo" ? "Plan fijo" : `${s.pct}% por pedido`}{Date.now() < s.gratisHasta ? `, gratis hasta ${fecha(s.gratisHasta)}` : ""}</small></span><span class={"etq " + (s.estado === "pendiente" ? "sol" : s.estado === "activo" ? "" : "mal")}>{s.estado}</span></button>)}</div>
    {ed && <Hoja t={ed.nombre} cerrar={() => setEd(null)}><p class="s">{ed.referencia}. WhatsApp {ed.telefono}. Estado: {ed.estado}, plan {ed.plan}.</p>
      <div class="pila">{ed.estado !== "activo" && <Boton clase="todo sol" onClick={() => up({ estado: "activo" }, "Publicado")}>{ed.estado === "pendiente" ? "Aprobar y publicar" : "Reactivar"}</Boton>}
        <Boton clase="todo" disabled={fund >= 15 && ed.plan !== "fundador"} onClick={() => up({ estado: "activo", plan: "fundador", pct: aj.pctTienda, gratisHasta: Date.now() + 60 * DIA }, "Fundador: 60 días gratis")}>Hacer fundador (60 días gratis)</Boton>
        <div class="dos"><Boton clase="claro" onClick={() => up({ plan: "comision", pct: aj.pctTienda }, "Plan por pedido")}>Plan {aj.pctTienda}%</Boton><Boton clase="claro" onClick={() => up({ plan: "fijo", pct: 0 }, "Plan fijo")}>Plan fijo {usd(aj.mensualidad)}</Boton></div>
        <a class="btn claro" href={wa(ed.telefono, `Hola, te escribe Urao por ${ed.nombre}.`)} target="_blank" rel="noopener"><Icono n="wa" />WhatsApp</a>
        {ed.estado === "activo" && <Boton clase="peligro todo" onClick={() => up({ estado: "suspendido" }, "Suspendido")}>Suspender</Boton>}
        <Campo t="Entregar el negocio a su dueño" ayuda="Escribe el correo con el que se registró. Desde ese momento lo maneja él."><input type="email" value={correo} onInput={(e) => setCorreo(e.currentTarget.value)} /></Campo>
        <Boton clase="claro" disabled={!correo.includes("@")} onClick={async () => { const [x] = await db.leerLista("users", [["email", "==", correo.trim().toLowerCase()]]); if (!x) throw new Error("Nadie se ha registrado con ese correo todavía."); await up({ owner: x.id }, `Entregado a ${x.nombre}`); }}>Entregar</Boton></div></Hoja>}</main></>;
}

function Choferes({ c }) {
  const l = useVer((f) => db.lista("drivers", [], f), []), [ed, setEd] = useState(null), [doc, setDoc] = useState(null);
  useEffect(() => { setDoc(null); if (ed) db.leer(`driverDocs/${ed.id}`).then((x) => setDoc(x || {})).catch(fallo); }, [ed?.id]);
  if (!l) return <Cargando />;
  const up = (d, m) => db.lote([["update", `drivers/${ed.id}`, d]]).then(() => { setEd(null); toast(m); });
  return <><Cabeza t="Choferes" /><main>{l.length ? <div class="lista">{l.sort((a, b) => (b.estado === "pendiente") - (a.estado === "pendiente") || b.creado - a.creado).map((d) => <button type="button" class="fila" key={d.id} onClick={() => setEd(d)}><Foto src={d.foto} n={d.tipo} t="c" /><span class="llena"><b>{d.nombre}</b><br /><small>{d.modelo} {d.color}, {d.placa}</small></span><span class={"etq " + (d.estado === "pendiente" ? "sol" : d.estado === "activo" ? "" : "mal")}>{d.estado}</span></button>)}</div> : <Vacio icono="moto" t="Aún no hay choferes">Comparte la app con los mototaxistas: se registran desde Cuenta.</Vacio>}
    {ed && <Hoja t={ed.nombre} cerrar={() => setEd(null)}><p class="s">{ed.telefono}. {ed.tipo === "moto" ? "Moto" : "Carro"} {ed.modelo} {ed.color}, placa {ed.placa}. Cédula {doc?.nro || "sin cargar"}.</p>
      {doc && ["cedula", "licencia", "vehiculo"].map((k) => doc[k] && <figure key={k} style={{ margin: 0 }}><figcaption class="s">{{ cedula: "Cédula", licencia: "Licencia", vehiculo: "Vehículo" }[k]}</figcaption><img src={doc[k]} alt={k} style={{ width: "100%", borderRadius: "12px" }} /></figure>)}
      <div class="pila">{ed.estado !== "activo" && <><p class="s">Antes de activar: compara la cara con la cédula, revisa vencimientos y mira la moto en persona (frenos, luces, cauchos, dos cascos).</p><Boton clase="todo sol" onClick={() => up({ estado: "activo", gratisHasta: ed.gratisHasta || Date.now() + 30 * DIA }, "Activado con 30 días sin comisión")}>Activar (30 días sin comisión)</Boton></>}
        <a class="btn claro" href={wa(ed.telefono, `Hola ${ed.nombre}, te escribe Urao.`)} target="_blank" rel="noopener"><Icono n="wa" />WhatsApp</a>
        {ed.estado === "pendiente" ? <Boton clase="todo peligro" onClick={() => up({ estado: "rechazado" }, "Rechazado")}>Rechazar</Boton> : ed.estado === "activo" && <Boton clase="todo peligro" onClick={() => up({ estado: "suspendido" }, "Suspendido")}>Suspender</Boton>}</div></Hoja>}</main></>;
}

function Cobros({ c }) {
  const { aj } = c, pagos = useVer((f) => db.lista("pagos", [["estado", "==", "pendiente"]], f), []), cargos = useVer((f) => db.lista("cargos", [["pagado", "==", false]], f), []), st = useVer((f) => db.lista("stores", [], f), []), dr = useVer((f) => db.lista("drivers", [], f), []), cu = useVer((f) => db.lista("cuentas", [], f), []);
  if (!pagos || !cargos || !st || !dr || !cu) return <Cargando />;
  const g = {}; for (const x of cargos) g[x.cuenta] = (g[x.cuenta] || 0) + x.monto;
  const deudas = [...st.map((s) => ({ ...s, clase: "stores" })), ...dr.map((s) => ({ ...s, clase: "drivers" }))].map((x) => ({ ...x, debe: (g[x.id] || 0) - (cu.find((k) => k.id === x.id)?.saldo || 0) })).filter((x) => x.debe > 0).sort((a, b) => b.debe - a.debe);
  const fijos = st.filter((s) => s.plan === "fijo" && s.estado === "activo");
  const texto = (x) => `Hola, ${x.nombre}. Tu corte de Urao es de ${usd(x.debe)} (${bs(x.debe, aj.tasa)} a tasa BCV). Pago móvil: ${aj.pago.banco} ${aj.pago.telefono} ${aj.pago.cedula}. Cuando pagues, repórtalo en la app con la referencia. ¡Gracias!`;
  return <><Cabeza t="Cobros" /><main><div class="cifras"><div class="carta"><small>Por cobrar</small><b class="num">{usd(deudas.reduce((t, x) => t + x.debe, 0))}</b></div><div class="carta"><small>Pagos por revisar</small><b class="num">{pagos.length}</b></div></div>
    <section class="pila"><h2>Pagos por revisar</h2>{pagos.length ? pagos.map((p) => <div class="carta pila" key={p.id}><div class="total"><span><b>{p.nombre}</b><br /><small>Ref. {p.ref}, {fecha(p.creado)}</small></span><span style={{ textAlign: "right" }}><b class="num">{usd(p.monto)}</b><br /><small>{bs(p.monto, aj.tasa)}</small></span></div><div class="dos"><Boton onClick={() => aprobarPago(p).then(() => toast("Pago acreditado"))}>Ya lo vi en mi banco</Boton><Boton clase="peligro" onClick={() => db.lote([["update", `pagos/${p.id}`, { estado: "rechazado", revisado: Date.now() }]])}>No aparece</Boton></div></div>) : <p class="s">No hay pagos pendientes de revisión.</p>}</section>
    <section class="pila"><h2>Quién debe</h2>{deudas.length ? <div class="lista">{deudas.map((x) => <div class="fila" key={x.id}><span class="llena"><b>{x.nombre}</b><br /><small>{x.clase === "stores" ? "Comercio" : "Chofer"}{x.debe >= aj.limiteDeuda ? ", pasó el límite" : ""}</small></span><b class="num">{usd(x.debe)}</b><a class="redondo" aria-label={`Cobrar a ${x.nombre} por WhatsApp`} href={wa(x.telefono, texto(x))} target="_blank" rel="noopener"><Icono n="wa" /></a></div>)}</div> : <p class="s">Todos están al día.</p>}</section>
    {fijos.length > 0 && <Boton clase="claro todo" onClick={async () => { let n = 0; for (const s of fijos) { const id = `cargos/mens_${s.id}_${mesDe()}`; if (!(await db.leer(id))) { await cobrarMensualidad(s, aj.mensualidad); n++; } } toast(n ? `${n} mensualidades cargadas` : "Este mes ya estaba cargado"); }}>Cargar mensualidades de {mesDe()} ({fijos.length})</Boton>}</main></>;
}

function Ajustes({ c }) {
  const [a, setA] = useState(c.aj), n = (o, k, div = 1) => <input type="number" step="any" min="0" value={o[k] / div} onChange={(e) => { o[k] = Math.round(e.currentTarget.value * div * 100) / 100; setA({ ...a }); }} />;
  const t = a.tarifas;
  return <><Cabeza t="Ajustes" /><main><section class="pila"><h2>Dólar</h2><Campo t="Bolívares por dólar (BCV)" ayuda={`Última actualización: ${fecha(a.tasaFecha)}`}><input type="number" step="any" value={a.tasa} onChange={(e) => setA({ ...a, tasa: +e.currentTarget.value, tasaFecha: Date.now() })} /></Campo>
    <Boton clase="claro" onClick={async () => { let v; try { v = (await (await fetch("https://ve.dolarapi.com/v1/dolares/oficial")).json()).promedio; } catch { /* sin servicio */ } if (!(v > 0)) throw new Error("No se pudo consultar. Escríbela a mano desde bcv.org.ve."); setA({ ...a, tasa: v, tasaFecha: Date.now() }); toast("Tasa consultada. Verifícala y guarda."); }}>Consultar tasa BCV</Boton></section>
    <section class="pila"><h2>Servicios encendidos</h2><div class="carta">{[["delivery", "Delivery con motorizados de Urao"], ["envio", "Encomiendas"], ["moto", "Pasajeros en moto"], ["carro", "Pasajeros en carro"]].map(([k, x]) => <Interruptor key={k} t={x} v={a.activos[k]} on={(v) => setA({ ...a, activos: { ...a.activos, [k]: v } })} />)}</div><p class="s">Apaga los pasajeros hasta tener claros los permisos con el INTT y la alcaldía.</p></section>
    <section class="pila"><h2>Tarifas</h2>{Object.entries({ moto: "Moto", carro: "Carro", envio: "Encomienda", delivery: "Delivery de pedidos" }).map(([k, x]) => <div class="carta pila" key={k}><b>{x}</b><div class="dos"><Campo t="Mínima ($)">{n(t[k], "min", 100)}</Campo><Campo t="Km incluidos">{n(t[k], "incluye")}</Campo><Campo t="Cada km extra ($)">{n(t[k], "km", 100)}</Campo></div></div>)}<Campo t="Recargo nocturno (%)">{n(a, "recargoNoche")}</Campo></section>
    <section class="pila"><h2>Lo que ganas</h2><div class="dos"><Campo t="Comercios (%)">{n(a, "pctTienda")}</Campo><Campo t="Choferes (%)">{n(a, "pctChofer")}</Campo><Campo t="Plan fijo mensual ($)">{n(a, "mensualidad", 100)}</Campo><Campo t="Límite de deuda ($)">{n(a, "limiteDeuda", 100)}</Campo></div><p class="s">Los porcentajes nuevos valen para quien se registre desde ahora. A los que ya están se les cambia desde su ficha.</p></section>
    <section class="pila"><h2>Dónde te pagan</h2><div class="dos">{[["banco", "Banco"], ["telefono", "Teléfono"], ["cedula", "Cédula o RIF"], ["titular", "Titular"]].map(([k, x]) => <Campo key={k} t={x}><input value={a.pago[k]} onInput={(e) => setA({ ...a, pago: { ...a.pago, [k]: e.currentTarget.value } })} /></Campo>)}</div><Campo t="WhatsApp de soporte"><input type="tel" value={a.soporte} onInput={(e) => setA({ ...a, soporte: e.currentTarget.value })} /></Campo></section>
    <Boton clase="todo sol" onClick={async () => { const { id, ...d } = a; if (!(d.tasa > 0)) throw new Error("La tasa debe ser mayor que cero."); await db.lote([["set", "config/app", d]]); toast("Ajustes guardados"); }}>Guardar ajustes</Boton></main></>;
}
