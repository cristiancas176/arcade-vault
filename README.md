## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Variables de entorno

El formulario de contacto de `/about` envía un correo con [Resend](https://resend.com). Crea un archivo `.env.local` en la raíz del proyecto (ya está en `.gitignore`, nunca lo subas al repositorio):

```bash
RESEND_API_KEY=re_xxxxxxxxxxxxxxxx      # clave de la API de Resend (API Keys → Create API Key)
CONTACT_TO_EMAIL=tu-correo@ejemplo.com  # correo que recibe los mensajes
```

El remitente es `onboarding@resend.dev`, que no necesita dominio verificado pero **solo entrega al correo con el que se registró la cuenta de Resend**. Por eso `CONTACT_TO_EMAIL` tiene que ser ese mismo correo.

Si falta alguna de las dos variables, el formulario muestra un error genérico y el servidor indica en su salida cuál falta. Si `next dev` no detecta un cambio en `.env.local`, reinícialo.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```