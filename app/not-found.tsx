import Link from "next/link";

export default function NotFound() {
  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">404</h1>
        <div className="sub">
          ESTE CARTUCHO NO EXISTE <span className="blink">_</span>
        </div>
        <Link href="/games" className="btn lg mt-10">
          VOLVER AL VAULT
        </Link>
      </section>
    </div>
  );
}
