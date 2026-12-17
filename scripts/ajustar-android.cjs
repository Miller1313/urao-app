// Ajusta el proyecto Android que genera Capacitor: permisos, ícono, firma y número de versión.
const fs = require("fs"), path = require("path"), res = "android/app/src/main/res";
const mf = "android/app/src/main/AndroidManifest.xml";
let x = fs.readFileSync(mf, "utf8");
for (const p of ["INTERNET", "ACCESS_NETWORK_STATE", "ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "FOREGROUND_SERVICE", "FOREGROUND_SERVICE_LOCATION", "POST_NOTIFICATIONS", "VIBRATE", "WAKE_LOCK"])
  if (!x.includes(`android.permission.${p}"`)) x = x.replace("</manifest>", `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
if (!x.includes("android.hardware.location.gps")) x = x.replace("</manifest>", `    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n</manifest>`);
if (!x.includes("<queries>")) x = x.replace("</manifest>", `    <queries>\n        <intent><action android:name="android.intent.action.VIEW" /><data android:scheme="https" /></intent>\n        <intent><action android:name="android.intent.action.DIAL" /></intent>\n    </queries>\n</manifest>`);
x = x.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
if (!x.includes("screenOrientation")) x = x.replace(/<activity\b/, '<activity\n            android:screenOrientation="portrait"');
fs.writeFileSync(mf, x);
for (const d of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
  const dir = path.join(res, "mipmap-" + d); fs.mkdirSync(dir, { recursive: true });
  for (const f of ["ic_launcher.png", "ic_launcher_round.png"]) fs.copyFileSync(`android-recursos/icon-${d}.png`, path.join(dir, f));
  fs.copyFileSync(`android-recursos/fg-${d}.png`, path.join(dir, "ic_launcher_foreground.png"));
}
fs.writeFileSync(path.join(res, "values/ic_launcher_background.xml"), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B3B3A</color>\n</resources>\n');
const g = "android/app/build.gradle", n = process.env.GITHUB_RUN_NUMBER || "1";
let b = fs.readFileSync(g, "utf8").replace(/versionCode \d+/, `versionCode ${n}`).replace(/versionName "[^"]*"/, `versionName "1.0.${n}"`);
if (process.env.FIRMA_CLAVE && !b.includes("signingConfigs")) b = b.replace(/buildTypes \{\s*release \{/, `signingConfigs {\n        release {\n            storeFile file("../../firma.jks")\n            storePassword System.getenv("FIRMA_CLAVE")\n            keyAlias "urao"\n            keyPassword System.getenv("FIRMA_CLAVE")\n        }\n    }\n    buildTypes {\n        release {\n            signingConfig signingConfigs.release`);
fs.writeFileSync(g, b);
console.log("Proyecto Android ajustado");
