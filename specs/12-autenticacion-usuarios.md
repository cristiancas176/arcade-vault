# SPEC 12 — Registro, login y autenticación de usuarios

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 04, SPEC 06
> **Fecha:** 2026-12-29
> **Objetivo:** Dar a los jugadores cuentas reales con Supabase Auth, de modo que se pueda jugar sin cuenta pero solo guardar puntuaciones con la sesión iniciada.

## Alcance

**Dentro:**

- Registro con usuario, correo y contraseña, con confirmación por correo (SMTP de Resend con dominio propio).
- Inicio de sesión con correo y contraseña, con Google y con GitHub.
- Cerrar sesión. La sesión sobrevive a recargar la página.
- Usuario único, elegido al registrarse. Con Google o GitHub, en el primer acceso.
- Puntuaciones ligadas a la cuenta.
- Borrar las 4 puntuaciones anónimas que hay guardadas.
- Jugar como invitado sigue igual.
- Funciona en `http://localhost:3000`.
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Recuperar la contraseña olvidada.
- Cambiar el usuario, el correo o la contraseña, y borrar la cuenta.
- Pantalla para editar o borrar puntuaciones.
- Protección contra trampas.
- Despliegue en producción.
- Guardar la partida de un invitado después de que inicie sesión.
- Actividad real en la portada.
- Tests automáticos.

## Modelo de datos

### Tablas

`profiles` (nueva):

| Columna      | Tipo          | Reglas                                                            |
| ------------ | ------------- | ----------------------------------------------------------------- |
| `id`         | `uuid`        | Clave primaria, referencia a `auth.users.id`, borrado en cascada  |
| `username`   | `text`        | Obligatorio y único. De 3 a 10 caracteres `A-Z 0-9 _`, mayúsculas |
| `created_at` | `timestamptz` | `now()` por defecto                                               |

`scores` (cambia):

- Se borran las filas existentes.
- Desaparece `player_name`.
- Entra `user_id uuid not null default auth.uid()`, referencia a `profiles.id`, con borrado en cascada.

### Vistas

- `leaderboard`: una fila por `game_id` y `user_id`, con la mejor marca. `player_name` sale de `profiles`. Conserva `rank` y el desempate por la marca más antigua.
- `game_stats`: no cambia.

Las dos siguen con `security_invoker = true`.

### Permisos

- `profiles`: lectura de `id` y `username` para `anon` y `authenticated`. Cada usuario inserta solo su fila. Sin actualización ni borrado.
- `scores`: lectura para `anon` y `authenticated`. Inserción solo para `authenticated`, solo en las columnas `game_id` y `score`, para sí mismo y en juegos `playable`. **Nadie actualiza ni borra.**

Como en el resto de tablas, la migración primero revoca y después concede solo lo necesario.

### Sesión en la aplicación

```ts
// components/session-provider.tsx
export type SessionUser = { id: string; name: string };

export type Session = {
  status: "loading" | "guest" | "needs-username" | "ready";
  /** Solo con status "ready" */
  user: SessionUser | null;
  signOut: () => void;
};
```

`signIn` desaparece: la sesión sale de Supabase. `needs-username` es una cuenta con sesión y sin fila en `profiles`.

### Pantallas y rutas

| Ruta             | Qué hace                                                                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/auth`          | Las pestañas actuales. Entrar pide correo y contraseña; crear cuenta pide además el usuario. Botones de Google y GitHub reales. Con sesión, lleva a `/games` |
| `/auth/username` | Elegir usuario cuando la cuenta no tiene perfil                                                                                                              |
| `/auth/confirm`  | Route Handler del enlace del correo (`verifyOtp`). Crea el perfil con el usuario elegido en el registro                                                      |
| `/auth/callback` | Route Handler de Google y GitHub (`exchangeCodeForSession`)                                                                                                  |

### Qué se ve cuando algo falla

| Caso                                | Resultado                                        |
| ----------------------------------- | ------------------------------------------------ |
| Correo o contraseña incorrectos     | Aviso en el formulario                           |
| Correo sin confirmar                | Aviso y opción de reenviar el correo             |
| Usuario ocupado                     | Aviso en el formulario, sin crear la cuenta      |
| Contraseña de menos de 8            | Aviso en el formulario                           |
| Enlace de confirmación caducado     | Vuelve a `/auth` con un aviso                    |
| Google o GitHub cancelado o fallido | Vuelve a `/auth` con un aviso                    |
| Supabase sin respuesta              | Aviso genérico; el formulario conserva los datos |

Tras registrarse se muestra «Revisa tu correo». Si el correo ya tiene una cuenta confirmada, se muestra el error «Ese correo ya está registrado. Inicia sesión.». Si la cuenta aún no está confirmada, se reenvía el correo y se muestra «Revisa tu correo».

## Plan de implementación

Reglas comunes:

- Antes de escribir código de Next.js o de Supabase, leer la guía vigente (`node_modules/next/dist/docs/` y la documentación de `@supabase/ssr`).
- Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`.

1. **Configuración en los paneles (manual, la hace el usuario).** En Supabase: SMTP de Resend con el dominio propio, confirmación de correo activada, contraseña mínima de 8, URL del sitio y de redirección, y plantilla del correo de confirmación apuntando a `/auth/confirm`. Crear las apps OAuth de Google y GitHub y activar los dos proveedores. Ningún secreto entra en el repositorio.
   - **Verificación:** el panel muestra los dos proveedores activos y el SMTP propio.
2. **Perfiles.** Migración en `supabase/migrations/` con `profiles`, sus permisos y sus políticas RLS. Aplicarla y regenerar `lib/supabase/database.types.ts`.
   - **Verificación:** `profiles` tiene RLS y los avisos de seguridad de Supabase no señalan nada nuevo.
3. **Sesión en cookies.** Crear `proxy.ts` para refrescar la sesión.
   - **Verificación:** las rutas cargan como antes y `npm run build` termina sin errores.
4. **Cuentas con correo.** `session-provider.tsx` lee la sesión de Supabase y `nav.tsx` se adapta. `auth-form.tsx` hace el registro, el inicio y el cierre de sesión reales. Crear `/auth/confirm` y `/auth/username`.
   - **Verificación:** registrarse, confirmar desde el correo, recargar y cerrar sesión funciona.
5. **Google y GitHub.** Crear `/auth/callback` y conectar los dos botones.
   - **Verificación:** el primer acceso pide usuario y el segundo entra directamente.
6. **Puntuaciones.** Migración de `scores` y `leaderboard`. `lib/save-score.ts` usa el cliente de `lib/supabase/server.ts`, comprueba el usuario y deja de recibir el nombre. Adaptar `game-over-modal.tsx`, `game-player.tsx` y `hall-of-fame.tsx` («Tu mejor marca» por `user_id`). Regenerar los tipos.
   - **Verificación:** con sesión, guardar crea una fila con su `user_id` y aparece en la clasificación.
7. **Documentación.** En `CLAUDE.md`: autenticación, `proxy.ts`, `profiles`, los cambios de `scores` y las rutas nuevas. En `README.md`: la configuración de los paneles.
   - **Verificación:** los dos archivos describen la autenticación real y no queda ninguna mención a la sesión simulada.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añade ninguna dependencia a `package.json`.
- [ ] Sin errores de consola ni de hidratación en `/`, `/auth`, `/games/asteroides/play` y `/hall-of-fame`.
- [ ] Ningún archivo versionado contiene una clave secreta.

**Cuentas**

- [ ] Registrarse envía el correo desde el dominio propio, y el enlace deja la sesión iniciada con el usuario elegido.
- [ ] Sin confirmar el correo no se puede entrar.
- [ ] Google y GitHub piden usuario la primera vez y no la segunda.
- [ ] No se pueden crear dos usuarios iguales, tampoco cambiando mayúsculas.
- [ ] La sesión sigue tras recargar y desaparece al cerrarla.
- [ ] Cada caso de «Qué se ve cuando algo falla» muestra su aviso.

**Puntuaciones**

- [ ] Un invitado juega los 5 juegos y al terminar solo ve el enlace a `/auth`.
- [ ] Con sesión, guardar crea una fila con su `user_id`, que aparece en el detalle y en el Salón.
- [ ] Las 4 filas antiguas ya no existen.

**Base de datos**

- [ ] Con la clave publicable y sin sesión, insertar en `scores` falla.
- [ ] Con sesión, fallan insertar para otro usuario, actualizar y borrar.
- [ ] Los avisos de seguridad de Supabase no señalan nada nuevo.

## Decisiones

- **Sí:** una sola spec para cuentas y puntuaciones. Decisión del usuario, frente a dividirla en dos.
- **Sí:** correo, Google y GitHub.
- **Sí:** confirmación por correo, con Resend y un dominio propio.
- **Sí:** el id de la cuenta identifica al jugador y el usuario único es lo que se muestra. **No:** nombres repetibles con sufijo ni nombres automáticos.
- **Sí:** iniciar sesión con el correo. **No:** con el usuario.
- **Sí:** usuario de 3 a 10 caracteres `A-Z 0-9 _` y contraseña mínima de 8.
- **Sí:** jugar sin cuenta. Solo guardar exige sesión.
- **Sí:** avisar de que el correo ya está registrado. Decisión del usuario durante la implementación: cualquiera puede averiguar qué correos tienen cuenta.
- **No:** editar ni borrar puntuaciones, ni desde la interfaz ni desde la API. Así nadie se sube la marca a mano.
- **Sí:** borrar las 4 puntuaciones anónimas. **No:** conservarlas sin cuenta asociada.
- **Sí:** solo `localhost`. La URL de producción se añade en los paneles cuando haya despliegue.
- **No:** recuperar la contraseña ahora.

## Riesgos

| Riesgo                                                                               | Mitigación                                                   |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Sin la configuración del paso 1 no se pueden verificar el correo ni OAuth.           | Hacerla antes de implementar.                                |
| La base es remota: tras el paso 6, el código anterior no puede guardar puntuaciones. | Se acepta. La app solo funciona en local.                    |
| Una cuenta puede seguir enviando puntuaciones falsas propias.                        | Queda para la spec de protección contra trampas.             |
| Dos registros simultáneos con el mismo usuario.                                      | Gana el primero y el segundo elige otro en `/auth/username`. |

## Lo que **no** entra en esta spec

- Recuperación de contraseña.
- Gestión de la cuenta.
- Edición y borrado de puntuaciones.
- Protección contra trampas.
- Producción.
- Actividad real en la portada.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
