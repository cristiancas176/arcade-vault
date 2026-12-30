import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

type AuthPageProps = PageProps<"/auth">;

/** Messages for the values of ?error=, so that the URL cannot write its own. */
const URL_ERRORS: Record<string, string> = {
  enlace: "El enlace de confirmación ha caducado o no es válido.",
  social: "No se pudo entrar con Google o GitHub. Inténtalo de nuevo.",
};

export default function AuthPage({ searchParams }: AuthPageProps) {
  // No fallback form: it could show the wrong tab and lose what was typed in it
  return (
    <Suspense fallback={null}>
      <AuthFromUrl searchParams={searchParams} />
    </Suspense>
  );
}

/** /auth?tab=sign-up opens the sign-up tab; anything else opens sign-in. */
async function AuthFromUrl({
  searchParams,
}: Pick<AuthPageProps, "searchParams">) {
  const { tab, error } = await searchParams;
  const initialTab = tab === "sign-up" ? "sign-up" : "sign-in";
  const initialError =
    typeof error === "string" ? (URL_ERRORS[error] ?? null) : null;

  return (
    <AuthForm
      key={`${initialTab}:${initialError}`}
      initialTab={initialTab}
      initialError={initialError}
    />
  );
}
