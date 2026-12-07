# Muna Club 🐾

Web de Muna Club: collares hechos a mano para mascotas. Los clientes crean su cuenta, cargan a sus mascotas, diseñan el collar en 3D pieza por pieza y el pedido le llega a Guada por WhatsApp (y por email, opcional). Guada y Nico tienen un panel para editar todo sin tocar código.

## Qué tiene

| Página | Ruta | Qué hace |
| --- | --- | --- |
| Inicio | `/` | Portada con collar 3D que gira y cambia solo, cómo funciona, catálogo de piezas con vista 3D, historia, preguntas. |
| Ingresar | `/ingresar` | Crear cuenta o iniciar sesión (email + contraseña, Google opcional). |
| Mi cuenta | `/cuenta` | Mascotas (nombre, especie, raza, tamaño, cuello, peso, cumpleaños, personalidad, color favorito, foto), pedidos y datos personales. |
| Diseñar | `/disenar` | Recorrido de 7 pasos: mascota → estilo → medida → colores → pasantes → detalles → resumen. El collar 3D se arma y se mueve con cada paso. |
| Pedido | `/pedido/:id` | Confirmación con el mensaje listo para mandar a Guada por WhatsApp o email. |
| Admin | `/admin` | Pedidos (estados), piezas (alta, baja, colores, fotos, precios, stock), textos de la web, precios, contacto y administradores. |

Stack: Vite + React + TypeScript, Three.js con react-three-fiber (collares 100% generados por código, sin modelos externos), Tailwind CSS 4, Framer Motion y Supabase (auth, base de datos, fotos).

## Probarla en tu compu

```bash
npm install
npm run dev
```

Abrí http://localhost:5173. Sin Supabase la web funciona en **modo demo**: todo se guarda en el navegador y cualquier cuenta entra al panel admin.

## Conectar Supabase (backend real)

1. Creá un proyecto gratis en [supabase.com](https://supabase.com).
2. En **SQL Editor**, pegá el contenido de [`supabase/schema.sql`](supabase/schema.sql). Antes de correrlo, agregá tu email a la lista de admins (línea `'["guadacevedo@gmail.com"]'`). Tocá **Run**.
3. En **Project Settings → API** copiá la *Project URL* y la *anon public key*.
4. Copiá `.env.example` como `.env` y pegá esos dos valores.
5. En **Authentication → URL Configuration** poné la URL de la web (ej. `https://munaclub.com.ar`) como *Site URL* y agregala en *Redirect URLs*.
6. (Opcional) Google: **Authentication → Providers → Google**.
7. Entrá a la web, creá tu cuenta con el email admin y abrí `/admin` → **Piezas** → *Guardar catálogo inicial*.

### Email automático de cada pedido (opcional)

La función [`supabase/functions/notify-order`](supabase/functions/notify-order/index.ts) manda cada pedido por email usando [Resend](https://resend.com) (gratis hasta 3.000 mails/mes):

```bash
npx supabase functions deploy notify-order
npx supabase secrets set RESEND_API_KEY=re_xxx NOTIFY_TO=guadacevedo@gmail.com
```

## Publicarla con dominio propio

```bash
npm run build      # genera la carpeta dist/
```

**Opción A, recomendada: Cloudflare Pages.** No necesita ninguna compu prendida.
1. Cloudflare → Workers & Pages → Create → Pages → conectar este repo.
2. Build command `npm run build`, output `dist`, y las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Custom domains → agregar tu dominio. Cada push a `main` publica solo.

**Opción B: túnel de Cloudflare** desde una compu o servidor propio que quede prendido.
```bash
npm run build
npx serve -s dist -l 4173                      # sirve la web
cloudflared tunnel login
cloudflared tunnel create muna-club
cloudflared tunnel route dns muna-club munaclub.com.ar
cloudflared tunnel run --url http://localhost:4173 muna-club
```
El dominio tiene que estar administrado en Cloudflare (cambiando los DNS donde lo compraste, por ejemplo NIC Argentina).

## Dónde tocar cosas en el código

- Colores y tipografías: `src/index.css` (`@theme`).
- Catálogo inicial y textos por defecto: `src/lib/defaults.ts` (después se editan desde el panel).
- Modelo 3D del collar: `src/three/Collar.tsx` (ubicación de piezas) y `src/three/materials.ts` (terminaciones: nacarada, mora, tornasolada, metalizada, etc.).
- Recorrido de diseño: `src/pages/Builder.tsx`.
- Datos y backend: `src/lib/api.ts` (Supabase o modo demo).
