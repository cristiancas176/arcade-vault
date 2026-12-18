import Link from "next/link";
import { Reveal } from "@/components/reveal";

export function HomeFinal() {
  return (
    <Reveal className="home-final">
      <h2 className="final-title pixel">¿LISTO PARA JUGAR?</h2>
      <Link href="/games" className="btn xl pulse final-cta text-center">
        INSERTAR MONEDA →
      </Link>
      <div className="final-tag">
        Gratis. Sin registro obligatorio. Empieza en segundos.
      </div>
    </Reveal>
  );
}
