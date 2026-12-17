// Lo que depende del teléfono: GPS, avisos con sonido y pantalla encendida.
import { Capacitor, registerPlugin } from "@capacitor/core";
export const esApp = Capacitor.isNativePlatform();
const Fondo = esApp ? registerPlugin("BackgroundGeolocation") : null;
const OPC = { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 };

export async function miUbicacion() {
  try {
    if (esApp) {
      const { Geolocation } = await import("@capacitor/geolocation");
      await Geolocation.requestPermissions();
      const p = await Geolocation.getCurrentPosition(OPC);
      return { lat: p.coords.latitude, lng: p.coords.longitude };
    }
    return await new Promise((ok, mal) => navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), mal, OPC));
  } catch { throw new Error("No pudimos leer tu GPS. Actívalo y da permiso, o mueve el mapa hasta tu punto."); }
}

// En Android abre un servicio en primer plano: sigue leyendo GPS y recibiendo servicios con la pantalla apagada.
export function seguirGPS(cb, error) {
  if (esApp) {
    let id = null, fin = false;
    Fondo.addWatcher({ backgroundTitle: "Urao: estás en línea", backgroundMessage: "Recibiendo servicios", requestPermissions: true, stale: false, distanceFilter: 25 },
      (p, e) => { if (e) error?.(new Error("Activa el GPS y da permiso de ubicación precisa a Urao en los ajustes del teléfono.")); else if (p) cb({ lat: p.latitude, lng: p.longitude }); })
      .then((x) => { id = x; if (fin) Fondo.removeWatcher({ id }); });
    return () => { fin = true; if (id) Fondo.removeWatcher({ id }); };
  }
  if (!navigator.geolocation) { error?.(new Error("Este navegador no tiene GPS.")); return () => {}; }
  const w = navigator.geolocation.watchPosition((p) => cb({ lat: p.coords.latitude, lng: p.coords.longitude }), () => error?.(new Error("No pudimos leer tu GPS. Da permiso de ubicación.")), OPC);
  return () => navigator.geolocation.clearWatch(w);
}

let audio;
export function despertarSonido() { try { audio ||= new AudioContext(); audio.resume(); } catch { /* sin sonido */ } }
addEventListener("pointerdown", despertarSonido, { once: true });
function tono() {
  if (!audio) return;
  [0, 0.22, 0.44].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = [660, 880, 1100][i]; o.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(0.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(0.4, audio.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.2);
    o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.21);
  });
}
export async function pedirAvisos() {
  try {
    if (esApp) { const { LocalNotifications: L } = await import("@capacitor/local-notifications"); await L.requestPermissions(); await L.createChannel({ id: "servicios", name: "Pedidos y servicios", importance: 5, vibration: true }); }
    else if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
  } catch { /* el usuario dijo que no */ }
}
export async function avisar(titulo, cuerpo) {
  tono(); navigator.vibrate?.([250, 120, 250]);
  try {
    if (esApp) { const { LocalNotifications: L } = await import("@capacitor/local-notifications"); await L.schedule({ notifications: [{ id: Date.now() % 1e9, title: titulo, body: cuerpo, channelId: "servicios" }] }); }
    else if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification(titulo, { body: cuerpo, icon: "./icono-192.png" });
  } catch { /* no hay avisos */ }
}
export async function pantallaEncendida() { try { const w = await navigator.wakeLock.request("screen"); return () => w.release(); } catch { return () => {}; } }
export async function botonAtras(cb) { if (!esApp) return; const { App } = await import("@capacitor/app"); App.addListener("backButton", () => { if (!cb()) App.minimizeApp(); }); }

export function comprimir(archivo, max = 480, calidad = 0.62) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onerror = () => mal(new Error("No se pudo leer esa imagen. Prueba con otra foto."));
    img.onload = () => {
      const e = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", calidad));
    };
    img.src = url;
  });
}
