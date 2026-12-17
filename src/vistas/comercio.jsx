import { useState, useEffect, useRef } from "preact/hooks";
import qrcode from "qrcode-generator";
import { db } from "../datos/index.js";
import { Icono, Marca, Boton, Campo, Vacio, Cargando, Chips, Hoja, Cabeza, Interruptor, Foto, useVer, toast, fallo, copiar } from "../ui.jsx";
import { CATEGORIAS, APP } from "../config.js";
import { usd, aCentavos, estaAbierto, leerLista, ETIQUETA, telValido, zonaDe, PAGOS, mesDe, diaDe, pctVigente } from "../negocio.js";
import { comprimir, avisar, pedirAvisos, pantallaEncendida } from "../nativo.js";
import { ElegirPunto, FilaOrden, Saldo } from "./comunes.jsx";

export function Comercio({ c, vista, ir }) {
  const { u, aj } = c, mias = useVer((f) => db.lista("stores", [["owner", "==", u.uid]], f), [u.uid]);
  const [cual, setCual] = useState(0), s = mias?.[cual];
  const os = useVer((f) => db.lista("orders", [["storeOwner", "==", u.uid], ["activo", "==", true]], f), [u.uid]);
  const vistos = useRef(null);
  useEffect(() => { if (!os) return; const n = os.filter((o) => o.estado === "nuevo"); if (vistos.current) n.filter((o) => !vistos.current.has(o.id)).forEach((o) => avisar("Pedido nuevo", `${o.clienteNombre}: ${usd(o.subtotal)}`)); vistos.current = new Set(os.map((o) => o.id)); }, [os]);
  useEffect(() => { let f; pantallaEncendida().then((x) => { f = x; }); return () => f?.(); }, []);
  if (mias === undefined) return <Cargando />;
  if (!s) return <EditarTienda c={c} nueva listo={() => ir("pedidos")} />;
  const varias = mias.length > 1 && <Chips v={cual} on={setCual} ops={mias.map((x, i) => [i, x.nombre])} />;
  if (vista === "productos") return <><Cabeza t="Productos" /><main>{varias}<Productos key={s.id} s={s} aj={aj} /></main></>;
  if (vista === "local") return <EditarTienda key={s.id} c={c} s={s} varias={varias} />;
  if (vista === "cuentas") return <><Cabeza t="Dinero" /><main>{varias}<Cuentas key={s.id} s={s} aj={aj} u={u} ir={ir} /></main></>;
  const suyas = (os || []).filter((o) => o.store === s.id).sort((a, b) => a.creado - b.creado), g = (e) => suyas.filter((o) => e.includes(o.estado));
  return <><Cabeza t={s.nombre} /><main>{varias}
    {s.estado !== "activo" ? <p class="carta alerta">{s.estado === "pendiente" ? "Estamos revisando tu negocio. Mientras tanto carga tus productos: se publica en cuanto lo aprobemos." : "Tu negocio está suspendido. Revisa Dinero o escribe a soporte."}</p>
      : <div class="linea"><span><b>{estaAbierto(s) ? "Recibiendo pedidos" : s.abierto ? "Fuera de horario" : "Cerrado"}</b><small>{s.abierto ? `Horario: ${s.abre} a ${s.cierra}` : "Los clientes no pueden pedir"}</small></span><input type="checkbox" role="switch" aria-label="Negocio abierto" checked={s.abierto} onChange={(e) => { pedirAvisos(); db.lote([["update", `stores/${s.id}`, { abierto: e.currentTarget.checked }]]).catch(fallo); }} /></div>}
    {os === undefined ? <Cargando /> : !suyas.length ? <Vacio icono="recibo" t="Sin pedidos por ahora">Deja esta pantalla abierta: suena cuando entre uno.</Vacio> :
      [["Nuevos", ["nuevo"]], ["En preparación", ["preparando"]], ["Listos y en camino", ["listo", "en_camino"]]].map(([t, e]) => g(e).length > 0 && <section class="pila" key={t}><h2>{t} ({g(e).length})</h2>{g(e).map((o) => <button type="button" key={o.id} class={"carta pila " + (o.estado === "nuevo" ? "alerta" : "")} style={{ textAlign: "left" }} onClick={() => ir("orden", o.id)}>
        <span class="total"><b>{o.clienteNombre}</b><b class="num">{usd(o.subtotal)}</b></span><span>{o.items.map((i) => `${i.cant} ${i.nombre}`).join(", ")}</span>
        <span class="fila envuelve"><span class="etq">{o.modo === "retiro" ? "Retira en el local" : o.entregaPropia ? "Lo llevas tú" : o.chofer ? `Lo busca ${o.choferInfo.nombre.split(" ")[0]}` : o.buscaChofer ? "Buscando motorizado" : "Delivery"}</span>{o.pago === "pago_movil" && <span class={"etq " + (o.pagoOk ? "" : "sol")}>{o.pagoOk ? "Pagado" : o.pagoRef ? "Confirmar pago" : "Falta el pago"}</span>}<small>hace {Math.max(0, Math.round((Date.now() - o.creado) / 60000))} min</small></span></button>)}</section>)}
  </main></>;
}

function Productos({ s, aj }) {
  const ps = useVer((f) => db.lista(`stores/${s.id}/products`, [], f), [s.id]), [ed, setEd] = useState(null), [pegar, setPegar] = useState(false), [q, setQ] = useState("");
  if (!ps) return <Cargando />;
  const ruta = (id) => `stores/${s.id}/products/${id}`;
  return <><div class="dos"><Boton icono="mas" onClick={() => setEd({})}>Agregar</Boton><Boton clase="claro" icono="lista" onClick={() => setPegar(true)}>Cargar lista</Boton></div>
    {ps.length > 10 && <input type="search" aria-label="Buscar producto" placeholder="Buscar producto" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
    {ps.length ? <div class="lista">{ps.filter((p) => p.nombre.toLowerCase().includes(q.toLowerCase())).sort((a, b) => (a.orden || 0) - (b.orden || 0)).map((p) => <div class="fila" key={p.id}><button type="button" class="fila llena" style={{ textAlign: "left" }} onClick={() => setEd(p)}><Foto src={p.foto} n="bolsa" t="c" /><span class="llena"><b>{p.nombre}</b><br /><span class="num">{usd(p.precio)}</span> <small>{p.disponible ? p.seccion : "Agotado"}</small></span></button>
      <input type="checkbox" role="switch" aria-label={`${p.nombre} disponible`} checked={p.disponible} onChange={(e) => db.lote([["update", ruta(p.id), { disponible: e.currentTarget.checked }]]).catch(fallo)} /></div>)}</div>
      : <Vacio icono="bolsa" t="Carga tu primer producto">Si ya tienes la lista en WhatsApp o en notas, usa «Cargar lista» y entra todo de una vez.</Vacio>}
    {ed && <EditarProducto p={ed} secs={[...new Set(ps.map((p) => p.seccion).filter(Boolean))]} cerrar={() => setEd(null)} borrar={async () => { await db.lote([["delete", ruta(ed.id)]]); setEd(null); }} guardar={async (d) => { await db.lote([["set", ruta(ed.id || db.nuevoId()), { orden: ed.orden ?? Date.now(), ...d }]]); setEd(null); toast("Producto guardado"); }} />}
    {pegar && <PegarLista cerrar={() => setPegar(false)} on={async (l, sec) => { const t = Date.now(); for (let i = 0; i < l.length; i += 400) await db.lote(l.slice(i, i + 400).map((p, k) => ["set", ruta(db.nuevoId()), { nombre: p.nombre, precio: p.precio, desc: "", seccion: sec, foto: "", disponible: true, orden: t + i + k }])); setPegar(false); toast(`${l.length} productos cargados`); }} />}</>;
}
function PegarLista({ cerrar, on }) {
  const [t, setT] = useState(""), [sec, setSec] = useState(""), l = leerLista(t), ok = l.filter((x) => !x.error), mal = l.filter((x) => x.error);
  return <Hoja t="Cargar lista" cerrar={cerrar}><Campo t="Un producto por línea, con el precio en dólares al final"><textarea style={{ minHeight: "190px" }} value={t} onInput={(e) => setT(e.currentTarget.value)} placeholder={"Harina de maíz 1,30\nQueso blanco 3,20\nRefresco 1,5 L - 2,20"} /></Campo>
    <Campo t="Sección"><input value={sec} onInput={(e) => setSec(e.currentTarget.value)} placeholder="Víveres" maxLength={40} /></Campo>
    {ok.length > 0 && <div class="lista" style={{ maxHeight: "180px", overflow: "auto", flex: "none" }}>{ok.map((p, i) => <div class="total" key={i}><span>{p.nombre}</span><b class="num">{usd(p.precio)}</b></div>)}</div>}
    {mal.length > 0 && <p class="carta mal">Sin precio, no se cargarán: {mal.map((x) => x.error).join(", ")}</p>}
    <Boton clase="todo" disabled={!ok.length} onClick={() => on(ok, sec.trim())}>Cargar {ok.length} productos</Boton></Hoja>;
}
function EditarProducto({ p, secs, cerrar, guardar, borrar }) {
  const [d, setD] = useState({ nombre: p.nombre || "", precio: p.precio ? (p.precio / 100).toFixed(2).replace(".", ",") : "", desc: p.desc || "", seccion: p.seccion || "", foto: p.foto || "", disponible: p.disponible ?? true }), [seg, setSeg] = useState(false);
  const set = (k) => (e) => setD({ ...d, [k]: e.currentTarget.value }), c = aCentavos(d.precio);
  return <Hoja t={p.id ? "Editar producto" : "Producto nuevo"} cerrar={cerrar}><FotoCampo v={d.foto} on={(foto) => setD({ ...d, foto })} max={360} />
    <Campo t="Nombre"><input value={d.nombre} maxLength={80} onInput={set("nombre")} /></Campo>
    <div class="dos"><Campo t="Precio ($)"><input inputMode="decimal" value={d.precio} onInput={set("precio")} placeholder="4,50" /></Campo><Campo t="Sección"><input list="secs" value={d.seccion} maxLength={40} onInput={set("seccion")} placeholder="Bebidas" /><datalist id="secs">{secs.map((x) => <option key={x} value={x} />)}</datalist></Campo></div>
    <Campo t="Descripción"><input value={d.desc} maxLength={160} onInput={set("desc")} /></Campo>
    <Boton clase="todo" disabled={d.nombre.trim().length < 2 || !(c > 0)} onClick={() => guardar({ ...d, nombre: d.nombre.trim(), seccion: d.seccion.trim(), precio: c })}>Guardar</Boton>
    {p.id && (seg ? <Boton clase="todo peligro" icono="borrar" onClick={borrar}>Sí, eliminar {p.nombre}</Boton> : <Boton clase="todo claro" onClick={() => setSeg(true)}>Eliminar producto</Boton>)}</Hoja>;
}
export function FotoCampo({ v, on, max, t = "Foto", calidad }) {
  return <div class="fila"><Foto src={v} n="camara" t="g" /><Campo t={t}><input type="file" accept="image/*" onChange={async (e) => { try { const f = e.currentTarget.files[0]; if (f) on(await comprimir(f, max, calidad)); } catch (x) { fallo(x); } }} /></Campo></div>;
}

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export function EditarTienda({ c, s, nueva, listo, varias, dueno, atras }) {
  const { u, aj, yo } = c;
  const [d, setD] = useState({ nombre: "", categoria: "restaurante", descripcion: "", telefono: yo?.telefono || "", logo: "", lat: null, lng: null, referencia: "", abre: "08:00", cierra: "18:00", dias: [1, 2, 3, 4, 5, 6], retiro: true, delivery: true, deliveryPropio: false, envioPropio: 0, prep: 20, minimo: 0, metodos: ["pago_movil", "efectivo"], ...s });
  const [pago, setPago] = useState({ banco: "", telefono: "", cedula: "", titular: "" }), [mapa, setMapa] = useState(false);
  useEffect(() => { if (s) db.leer(`storePay/${s.id}`).then((p) => p && setPago({ banco: p.banco, telefono: p.telefono, cedula: p.cedula, titular: p.titular })).catch(() => {}); }, []);
  const set = (k) => (e) => setD({ ...d, [k]: e.currentTarget.value }), alt = (k, x) => setD({ ...d, [k]: d[k].includes(x) ? d[k].filter((y) => y !== x) : [...d[k], x] });
  const falta = d.nombre.trim().length < 3 ? "Escribe el nombre" : !telValido(d.telefono) ? "Revisa el teléfono (0414…)" : !d.lat ? "Marca la ubicación" : !d.retiro && !d.delivery ? "Activa retiro o delivery" : !d.metodos.length ? "Elige una forma de pago" : !d.dias.length ? "Elige los días" : "";
  const guardar = async () => {
    const id = s?.id || db.nuevoId(), campos = { nombre: d.nombre.trim(), categoria: d.categoria, descripcion: d.descripcion.trim(), telefono: d.telefono.replace(/\D/g, ""), logo: d.logo, lat: d.lat, lng: d.lng, referencia: d.referencia, abre: d.abre, cierra: d.cierra, dias: d.dias, retiro: d.retiro, delivery: d.delivery, deliveryPropio: d.deliveryPropio, envioPropio: Math.max(0, +d.envioPropio || 0), prep: +d.prep || 20, minimo: Math.max(0, +d.minimo || 0), metodos: d.metodos };
    await db.lote([s ? ["update", `stores/${id}`, campos] : ["set", `stores/${id}`, { ...campos, owner: dueno || u.uid, abierto: true, estado: dueno ? "activo" : "pendiente", plan: "comision", pct: aj.pctTienda, gratisHasta: 0, creado: Date.now() }]]);
    await db.lote([["set", `storePay/${id}`, pago]]);
    toast(s ? "Cambios guardados" : "Negocio creado"); listo?.(id);
  };
  return <><Cabeza t={nueva ? "Registra tu negocio" : "Tu local"} atras={atras} /><main>{varias}
    <FotoCampo t="Logo o foto del local" v={d.logo} max={300} on={(logo) => setD({ ...d, logo })} />
    <Campo t="Nombre del negocio"><input value={d.nombre} maxLength={60} onInput={set("nombre")} /></Campo>
    <Campo t="Tipo"><select value={d.categoria} onChange={set("categoria")}>{CATEGORIAS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Campo>
    <Campo t="¿Qué vendes?" ayuda="Una línea que antoje."><input value={d.descripcion} maxLength={90} onInput={set("descripcion")} /></Campo>
    <Campo t="WhatsApp del negocio"><input type="tel" value={d.telefono} onInput={set("telefono")} placeholder="0414 1234567" /></Campo>
    <button type="button" class="radio" onClick={() => setMapa(true)}><Icono n="pin" /><span class="llena"><b>{d.lat ? d.referencia : "Marcar ubicación en el mapa"}</b><br /><small>{d.lat ? `${zonaDe(d, aj)?.nombre || ""}. Toca para cambiar` : "Es lo que verán clientes y motorizados"}</small></span></button>
    <section class="pila"><h2>Horario</h2><div class="dos"><Campo t="Abre"><input type="time" value={d.abre} onInput={set("abre")} /></Campo><Campo t="Cierra"><input type="time" value={d.cierra} onInput={set("cierra")} /></Campo></div>
      <div class="chips">{DIAS.map((t, i) => <button type="button" key={t} class={d.dias.includes(i) ? "on" : ""} aria-pressed={d.dias.includes(i)} onClick={() => alt("dias", i)}>{t}</button>)}</div></section>
    <section class="pila"><h2>Entregas</h2><div class="carta"><Interruptor t="Retiro en el local" v={d.retiro} on={(v) => setD({ ...d, retiro: v })} /><Interruptor t="Delivery" d="Con motorizados de Urao" v={d.delivery} on={(v) => setD({ ...d, delivery: v })} />{d.delivery && <Interruptor t="Tengo mi propio motorizado" d="Tú entregas y tú cobras el delivery" v={d.deliveryPropio} on={(v) => setD({ ...d, deliveryPropio: v })} />}</div>
      <div class="dos">{d.delivery && d.deliveryPropio && <Campo t="Tu delivery ($)"><input type="number" min="0" step="0.1" value={d.envioPropio / 100} onChange={(e) => setD({ ...d, envioPropio: Math.round(e.currentTarget.value * 100) })} /></Campo>}<Campo t="Pedido mínimo ($)"><input type="number" min="0" step="0.5" value={d.minimo / 100} onChange={(e) => setD({ ...d, minimo: Math.round(e.currentTarget.value * 100) })} /></Campo><Campo t="Minutos de preparación"><input type="number" min="1" max="180" value={d.prep} onInput={set("prep")} /></Campo></div></section>
    <section class="pila"><h2>¿Cómo te pagan?</h2><div class="chips">{["pago_movil", "efectivo", "punto", "zelle"].map((m) => <button type="button" key={m} class={d.metodos.includes(m) ? "on" : ""} aria-pressed={d.metodos.includes(m)} onClick={() => alt("metodos", m)}>{PAGOS[m]}</button>)}</div>
      {d.metodos.includes("pago_movil") && <><p class="s">El cliente te paga directo a ti. El dinero de tus ventas nunca pasa por nosotros.</p><div class="dos"><Campo t="Banco"><input value={pago.banco} onInput={(e) => setPago({ ...pago, banco: e.currentTarget.value })} /></Campo><Campo t="Teléfono"><input type="tel" value={pago.telefono} onInput={(e) => setPago({ ...pago, telefono: e.currentTarget.value })} /></Campo><Campo t="Cédula o RIF"><input value={pago.cedula} onInput={(e) => setPago({ ...pago, cedula: e.currentTarget.value })} /></Campo><Campo t="Titular"><input value={pago.titular} onInput={(e) => setPago({ ...pago, titular: e.currentTarget.value })} /></Campo></div></>}</section>
    <Boton clase="todo sol" disabled={!!falta} onClick={guardar}>{falta || (nueva ? "Enviar a revisión" : "Guardar cambios")}</Boton>
    {s && !nueva && <Cartel s={s} />}
  </main>{mapa && <ElegirPunto t="¿Dónde está tu negocio?" aj={aj} inicial={d.lat ? { lat: d.lat, lng: d.lng, ref: d.referencia } : null} cerrar={() => setMapa(false)} on={(p) => { setD({ ...d, lat: p.lat, lng: p.lng, referencia: p.ref }); setMapa(false); }} />}</>;
}

export function Cartel({ s }) {
  const base = /^https?:\/\/(?!localhost|app\.urao)/.test(location.href) ? location.origin + location.pathname : "https://miller1313.github.io/urao-app/", url = `${base}?tienda=${s.id}`, q = qrcode(0, "M"); q.addData(url); q.make();
  const n = q.getModuleCount(); let p = ""; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) p += `M${j} ${i}h1v1h-1z`;
  return <section class="pila"><h2>Cartel para tu mostrador</h2><div class="cartel"><Marca t={46} /><h2 style={{ fontSize: "1.6rem" }}>{s.nombre}</h2><p>Escanea, pide y retira sin hacer cola, o te lo llevamos.</p><svg class="q" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="Código QR del negocio"><path d={p} fill="#0b3b3a" /></svg><b>{APP}</b></div>
    <div class="dos"><Boton clase="claro" onClick={() => window.print()}>Imprimir</Boton><Boton clase="claro" icono="copiar" onClick={() => copiar(url)}>Copiar enlace</Boton></div></section>;
}

function Cuentas({ s, aj, u, ir }) {
  const [m, setM] = useState(mesDe()), l = useVer((f) => db.lista("orders", [["storeOwner", "==", u.uid], ["mes", "==", m]], f), [u.uid, m]), pct = pctVigente(s);
  const mios = (l || []).filter((o) => o.store === s.id), hechos = mios.filter((o) => o.estado === "completado"), hoy = hechos.filter((o) => o.dia === diaDe());
  return <><div class="cifras"><div class="carta"><small>Vendido hoy</small><b class="num">{usd(hoy.reduce((t, o) => t + o.subtotal, 0))}</b></div><div class="carta"><small>Vendido en el mes</small><b class="num">{usd(hechos.reduce((t, o) => t + o.subtotal, 0))}</b></div><div class="carta"><small>Pedidos del mes</small><b class="num">{hechos.length}</b></div></div>
    <p class="carta">{Date.now() < s.gratisHasta ? <>Comercio fundador: <b>0% de comisión hasta el {new Date(s.gratisHasta).toLocaleDateString("es-VE")}</b>.</> : s.plan === "fijo" ? <>Plan fijo: <b>{usd(aj.mensualidad)} al mes</b>, sin comisión.</> : <>Pagas <b>{pct}%</b> solo por pedido entregado.</>}</p>
    <Saldo dueno={u.uid} cuenta={s.id} clase="tienda" nombre={s.nombre} aj={aj} />
    <section class="pila"><div class="fila entre"><h2>Historial</h2><input type="month" aria-label="Mes" value={m} style={{ width: "170px" }} onChange={(e) => e.currentTarget.value && setM(e.currentTarget.value)} /></div>{mios.length ? <div class="lista">{mios.sort((a, b) => b.creado - a.creado).map((o) => <FilaOrden key={o.id} o={o} quien="comercio" onClick={() => ir("orden", o.id)} />)}</div> : <p class="s">Sin pedidos en este mes.</p>}</section></>;
}
