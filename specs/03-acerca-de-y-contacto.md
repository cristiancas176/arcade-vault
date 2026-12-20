# SPEC 03 — Página "Acerca de" con formulario de contacto por Resend

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-18
> **Objetivo:** Estrenar en `/about` la página de `references/templates/home-about/about.jsx`, cuyo formulario de contacto envía un correo real con Resend.

## Alcance

**Dentro:**

- Ruta `/about` con los bloques de `about.jsx`, en este orden:

  | Bloque    | Contenido                                                                 |
  | --------- | ------------------------------------------------------------------------- |
  | Hero      | "▸ ACERCA DE", "ACERCA DE ARCADE VAULT", la misión y 3 tarjetas destacadas |
  | Separador | Dos barras y 24 píxeles parpadeantes                                      |
  | Contacto  | "CONTÁCTANOS", 3 avisos y el formulario NOMBRE, CORREO y MENSAJE          |

- Enlace "Acerca de" en la barra de navegación y en el menú móvil, como cuarto enlace.
- Envío del formulario con una Server Action que manda un correo con Resend.
- Validación en cliente igual que la plantilla: si falta un campo, el formulario tiembla (`shake`) y no se envía.
- Validación en servidor: campos no vacíos, formato de correo y longitudes máximas.
- Campo trampa (honeypot) contra bots.
- Estado de envío: botón "▶  ENVIANDO…" y campos deshabilitados.
- Estado de éxito: la terminal de la plantilla con el nombre en mayúsculas y "ENVIAR OTRO MENSAJE".
- Estado de error: una línea bajo el botón, conservando lo escrito.
- Aparición del separador y del bloque de contacto al hacer scroll, igual que en la plantilla.

**Fuera de alcance (para futuras specs):**

- Correo de acuse de recibo al usuario.
- Dominio propio verificado en Resend y remitente personalizado.
- Versión HTML del correo o plantillas con React Email.
- Límite de envíos por IP u otra protección antispam más allá del honeypot.
- Guardar los mensajes en una base de datos.
- Rellenar el nombre o el correo con la sesión simulada.
- Alternativa para `prefers-reduced-motion` o para navegadores sin JavaScript.
- Los estilos del mando (`.gp-*`) y `Theme variants` de `styles.css`.
- Metadatos propios por ruta.
- Tests automáticos.

## Modelo de datos

```ts
// lib/contact.ts ("use server")
export type ContactState =
  | { status: "idle" }
  | { status: "sent"; name: string } // nombre ya recortado, para la terminal
  | { status: "error"; message: string }; // texto listo para mostrar

export async function sendContactMessage(
  prev: ContactState,
  formData: FormData,
): Promise<ContactState>;
```

Campos del `FormData`:

| Campo     | Regla en servidor                                    |
| --------- | ---------------------------------------------------- |
| `name`    | Obligatorio tras `trim()`, máximo 60 caracteres      |
| `email`   | Obligatorio, formato `algo@algo.algo`, máximo 254    |
| `message` | Obligatorio tras `trim()`, máximo 2000 caracteres    |
| `website` | Honeypot: si llega con texto, se devuelve `sent` sin enviar nada |

Variables de entorno, en `.env.local` (ya ignorado por `.gitignore`):

| Variable           | Contenido                                       |
| ------------------ | ----------------------------------------------- |
| `RESEND_API_KEY`   | Clave de la API de Resend                       |
| `CONTACT_TO_EMAIL` | Correo que recibe los mensajes (el del dueño)   |

Correo enviado:

- Remitente fijo en código: `Arcade Vault <onboarding@resend.dev>`.
- Destinatario: `CONTACT_TO_EMAIL`.
- `replyTo`: el correo que escribió el usuario.
- Asunto: `[Arcade Vault] Mensaje de {nombre}`.
- Cuerpo en texto plano: nombre, correo y mensaje, uno por línea.

Textos de error (se muestran tal cual bajo el botón):

| Caso                                          | Texto                                              |
| --------------------------------------------- | -------------------------------------------------- |
| Validación del servidor                       | `[ERROR] REVISA LOS CAMPOS E INTÉNTALO DE NUEVO.`  |
| Falta una variable de entorno o Resend falla  | `[ERROR] NO SE PUDO ENVIAR. INTÉNTALO DE NUEVO.`   |

El detalle técnico de un fallo de Resend o de configuración se escribe con `console.error` en el servidor. Nunca llega al cliente.

## Plan de implementación

Reglas comunes a todos los pasos:

- Los textos se copian literalmente de `about.jsx`.
- Los componentes son Server Components, salvo que se indique lo contrario.
- Los estilos en línea se pasan a utilidades de Tailwind cuando existe una equivalente.

1. **Estilos.** Copiar a `app/arcade-vault.css` el bloque `ABOUT PAGE` de `references/templates/home-about/styles.css`, completo y sin cambios. `blink`, `.reveal` y `.field` ya existen. `shake` y `pxblink` no chocan con Tailwind. Añadir el bloque al comentario inicial del archivo.
2. **Ruta y hero.** Crear `components/highlight-icon.tsx` (3 SVG) y `components/about-hero.tsx`. Crear `app/about/page.tsx`, que renderiza el hero dentro de `<div className="about fade-in">`.
3. **Separador.** `components/reveal.tsx` recibe una prop opcional `as` (`"section"` por defecto, o `"div"`), sin cambiar su comportamiento actual. Crear `components/about-divider.tsx`, un `<Reveal as="div">` con `aria-hidden`, y añadirlo a la página.
4. **Bloque de contacto sin envío.** Crear `components/about-contact.tsx` (intro y avisos) y `components/contact-form.tsx` (Client Component). El formulario tiene campos controlados, el honeypot oculto y la validación de la plantilla con `shake`. Al enviar con todo relleno muestra la terminal de éxito, todavía sin llamar al servidor. Añadir el bloque a la página dentro de `<Reveal className="about-contact">`.
5. **Server Action.** Instalar `resend`. Crear `lib/contact.ts` con `sendContactMessage`: valida, comprueba el honeypot, lee las variables de entorno y envía el correo. Verificar con `npx tsc --noEmit`.
6. **Conectar el formulario.** `contact-form.tsx` usa `useActionState(sendContactMessage, { status: "idle" })`. La validación en cliente sigue cancelando el envío con campos vacíos. Mientras `isPending`, el botón dice "▶  ENVIANDO…" y botón y campos quedan deshabilitados. Con `sent` se muestra la terminal. Con `error` se muestra el texto bajo el botón y se conservan los campos.
7. **Reinicio.** "ENVIAR OTRO MENSAJE" y salir de `/about` dejan el formulario vacío y en `idle`. Se hace remontando el formulario con una `key`, que `about-contact.tsx` cambia en el botón y en la limpieza de un `useLayoutEffect`, como en `auth-form.tsx`. Por eso `about-contact.tsx` pasa a ser Client Component. Las secciones ya reveladas siguen visibles.
8. **Barra de navegación.** En `components/nav.tsx`, añadir "Acerca de" (`/about`) como cuarto enlace, activo solo en `/about`. Aparece en la barra y en el menú móvil. Medir la barra a 841 px y a 1220 px y, si se desborda, reducir sus espacios en ese rango.
9. **Documentación.** Actualizar en `CLAUDE.md` la tabla de rutas, la lista de componentes con estado, la descripción de `lib/` y la nota de que no hay envíos reales. Añadir al `README.md` las dos variables de entorno y el aviso sobre `onboarding@resend.dev`.

## Criterios de aceptación

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] `/about` carga sin errores en la consola, tampoco de hidratación.
- [ ] A 1280 px de ancho, `/about` muestra los mismos bloques, textos y colores que la pantalla "Acerca de" de `references/templates/home-about/arcade-vault-standalone.html`.
- [ ] A 375 px, 841 px y 1220 px de ancho, `/about` y `/` no tienen desplazamiento horizontal, y la barra no se desborda.
- [ ] La única dependencia nueva de `package.json` es `resend`.
- [ ] Ni el código ni la documentación contienen la clave de Resend ni el correo de destino.

**Navegación**

- [ ] "Acerca de" aparece en la barra y en el menú móvil, y lleva a `/about`.
- [ ] "Acerca de" aparece activo solo en `/about`.
- [ ] Elegir "Acerca de" en el menú móvil cierra el panel.

**Página**

- [ ] El hero muestra el título, la misión y las 3 tarjetas con sus iconos en magenta, cian y verde.
- [ ] El separador y el bloque de contacto aparecen al llegar a ellos con el scroll, y siguen visibles al volver a la página.
- [ ] Los campos y el botón se alcanzan con Tab, y el campo honeypot no.

**Envío**

- [ ] Enviar con un campo vacío hace temblar el formulario y no hace ninguna petición al servidor.
- [ ] Con los tres campos rellenos y las variables configuradas, el botón pasa a "▶  ENVIANDO…" deshabilitado, y luego aparece la terminal con "GRACIAS, {NOMBRE}."
- [ ] El correo llega a `CONTACT_TO_EMAIL` con asunto `[Arcade Vault] Mensaje de {nombre}`, el nombre, el correo y el mensaje.
- [ ] Responder a ese correo lo dirige al correo escrito en el formulario.
- [ ] Sin `RESEND_API_KEY`, el envío muestra `[ERROR] NO SE PUDO ENVIAR. INTÉNTALO DE NUEVO.` y los campos conservan lo escrito.
- [ ] Un mensaje de más de 2000 caracteres enviado al servidor devuelve `[ERROR] REVISA LOS CAMPOS E INTÉNTALO DE NUEVO.` y no envía correo.
- [ ] Un envío con el honeypot relleno muestra la terminal de éxito y no envía correo.
- [ ] "ENVIAR OTRO MENSAJE" vuelve al formulario vacío.
- [ ] Tras enviar o escribir, ir a `/` y volver a `/about` muestra el formulario vacío.

## Decisiones

- **Sí:** Server Action con `useActionState`. No expone un endpoint propio y da el estado pendiente sin código extra.
- **No:** Route Handler en `/api/contact`. Más código para el mismo resultado.
- **Sí:** SDK `resend` y correo en texto plano. Es la opción más sencilla, porque el proyecto no va a producción.
- **No:** HTML ni React Email. Obligaría a escapar el contenido del usuario o a añadir dependencias.
- **Sí:** remitente `onboarding@resend.dev`. No necesita dominio verificado.
- **Sí:** destinatario en `CONTACT_TO_EMAIL` y no en el código. Así el correo personal no acaba en git.
- **No:** acuse de recibo al usuario. Con `onboarding@resend.dev`, Resend solo entrega al dueño de la cuenta.
- **Sí:** validar también en servidor, con honeypot. La validación del cliente se salta llamando a la acción directamente.
- **No:** límite por IP. En memoria no es fiable y no aporta en un proyecto no productivo.
- **Sí:** el honeypot devuelve éxito. Un bot no aprende que fue detectado.
- **Sí:** error como una línea bajo el botón, conservando lo escrito. Se puede reintentar sin perder el mensaje.
- **No:** terminal de error. Mezclaría el estado de éxito con el de fallo.
- **Sí:** el formulario se reinicia al salir de `/about`, como el acceso. No tiene sentido volver a ver un mensaje ya enviado.
- **Sí:** `lib/contact.ts` para la acción. `app/` solo tiene rutas y estilos, y `lib/` es código sin interfaz.
- **Sí:** reutilizar `reveal.tsx` con la prop `as`, en vez del `querySelectorAll` de la plantilla. Conserva lo ya revelado al navegar.
- **Sí:** "Acerca de" en la barra y en el menú móvil, como en `nav.jsx`.
- **Sí:** textos literales, aunque "RESPUESTA EN 24-48H" sea una promesa sin respaldo. Es un MVP visual.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Con `onboarding@resend.dev`, Resend rechaza destinatarios distintos del correo de la cuenta. | `CONTACT_TO_EMAIL` debe ser el correo con el que se registró la cuenta de Resend. El README lo avisa. |
| Un cuarto enlace puede desbordar la barra entre 841 y 1220 px, donde ya se ajustaron los espacios. | El paso 8 incluye medirla, y hay un criterio a 841 y 1220 px. |
| React 19 vacía los formularios no controlados tras una acción, y se perdería lo escrito en un error. | Los campos son controlados, como en la plantilla. |
| La validación en cliente con `preventDefault` puede no cancelar la acción si se monta mal. | Hay un criterio que comprueba que un campo vacío no hace ninguna petición. |
| Sin `.env.local`, el envío falla en local. | Se muestra el error genérico y `console.error` indica qué variable falta. |

## Lo que **no** entra en esta spec

- Acuse de recibo al usuario.
- Dominio y remitente propios.
- Correo en HTML o React Email.
- Límite de envíos o antispam avanzado.
- Persistencia de mensajes.
- Formulario relleno con la sesión.
- Movimiento reducido y versión sin JavaScript.
- Estilos del mando y variantes de tema.
- Metadatos por ruta.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
