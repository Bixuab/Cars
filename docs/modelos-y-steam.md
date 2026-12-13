# Modelos finales y plan de Steam (solo investigación, nada comprado)

Precios vistos en diciembre de 2026. Pueden cambiar: revisar la licencia de cada uno antes de comprar.

## 1. Modelos de coches, motores e interiores

**Regla:** evitar cualquier modelo de una marca real (Toyota, Nissan, Hyundai, Tesla…). Aunque el modelo sea
"royalty free", la forma del coche y el logo son de la marca. Solo coches genéricos o inventados.

| Opción | Qué es | Precio | Licencia | ¿Steam comercial? |
|---|---|---|---|---|
| Kenney Car Kit | +40 coches low-poly, glTF | Gratis | CC0 (sin atribución) | Sí |
| Quaternius LowPoly Cars | Pack low-poly, Blend/OBJ/FBX | Gratis | CC0 | Sí |
| Unity Asset Store: Stylized Cars Pack | Coches estilizados | ~9,99 $ | Licencia Asset Store (vale fuera de Unity) | Sí, sin revender los archivos |
| Unity Asset Store: Low Poly Racing & City Cars (36) | 36 coches | ~7,50 $ | Licencia Asset Store | Sí |
| CGTrader: Low-Poly Retro Sports/City Car | Coche con interior y agujas | ~12 $ c/u | Royalty Free | Sí |
| CGTrader: 20 Cars Mega Pack | 20 coches | ~79,99 $ | Royalty Free | Sí |
| CGTrader: Cars Pack with Interior | Interiores con volante y agujas | ver ficha | Royalty Free | Sí |
| TurboSquid: Lowpoly Car Pack (9) | 9 coches + protección legal | ~99 $ | Licencia mejorada | Sí |
| ArtStation: 10 Stylized vehicles | 10 coches PBR | 27,99–79,99 $ | Con topes de ventas: leer bien | Depende del nivel |

**Mi recomendación:**
- Coches: seguir con los míos, hechos por código. Son originales y no tienen problemas de licencia.
  Si se quiere un salto de calidad, un artista por encargo (unos 150–400 € por coche estilizado) con cesión de
  derechos por escrito.
- Interiores y motores: usar como referencia un pack barato (12–20 $, CGTrader con licencia Royalty Free),
  o seguir con los generados.
- No elegir "Royalty Free (no AI)" si alguna vez se pasan por herramientas de IA.

## 2. Plan de Steam

**Empaquetado.** Electron es la opción más sencilla para este juego: usa Chromium, así que WebGL y WebAudio
funcionan igual que ahora.
- Steamworks con `steamworks.js` (npm, módulo nativo, se carga en el proceso principal de Electron).
  Alternativas: `greenworks` (antigua, pero cubre Cloud y logros) y `steamworks-ffi-node`.
- Tauri ocupa menos, pero usa el WebView del sistema (WebKitGTK en Linux/Steam Deck), que va peor con WebGL.
  Por eso, Electron.

**Logros** (ejemplos): primer encargo, primeros ¥100.000, ganar una carrera de ¥50.000, comprar los 3 coches,
turbo nivel 3, 50 encargos.

**Steam Cloud.**
- `src/game/save.js` pasará de `localStorage` a un archivo JSON en la carpeta de usuario.
- Con Auto-Cloud de Steam (se configura en Steamworks, sin código) ese archivo se sincroniza solo.

**Radio.**
- En escritorio se podrá elegir una carpeta de MP3 una vez y recordarla, con el diálogo nativo de Electron
  y `fs`.
- Hoy, en el navegador, hay que elegirla en cada sesión.

**Steam Deck.**
- Mando ya soportado (Gamepad API).
- Faltan: menú navegable con mando, letra grande a 1280×800 y probar el rendimiento (el render a baja
  resolución ayuda).
- Electron funciona en Linux/Proton; mejor compilar la versión Linux nativa.

**Coste.**
- Steam Direct: **100 $ por juego**. No se devuelven, pero se recuperan cuando el juego factura 1.000 $.
  Puede añadirse IVA.
- Valve se queda el 30% de las ventas.
- Se necesitan datos fiscales y bancarios en Steamworks. Eso solo puede hacerlo el dueño de la cuenta.

**Pasos manuales (los haces tú):**
1. Crear cuenta en partner.steamgames.com y pagar los 100 $.
2. Rellenar los datos fiscales y bancarios.
3. Crear la página de la tienda: capsulas, capturas, tráiler.
4. Darme el AppID para integrarlo.

## Fuentes
- Kenney Car Kit: https://kenney.nl/assets/car-kit
- Quaternius LowPoly Cars: https://opengameart.org/content/lowpoly-cars
- Unity Stylized Cars Pack: https://assetstore.unity.com/packages/3d/vehicles/land/stylized-cars-pack-low-poly-358016
- CGTrader 20 cars: https://www.cgtrader.com/3d-models/car/sport-car/20-cars-mega-pack-mixed-car-pack
- CGTrader Retro Sports Car 02: https://www.cgtrader.com/3d-models/car/luxury-car/low-poly-retro-sports-car-02-926f3908-ca30-44b2-bb00-d83e7ac2f350
- CGTrader Cars Pack with Interior: https://www.cgtrader.com/3d-models/car/racing-car/cars-pack-with-interior-low-poly
- TurboSquid Lowpoly Car Pack: https://www.turbosquid.com/3d-models/3d-lowpoly-car-pack-model-2103564
- ArtStation 10 vehicles: https://www.artstation.com/a/35365268
- Steam Direct fee: https://partner.steamgames.com/doc/gettingstarted/appfee
- steamworks.js: https://www.npmjs.com/package/steamworks.js
- greenworks: https://github.com/greenheartgames/greenworks
