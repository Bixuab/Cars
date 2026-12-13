# Tokyo Drop

Juego de conducción en Tokio de noche. Web: Three.js + Rapier (física) + Vite.
Estilo: 3D con pixelado suave (render a 1/1,5 de resolución, ampliado sin suavizar; `PIXEL` en main.js), neones.
Destino final: **Steam** (PC). Se empaquetará como app de escritorio (Electron o Tauri + Steamworks)
cuando el juego esté maduro. Por eso: soporte de mando obligatorio (Gamepad API, Xbox/PS/Steam Deck),
guardado detrás de `src/game/save.js` (pasará a archivo + Steam Cloud), nada que dependa del navegador web.

## Comandos
- `npm run dev` – servidor de desarrollo
- `npm run build` – compila a `dist/`
- `npm run preview` – sirve la compilación
- `npm test` – pruebas de física, encargos, garaje, coches y carreras (Node)
- Pruebas en navegador (con `npm run preview` en marcha): `node tests/browser.cjs`, `tests/shift.cjs`, `tests/city.cjs`, `tests/mission.cjs`, `tests/garage.cjs`, `tests/fase2.cjs`, `tests/race.cjs`, `tests/radio.cjs`; fotos de coches: `tests/cars.cjs` (necesitan `NODE_PATH=$(npm root -g)` para Playwright)

## Controles
Teclado: W/S gas/freno, A/D girar, Espacio freno de mano, C cámara, R recolocar, M auto/manual, E/Q marchas, Enter aceptar, F FPS, I ayuda, G/H/L radio, ↑↓ apuesta.
Mando: RT gas, LT freno, stick izq. dirección, B freno de mano, A aceptar, RB/LB marchas, Y cámara, X recolocar, View auto/manual, L3/R3 radio, cruceta ↑↓ apuesta.

## Reglas del proyecto
- Hablar al usuario en español, corto (lee desde el móvil).
- Coches con nombres inventados; sin logos ni diseños copiados.
- Modelos provisionales primero; para finales, dar opciones con precio y licencia, no comprar.
- Compilar y probar cada punto antes del siguiente; no afirmar que funciona sin comprobarlo.
- Commit al terminar cada punto; captura en `/progreso` y resumen (funciona / no / siguiente).
- No instalar ni descargar nada sin permiso. No tocar nada fuera de esta carpeta.

## Fase 1
1. Proyecto base, git, .gitignore, LFS
2. Coche con física de vehículo, cámara 1ª persona, volante y cuentakilómetros
2b. Cambio manual/automático con animación de la mano y sonido
3. Calles de Tokio de noche, neones, asfalto con reflejos
4. Encargo: contacto escribe, recoger producto ficticio, entregar, cobrar
5. Garaje: ver motor, turbo 3 niveles con precio, cambia pieza y aceleración, descuenta dinero, guarda partida

## Después (no aún)
Escape, llantas, tapicería, 3 coches iniciales, carreras con apuesta, radio con MP3 del usuario.

## Estado
Fase 1 completa (puntos 1-5). Garaje: zona naranja a 30 m de la salida; se entra parándose 1,5 s.
Fase 2 hecha: escape (3 niveles), llantas (5 diseños + 6 colores), tapicería (5), 3 coches con física distinta
(Kaze RS propulsión, Tora GT4 tracción total, Hoshi SR tracción delantera). Garaje con pestañas (Q/E, LB/RB).
Mejoras guardadas por coche (`src/sim/shop.js`: las del coche activo arriba en la partida, el resto en `save.cars`).
Datos de coches y piezas: `src/sim/parts.js`. Diseños visuales (perfiles inventados): `src/game/cars/designs.js`.
Carrocería por código con secciones transversales ("loft", `src/game/cars/body.js`): sección real con aristas vivas
(faldón, nervio lateral, hombro, junta capó/aleta, moldura de cintura negra), toma de aire hueca con rejilla y labio,
faros escamoteables enrasados, llantas cóncavas; frontal y trasera reales (`front`/`rear` en designs.js, con aristas):
paragolpes que sobresale, panel de pilotos metido, borde del maletero; extremos curvos en planta; pasos
de rueda recortados, cristales/juntas/pilotos/rejillas dibujados en un mapa de detalle con proyección por caras.
Medidas reales de su clase (Kaze 4,45 m, Tora 4,55 m, Hoshi 4,0 m). Fotos de referencia solo para proporciones
y detalles (no se copian diseños). Estudio de comparación: `npm run dev` y abrir `/tools/studio.html?car=kaze&view=q1`
(vistas side, front, rear, top, q1, q2, q3, engine; `&hood=1` motor).
Minimapa (`src/game/minimap.js`): gira con el coche, ruta por las calles, garaje y rival.
Carreras (`src/sim/race.js`): punto morado cerca de la salida; te paras, el rival (Shun, Tora negro) reta;
apuesta 5.000/20.000/50.000 (↑↓ o cruceta), más apuesta = rival más rápido; cuenta atrás, controles amarillos, meta.
Rival = coche cinemático que sigue la ruta (choca). Medidas de calles en `src/sim/grid.js`.
Radio (`src/game/radio.js`): G emisora, H canción, L elegir carpeta (mando L3/R3). Emisoras: apagada,
Neón FM (música sintetizada, sin archivos) y Mis MP3 (carpeta local; en navegador se elige en cada sesión).
Vista de piloto tipo simulador (`src/game/cockpit.js`): salpicadero curvo, capilla con cuadro retroiluminado
(turbo, cuentarrevoluciones con marcha, velocímetro), volante de 3 radios, guantes, cabeza que se mueve con las G.
HUD (`src/game/hud.js`): arco de rpm con zona roja, luces de cambio, marcha, km/h, turbo; ayuda se oculta (I la muestra).
Fase 2 completa. Investigación de modelos y plan de Steam: `docs/modelos-y-steam.md`.
Kaze nuevo (Fase 4, en revisión con el usuario): superficie suave de control (B-spline, `src/game/cars/surface.js`)
con zonas recortadas y cavidades (rejilla, faros, pilotos, pasos de rueda); diseño en `src/game/cars/coupe.js`
(filas de control KAZE_ROWS), inspirado en el coupé gratuito de MMCWorks (CC-BY). Cristal con transmisión.
Tora y Hoshi siguen con el loft antiguo hasta que el usuario apruebe el Kaze. Estudio: `&view=ref` y `&color=`.
Kaze actual (Fase 4): modelo 3D de artista "Generic Sport Coupé" de MMC Works (CC BY 4.0, crédito en `CREDITOS.md`
y en la ayuda), en `public/models/kaze-base.glb` (LFS). Cargador `src/game/cars/glbCar.js`: escala 0,878 para que
batalla y ruedas cuadren con la física, pintura propia sobre su textura (zona roja = chapa), cristal sin transmission
(rendimiento), piezas unidas por material, capó articulado, cabina oculta en 1ª persona. Cambios para derivar coches:
`mods` (nose/tail: acortar o alargar voladizos, roof: bajar techo, spoiler: wing|duck); estudio con `&mods=...&rim=...`.
Si el GLB no carga se usa el Kaze de superficie (coupe.js). 12 coches (`CAR_IDS` en parts.js, diseños en designs.js): Kaze y Tora (base MMC, Tora con morro corto y alerón),
y 10 sobre modelos "kit" de Daniel Zhabotinsky (CC BY): Hoshi, Tsubame, Mori, Kuma 4x4, Oni (pick-up), Uma, Ryusei,
Hinotori, Raijin (americanos), Hako (furgoneta). `buildKitBody` (glbCar.js) gira el modelo (+X→+Z), usa sus ruedas,
capó, luces y sitios de matrícula, y mide cabina/volante/suelo (`kitMeta`). Física por coche: `wheelZ`, `wheelX`,
`wheelRadius`, `half` en parts.js (medidas del modelo). Los modelos se cargan al usarlos (`loadCarModel`; el garaje espera).
Vista de piloto: interior real de cada modelo, sin espejar: cada coche lleva el volante donde lo trae su modelo
(decisión del usuario; hoy los 12 a la izquierda). Interior en `interior` (glbCar.js); `cockpit.layout.driverX` = lado;
el volante del modelo va en `cockpit.wheel` (useInterior) y gira; nuestras manos y palanca se colocan con `cockpit.layout`.
Copia del código (sin capturas) publicada como artefacto privado "Tokyo Drop: código fuente".
Progresión (`src/sim/progress.js`): partida nueva = eliges coche de inicio (Hoshi, Tsubame, Hako). XP por encargos
(más si a tiempo) y carreras; nivel en pantalla. 4 concesionarios en el mapa (rombos en el minimapa), se abren por nivel:
Shitamachi Motors (1, japoneses), Yama 4x4 & Vans (3), Neon Sport (5, Kaze/Tora), Route 246 Imports (7, americanos).
Te paras 1,5 s en su círculo; el garaje naranja solo muestra tus coches y mejoras. `cargo` en parts.js: la furgoneta
lleva 3 lotes (pedidos más grandes y mejor pagados), SUV/4x4/pick-up 2.
37 coches (Fase 4b): +25 modelos de Daniel Zhabotinsky (CC BY) en `public/models/<clave>.glb`, lista en `KIT_KEYS` (glbCar.js).
El cargador quita el prefijo común de los nombres de pieza, pinta el material de la pieza "Body", y busca matrículas,
volante (`Steering*`/`SW`) y cristales con nombres variables. Cinco concesionarios (progress.js): japoneses (1),
4x4/pick-ups/camión (3), Ginza Premium berlinas y lujo (4), deportivos (5), americanos (7). Camión Hakobi: 4 lotes.
