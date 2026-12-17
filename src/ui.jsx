import { createElement as h } from "preact";
import { useState, useEffect, useRef } from "preact/hooks";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { House, Map as Mapa_, ReceiptText, UserRound, Store, Motorbike as Bike, Car, Package, Search, ArrowLeft, Plus, Minus, X, MapPin, LocateFixed, Phone, MessageCircle, Star,
  Clock, Check, ChevronRight, Utensils, Sandwich, Croissant, ShoppingBasket, Pill, IceCreamCone, Beef, Hammer, Boxes, Wallet, Settings, Users, ChartColumn,
  Power, ShieldAlert, Share2, QrCode, Camera, Pencil, Trash2, LogOut, Navigation, ShoppingBag, Copy, Banknote, Moon, ListPlus } from "lucide";

const IC = { casa: House, mapa: Mapa_, recibo: ReceiptText, persona: UserRound, tienda: Store, moto: Bike, carro: Car, envio: Package, delivery: Bike, buscar: Search, atras: ArrowLeft, mas: Plus, menos: Minus,
  cerrar: X, pin: MapPin, gps: LocateFixed, tel: Phone, wa: MessageCircle, estrella: Star, reloj: Clock, check: Check, ir: ChevronRight, restaurante: Utensils, rapida: Sandwich,
  panaderia: Croissant, bodega: ShoppingBasket, farmacia: Pill, dulce: IceCreamCone, carniceria: Beef, ferreteria: Hammer, otro: Boxes, dinero: Wallet, ajustes: Settings, gente: Users,
  grafica: ChartColumn, encender: Power, sos: ShieldAlert, compartir: Share2, qr: QrCode, camara: Camera, editar: Pencil, borrar: Trash2, salir: LogOut, navegar: Navigation, bolsa: ShoppingBag,
  copiar: Copy, billete: Banknote, luna: Moon, lista: ListPlus };
export const Icono = ({ n, t = 22, lleno }) => (
  <svg width={t} height={t} viewBox="0 0 24 24" fill={lleno ? "currentColor" : "none"} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {IC[n].map(([tag, a], i) => h(tag, { key: i, ...a }))}
  </svg>
);

export const Marca = ({ t = 30 }) => (
  <svg width={t} height={t} viewBox="22 14 64 70" aria-hidden="true"><path d="M34 38v18a20 20 0 0 0 40 0V38" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" /><circle cx="34" cy="28" r="9" fill="var(--sol)" /><circle cx="74" cy="28" r="9" fill="var(--sol)" /></svg>
);

// --- avisos en pantalla ---
let poner = () => {};
export const toast = (m, tipo = "") => poner({ m, tipo, k: Math.random() });
export const fallo = (e) => toast(/permission|insufficient/i.test(e?.message || "") ? "No tienes permiso para hacer eso, o los datos cambiaron. Actualiza e intenta de nuevo." : e?.message || "Algo falló. Intenta de nuevo.", "mal");
export function Toasts() {
  const [x, set] = useState(null); poner = set;
  useEffect(() => { if (!x) return; const t = setTimeout(() => set(null), 4200); return () => clearTimeout(t); }, [x]);
  return <div class="toasts" role="status">{x && <div class={"toast " + x.tipo}>{x.m}</div>}</div>;
}

export function Boton({ onClick, children, clase = "", icono, disabled, ...r }) {
  const [oc, set] = useState(false), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  return <button type="button" class={"btn " + clase} disabled={disabled || oc} aria-busy={oc} {...r} onClick={async (e) => {
    const p = onClick?.(e); if (!p?.then) return;
    set(true); try { await p; } catch (er) { fallo(er); } finally { if (vivo.current) set(false); }
  }}>{icono && <Icono n={icono} t={20} />}{children}</button>;
}

export const Campo = ({ t, ayuda, error, children }) => <label class="campo"><span>{t}</span>{children}{(error || ayuda) && <small class={error ? "mal" : ""}>{error || ayuda}</small>}</label>;
export const Vacio = ({ icono, t, children }) => <div class="vacio"><Icono n={icono} t={34} /><b>{t}</b><p>{children}</p></div>;
export const Cargando = () => <div class="cargando" aria-label="Cargando"><i /><i /><i /></div>;
export const Chips = ({ ops, v, on }) => <div class="chips">{ops.map(([k, t, ic]) => <button type="button" key={k} class={v === k ? "on" : ""} aria-pressed={v === k} onClick={() => on(k)}>{ic && <Icono n={ic} t={17} />}{t}</button>)}</div>;
export const Interruptor = ({ t, d, v, on }) => <label class="interruptor"><span><b>{t}</b>{d && <small>{d}</small>}</span><input type="checkbox" role="switch" checked={v} onChange={(e) => on(e.currentTarget.checked)} /></label>;

export function Hoja({ t, cerrar, children }) {
  const r = useRef();
  useEffect(() => { const a = document.activeElement; r.current.focus(); const k = (e) => e.key === "Escape" && cerrar(); addEventListener("keydown", k); return () => { removeEventListener("keydown", k); a?.focus?.(); }; }, []);
  return <div class="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}><section class="hoja" role="dialog" aria-modal="true" aria-label={t} tabIndex={-1} ref={r}>
    <header><h2>{t}</h2><button type="button" class="redondo" aria-label="Cerrar" onClick={cerrar}><Icono n="cerrar" /></button></header>{children}</section></div>;
}
export const Cabeza = ({ t, atras, children }) => <header class="cabeza">{atras && <button type="button" class="redondo" aria-label="Volver" onClick={atras}><Icono n="atras" /></button>}<h1>{t}</h1>{children}</header>;
export const Estrellas = ({ v, on }) => <div class="estrellas">{[1, 2, 3, 4, 5].map((n) => on
  ? <button type="button" key={n} aria-label={`${n} de 5`} class={n <= v ? "on" : ""} onClick={() => on(n)}><Icono n="estrella" t={34} lleno={n <= v} /></button>
  : <span key={n} class={n <= Math.round(v) ? "on" : ""}><Icono n="estrella" t={15} lleno={n <= Math.round(v)} /></span>)}</div>;

// --- mapa ---
const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const marca = (m) => L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="mk ${m.tipo}">${m.etiqueta ? `<span>${esc(m.etiqueta)}</span>` : ""}</div>` });
export function Mapa({ aj, centro, zoom = 15, puntos = [], linea, onMover, alto, zonas }) {
  const el = useRef(), map = useRef(), capa = useRef(), mov = useRef(onMover); mov.current = onMover;
  useEffect(() => {
    const m = map.current = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([centro.lat, centro.lng], zoom);
    m.attributionControl.setPrefix(false);
    L.tileLayer(aj.mapa, { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
    if (zonas) {
      aj.zonas.forEach((z) => { L.circle([z.lat, z.lng], { radius: z.radio * 1000, color: "#0f8a7b", weight: 1.5, dashArray: "5 6", fillOpacity: 0.05, interactive: false }).addTo(m); });
    }
    capa.current = L.layerGroup().addTo(m);
    const zoomea = () => el.current?.classList.toggle("lejos", m.getZoom() < 15 && !!zonas); m.on("zoomend", zoomea); zoomea();
    m.on("moveend", () => { const c = m.getCenter(); mov.current?.({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }); });
    const ro = new ResizeObserver(() => m.invalidateSize({ pan: false })); ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); };
  }, []);
  const clave = JSON.stringify([puntos.map((p) => [p.lat, p.lng, p.tipo, p.etiqueta]), linea]);
  useEffect(() => {
    const c = capa.current; c.clearLayers();
    if (linea) L.polyline(linea.map((p) => [p.lat, p.lng]), { color: "#0b3b3a", weight: 4, opacity: 0.75, dashArray: "2 9" }).addTo(c);
    puntos.forEach((p) => { const k = L.marker([p.lat, p.lng], { icon: marca(p), keyboard: !!p.on, title: p.etiqueta || "" }).addTo(c); if (p.on) k.on("click", p.on); });
    if (!onMover && puntos.length > 1) map.current.fitBounds(L.latLngBounds(puntos.map((p) => [p.lat, p.lng])).pad(0.25), { maxZoom: 16, animate: false });
  }, [clave]);
  useEffect(() => { if (onMover && centro) { const c = map.current.getCenter(); if (Math.abs(c.lat - centro.lat) + Math.abs(c.lng - centro.lng) > 2e-5) map.current.setView([centro.lat, centro.lng], Math.max(map.current.getZoom(), 15)); } }, [centro.lat, centro.lng]);
  return <div class="mapa" style={alto ? { height: alto } : {}}><div class="lienzo" ref={el} />{onMover && <div class="mira" aria-hidden="true"><Icono n="pin" t={40} /></div>}</div>;
}
export function useVer(f, deps) { const [v, s] = useState(undefined); useEffect(() => { s(undefined); return f(s); }, deps); return v; }
export async function copiar(t) { try { await navigator.clipboard.writeText(t); toast("Copiado"); } catch { toast(t); } }
export const Foto = ({ src, n, t = "" }) => src ? <img class={"foto " + t} src={src} alt="" loading="lazy" /> : <div class={"foto sin " + t}><Icono n={n || "tienda"} t={26} /></div>;
