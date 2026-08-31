# GymTrack — versión con login real de Google/Apple

Todo el código ya está escrito. Solo te quedan pasos de "clicar y pegar",
que son los que necesitan tu cuenta y (si quieres Apple) tu tarjeta —
eso nadie puede hacerlo por ti, ni yo.

## 1. Crear el proyecto de Firebase (gratis, 5 minutos)
1. Ve a https://console.firebase.google.com y crea un proyecto nuevo.
2. En el menú lateral: **Compilación > Authentication > Comenzar**.
3. Pestaña "Sign-in method" → activa **Google** (un clic, sin coste).
4. (Opcional) activa **Apple** — esto solo funciona si tienes una cuenta
   de pago en https://developer.apple.com (99 $/año). Si no la tienes,
   deja Apple desactivado y usa solo Google por ahora; el botón de Apple
   dará un error controlado hasta que lo actives.
5. Compilación > **Firestore Database** > Crear base de datos (modo
   producción, la región más cercana a ti).
6. Configuración del proyecto (icono de engranaje arriba a la izquierda)
   → baja hasta "Tus apps" → icono **Web (`</>`)** → registra la app.
7. Firebase te mostrará un objeto `firebaseConfig`. Cópialo entero.

## 2. Pegar tu configuración
Abre `src/firebase.js` y sustituye el objeto `firebaseConfig` de ejemplo
por el que te ha dado Firebase en el paso anterior.

## 3. Instalar y arrancar en tu ordenador
Necesitas tener [Node.js](https://nodejs.org) instalado. Luego, en una
terminal dentro de esta carpeta:

```bash
npm install
npm run dev
```

Se abrirá en `http://localhost:5173`. Ya deberías poder entrar con Google.

## 4. (Opcional) Activar el asistente de IA
El botón "Generar recomendación" llama a `/api/ai`, una función que vive
en el servidor y usa tu clave de la API de Anthropic sin exponerla nunca
en el navegador.
1. Consigue una clave en https://console.anthropic.com (API Keys).
2. Cuando despliegues en Vercel (paso 5), añádela como variable de
   entorno llamada `ANTHROPIC_API_KEY` en Vercel → Settings →
   Environment Variables.
3. Mientras trabajes solo en local (`npm run dev`), esta función no
   corre — el botón de IA solo funcionará una vez desplegado en Vercel.

## 5. Publicar la app de verdad (gratis)
1. Sube esta carpeta a un repositorio de GitHub.
2. Ve a https://vercel.com, inicia sesión con GitHub, "Add New Project"
   y elige tu repositorio. Vercel detecta Vite automáticamente.
3. Antes de darle a "Deploy", añade la variable de entorno
   `ANTHROPIC_API_KEY` si quieres el asistente de IA.
4. Deploy. En un par de minutos tienes una URL pública real, funcionando
   en el móvil como cualquier web, con login de Google (y Apple si lo
   activaste).

## 6. Usarla en tu iPhone como una app real
Una vez desplegada en Vercel (paso 5), abre la URL en **Safari** (tiene que
ser Safari, no Chrome, para que funcione la opción):
1. Toca el icono de compartir (el cuadrado con la flecha hacia arriba).
2. Elige **"Añadir a pantalla de inicio"**.
3. Te aparecerá el icono de GymTrack en tu iPhone. Al abrirlo, se abre a
   pantalla completa, sin la barra de direcciones de Safari — se siente
   como una app instalada de verdad.

## Notas
- Cada usuario que entre con su Google tiene su propio documento en
  Firestore (`users/{uid}`), así que los datos de cada persona están
  separados automáticamente — nadie ve los de otro.
- Si más adelante quieres un dominio propio (`gymtrack.tunombre.com`),
  se conecta desde el panel de Vercel en dos clics (dominio ~10-15€/año).
