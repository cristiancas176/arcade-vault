import { HomeActivity } from "@/components/home-activity";
import { HomeFeatures } from "@/components/home-features";
import { HomeFinal } from "@/components/home-final";
import { HomeGames } from "@/components/home-games";
import { HomeHero } from "@/components/home-hero";
import { HomePricing } from "@/components/home-pricing";
import { HomeStats } from "@/components/home-stats";

export default function HomePage() {
  return (
    <div className="home fade-in">
      <HomeHero />
      <HomeFeatures />
      <HomeGames />
      <HomeStats />
      <HomeActivity />
      <HomePricing />
      <HomeFinal />
    </div>
  );
}
