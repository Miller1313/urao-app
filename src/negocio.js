// Reglas del negocio: dinero en centavos, distancias, tarifas y estados. Sin dependencias: se puede probar con Node.
export const usd = (c) => "$" + (c / 100).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const bs = (c, tasa) => "Bs " + ((c / 100) * tasa).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const aCentavos = (t) => { const n = Number(String(t).replace(/[^\d.,]/g, "").replace(",", ".")); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };

export function kmRecto(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const kmVia = (a, b, aj) => Math.round(kmRecto(a, b) * aj.factorVia * 10) / 10;
export const kmT = (n) => n.toLocaleString("es-VE", { maximumFractionDigits: 1 });
export const esNoche = (f = new Date()) => f.getHours() >= 21 || f.getHours() < 6;

export function tarifa(servicio, km, aj, fecha = new Date()) {
  const t = aj.tarifas[servicio];
  let c = t.min + Math.max(0, km - t.incluye) * t.km;
  if (esNoche(fecha)) c *= 1 + aj.recargoNoche / 100;
  return Math.ceil(c / 10 - 1e-9) * 10; // se redondea a 10 centavos
}
export const comision = (monto, pct) => Math.floor((monto * pct) / 100); // igual que en las reglas de Firestore
export const pctVigente = (x, ahora = Date.now()) => (ahora < (x.gratisHasta || 0) ? 0 : x.pct);

export function zonaDe(p, aj) {
  const c = aj.zonas.map((z) => ({ ...z, d: kmRecto(p, z) })).sort((a, b) => a.d - b.d).find((z) => z.d <= z.radio);
  return c || null;
}
const minutos = (h) => { const [a, b] = (h || "0:0").split(":").map(Number); return a * 60 + b; };
export function estaAbierto(s, f = new Date()) {
  if (!s.abierto) return false;
  const m = f.getHours() * 60 + f.getMinutes(), a = minutos(s.abre), c = minutos(s.cierra);
  const dia = f.getDay(), ayer = (dia + 6) % 7, ds = s.dias || [0, 1, 2, 3, 4, 5, 6];
  if (a <= c) return ds.includes(dia) && m >= a && m <= c;
  return (ds.includes(dia) && m >= a) || (ds.includes(ayer) && m <= c); // cierra después de medianoche
}

export const FINALES = ["completado", "cancelado", "rechazado"];
export const PASOS = {
  retiro: [["nuevo", "Enviado"], ["preparando", "Preparando"], ["listo", "Listo para retirar"], ["completado", "Retirado"]],
  delivery: [["nuevo", "Enviado"], ["preparando", "Preparando"], ["listo", "Listo"], ["en_camino", "En camino"], ["completado", "Entregado"]],
  carrera: [["buscando", "Buscando chofer"], ["asignado", "Va por ti"], ["llego", "Te espera"], ["en_curso", "En viaje"], ["completado", "Llegaste"]],
};
export const pasosDe = (o) => PASOS[o.tipo === "carrera" ? "carrera" : o.modo];
export const ETIQUETA = { nuevo: "Esperando al comercio", preparando: "En preparación", listo: "Listo", en_camino: "En camino", buscando: "Buscando chofer",
  asignado: "El chofer va en camino", llego: "El chofer llegó", en_curso: "Viaje en curso", completado: "Completado", cancelado: "Cancelado", rechazado: "Rechazado" };
export const SERVICIO = { moto: "Moto", carro: "Carro", envio: "Encomienda" };
export const PAGOS = { pago_movil: "Pago móvil", efectivo: "Efectivo", punto: "Punto de venta", zelle: "Zelle" };

export const mesDe = (t = Date.now()) => { const f = new Date(t); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}`; };
export const diaDe = (t = Date.now()) => `${mesDe(t)}-${String(new Date(t).getDate()).padStart(2, "0")}`;
export const telWa = (t) => { const n = String(t || "").replace(/\D/g, ""); return n.startsWith("58") ? n : "58" + n.replace(/^0/, ""); };
export const wa = (tel, texto) => `https://wa.me/${tel ? telWa(tel) : ""}?text=${encodeURIComponent(texto)}`;
export const telValido = (t) => /^0(4\d{2}|2\d{2})\d{7}$/.test(String(t).replace(/\D/g, ""));

// "Arepa reina pepiada - 3,50" por línea -> productos
export function leerLista(texto) {
  return texto.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.*?)[\s\-–:=$]*\$?\s*(\d+(?:[.,]\d{1,2})?)\s*\$?$/);
    return m && m[1].trim() ? { nombre: m[1].trim().slice(0, 80), precio: aCentavos(m[2]) } : { error: l };
  });
}
