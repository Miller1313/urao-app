# Urao

Pedidos, delivery y carreras para Lagunillas y San Juan de Lagunillas (Mérida, Venezuela). Web y APK de Android con el mismo código.

## Qué hace

- **Cliente**: ve negocios en lista o mapa, pide para retirar o con delivery, pide moto, carro o encomienda, sigue al chofer en el mapa y cierra con un código de 4 números.
- **Comercio**: recibe pedidos con sonido, carga productos uno a uno o pegando una lista, confirma pagos y llama a un motorizado.
- **Chofer**: se registra con documentos, se pone en línea, acepta servicios y ve sus ganancias.
- **Administrador**: aprueba comercios y choferes, cambia tarifas y tasa, revisa pagos y cobra comisiones por WhatsApp.

Sin configurar Firebase, la app abre en **modo demostración** con comercios ficticios. Con Firebase configurado, la demostración sigue disponible agregando `?demo` a la dirección.

## Ponerla a funcionar de verdad (una sola vez)

1. En [console.firebase.google.com](https://console.firebase.google.com) crea un proyecto nuevo.
2. **Authentication > Comenzar > Correo/contraseña**: actívalo. En **Configuración > Dominios autorizados** agrega `miller1313.github.io` y `app.urao.local`.
3. **Firestore Database > Crear base de datos**, modo producción. En la pestaña **Reglas** pega todo `firestore.rules` y publica.
4. **Configuración del proyecto > Tus apps > Web**: registra la app y copia `apiKey`, `authDomain`, `projectId` y `appId` en `src/config.js`. Esa configuración no es secreta: lo que protege los datos son las reglas.
5. Abre la app, crea tu cuenta y copia tu UID desde **Authentication > Usuarios**. En Firestore crea la colección `admins` con un documento cuyo ID sea ese UID y un campo `ok` = `true`.
6. Entra en **Cuenta > Administrador > Ajustes**, revisa tarifas, tasa y tus datos de cobro, y toca **Guardar ajustes**. Hasta que guardes una vez, nadie puede registrarse ni pedir.

## Compilar

Cada cambio en `main` prueba las cuentas y las reglas de seguridad, compila `Urao.apk` y lo publica en **Releases**. Si el repositorio es público y Pages está activo, también publica la web.

### Firma definitiva (antes de repartir el APK)

Sin firma propia se usa una de prueba, que puede perderse y obligaría a desinstalar para actualizar. Crea la tuya, guárdala en dos sitios y cárgala en **Settings > Secrets > Actions**:

```
keytool -genkeypair -keystore firma.jks -alias urao -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 firma.jks
```

`FIRMA_B64` = el texto del segundo comando. `FIRMA_CLAVE` = la clave que elegiste.

## Límites conocidos

- Los avisos suenan con la app abierta o, en el chofer, mientras está en línea (Android mantiene un servicio activo). Con la app cerrada del todo no llegan: eso requiere notificaciones push con un servidor.
- La distancia se calcula en línea recta por 1,35, no por la ruta exacta de la calle.
- El mapa usa OpenStreetMap, que es gratis pero no garantiza servicio para mucho tráfico. Se cambia en `config/app > mapa` sin recompilar.
- Los términos incluidos son un borrador: debe revisarlos un abogado.
