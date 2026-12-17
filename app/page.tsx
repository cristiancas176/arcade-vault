import { HomeFeatures } from "@/components/home-features";
import { HomeHero } from "@/components/home-hero";

export default function HomePage() {
  return (
    <div className="home fade-in">
      <HomeHero />
      <HomeFeatures />
    </div>
  );
}
