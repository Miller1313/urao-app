// Pega aquí la configuración de TU proyecto de Firebase (Configuración del proyecto > Tus apps > Web).
// Mientras apiKey esté vacío, la app funciona en MODO DEMO con comercios ficticios.
export const firebaseConfig = {
  apiKey: "AIzaSyCjys7EBqEUcgcbDvMo8BjmRtVj1IgRyI0",
  authDomain: "urao-app.firebaseapp.com",
  projectId: "urao-app",
  appId: "1:105093177939:web:2df8594ce756e3ca7a9ca6",
};

export const APP = "Urao";
export const LEMA = "Lagunillas y San Juan, a un toque";

// Valores iniciales. Después se cambian desde Administrador > Ajustes, sin tocar el código.
// Todo el dinero se guarda en CENTAVOS de dólar (100 = $1,00).
export const AJUSTES = {
  tasa: 939.56, // Bs por dólar (BCV, 14/12/2026). Se actualiza en Ajustes.
  tasaFecha: 1797249600000,
  tarifas: {
    moto: { min: 100, incluye: 2, km: 30 },
    carro: { min: 200, incluye: 2, km: 50 },
    envio: { min: 100, incluye: 2, km: 30 },
    delivery: { min: 100, incluye: 2, km: 30 },
  },
  // Lo que está encendido. Sirve para lanzar por etapas y para apagar las carreras hasta tener los permisos.
  activos: { delivery: true, envio: true, moto: true, carro: true },
  recargoNoche: 20, // % de 9 pm a 6 am
  factorVia: 1.35, // la vía real es más larga que la línea recta
  pctTienda: 7,
  pctChofer: 10,
  mensualidad: 1200,
  limiteDeuda: 500,
  soporte: "",
  pago: { banco: "", telefono: "", cedula: "", titular: "" },
  mapa: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  zonas: [
    { nombre: "Lagunillas", lat: 8.5043, lng: -71.39, radio: 4 },
    { nombre: "San Juan", lat: 8.5053, lng: -71.345, radio: 3.5 },
  ],
};

export const CATEGORIAS = [
  ["restaurante", "Restaurantes"], ["rapida", "Comida rápida"], ["panaderia", "Panaderías"],
  ["bodega", "Bodegas"], ["farmacia", "Farmacias"], ["dulce", "Dulces y helados"],
  ["carniceria", "Carnes y verduras"], ["ferreteria", "Ferreterías"], ["otro", "Otros"],
];
