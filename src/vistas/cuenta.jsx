import { useState } from "preact/hooks";
import { db, auth, esDemo, hayFirebase } from "../datos/index.js";
import { Icono, Marca, Boton, Campo, Cabeza, Hoja, toast, copiar } from "../ui.jsx";
import { LEMA } from "../config.js";
import { telValido, wa } from "../negocio.js";
import { ElegirPunto } from "./comunes.jsx";

export function Entrar({ c, listo, atras }) {
  const [nuevo, setNuevo] = useState(true), [d, setD] = useState({ nombre: "", telefono: "", email: "", clave: "" }), [ok, setOk] = useState(false), [leer, setLeer] = useState(false);
  const set = (k) => (e) => setD({ ...d, [k]: e.currentTarget.value }), perfil = c.u && !c.yo;
  const falta = (nuevo || perfil) && (d.nombre.trim().length < 3 || !telValido(d.telefono) || !ok) || !perfil && (!d.email.includes("@") || d.clave.length < 6);
  const enviar = async () => {
    const email = (c.u?.email || d.email).trim().toLowerCase();
    if (perfil || nuevo) { const uid = perfil ? c.u.uid : await auth.registrar(email, d.clave); await db.lote([["set", `users/${uid}`, { nombre: d.nombre.trim(), telefono: d.telefono.replace(/\D/g, ""), email, direcciones: [], creado: Date.now() }]]); }
    else await auth.entrar(email, d.clave);
    listo();
  };
  return <><Cabeza t={perfil ? "Completa tus datos" : nuevo ? "Crea tu cuenta" : "Entra a tu cuenta"} atras={atras} /><main><div class="fila" style={{ color: "var(--tinta)" }}><Marca t={44} /><p>{LEMA}</p></div>
    {(nuevo || perfil) && <><Campo t="Nombre y apellido"><input autocomplete="name" value={d.nombre} maxLength={50} onInput={set("nombre")} /></Campo><Campo t="Teléfono con WhatsApp" error={d.telefono.length > 10 && !telValido(d.telefono) ? "Ejemplo: 0414 1234567" : ""}><input type="tel" autocomplete="tel" value={d.telefono} onInput={set("telefono")} placeholder="0414 1234567" /></Campo></>}
    {!perfil && <><Campo t="Correo"><input type="email" autocomplete="email" value={d.email} onInput={set("email")} /></Campo><Campo t="Clave" ayuda={nuevo ? "Mínimo 6 caracteres." : ""}><input type="password" autocomplete={nuevo ? "new-password" : "current-password"} value={d.clave} onInput={set("clave")} /></Campo></>}
    {(nuevo || perfil) && <div class="fila"><input id="acepto" type="checkbox" style={{ width: "24px", height: "24px", flex: "none" }} checked={ok} onChange={(e) => setOk(e.currentTarget.checked)} /><label for="acepto">Acepto los términos y el uso de mis datos para dar el servicio.</label></div>}
    <Boton clase="todo sol" disabled={falta} onClick={enviar}>{perfil ? "Guardar" : nuevo ? "Crear cuenta" : "Entrar"}</Boton>
    {!perfil && <Boton clase="todo claro" onClick={() => setNuevo(!nuevo)}>{nuevo ? "Ya tengo cuenta" : "Crear una cuenta nueva"}</Boton>}
    {!nuevo && <button type="button" class="s" style={{ minHeight: "44px", textDecoration: "underline" }} onClick={() => d.email.includes("@") ? auth.recuperar(d.email.trim()).then(() => toast("Te enviamos un correo para cambiar la clave.")).catch((e) => toast(e.message, "mal")) : toast("Escribe primero tu correo.", "mal")}>Olvidé mi clave</button>}
    <button type="button" class="s" style={{ minHeight: "44px", textDecoration: "underline" }} onClick={() => setLeer(true)}>Leer términos y privacidad</button>{leer && <Terminos cerrar={() => setLeer(false)} />}</main></>;
}

export function Cuenta({ c, ir, modo, setModo }) {
  const { u, yo, aj } = c, [dir, setDir] = useState(false), [nd, setNd] = useState(null), [nom, setNom] = useState("Casa"), [leer, setLeer] = useState(false);
  if (!u || !yo) return <Entrar c={c} listo={() => ir("inicio")} />;
  const Op = ({ k, i, t, s }) => modo === k ? null : <button type="button" class="fila" onClick={() => setModo(k)}><Icono n={i} /><span class="llena"><b>{t}</b><br /><small>{s}</small></span><Icono n="ir" t={18} /></button>;
  return <><Cabeza t="Cuenta" /><main><section class="carta"><h2>{yo.nombre}</h2><p class="s">{yo.telefono}<br />{yo.email}</p></section>
    <section class="pila"><h2>Cambiar de modo</h2><div class="lista"><Op k="cliente" i="persona" t="Pedir y viajar" s="Modo cliente" /><Op k="comercio" i="tienda" t={c.tieneTienda ? "Mi negocio" : "Registrar mi negocio"} s="Recibe pedidos y cobra directo" /><Op k="chofer" i="moto" t={c.esChofer ? "Manejar" : "Quiero manejar o repartir"} s="Moto o carro, a tu horario" />{c.admin && <Op k="admin" i="grafica" t="Administrador" s="Aprobar, cobrar y ajustar" />}</div></section>
    {modo === "cliente" && <section class="pila"><h2>Direcciones guardadas</h2>{yo.direcciones?.length > 0 && <div class="lista">{yo.direcciones.map((d, i) => <div class="fila" key={i}><Icono n="pin" /><span class="llena"><b>{d.nombre}</b><br /><small>{d.ref}</small></span><button type="button" class="redondo" aria-label={`Borrar ${d.nombre}`} onClick={() => db.lote([["update", `users/${u.uid}`, { direcciones: yo.direcciones.filter((_, k) => k !== i) }]])}><Icono n="borrar" t={18} /></button></div>)}</div>}<Boton clase="claro" icono="mas" onClick={() => setDir(true)}>Agregar dirección</Boton></section>}
    <div class="lista">{aj.soporte && <a class="fila" style={{ textDecoration: "none", color: "inherit" }} href={wa(aj.soporte, "Hola, necesito ayuda con Urao.")} target="_blank" rel="noopener"><Icono n="wa" />Soporte por WhatsApp</a>}<button type="button" class="fila" onClick={() => setLeer(true)}><Icono n="recibo" />Términos y privacidad</button><button type="button" class="fila" onClick={() => { setModo("cliente"); auth.salir(); }}><Icono n="salir" />Cerrar sesión</button></div></main>
    {dir && <ElegirPunto t="Nueva dirección" aj={aj} cerrar={() => setDir(false)} on={(p) => { setNd(p); setDir(false); }} />}
    {nd && <Hoja t="¿Cómo la llamamos?" cerrar={() => setNd(null)}><input aria-label="Nombre de la dirección" value={nom} maxLength={24} onInput={(e) => setNom(e.currentTarget.value)} /><Boton clase="todo" disabled={!nom.trim()} onClick={async () => { await db.lote([["update", `users/${u.uid}`, { direcciones: [...(yo.direcciones || []), { ...nd, nombre: nom.trim() }].slice(0, 8) }]]); setNd(null); }}>Guardar</Boton></Hoja>}{leer && <Terminos cerrar={() => setLeer(false)} />}</>;
}

// Borrador: que lo revise un abogado antes del lanzamiento comercial.
const Terminos = ({ cerrar }) => <Hoja t="Términos y privacidad" cerrar={cerrar}><div class="texto"><h3>Qué hacemos</h3><p>Urao conecta a clientes con comercios y choferes de Lagunillas y San Juan de Lagunillas.</p><h3>Pagos</h3><p>Pagas los productos al comercio y el transporte al chofer. Los precios están en dólares; los bolívares se calculan a la tasa mostrada al pedir.</p><h3>Cancelaciones</h3><p>Puedes cancelar sin costo mientras el comercio no haya aceptado o el viaje no haya empezado. Si ya pagaste, el comercio te devuelve el dinero.</p><h3>Seguridad</h3><p>Da tu código solo con el pedido en la mano o al subir al vehículo correcto. En moto, casco siempre. No se permiten alcohol ni tabaco a menores, armas ni sustancias ilegales.</p><h3>Tus datos</h3><p>Guardamos nombre, teléfono, correo, direcciones y servicios. El comercio y el chofer ven tu nombre, teléfono y punto de entrega para atenderte. La ubicación del chofer se comparte solo durante el servicio. No vendemos tus datos. Puedes pedir que borremos tu cuenta por soporte.</p></div></Hoja>;
