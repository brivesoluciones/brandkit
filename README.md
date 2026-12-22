# Brivé Brand Kit 2027

Brand kit interactivo de Brivé y sus 10 marcas: logos, color, tipografía, Studio de piezas, guías de uso y descargas.

Es un sitio estático: no necesita instalar nada ni compilar. Basta con publicar esta carpeta tal cual.

```
index.html          Brand Kit (estilos, contenido y lógica)
ui.html             Lineamientos UX/UI, movimiento y guía de QR
qr.html             QR Generator: crear códigos, Mis códigos y Links cortos
api/                Acortador de links (funciones de Vercel)
vercel.json         Ruta /r/<código> de los links cortos
logos/              Logos en SVG y PNG, incluidas las versiones en blanco
fonts/              Figtree (todos los pesos) y su licencia OFL
```

## Verlo en tu computadora

Abre una terminal en esta carpeta y corre:

```
python3 -m http.server 8000
```

Luego entra a http://localhost:8000. No lo abras con doble clic en `index.html`: el navegador bloquea las descargas y el kit .zip si no hay un servidor.

## Publicarlo (recomendado: Cloudflare Pages + Access)

### 1. Subir a GitHub

1. Crea un repositorio **privado** en GitHub, por ejemplo `brive/brand-kit`.
2. Sube el contenido de esta carpeta (con "Add file → Upload files" o con git).

### 2. Publicar con Cloudflare Pages

1. Entra a https://dash.cloudflare.com y ve a **Workers & Pages → Create → Pages → Connect to Git**.
2. Elige el repositorio `brand-kit`.
3. Configuración de build:
   - Framework preset: **None**
   - Build command: *(vacío)*
   - Build output directory: `/`
4. **Save and Deploy**. En un minuto tendrás una URL tipo `brand-kit.pages.dev`.

Cada vez que alguien suba un cambio al repositorio, Cloudflare lo publica solo.

### 3. Dominio propio (opcional)

En el proyecto de Pages: **Custom domains → Set up a domain**, por ejemplo `brand.brive.com`. Si el dominio no está en Cloudflare, te dará un registro CNAME para agregar en tu proveedor de DNS.

### 4. Hacerlo privado con Cloudflare Access

1. En Cloudflare: **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Dominio: el de tu proyecto (`brand-kit.pages.dev` y/o `brand.brive.com`).
3. Crea una política **Allow** con la regla **Emails ending in** `@brive.com` (ajusta al dominio real).
4. Para agencias o freelancers, agrega otra regla **Emails** con sus correos.
5. Método de login: **One-time PIN** (llega un código por correo) o Google Workspace si lo tienen.

El plan gratuito de Zero Trust cubre hasta 50 usuarios.

## Actualizar contenido

Todo vive en `index.html`, en el bloque `<script>` al final:

| Qué cambiar | Dónde |
| --- | --- |
| Marcas, colores, mensajes de ejemplo | arreglo `B` (cada marca: nombre, área, color HEX, Pantone, CMYK, logo, titular y subtítulo) |
| Logos extra (isotipo, firma de respaldo) | arreglo `EXTRA` |
| Paleta completa | arreglo `FULL` |
| Logos | reemplaza el archivo en `logos/` con el mismo nombre |

Para agregar una marca nueva: sube su logo a `logos/` (SVG de preferencia, y su versión `-blanco.svg` si existe) y agrega una línea al arreglo `B` copiando el formato de otra marca.

## Pendientes de validar con marca

- Verde 2290 C: el archivo editable 2026 dice `#B0C640`; el one pager anterior decía `#B2C433`. El kit usa `#B0C640`.
- évou y Brivé conmigo: sus logos usan un tono más brillante (`#00D2D7`, `#97DA00`) que el HEX documentado (`#4ABDC9`, `#A6D920`). La paleta usa el documentado.
- Los mensajes de éva, ésic y Top Talents son de ejemplo.

## Licencias

Figtree se distribuye bajo SIL Open Font License 1.1 (`fonts/OFL.txt`). Los logos son propiedad de Brivé.


## Acortador de links y QR dinámicos (configurar una sola vez en Vercel)

Los links cortos (`/r/<código>`) cuentan escaneos y permiten cambiar el destino sin reimprimir el QR. Necesitan una base de datos y una clave del equipo:

1. En Vercel abre el proyecto **brandkit → Storage → Create Database**, elige **Upstash for Redis** (plan gratuito) y conéctala al proyecto en todos los entornos. Vercel agrega solo las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
2. En **Settings → Environment Variables** crea `BRIVE_QR_KEY` con una clave larga (mínimo 8 caracteres). Es la que el equipo escribe en el generador para crear o editar links.
3. En **Deployments** usa **Redeploy** en el último deploy para que tome las variables.
4. Abre `qr.html#links`, escribe la clave y acorta tu primer link.

Abrir un link corto no pide clave; crear, editar, pausar o borrar sí.

Si la base no está conectada, el generador de QR sigue funcionando igual; sólo el acortador muestra un aviso.

Nota: el plan Hobby de Vercel es para uso no comercial. Para una herramienta de la empresa conviene el plan Pro o un dominio corto propio (por ejemplo `go.` + el dominio de Brivé) conectado al proyecto.
