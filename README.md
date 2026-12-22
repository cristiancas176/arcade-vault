## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Variables de entorno

Crea un archivo `.env.local` en la raíz del proyecto (ya está en `.gitignore`, nunca lo subas al repositorio).

### Resend

El formulario de contacto de `/about` envía un correo con [Resend](https://resend.com):
Crea un archivo `.env.local` en la raíz del proyecto (ya está en `.gitignore`, nunca lo subas al repositorio).

### Resend

El formulario de contacto de `/about` envía un correo con [Resend](https://resend.com):

```bash
RESEND_API_KEY=re_xxxxxxxxxxxxxxxx      # clave de la API de Resend (API Keys → Create API Key)
CONTACT_TO_EMAIL=tu-correo@ejemplo.com  # correo que recibe los mensajes
```

El remitente es `onboarding@resend.dev`, que no necesita dominio verificado pero **solo entrega al correo con el que se registró la cuenta de Resend**. Por eso `CONTACT_TO_EMAIL` tiene que ser ese mismo correo.

Si falta alguna de las dos variables, el formulario muestra un error genérico y el servidor indica en su salida cuál falta. Si `next dev` no detecta un cambio en `.env.local`, reinícialo.

### Supabase

La aplicación está conectada a un proyecto de [Supabase](https://supabase.com), aunque ninguna pantalla lo usa todavía:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co          # URL del proyecto
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxx  # clave publicable
```

Los dos valores están en el panel de Supabase, en Project Settings → API Keys. Llegan al navegador y son públicos por diseño; no pongas ahí la clave secreta ni la `service_role`. Se fijan al compilar, así que después de cambiarlos reinicia `next dev` o vuelve a ejecutar `npm run build`.

## Juegos

### ASTEROIDES

Es el primer juego jugable (`/games/asteroides/play`). Es un port a TypeScript del clon de Asteroids de [Klerith/claude-asteroids](https://klerith.github.io/claude-asteroids/), cuya copia de partida está en `references/started-games/02-asteroids/`. Todo el juego está en `components/asteroids-game.tsx`.

Se empieza con Espacio desde el cartel de inicio. Solo se controla con teclado de escritorio.

| Tecla     | Acción            |
| --------- | ----------------- |
| `←` `→`   | Rotar nave        |
| `↑`       | Propulsar         |
| `Espacio` | Disparar          |
| `P`       | Pausar y reanudar |

| Asteroide | Puntos |
| --------- | ------ |
| Grande    | 20     |
| Mediano   | 50     |
| Pequeño   | 100    |

Hay 3 vidas con invencibilidad al reaparecer, un nivel nuevo al limpiar todos los asteroides y un power-up cian `3x` de disparo triple durante 5 segundos. La partida se pausa sola si cambias de pestaña. La puntuación solo se ve en pantalla: todavía no se guarda.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```
