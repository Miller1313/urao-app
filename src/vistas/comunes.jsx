import { useState, useEffect } from "preact/hooks";
import { db } from "../datos/index.js";
import { Hoja, Mapa, Boton, Campo, Icono, useVer, toast, Estrellas, fallo, Foto, copiar } from "../ui.jsx";
import { zonaDe, usd, bs, pasosDe, ETIQUETA, PAGOS, SERVICIO, FINALES, wa, kmRecto, kmT } from "../negocio.js";
import { miUbicacion } from "../nativo.js";
import * as S from "../servicios.js";
import { APP } from "../config.js";

export function ElegirPunto({ t, aj, inicial, guardadas = [], cerrar, on, refObligatoria = true }) {
  const [p, setP] = useState(inicial || { lat: aj.zonas[0].lat, lng: aj.zonas[0].lng }), [ref, setRef] = useState(inicial?.ref || "");
  const z = zonaDe(p, aj);
  return <Hoja t={t} cerrar={cerrar}>
    {guardadas.length > 0 && <div class="chips">{guardadas.map((g) => <button type="button" key={g.nombre} onClick={() => on(g)}><Icono n="pin" t={17} />{g.nombre}</button>)}</div>}
    <Mapa aj={aj} centro={p} zoom={16} onMover={(c) => setP(c)} alto="min(42dvh,340px)" />
    <div class="fila">
      <Boton clase="claro chico llena" icono="gps" onClick={async () => setP(await miUbicacion())}>Usar mi GPS</Boton>
      {aj.zonas.map((x) => <button type="button" key={x.nombre} class="btn claro chico" onClick={() => setP({ lat: x.lat, lng: x.lng })}>{x.nombre}</button>)}
    </div>
    {!z && <p class="carta mal">Ese punto está fuera de la zona de servicio. Mueve el mapa hacia {aj.zonas.map((x) => x.nombre).join(" o ")}.</p>}
    <Campo t="Referencia" ayuda="Calle, color de la casa, qué hay al lado. Así te encuentran a la primera."><input value={ref} maxLength={140} onInput={(e) => setRef(e.currentTarget.value)} placeholder="Casa azul, diagonal a la cancha" /></Campo>
    <Boton clase="todo" disabled={!z || (refObligatoria && ref.trim().length < 4)} onClick={() => on({ lat: p.lat, lng: p.lng, ref: ref.trim() || z.nombre })}>Confirmar punto</Boton>
  </Hoja>;
}

export const Dinero = ({ c, tasa }) => <span class="num">{usd(c)} <small>{bs(c, tasa)}</small></span>;

export function FilaOrden({ o, onClick, quien }) {
  return <button type="button" class="fila entre" onClick={onClick}>
    <span class="llena"><b>{o.tipo === "carrera" ? `${SERVICIO[o.servicio]} a ${o.destino.ref}` : quien === "comercio" ? o.clienteNombre : o.storeNombre}</b><br />
      <small>{new Date(o.creado).toLocaleString("es-VE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}, {ETIQUETA[o.estado].toLowerCase()}</small></span>
    <b class="num">{usd(quien === "chofer" ? S.montoChofer(o) : o.tipo === "carrera" ? o.precio : o.subtotal + o.envio)}</b></button>;
}

function Contacto({ nombre, tel, detalle, texto, foto, icono }) {
  return <div class="fila"><Foto src={foto} n={icono || "persona"} t="c" /><span class="llena"><b>{nombre}</b>{detalle && <><br /><small>{detalle}</small></>}</span>
    <a class="redondo" href={wa(tel, texto)} target="_blank" rel="noopener" aria-label={`Escribir a ${nombre} por WhatsApp`}><Icono n="wa" /></a><a class="redondo" href={`tel:${tel}`} aria-label={`Llamar a ${nombre}`}><Icono n="tel" /></a></div>;
}

function PedirPin({ t, ayuda, accion, boton }) {
  const [v, set] = useState("");
  return <div class="carta pila"><Campo t={t} ayuda={ayuda}><input inputMode="numeric" maxLength={4} value={v} onInput={(e) => set(e.currentTarget.value.replace(/\D/g, ""))} placeholder="0000" style={{ fontSize: "1.5rem", letterSpacing: ".3em", textAlign: "center" }} /></Campo>
    <Boton clase="todo sol" disabled={v.length !== 4} onClick={() => accion(v)}>{boton}</Boton></div>;
}

const MOTIVOS = { cliente: ["Me equivoqué", "Se tardan mucho", "Ya no lo necesito"], comercio: ["Se agotó un producto", "Estamos por cerrar", "El pago no aparece", "Fuera de nuestro alcance"], chofer: ["Problema con el vehículo", "No encuentro al cliente", "Emergencia personal"] };
function Cancelar({ quien, t = "Cancelar", accion }) {
  const [ver, set] = useState(false);
  return <><button type="button" class="btn peligro todo" onClick={() => set(true)}>{t}</button>
    {ver && <Hoja t="¿Cuál es el motivo?" cerrar={() => set(false)}><div class="pila">{MOTIVOS[quien].map((m) => <Boton key={m} clase="claro todo" onClick={async () => { await accion(m); set(false); }}>{m}</Boton>)}</div></Hoja>}</>;
}

// Detalle único de un pedido o carrera; cambia según quién lo mira.
export function Orden({ id, rol, yo, u, aj, atras }) {
  const o = useVer((s) => db.ver(`orders/${id}`, s), [id]);
  const pin = useVer((s) => (rol === "cliente" ? db.ver(`pins/${id}`, s) : s(null)), [id, rol]);
  const [cuenta, setCuenta] = useState(null), [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 20000); return () => clearInterval(t); }, []);
  const verPago = rol === "cliente" && o?.tipo === "pedido" && o.pago === "pago_movil";
  useEffect(() => { if (verPago) db.leer(`storePay/${o.store}`).then(setCuenta).catch(() => {}); }, [verPago]);
  if (o === undefined) return <div class="cargando"><i /><i /><i /></div>;
  if (o === null) return <div class="vacio"><b>No encontramos este servicio</b><p>Puede que otro chofer lo tomara.</p><Boton clase="claro" onClick={atras}>Volver</Boton></div>;
  const fin = FINALES.includes(o.estado), pasos = pasosDe(o), i = pasos.findIndex((p) => p[0] === o.estado), carrera = o.tipo === "carrera";
  const min = Math.floor((ahora - o.creado) / 60000), espera = !fin && ((o.estado === "nuevo" && min >= 8) || (o.buscaChofer && min >= 6));
  const hechoPor = { cliente: o.cliente === u.uid, comercio: o.storeOwner === u.uid, chofer: o.chofer === u.uid };
  const puntos = [{ ...o.origen, tipo: "origen", etiqueta: carrera ? "Recoger" : o.storeNombre }, o.destino && { ...o.destino, tipo: "destino", etiqueta: carrera ? "Destino" : "Entrega" }, o.pos && !fin && { ...o.pos, tipo: "chofer", etiqueta: o.choferInfo?.nombre?.split(" ")[0] }].filter(Boolean);
  const meta = o.chofer && (["asignado", "llego"].includes(o.estado) || (!carrera && o.estado !== "en_camino")) ? o.origen : o.destino;
  const compartir = `Voy en ${SERVICIO[o.servicio]} con ${APP}. Chofer: ${o.choferInfo?.nombre}, ${o.choferInfo?.modelo} ${o.choferInfo?.color}, placa ${o.choferInfo?.placa}. Salgo de ${o.origen.ref} hacia ${o.destino?.ref}.${o.pos ? ` Última ubicación: https://maps.google.com/?q=${o.pos.lat},${o.pos.lng}` : ""}`;

  return <div class="pila" style={{ gap: "14px" }}>
    <section class="pila"><h2 style={{ fontSize: "1.5rem" }}>{carrera ? ETIQUETA[o.estado] : o.estado === "listo" && o.modo === "retiro" ? "Listo para retirar" : ETIQUETA[o.estado]}</h2>
      {!fin || o.estado === "completado" ? <div class="pasos" role="img" aria-label={`Paso ${i + 1} de ${pasos.length}: ${pasos[i]?.[1]}`}>{pasos.map((p, k) => <i key={p[0]} class={k < i || o.estado === "completado" ? "on" : k === i ? "ahora" : ""} />)}</div> : <p class="carta mal">Motivo: {o.motivo || "sin detalle"}</p>}
      {o.buscaChofer && !carrera && <p class="s">Buscando motorizado para la entrega…</p>}
      {o.chofer && !carrera && ["preparando", "listo"].includes(o.estado) && <p class="s">{o.choferInfo.nombre} va a buscar el pedido al comercio.</p>}
      {espera && rol === "cliente" && <p class="carta alerta">{carrera || o.buscaChofer ? "Está tardando en aparecer un chofer. Puedes seguir esperando o cancelar sin costo." : "El comercio no ha respondido. Escríbele por WhatsApp o cancela sin costo."}</p>}
    </section>

    {rol === "cliente" && pin && !fin && o.estado !== "en_curso" && <section class="carta fila entre"><span class="llena"><b>Tu código</b><br /><small>{carrera ? "Díselo al chofer al subir, cuando confirmes la placa." : o.modo === "retiro" ? "Dilo en el local al retirar." : "Dáselo a quien te entregue, solo con el pedido en la mano."}</small></span><span class="pin">{pin.pin}</span></section>}

    {o.destino && <Mapa aj={aj} centro={o.origen} puntos={puntos} linea={[o.origen, o.destino]} />}
    {o.pos && !fin && rol !== "chofer" && meta && <p class="s">A {kmT(kmRecto(o.pos, meta))} km en línea recta. Ubicación de hace {Math.max(0, Math.round((ahora - o.pos.ts) / 60000))} min.</p>}

    {rol === "chofer" && hechoPor.chofer && !fin && meta && <a class="btn claro todo" target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${meta.lat},${meta.lng}`}><Icono n="navegar" />Navegar {meta === o.origen ? (carrera ? "a recoger" : "al comercio") : "al destino"}</a>}

    {(o.choferInfo && rol !== "chofer") || rol !== "cliente" || (rol === "cliente" && !carrera) ? <section class="carta pila">
      {rol !== "chofer" && o.choferInfo && <Contacto nombre={o.choferInfo.nombre} tel={o.choferInfo.tel} foto={o.choferInfo.foto} icono={o.choferInfo.tipo} detalle={`${o.choferInfo.modelo} ${o.choferInfo.color}, placa ${o.choferInfo.placa}`} texto={`Hola, te escribo por el servicio de ${APP}.`} />}
      {rol !== "cliente" && !fin && (rol !== "chofer" || hechoPor.chofer) && <Contacto nombre={o.clienteNombre} tel={o.clienteTel} detalle="Cliente" texto={`Hola ${o.clienteNombre}, te escribo por tu ${carrera ? "carrera" : "pedido"} de ${APP}.`} />}
      {rol !== "comercio" && !carrera && <Contacto nombre={o.storeNombre} tel={o.storeTel} icono="tienda" detalle={o.origen.ref} texto={rol === "cliente" ? `Hola, hice un pedido por ${APP} a nombre de ${o.clienteNombre}: ${o.items.map((x) => `${x.cant} ${x.nombre}`).join(", ")}. Total ${usd(o.subtotal)}.` : `Hola, voy a retirar el pedido de ${o.clienteNombre}.`} />}
    </section> : null}

    <section class="carta pila">
      {o.destino && <><p><small>{carrera ? "Recoger en" : "Sale de"}</small><br />{o.origen.ref}</p><p><small>{carrera ? "Llevar a" : "Entregar en"}</small><br />{o.destino.ref} <small>({kmT(o.km)} km aprox.)</small></p></>}
      {o.items.map((x) => <div class="total" key={x.id}><span>{x.cant} × {x.nombre}</span><span class="num">{usd(x.precio * x.cant)}</span></div>)}
      {o.nota && <p class="carta alerta">Nota: {o.nota}</p>}
      {!carrera && o.modo === "delivery" && <div class="total s"><span>Delivery</span><span class="num">{usd(o.envio)}</span></div>}
      <div class="total g"><span>Total</span><Dinero c={carrera ? o.precio : o.subtotal + o.envio} tasa={o.tasa} /></div>
      <p class="s">{carrera ? `Se paga al chofer: ${PAGOS[o.pago].toLowerCase()}.` : `Productos: ${PAGOS[o.pago].toLowerCase()} al comercio.${o.modo === "delivery" && !o.entregaPropia ? ` El delivery (${usd(o.envio)}) se le paga al motorizado al recibir.` : ""}`}</p>
      {o.pagoRef && <p>Referencia del pago móvil: <b class="num">{o.pagoRef}</b> {o.pagoOk && <span class="etq">Confirmado</span>}</p>}
    </section>

    {verPago && !fin && !o.pagoOk && <PagoMovil o={o} cuenta={cuenta} />}

    {/* ---- acciones ---- */}
    {rol === "comercio" && hechoPor.comercio && !fin && <AccionesComercio o={o} />}
    {rol === "chofer" && !o.chofer && o.buscaChofer && <p class="s">Acéptalo desde la lista de servicios.</p>}
    {rol === "chofer" && hechoPor.chofer && !fin && <AccionesChofer o={o} atras={atras} />}
    {rol === "cliente" && carrera && o.chofer && !fin && <div class="dos"><a class="btn claro" target="_blank" rel="noopener" href={wa("", compartir)}><Icono n="compartir" />Compartir viaje</a><a class="btn peligro" href="tel:911"><Icono n="sos" />Emergencia 911</a></div>}
    {rol === "cliente" && (o.estado === "nuevo" || ["buscando", "asignado", "llego"].includes(o.estado)) && <Cancelar quien="cliente" accion={(m) => S.cancelar(o, "Cliente: " + m)} />}
    {rol === "cliente" && o.estado === "completado" && <Calificar o={o} u={u} yo={yo} />}
    {aj.soporte && <a class="s" style={{ textAlign: "center" }} href={wa(aj.soporte, `Necesito ayuda con el servicio ${o.id}`)} target="_blank" rel="noopener">¿Un problema? Escríbele a soporte</a>}
  </div>;
}

function PagoMovil({ o, cuenta }) {
  const [r, set] = useState(o.pagoRef || "");
  if (!cuenta?.telefono) return <p class="carta alerta">El comercio aún no cargó sus datos de pago móvil. Pídeselos por WhatsApp.</p>;
  const monto = o.subtotal + (o.entregaPropia ? o.envio : 0);
  return <section class="carta pila"><h3>Paga a {o.storeNombre}</h3>
    <div class="total"><span>{cuenta.banco}<br />{cuenta.telefono}<br />{cuenta.cedula}<br /><small>{cuenta.titular}</small></span><button type="button" class="redondo" aria-label="Copiar datos" onClick={() => copiar(`${cuenta.banco}\n${cuenta.telefono}\n${cuenta.cedula}\n${bs(monto, o.tasa)}`)}><Icono n="copiar" /></button></div>
    <p class="total g"><span>Monto</span><Dinero c={monto} tasa={o.tasa} /></p>
    <Campo t="Últimos números de la referencia"><input inputMode="numeric" maxLength={12} value={r} onInput={(e) => set(e.currentTarget.value.replace(/\D/g, ""))} /></Campo>
    <Boton clase="todo" disabled={r.length < 4 || r === o.pagoRef} onClick={async () => { await db.lote([["update", `orders/${o.id}`, { pagoRef: r }]]); toast("Referencia enviada al comercio"); }}>{o.pagoRef ? "Corregir referencia" : "Ya pagué, enviar referencia"}</Boton></section>;
}

function AccionesComercio({ o }) {
  const pm = o.pago === "pago_movil" && !o.pagoOk;
  return <div class="pila">
    {o.estado === "nuevo" && <Boton clase="todo sol" onClick={() => S.mover(o, "preparando")}>Aceptar y preparar</Boton>}
    {pm && o.pagoRef && <Boton clase="todo claro" icono="check" onClick={() => db.lote([["update", `orders/${o.id}`, { pagoOk: true }]])}>Ya vi el pago en mi banco</Boton>}
    {pm && <p class="s">{o.pagoRef ? "Confirma el pago en tu banco antes de entregar el pedido." : "El cliente aún no envía la referencia del pago móvil."}</p>}
    {o.estado === "preparando" && <Boton clase="todo sol" onClick={() => S.mover(o, "listo")}>Marcar como listo</Boton>}
    {o.modo === "delivery" && ["preparando", "listo"].includes(o.estado) && !o.chofer && !o.entregaPropia && (o.buscaChofer
      ? <Boton clase="todo claro" onClick={() => S.llevarYo(o)}>Dejar de buscar: lo llevo yo</Boton>
      : <div class="dos"><Boton icono="moto" onClick={() => S.buscarChofer(o)}>Pedir motorizado</Boton><Boton clase="claro" onClick={() => S.llevarYo(o)}>Lo llevo yo</Boton></div>)}
    {o.entregaPropia && !o.chofer && ["preparando", "listo"].includes(o.estado) && o.pago === "pago_movil" && <Boton clase="todo claro" icono="moto" onClick={() => S.buscarChofer(o)}>Mejor pedir un motorizado</Boton>}
    {o.entregaPropia && o.estado === "listo" && <Boton clase="todo sol" onClick={() => S.mover(o, "en_camino")}>Salió a entregar</Boton>}
    {((o.modo === "retiro" && o.estado === "listo") || (o.entregaPropia && o.estado === "en_camino")) && <PedirPin t="Código del cliente" ayuda="Pídeselo al entregar. Con eso el pedido queda cerrado." boton="Entregado" accion={(p) => S.completar(o, p)} />}
    {["nuevo", "preparando", "listo"].includes(o.estado) && <Cancelar quien="comercio" t={o.estado === "nuevo" ? "Rechazar pedido" : "Cancelar pedido"} accion={(m) => S.cancelar(o, "Comercio: " + m, o.estado === "nuevo" ? "rechazado" : "cancelado")} />}
  </div>;
}

function AccionesChofer({ o, atras }) {
  const c = o.tipo === "carrera";
  return <div class="pila">
    {o.estado === "asignado" && <Boton clase="todo sol" onClick={() => S.mover(o, "llego")}>Llegué al punto</Boton>}
    {o.estado === "llego" && <PedirPin t={o.servicio === "envio" ? "Código de quien entrega el paquete" : "Código del pasajero"} ayuda="Confirma que es la persona correcta." boton="Iniciar viaje" accion={(p) => S.iniciarViaje(o, p)} />}
    {o.estado === "en_curso" && <Boton clase="todo sol" onClick={() => S.completar(o)}>Terminar viaje y cobrar {usd(o.precio)}</Boton>}
    {!c && o.estado === "preparando" && <p class="carta alerta">El comercio todavía lo prepara. Ve acercándote.</p>}
    {!c && o.estado === "listo" && <Boton clase="todo sol" onClick={() => S.mover(o, "en_camino")}>Ya tengo el pedido</Boton>}
    {!c && o.estado === "en_camino" && <PedirPin t="Código del cliente" ayuda={`Cobra ${usd(o.envio)} (${bs(o.envio, o.tasa)}) de delivery y pide el código.`} boton="Entregado" accion={(p) => S.completar(o, p)} />}
    {["asignado", "llego", "preparando", "listo"].includes(o.estado) && <Cancelar quien="chofer" t="No puedo hacerlo" accion={async () => { await S.soltarTrabajo(o); toast("Servicio liberado para otro chofer"); atras(); }} />}
  </div>;
}

function Calificar({ o, u, yo }) {
  const [v, set] = useState(0), [c, setC] = useState("");
  if (o.calif) return <section class="carta fila entre"><b>Tu calificación</b><Estrellas v={o.calif} /></section>;
  return <section class="carta pila"><h3>¿Cómo estuvo?</h3><Estrellas v={v} on={set} />
    {v > 0 && <><input value={c} maxLength={300} onInput={(e) => setC(e.currentTarget.value)} placeholder="Comentario (opcional)" aria-label="Comentario" /><Boton onClick={() => S.calificar(o, u.uid, v, c, yo.nombre)}>Enviar</Boton></>}</section>;
}

// Saldo y pagos a la plataforma: igual para comercios y choferes.
export function Saldo({ dueno, cuenta, clase, nombre, aj, children }) {
  const s = useVer((f) => S.verSaldo(dueno, cuenta, f), [cuenta]);
  const pagos = useVer((f) => db.lista("pagos", [["dueno", "==", dueno], ["cuenta", "==", cuenta]], f), [cuenta]);
  const [ver, set] = useState(false), [m, setM] = useState(""), [r, setR] = useState("");
  if (!s || !pagos) return <div class="cargando"><i /><i /><i /></div>;
  const debe = Math.max(0, -s.saldo);
  return <div class="pila" style={{ gap: "16px" }}>
    <section class={"carta pila " + (debe >= aj.limiteDeuda ? "mal" : "")}><small>{s.saldo >= 0 ? "Saldo a favor" : "Comisiones por pagar"}</small><span class="grande">{usd(Math.abs(s.saldo))}</span><small>{bs(Math.abs(s.saldo), aj.tasa)}</small>
      {debe >= aj.limiteDeuda && <p>Llegaste al límite de {usd(aj.limiteDeuda)}. Ponte al día para seguir recibiendo servicios.</p>}
      <Boton onClick={() => { setM(debe ? (debe / 100).toFixed(2) : ""); set(true); }}>Reportar un pago</Boton></section>
    {children}
    <section class="pila"><h2>Comisiones pendientes</h2>{s.cargos.length ? <div class="lista">{s.cargos.sort((a, b) => b.creado - a.creado).slice(0, 60).map((c) => <div class="fila entre" key={c.id}><span>{c.concepto}<br /><small>{new Date(c.creado).toLocaleDateString("es-VE")}</small></span><b class="num">{usd(c.monto)}</b></div>)}</div> : <p class="s">No debes nada.</p>}</section>
    {pagos.length > 0 && <section class="pila"><h2>Tus pagos</h2><div class="lista">{pagos.sort((a, b) => b.creado - a.creado).map((p) => <div class="fila entre" key={p.id}><span><b class="num">{usd(p.monto)}</b><br /><small>Ref. {p.ref}, {new Date(p.creado).toLocaleDateString("es-VE")}</small></span><span class={"etq " + (p.estado === "pendiente" ? "sol" : p.estado === "rechazado" ? "mal" : "")}>{p.estado}</span></div>)}</div></section>}
    {ver && <Hoja t="Reportar un pago" cerrar={() => set(false)}>
      {aj.pago.telefono ? <div class="carta fila entre"><span>{aj.pago.banco}<br />{aj.pago.telefono}<br />{aj.pago.cedula}<br /><small>{aj.pago.titular}</small></span><button type="button" class="redondo" aria-label="Copiar" onClick={() => copiar(`${aj.pago.banco}\n${aj.pago.telefono}\n${aj.pago.cedula}`)}><Icono n="copiar" /></button></div> : <p class="carta alerta">Todavía no hay datos de pago cargados. Escribe a soporte.</p>}
      <Campo t="Monto en dólares" ayuda={Number(m.replace(",", ".")) > 0 ? "Son " + bs(Math.round(Number(m.replace(",", ".")) * 100), aj.tasa) : ""}><input inputMode="decimal" value={m} onInput={(e) => setM(e.currentTarget.value)} /></Campo>
      <Campo t="Referencia"><input inputMode="numeric" value={r} maxLength={20} onInput={(e) => setR(e.currentTarget.value)} /></Campo>
      <Boton clase="todo" disabled={!(Number(m.replace(",", ".")) > 0) || r.length < 4} onClick={async () => { await S.reportarPago({ dueno, cuenta, clase, nombre, monto: Math.round(Number(m.replace(",", ".")) * 100), ref: r }); set(false); toast("Pago enviado. Se acredita cuando lo confirmemos."); }}>Enviar</Boton>
    </Hoja>}
  </div>;
}
