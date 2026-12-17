import { useState, useMemo, useEffect } from "preact/hooks";
import { db } from "../datos/index.js";
import { Icono, Marca, Boton, Campo, Vacio, Cargando, Chips, Hoja, Cabeza, Estrellas, Mapa, Foto, useVer, toast, copiar } from "../ui.jsx";
import { CATEGORIAS } from "../config.js";
import { usd, bs, estaAbierto, kmVia, tarifa, PAGOS, SERVICIO, ETIQUETA, esNoche, kmT } from "../negocio.js";
import { crearPedido, crearCarrera } from "../servicios.js";
import { miUbicacion, pedirAvisos } from "../nativo.js";
import { ElegirPunto, Dinero, FilaOrden, Orden } from "./comunes.jsx";

const hora = (h) => { const [a, b] = h.split(":").map(Number); return `${a % 12 || 12}:${String(b).padStart(2, "0")} ${a < 12 ? "am" : "pm"}`; };

export function TarjetaTienda({ s, on }) {
  const ab = estaAbierto(s);
  return <button type="button" class={"tienda " + (ab ? "" : "cerrada")} onClick={on}><Foto src={s.logo} n={s.categoria} /><span class="llena"><b>{s.nombre}</b><br /><small>{s.descripcion}</small><br />
    <span class={"etq " + (ab ? "" : "gris")}>{ab ? "Abierto" : s.abierto ? `Abre a las ${hora(s.abre)}` : "Cerrado"}</span> <small>{[s.delivery && "Delivery", s.retiro && "Retiro"].filter(Boolean).join(" y ")}</small></span><Icono n="ir" t={20} /></button>;
}

function Via({ enLinea, aj }) {
  return <div class="via" role="img" aria-label={`${enLinea} choferes en línea entre ${aj.zonas.map((z) => z.nombre).join(" y ")}`}>
    <svg viewBox="0 0 400 40" preserveAspectRatio="none"><path d="M8 14C90 50 150 2 220 22S340 34 392 14" fill="none" stroke="#3d7a72" stroke-width="3" stroke-dasharray="1 8" stroke-linecap="round" vector-effect="non-scaling-stroke" /></svg>
    <span class="p"><i style={{ color: "var(--sol)", fontStyle: "normal" }}>●</i> {aj.zonas[0].nombre}</span><span class="p">{aj.zonas[1]?.nombre} <i style={{ color: "var(--sol)", fontStyle: "normal" }}>●</i></span></div>;
}

export function Inicio({ c, ir }) {
  const { aj, yo, tiendas, activas } = c, pasajeros = aj.activos.moto || aj.activos.carro, hayCarrera = pasajeros || aj.activos.envio;
  const [cat, setCat] = useState("todo"), [q, setQ] = useState("");
  const enLinea = useVer((s) => db.lista("online", [["ts", ">=", Date.now() - 12 * 60000]], s, 100), []);
  const lista = useMemo(() => (tiendas || []).filter((s) => (cat === "todo" || s.categoria === cat) && (s.nombre + " " + s.descripcion).toLowerCase().includes(q.toLowerCase())).sort((a, b) => estaAbierto(b) - estaAbierto(a) || a.nombre.localeCompare(b.nombre)), [tiendas, cat, q]);
  const cats = CATEGORIAS.filter(([k]) => (tiendas || []).some((s) => s.categoria === k));
  return <><div class="frente"><div class="fila"><Marca /><h1 style={{ flex: 1, fontSize: "1.35rem" }}>Urao</h1><small class="num">BCV {aj.tasa.toLocaleString("es-VE")}</small></div>
    <h1>{yo ? `¿Qué necesitas, ${yo.nombre.split(" ")[0]}?` : "¿Qué necesitas hoy?"}</h1>
    <div class="dosmodos"><button type="button" class="modo" onClick={() => ir("mapa")}><Icono n="bolsa" t={30} /><span><b>Pedir algo</b><small>Comida, bodega, farmacia</small></span></button>
      {hayCarrera && <button type="button" class="modo sol" onClick={() => ir("carrera")}><Icono n={pasajeros ? "moto" : "envio"} t={30} /><span><b>{pasajeros ? "Pedir carrera" : "Enviar paquete"}</b><small>{["moto", "carro", "envio"].filter((k) => aj.activos[k]).map((k) => SERVICIO[k]).join(", ")}</small></span></button>}</div>
    <Via aj={aj} enLinea={enLinea?.length || 0} /><small>{enLinea === undefined ? "" : enLinea.length ? `${enLinea.length} ${enLinea.length === 1 ? "chofer" : "choferes"} en línea ahora` : "No hay choferes en línea ahora mismo"}</small></div>
    <main>
      {activas.map((o) => <button type="button" key={o.id} class="carta alerta fila entre" style={{ textAlign: "left" }} onClick={() => ir("orden", o.id)}><span><b>{o.tipo === "carrera" ? `Tu ${SERVICIO[o.servicio].toLowerCase()}` : o.storeNombre}</b><br /><small>{ETIQUETA[o.estado]}</small></span><span class="btn sol chico">Ver</span></button>)}
      <label class="fila" style={{ position: "relative" }}><span style={{ position: "absolute", left: "13px", color: "var(--suave)", display: "flex" }}><Icono n="buscar" t={20} /></span><input type="search" style={{ paddingLeft: "42px" }} value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Buscar un negocio" aria-label="Buscar un negocio" /></label>
      {cats.length > 1 && <Chips v={cat} on={setCat} ops={[["todo", "Todos"], ...cats.map(([k, t]) => [k, t, k])]} />}
      {tiendas === undefined ? <Cargando /> : lista.length ? <div class="pila">{lista.map((s) => <TarjetaTienda key={s.id} s={s} on={() => ir("tienda", s.id)} />)}</div>
        : <Vacio icono="tienda" t={q ? "No encontramos ese negocio" : "Todavía no hay comercios aquí"}>{q ? "Prueba con otro nombre o categoría." : "¿Tienes un negocio? Regístralo desde Cuenta."}</Vacio>}
    </main></>;
}

export function MapaTiendas({ c, ir }) {
  const [s, set] = useState(null);
  return <><Cabeza t="Negocios en el mapa" /><div style={{ position: "relative", flex: 1, marginBottom: "60px" }}>
    <Mapa aj={c.aj} zonas zoom={14} centro={c.aj.zonas[0]} alto="calc(100dvh - 130px)" puntos={(c.tiendas || []).map((t) => ({ lat: t.lat, lng: t.lng, etiqueta: t.nombre, tipo: estaAbierto(t) ? "" : "cerrada", on: () => set(t) }))} />
    {s && <div style={{ position: "absolute", bottom: "26px", left: "12px", right: "12px", zIndex: 900 }}><TarjetaTienda s={s} on={() => ir("tienda", s.id)} /></div>}</div></>;
}

export function Tienda({ id, c, ir, atras }) {
  const s = useVer((f) => db.ver(`stores/${id}`, f), [id]), ps = useVer((f) => db.lista(`stores/${id}/products`, [], f), [id]), rs = useVer((f) => db.lista("resenas", [["store", "==", id]], f, 60), [id]);
  const { carrito, setCarrito } = c, cant = (p) => (carrito.store === id && carrito.items.find((i) => i.id === p.id)?.cant) || 0;
  const [aviso, setAviso] = useState(null), [q, setQ] = useState("");
  if (s === undefined || ps === undefined) return <><Cabeza t="" atras={atras} /><Cargando /></>;
  if (!s) return <><Cabeza t="Negocio no disponible" atras={atras} /><Vacio icono="tienda" t="Este negocio no está publicado">Busca otro en el inicio.</Vacio></>;
  const poner = (p, n) => {
    if (carrito.store && carrito.store !== id && carrito.items.length) return setAviso(p);
    const items = (carrito.store === id ? carrito.items : []).filter((i) => i.id !== p.id); if (n > 0) items.push({ id: p.id, nombre: p.nombre, precio: p.precio, cant: Math.min(n, 50) });
    setCarrito({ store: items.length ? id : null, items });
  };
  const ab = estaAbierto(s), visibles = ps.filter((p) => p.disponible && p.nombre.toLowerCase().includes(q.toLowerCase())).sort((a, b) => (a.orden || 0) - (b.orden || 0)), secs = [...new Set(visibles.map((p) => p.seccion || "Productos"))];
  const n = carrito.store === id ? carrito.items.reduce((t, i) => t + i.cant, 0) : 0, sub = carrito.store === id ? carrito.items.reduce((t, i) => t + i.cant * i.precio, 0) : 0;
  return <><Cabeza t={s.nombre} atras={atras}><button type="button" class="redondo" aria-label="Compartir negocio" onClick={() => { const url = `${location.origin}${location.pathname}?tienda=${id}`; navigator.share ? navigator.share({ title: s.nombre, url }).catch(() => {}) : copiar(url); }}><Icono n="compartir" /></button></Cabeza>
    <main><section class="fila"><Foto src={s.logo} n={s.categoria} t="g" /><div class="llena"><p>{s.descripcion}</p><span class={"etq " + (ab ? "" : "gris")}>{ab ? "Abierto" : "Cerrado"}</span> <small>{hora(s.abre)} a {hora(s.cierra)}</small>{rs?.length > 0 && <div class="fila"><Estrellas v={rs.reduce((t, r) => t + r.estrellas, 0) / rs.length} /><small>{rs.length} {rs.length === 1 ? "opinión" : "opiniones"}</small></div>}</div></section>
      <div class="fila"><span class="llena"><Icono n="pin" t={16} /> {s.referencia}<br /><small>Preparación: {s.prep} min aprox.{s.minimo ? ` Pedido mínimo ${usd(s.minimo)}.` : ""}</small></span><a class="btn claro chico" target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`}>Cómo llegar</a></div>
      {!ab && <p class="carta alerta">Este negocio está cerrado. Puedes ver el menú y pedir cuando abra.</p>}
      {ps.length > 12 && <input type="search" placeholder={`Buscar en ${s.nombre}`} aria-label="Buscar producto" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
      {!visibles.length && <Vacio icono="bolsa" t="Sin productos por ahora">El negocio todavía está cargando su lista.</Vacio>}
      {secs.map((x) => <section class="pila" key={x}><h2>{x}</h2><div class="lista">{visibles.filter((p) => (p.seccion || "Productos") === x).map((p) => <div class="fila" key={p.id}>{p.foto && <Foto src={p.foto} />}<span class="llena"><b>{p.nombre}</b>{p.desc && <><br /><small>{p.desc}</small></>}<br /><Dinero c={p.precio} tasa={c.aj.tasa} /></span>
        {ab && <div class="cant">{cant(p) > 0 && <><button type="button" aria-label={`Quitar un ${p.nombre}`} onClick={() => poner(p, cant(p) - 1)}><Icono n="menos" t={18} /></button><b class="num">{cant(p)}</b></>}<button type="button" aria-label={`Agregar ${p.nombre}`} onClick={() => poner(p, cant(p) + 1)}><Icono n="mas" t={18} /></button></div>}</div>)}</div></section>)}
      {rs?.some((r) => r.comentario) && <section class="pila"><h2>Opiniones</h2><div class="lista">{rs.filter((r) => r.comentario).slice(0, 8).map((r) => <div key={r.id}><div class="fila"><b>{r.nombre}</b><Estrellas v={r.estrellas} /></div><small>{r.comentario}</small></div>)}</div></section>}
    </main>
    {n > 0 && ab && <div class="barra"><Boton clase="todo" onClick={() => ir("pagar", id)}>Ver pedido ({n}) <span class="num">{usd(sub)}</span></Boton></div>}
    {aviso && <Hoja t="¿Empezar otro pedido?" cerrar={() => setAviso(null)}><p>Ya tienes productos de otro negocio. Cada pedido es de un solo negocio.</p><Boton clase="todo" onClick={() => { setCarrito({ store: id, items: [{ id: aviso.id, nombre: aviso.nombre, precio: aviso.precio, cant: 1 }] }); setAviso(null); }}>Vaciar y empezar aquí</Boton><Boton clase="todo claro" onClick={() => setAviso(null)}>Dejarlo como está</Boton></Hoja>}</>;
}

export function Pagar({ id, c, ir, atras }) {
  const { aj, u, yo, carrito, setCarrito } = c, s = useVer((f) => db.ver(`stores/${id}`, f), [id]);
  const [modo, setModo] = useState(null), [dest, setDest] = useState(yo?.direcciones?.[0] || null), [elegir, setElegir] = useState(false), [pago, setPago] = useState(null), [nota, setNota] = useState(""), lleva = (x) => x.delivery && (x.deliveryPropio || aj.activos.delivery);
  useEffect(() => { if (s && !modo) setModo(lleva(s) || !s.retiro ? "delivery" : "retiro"); }, [s]);
  if (!s || !modo) return <Cargando />;
  const sub = carrito.items.reduce((t, i) => t + i.cant * i.precio, 0), app = modo === "delivery" && !s.deliveryPropio;
  const km = dest ? kmVia(s, dest, aj) : 0, envio = modo === "retiro" ? 0 : s.deliveryPropio ? s.envioPropio : dest ? tarifa("delivery", km, aj) : 0;
  const metodos = s.metodos.filter((m) => !(app && m === "efectivo") && !(modo === "delivery" && m === "punto")), elegido = metodos.includes(pago) ? pago : metodos[0];
  const falta = modo === "delivery" && !lleva(s) ? "El delivery está en pausa" : !estaAbierto(s) ? "El negocio cerró" : sub < (s.minimo || 0) ? `Faltan ${usd(s.minimo - sub)} para el mínimo` : modo === "delivery" && !dest ? "Elige dónde entregar" : !elegido ? "Este negocio solo recibe efectivo: elige retirar" : "";
  if (!carrito.items.length) return <><Cabeza t="Tu pedido" atras={atras} /><Vacio icono="bolsa" t="Tu pedido está vacío">Vuelve al negocio y agrega productos.</Vacio></>;
  return <><Cabeza t={s.nombre} atras={atras} /><main>
    <div class="lista">{carrito.items.map((i) => <div class="total" key={i.id}><span>{i.cant} × {i.nombre}</span><span class="num">{usd(i.cant * i.precio)}</span></div>)}</div>
    <section class="pila"><h2>¿Cómo lo quieres?</h2>{lleva(s) && <button type="button" class={"radio " + (modo === "delivery" ? "on" : "")} aria-pressed={modo === "delivery"} onClick={() => setModo("delivery")}><Icono n="moto" /><span class="llena"><b>Que me lo lleven</b><br /><small>{s.deliveryPropio ? `Lo lleva el negocio, ${usd(s.envioPropio)}` : "Lo lleva un motorizado de Urao"}</small></span></button>}
      {s.retiro && <button type="button" class={"radio " + (modo === "retiro" ? "on" : "")} aria-pressed={modo === "retiro"} onClick={() => setModo("retiro")}><Icono n="bolsa" /><span class="llena"><b>Lo retiro yo</b><br /><small>Te avisamos cuando esté listo, sin costo</small></span></button>}</section>
    {modo === "delivery" && <section class="pila"><h2>Entregar en</h2><button type="button" class="radio" onClick={() => setElegir(true)}><Icono n="pin" /><span class="llena">{dest ? <><b>{dest.nombre || dest.ref}</b><br /><small>{dest.nombre ? dest.ref : ""} {kmT(km)} km aprox.</small></> : <b>Elegir en el mapa</b>}</span><Icono n="ir" t={18} /></button></section>}
    <section class="pila"><h2>Pago de los productos</h2>{metodos.map((m) => <button type="button" key={m} class={"radio " + (elegido === m ? "on" : "")} aria-pressed={elegido === m} onClick={() => setPago(m)}><Icono n={m === "efectivo" ? "billete" : "dinero"} /><span class="llena"><b>{PAGOS[m]}</b>{m === "pago_movil" && <><br /><small>Verás los datos del negocio al enviar el pedido</small></>}</span></button>)}
      {app && s.metodos.includes("efectivo") && <p class="s">Con motorizado, los productos se pagan antes al negocio. El efectivo queda para retiros.</p>}</section>
    <Campo t="Nota para el negocio"><input value={nota} maxLength={200} onInput={(e) => setNota(e.currentTarget.value)} placeholder="Sin cebolla, por favor" /></Campo>
    <section class="carta pila"><div class="total"><span>Productos</span><span class="num">{usd(sub)}</span></div>{modo === "delivery" && <div class="total"><span>Delivery{app && esNoche() ? " (tarifa nocturna)" : ""}{app && <><br /><small>Se paga al motorizado al recibir</small></>}</span><span class="num">{usd(envio)}</span></div>}<div class="total g"><span>Total</span><Dinero c={sub + envio} tasa={aj.tasa} /></div></section>
  </main><div class="barra"><Boton clase="todo sol" disabled={!!falta} onClick={async () => { if (!u || !yo) return ir("entrar"); const oid = await crearPedido({ u, yo, store: s, items: carrito.items, modo, destino: dest && { lat: dest.lat, lng: dest.lng, ref: dest.ref }, pago: elegido, nota, aj }); pedirAvisos(); setCarrito({ store: null, items: [] }); ir("orden", oid, true); }}>{falta || (u ? `Enviar pedido ${usd(sub + envio)}` : "Entrar y enviar pedido")}</Boton></div>
    {elegir && <ElegirPunto t="¿Dónde lo entregamos?" aj={aj} inicial={dest} guardadas={yo?.direcciones} cerrar={() => setElegir(false)} on={(p) => { setDest(p); setElegir(false); }} />}</>;
}

export function Carrera({ c, ir, atras }) {
  const { aj, u, yo } = c, serv = ["moto", "carro", "envio"].filter((k) => aj.activos[k]), [a, setA] = useState(null), [b, setB] = useState(null), [cual, setCual] = useState(null), [sv, setSv] = useState(serv[0]), [pago, setPago] = useState("efectivo"), [nota, setNota] = useState("");
  const enLinea = useVer((s) => db.lista("online", [["ts", ">=", Date.now() - 12 * 60000]], s, 100), []);
  const km = a && b ? kmVia(a, b, aj) : 0, hay = (t) => (enLinea || []).filter((x) => x.tipo === t).length;
  return <><Cabeza t={serv.length === 1 && sv === "envio" ? "Enviar paquete" : "Pedir carrera"} atras={atras} /><main>
    <div class="lista"><button type="button" class="fila" onClick={() => setCual("a")}><span style={{ color: "var(--laguna)" }}><Icono n="pin" /></span><span class="llena"><small>Te buscan en</small><br /><b>{a?.ref || "Elige dónde estás"}</b></span><Icono n="ir" t={18} /></button>
      <button type="button" class="fila" onClick={() => setCual("b")}><span style={{ color: "var(--mal)" }}><Icono n="pin" /></span><span class="llena"><small>Vas a</small><br /><b>{b?.ref || "Elige tu destino"}</b></span><Icono n="ir" t={18} /></button></div>
    {a && b && <Mapa aj={aj} centro={a} puntos={[{ ...a, etiqueta: "Salida" }, { ...b, tipo: "destino", etiqueta: "Destino" }]} linea={[a, b]} alto="200px" />}
    <section class="pila"><h2>{a && b ? `${kmT(km)} km aprox.` : "Servicio"}</h2>{serv.map((k) => { const t = k === "carro" ? "carro" : "moto"; return <button type="button" key={k} class={"radio " + (sv === k ? "on" : "")} aria-pressed={sv === k} onClick={() => setSv(k)}><Icono n={k} /><span class="llena"><b>{SERVICIO[k]}</b><br /><small>{k === "moto" ? "Una persona, con casco" : k === "carro" ? "Hasta 4 personas" : "Llevamos tu paquete en moto"}. {hay(t) ? `${hay(t)} en línea` : "Sin choferes ahora"}</small></span><span style={{ textAlign: "right" }}>{a && b ? <Dinero c={tarifa(k, km, aj)} tasa={aj.tasa} /> : <small>desde {usd(tarifa(k, 0, aj))}</small>}</span></button>; })}</section>
    {esNoche() && <p class="s"><Icono n="luna" t={15} /> Tarifa nocturna: {aj.recargoNoche}% más de 9 pm a 6 am. Ya está incluida.</p>}
    <section class="pila"><h2>Pago al chofer</h2><Chips v={pago} on={setPago} ops={[["efectivo", "Efectivo", "billete"], ["pago_movil", "Pago móvil", "dinero"]]} /></section>
    <Campo t={sv === "envio" ? "¿Qué enviamos y quién recibe?" : "Nota para el chofer"}><input value={nota} maxLength={200} onInput={(e) => setNota(e.currentTarget.value)} placeholder={sv === "envio" ? "Un sobre, lo recibe María, 0414…" : "Llevo un bolso grande"} /></Campo>
    {sv === "envio" && <p class="s">No se aceptan dinero, armas, sustancias ilegales ni objetos que no puedas mostrar.</p>}
  </main><div class="barra"><Boton clase="todo sol" disabled={!a || !b || km < 0.1 || (sv === "envio" && nota.trim().length < 5)} onClick={async () => { if (!u || !yo) return ir("entrar"); const id = await crearCarrera({ u, yo, servicio: sv, origen: { lat: a.lat, lng: a.lng, ref: a.ref }, destino: { lat: b.lat, lng: b.lng, ref: b.ref }, pago, nota, aj }); pedirAvisos(); ir("orden", id, true); }}>{a && b ? `Pedir ${SERVICIO[sv].toLowerCase()} por ${usd(tarifa(sv, km, aj))}` : "Elige salida y destino"}</Boton></div>
    {cual && <ElegirPunto key={cual} t={cual === "a" ? "¿Dónde te buscamos?" : "¿A dónde vas?"} aj={aj} inicial={cual === "a" ? a : b} guardadas={yo?.direcciones} cerrar={() => setCual(null)} on={(p) => { (cual === "a" ? setA : setB)(p); setCual(null); }} />}</>;
}

export function Historial({ c, ir }) {
  const [m, setM] = useState(() => new Date().toISOString().slice(0, 7));
  const l = useVer((s) => (c.u ? db.lista("orders", [["cliente", "==", c.u.uid], ["mes", "==", m]], s) : s([])), [c.u?.uid, m]);
  return <><Cabeza t="Tus pedidos y viajes"><input type="month" aria-label="Mes" value={m} onChange={(e) => e.currentTarget.value && setM(e.currentTarget.value)} style={{ width: "170px" }} /></Cabeza><main>{l === undefined ? <Cargando /> : l.length ? <div class="lista">{l.sort((a, b) => b.creado - a.creado).map((o) => <FilaOrden key={o.id} o={o} onClick={() => ir("orden", o.id)} />)}</div> : <Vacio icono="recibo" t="Nada por aquí este mes">Cuando pidas algo o tomes una carrera, la verás aquí.</Vacio>}</main></>;
}
export const VerOrden = ({ id, rol, c, atras }) => <><Cabeza t={rol === "cliente" ? "Seguimiento" : "Servicio"} atras={atras} /><main><Orden id={id} rol={rol} yo={c.yo} u={c.u} aj={c.aj} atras={atras} /></main></>;
