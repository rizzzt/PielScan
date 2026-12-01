# PielScan

PWA en español para organizar el cuidado de la piel de una persona mayor. Incluye perfiles, observaciones, biblioteca, recordatorios y comunidad. El escáner analiza fotografías en el dispositivo y orienta según las observaciones del cuidador y las conversaciones iniciales son de ejemplo. Usa React, TypeScript, Vite e IndexedDB.

## Ejecutar en local

Usa Node.js 24 y npm. Ejecuta estos comandos en la carpeta que contiene `package.json`.

```sh
npm ci
npm run dev
```

Abre la URL que imprime Vite. El modo de desarrollo recarga los cambios y sirve los archivos fuente. Para probar la instalación y la caché, usa la compilación de producción en un puerto distinto.

```sh
npm test
npm run preview -- --host 127.0.0.1 --port 3001
```

`npm test` ejecuta TypeScript, genera `dist/` y verifica la PWA, la recurrencia de los recordatorios y la migración desde versiones con credenciales. `npm run build` genera la distribución por separado.

## Publicar en Vercel Hobby

El plan Hobby es gratuito para uso personal y no comercial, sujeto a sus límites. [Condiciones del plan Hobby](https://vercel.com/docs/plans/hobby)

1. Crea un repositorio Git propio para PielScan, con `package.json`, `package-lock.json` y `vercel.json` en la raíz. Si esta carpeta aún carece de repositorio propio, ejecuta `git init -b main` en ella. Agrega el código, crea un commit y sube la rama `main` a GitHub. `.gitignore` excluye las dependencias instaladas, `dist/`, los archivos locales de trabajo y los archivos de entorno.
2. En Vercel, entra en el espacio personal **Hobby** y elige **Add New → Project**. Importa el repositorio de PielScan y selecciona la carpeta que contiene `package.json` como **Root Directory**. [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite)
3. Confirma **Vite**, **Node.js 24.x**, instalación `npm ci`, compilación `npm run build` y salida `dist`. La configuración ya está en `package.json` y `vercel.json`. Deja vacía la lista de variables de entorno.
4. Cuando estés listo para publicar, pulsa **Deploy**. Abre la URL HTTPS asignada y comprueba que carguen Inicio, `/manifest.webmanifest` y `/sw.js`. PielScan usa una única ruta pública (`/`). Las pantallas internas se gestionan dentro de la app.

Para el paso 1, si partes de un repositorio GitHub vacío, reemplaza `TU_USUARIO` y `TU_REPOSITORIO` antes de ejecutar estos comandos. Si tu repositorio ya está inicializado o tiene un remoto, omite el comando correspondiente.

```sh
git init -b main
git add .
git commit -m "Prepara PielScan para Vercel"
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

Vercel sirve los archivos estáticos. Los perfiles, las fotografías, las observaciones, los recordatorios y las preferencias se guardan en IndexedDB por origen y navegador. La selección del perfil es una preferencia local, sin autenticación. Cualquiera con acceso al mismo navegador puede abrir esos perfiles. PielScan no cifra estos datos ni los sincroniza entre dispositivos. Usa información ficticia para validar la aplicación.

Al abrir la versión actual en el mismo origen, la migración conserva los perfiles y su información mediante identificadores nuevos. Elimina los registros de correo, los verificadores y cualquier dato de sesión de las versiones anteriores. Si aparece el aviso de actualización, cierra las otras pestañas o ventanas de PielScan. Una URL nueva en Vercel empieza con su propio almacenamiento.

## Validar la PWA instalada

1. Visita primero la URL con conexión. Desde Chromium de escritorio, revisa **Application → Manifest** y **Application → Service Workers** en las herramientas de desarrollo. El manifiesto declara modo independiente, iconos PNG de 192 y 512 px y una variante adaptable. El worker debe aparecer activo y controlar la página. [Requisitos de instalación](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
2. En Android, abre la URL con Chrome, entra al menú y selecciona **Instalar** o **Añadir a pantalla de inicio** cuando esté disponible. En iPhone, abre Safari, pulsa **Compartir → Añadir a pantalla de inicio** y activa **Abrir como app web** si aparece esa opción. Abre PielScan desde su icono. [Instalación en Chrome para Android](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid) · [Instalación en iPhone](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26)
3. En ambos dispositivos, comprueba cámara y permisos, linterna si el navegador la ofrece, galería, compartir, retroceso, texto grande y lector de pantalla. Prueba la alternativa **Ilustraciones** y **Copiar resumen**.
4. Con el worker activo, recarga en modo avión y comprueba Inicio, una guía de texto y una observación con una foto de ejemplo. Después de publicar una actualización, cierra las pestañas y ventanas instaladas de PielScan para que se active la caché de la nueva versión.

## Alcance y limitaciones

- La primera carga necesita conexión. La compilación de producción almacena en caché los recursos estáticos de la app. Los videos y las fuentes educativas enlazadas necesitan conexión. El reproductor de YouTube se carga solo al pulsar el botón y recibe el identificador público del video y el origen del sitio, sin datos del perfil ni de las observaciones. Cada video incluye un enlace alternativo. La lectura requiere una voz local en español.
- Cámara, linterna, instalación y menú nativo de compartir dependen del dispositivo, el navegador y sus permisos. Las comprobaciones de escritorio y los tamaños emulados no sustituyen las pruebas físicas en Android y iPhone.
- Los recordatorios se consultan en la app. La comunidad guarda tus aportes localmente. La ficha de los registros guiados muestra una vista previa y permite incluir la foto de forma opcional.
- Los datos pueden desaparecer si se borra el almacenamiento del sitio o el navegador lo libera. La eliminación y el restablecimiento de datos se hacen desde **Perfil → Configuración**.


### Valoración guiada y revisión de enfermería

El análisis visual experimental usa MobileNetV3 Small. El modelo recibe un recorte central cuadrado de 160 × 160 píxeles. ONNX Runtime Web ejecuta la inferencia en un Worker con WebAssembly de un hilo. El modelo y el runtime se sirven desde el mismo origen y se guardan en caché al usarlos. La foto y los datos de la observación se procesan en el dispositivo.

- **Datos.** Md Masudul Islam, [Lower Limb and Feet Wound Image Dataset for Medical Analysis v2](https://doi.org/10.17632/hsj38fwnvr.2), CC BY 4.0. Se usaron las fotos originales de las carpetas de control y de heridas. La aplicación distribuye el modelo sin las fotos del conjunto.
- **Transferencia.** Se congeló el extractor MobileNetV3 Small de [TorchVision](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.mobilenet_v3_small.html) con pesos ImageNet-1K V1 y se entrenó una cabeza binaria. El código de TorchVision es BSD-3-Clause. Su repositorio [distingue esa licencia de los posibles términos de los pesos](https://github.com/pytorch/vision#pre-trained-model-license).
- **Evaluación interna.** 3.518 imágenes de entrenamiento, 842 de validación y 872 de prueba. La separación usa bloques contiguos de nombres y excluye duplicados exactos y cercanos entre particiones. El conjunto no permite confirmar independencia por persona. Las clases vienen de distintos entornos de captura, por lo que el modelo puede identificar diferencias de origen o encuadre. Los resultados no estiman su rendimiento en fotos domésticas ni en otros tipos de cambios cutáneos.
- **Resultado en prueba.** Antes del rechazo, sensibilidad 100 %, especificidad 99,78 %, F1 99,88 % y 0 falsos negativos a umbral 0,5. Con el rechazo activado se clasificaron 808 de 872 fotos (92,7 %). Las métricas condicionales sobre esas 808 fueron 100 %, con 0 heridas clasificadas como normales. Se rechazaron 64 fotos, entre ellas 56 de las 427 heridas. Una foto rechazada queda como no concluyente.
- **Rechazo.** Se usa resolución, luminosidad, detalle, confianza de la cabeza y similitud de la representación a los ejemplos de entrenamiento. El mínimo de similitud corresponde al percentil 5 de validación. El rechazo por similitud puede fallar con fotos ajenas a la piel y el puntaje no se muestra como una probabilidad clínica.

El modelo ONNX pesa 3.724.764 bytes. El binario WASM pesa aproximadamente 14,85 MB antes de la compresión HTTP. Tras obtener el ZIP del dataset v2 y el [checkpoint oficial](https://download.pytorch.org/models/mobilenet_v3_small-047dcff4.pth), se puede repetir el entrenamiento con Python 3.11, PyTorch 2.15 CPU, TorchVision 0.29.2, NumPy 2.4.6, Pillow 13 y ONNX 1.23.2.

```bash
python scripts/train-scanner.py ruta/al/zip-v2.zip ruta/al/checkpoint.pth public/models
```

Las reglas se aplican en orden. Fiebre, pus o mal olor, hinchazón, zona caliente y dolor intenso o creciente activan atención inmediata. Un cambio de color o temperatura, sensibilidad, ampolla o herida abierta requiere valoración. Sin respuestas o con incertidumbre aislada se muestra información insuficiente. Solo la selección expresa de ausencia de cambios permite indicar sin cambios reportados. La foto nunca modifica la orientación. Revisar estas reglas con enfermería antes de su uso asistencial, especialmente los criterios conservadores de secreción u olor e hinchazón. Referencia: https://www.nhs.uk/conditions/pressure-sores/

### Comprobación del escáner en navegador

En Chrome de escritorio, con Ryzen 5 5500 y viewport móvil, el tiempo desde confirmar la fotografía hasta las preguntas fue de aproximadamente 0,5 a 1,1 segundos para dos imágenes de evaluación. Ese intervalo incluye inicialización y procesamiento, y no es una medición de rendimiento en móviles. Una imagen uniforme se rechazó en aproximadamente 0,2 segundos.

Se verificaron la cámara virtual en vertical y horizontal, su liberación, la alternativa de galería con acceso a cámara bloqueado, el estado sin linterna y el encendido y apagado con capacidades simuladas. También se comprobó la inferencia sin conexión después de almacenar el modelo, la atención inmediata al seleccionar fiebre, la persistencia tras recargar y la descarga en PNG. Quedan por verificar el cambio entre lentes y la linterna física, los permisos de Safari y Chrome móvil y el menú nativo de compartir.
