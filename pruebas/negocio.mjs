import assert from "node:assert/strict";
import * as N from "../src/negocio.js";
const aj = { factorVia: 1.35, recargoNoche: 20, tarifas: { moto: { min: 100, incluye: 2, km: 30 }, carro: { min: 200, incluye: 2, km: 50 } },
  zonas: [{ nombre: "Lagunillas", lat: 8.5043, lng: -71.39, radio: 4 }, { nombre: "San Juan", lat: 8.5053, lng: -71.345, radio: 3.5 }] };
const dia = new Date(2026, 11, 17, 12), noche = new Date(2026, 11, 17, 22);
assert.equal(N.tarifa("moto", 1, aj, dia), 100);
assert.equal(N.tarifa("moto", 6.7, aj, dia), 250);      // 100 + 4,7*30 = 241 -> 250
assert.equal(N.tarifa("moto", 1, aj, noche), 120);
assert.equal(N.tarifa("carro", 6.7, aj, dia), 440);     // 200 + 4,7*50 = 435 -> 440
assert.equal(N.tarifa("moto", 1, { ...aj, recargoNoche: 10 }, noche), 110); // sin error de coma flotante
assert.equal(N.comision(650, 7), 45);
assert.equal(N.zonaDe({ lat: 8.5049, lng: -71.344 }, aj).nombre, "San Juan");
assert.equal(N.zonaDe({ lat: 8.5916, lng: -71.1434 }, aj), null); // Mérida queda fuera
const km = N.kmVia(aj.zonas[0], aj.zonas[1], aj); assert.ok(km > 6 && km < 7.5, "pueblo a pueblo " + km);
assert.equal(N.aCentavos("4,50"), 450); assert.equal(N.aCentavos("$ 1.5"), 150);
assert.deepEqual(N.leerLista("Harina de maíz 1,30\nRefresco 1,5 L - 2,20\nAlgo sin precio\nPan $2"), [{ nombre: "Harina de maíz", precio: 130 }, { nombre: "Refresco 1,5 L", precio: 220 }, { error: "Algo sin precio" }, { nombre: "Pan", precio: 200 }]);
const t = { abierto: true, abre: "18:00", cierra: "01:00", dias: [5] };
assert.equal(N.estaAbierto(t, new Date(2026, 11, 18, 23)), true);  // viernes 11 pm
assert.equal(N.estaAbierto(t, new Date(2026, 11, 19, 0, 30)), true); // sábado 12:30 am, sigue la jornada del viernes
assert.equal(N.estaAbierto(t, new Date(2026, 11, 19, 20)), false);
assert.equal(N.pctVigente({ pct: 7, gratisHasta: Date.now() + 1e6 }), 0);
assert.equal(N.telWa("0414-1234567"), "584141234567"); assert.ok(N.telValido("0414 1234567")); assert.ok(!N.telValido("12345"));
console.log("Cuentas del negocio: todo bien. Lagunillas-San Juan:", km, "km; moto", N.usd(N.tarifa("moto", km, aj, dia)), "carro", N.usd(N.tarifa("carro", km, aj, dia)));
