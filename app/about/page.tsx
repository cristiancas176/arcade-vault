import { AboutContact } from "@/components/about-contact";
import { AboutDivider } from "@/components/about-divider";
import { AboutHero } from "@/components/about-hero";

export default function AboutPage() {
  return (
    <div className="about fade-in">
      <AboutHero />
      <AboutDivider />
      <AboutContact />
    </div>
  );
}
