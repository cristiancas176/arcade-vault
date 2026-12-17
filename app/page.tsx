import { HomeActivity } from "@/components/home-activity";
import { HomeFeatures } from "@/components/home-features";
import { HomeGames } from "@/components/home-games";
import { HomeHero } from "@/components/home-hero";
import { HomeStats } from "@/components/home-stats";

export default function HomePage() {
  return (
    <div className="home fade-in">
      <HomeHero />
      <HomeFeatures />
      <HomeGames />
      <HomeStats />
      <HomeActivity />
    </div>
  );
}
