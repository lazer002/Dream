import { SplitHeading } from "@/components/home/Reveal";
import { Rise } from "@/components/home/editorial/shared";

export default function HeroSection() {
  return (
    <section className="relative h-[75vh] overflow-hidden bg-[var(--ed-brown)]">

      <img
        src="/images/look-builder-hero.jpg"
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
      />

      <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--ed-brown)_62%,transparent)]" />

      <div className="relative h-full flex items-center justify-center">

        <div className="text-center text-[var(--ed-cream)] px-6">

          <Rise y={16}>
            <p className="ed-eyebrow mb-5">
              [ PERSONAL STYLING ]
            </p>
          </Rise>

          <SplitHeading
            as="h1"
            lines={["BUILD YOUR LOOK"]}
            delay={0.1}
            className="ed-display text-[clamp(44px,9vw,140px)]"
          />

          <Rise delay={0.3} y={20}>
            <p className="ed-mono max-w-2xl mx-auto mt-6 text-[12px] leading-[1.8] opacity-80">
              Create your own outfit and unlock
              exclusive bundle savings.
            </p>
          </Rise>
        </div>
      </div>
    </section>
  );
}
