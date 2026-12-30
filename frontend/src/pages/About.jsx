import { useMemo } from "react";
import { Link } from "react-router-dom";

import { useGetCategoriesQuery, useGetProductsQuery } from "@/store/api";
import { CountUp, Magnetic, SplitHeading } from "@/components/home/Reveal";
import { useLenisSync } from "@/components/home/gsap";
import { Arrow, CutImage, Rise, ctaClass } from "@/components/home/editorial/shared";

// Taken from the one-line mission that was on this page.
const PRINCIPLES = [
  { n: "01", title: "Simple, modern essentials", text: "We design for everyday use: clothes that are easy to wear and easy to mix." },
  { n: "02", title: "Thoughtful design", text: "Every piece is made with a purpose, from the fit to the finish." },
  { n: "03", title: "Built to last", text: "Quality products that keep looking and feeling right, wear after wear." },
];

export default function About() {
  useLenisSync();

  // Real product photos (same request as the home page, so it is shared).
  const { data } = useGetProductsQuery({ q: "", limit: 24 });

  const { data: categoriesData } = useGetCategoriesQuery();
  const categoryList = categoriesData?.categories || categoriesData;
  const categoryCount = Array.isArray(categoryList) ? categoryList.length : 0;

  const items = data?.items || data?.products || [];

  const photos = useMemo(
    () =>
      items
        .map((p) => ({ src: p.images?.[1] || p.images?.[0], alt: p.title }))
        .filter((p) => p.src)
        .slice(0, 3),
    [items]
  );

  const stats = [
    { value: data?.total ?? items.length, label: "Styles to choose from" },
    { value: categoryCount, label: "Categories" },
    { value: 10, label: "% off every custom bundle" },
  ];

  return (
    <div className="text-[var(--ed-brown)]">
      {/* HERO */}
      <section className="px-5 pb-16 pt-12 md:px-12 md:pb-24 md:pt-20">
        <div className="mx-auto max-w-[1440px]">
          <Rise y={16}>
            <p className="ed-eyebrow mb-6">[ ABOUT ]</p>
          </Rise>
          <SplitHeading
            as="h1"
            lines={["About", "ENDPOINT"]}
            delay={0.1}
            className="ed-display text-[clamp(64px,15vw,230px)] leading-[0.86]"
          />
        </div>
      </section>

      {/* MISSION + FIRST PHOTO */}
      <section className="px-5 pb-20 md:px-12 md:pb-32">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-10 md:grid-cols-12 md:gap-x-6">
          <Rise className="md:col-span-7">
            <p className="ed-display text-[clamp(26px,3.8vw,56px)] leading-[1.02]">
              We design simple, modern essentials for everyday use. Our mission is to make quality products with
              thoughtful design, <span className="ed-script text-[var(--ed-orange)] normal-case">built to last.</span>
            </p>
          </Rise>

          {photos[0] && (
            <div className="md:col-span-4 md:col-start-9 md:mt-24">
              <CutImage src={photos[0].src} alt={photos[0].alt} cut="tr" className="aspect-[4/5] w-full" />
            </div>
          )}
        </div>
      </section>

      {/* PHOTOS (sand band) */}
      {photos.length === 3 && (
        <section className="bg-[var(--ed-sand)] px-5 py-16 md:px-12 md:py-28">
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 md:grid-cols-12 md:gap-x-6">
            <div className="md:col-span-5">
              <CutImage src={photos[1].src} alt={photos[1].alt} cut="br" speed={6} className="aspect-[4/5] w-full" />
            </div>
            <Rise className="flex flex-col justify-center md:col-span-3 md:col-start-6">
              <p className="ed-eyebrow mb-4">[ OUR WAY ]</p>
              <p className="ed-mono text-[12px] leading-[1.8]">
                Designed for how you actually live. Every piece is made to be worn on repeat, in comfort, with
                confidence.
              </p>
            </Rise>
            <div className="md:col-span-3 md:col-start-10 md:mt-24">
              <CutImage src={photos[2].src} alt={photos[2].alt} cut="bl" speed={9} className="aspect-[3/4] w-full" />
            </div>
          </div>
        </section>
      )}

      {/* PRINCIPLES */}
      <section className="px-5 py-20 md:px-12 md:py-32">
        <div className="mx-auto max-w-[1440px]">
          <Rise y={16}>
            <p className="ed-eyebrow mb-4">[ WHAT WE BELIEVE ]</p>
          </Rise>
          <div className="grid gap-0 border-t ed-hair md:grid-cols-3">
            {PRINCIPLES.map((p, i) => (
              <Rise
                key={p.n}
                delay={i * 0.1}
                className="border-b ed-hair py-8 md:border-b-0 md:border-r md:px-8 md:py-12 md:first:pl-0 md:last:border-r-0"
              >
                <p
                  className="ed-display text-[64px] text-transparent"
                  style={{ WebkitTextStroke: "1.5px var(--ed-orange)" }}
                >
                  {p.n}
                </p>
                <h2 className="ed-display mt-6 text-[clamp(22px,2vw,30px)]">{p.title}</h2>
                <p className="ed-mono mt-3 max-w-[320px] text-[12px] leading-[1.8]">{p.text}</p>
              </Rise>
            ))}
          </div>
        </div>
      </section>

      {/* STATS */}
      {items.length > 0 && (
        <section className="bg-[var(--ed-sand)] px-5 py-16 md:px-12 md:py-24">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3">
            {stats.map((s, i) => (
              <Rise key={s.label} delay={i * 0.08} className={i === 2 ? "col-span-2 md:col-span-1" : ""}>
                <p className="ed-display text-[clamp(44px,6vw,96px)]">
                  <CountUp to={s.value} />
                  {i < 2 ? "+" : ""}
                </p>
                <p className="ed-mono mt-2 text-[11px]">{s.label}</p>
              </Rise>
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="bg-[var(--ed-brown)] px-5 py-20 text-[var(--ed-cream)] md:px-12 md:py-32">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <SplitHeading
            lines={["See it for", "yourself."]}
            className="ed-display text-[clamp(40px,6vw,96px)]"
          />
          <Rise className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Magnetic>
              <Link to="/products" className={`${ctaClass} !text-[var(--ed-cream)]`}>
                Shop the drop
                <Arrow />
              </Link>
            </Magnetic>
            <Link
              to="/contact"
              className="ed-btn-line !border-[var(--ed-cream)] !text-[var(--ed-cream)] hover:!bg-[var(--ed-cream)] hover:!text-[var(--ed-brown)]"
            >
              Contact us
            </Link>
          </Rise>
        </div>
      </section>
    </div>
  );
}
