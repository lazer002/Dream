// "Quality you can feel": three promises that are true for every order (no invented reviews).

import { SplitHeading } from "../Reveal";
import { CutImage, imgOf, Rise } from "./shared";

const PROMISES = [
  ["Free delivery", "On every order. No minimum, no code."],
  ["Easy returns", "Not the right fit? Start a return or exchange from your account."],
  ["Secure payment", "Pay by card, UPI or netbanking through Razorpay, or choose cash on delivery."],
];

export default function Promises({ products }) {
  const photo = products[8] || products[2] || products[0];

  return (
    <section className="px-5 py-16 md:px-12 md:py-28">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <SplitHeading
            lines={["Loved by", "modern dressers"]}
            className="ed-display text-[clamp(32px,4.4vw,64px)]"
          />
          <Rise className="max-w-[300px]">
            <p className="ed-mono text-[11px] leading-[1.7]">
              Why people come back: quality, comfort, and a shop that keeps its word.
            </p>
          </Rise>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 md:mt-16 md:grid-cols-12 md:items-center">
          <Rise className="ed-cut-br bg-[var(--ed-sand)] p-8 md:col-span-3 md:p-10">
            <p className="ed-display text-[clamp(26px,2.6vw,38px)]">
              Quality you
              <br />
              can feel
            </p>
          </Rise>

          <div className="md:col-span-4 md:col-start-5">
            <CutImage
              src={imgOf(photo)}
              alt={photo?.title || ""}
              cut="tr"
              speed={6}
              className="aspect-[3/4] w-full"
            />
          </div>

          <div className="space-y-6 md:col-span-4 md:col-start-9">
            {PROMISES.map(([title, text], i) => (
              <Rise key={title} delay={i * 0.12}>
                <div className="flex gap-5 border-t border-[var(--ed-brown)]/25 pt-5">
                  <span className="ed-display text-[22px] text-[var(--ed-orange)]">0{i + 1}</span>
                  <div>
                    <p className="ed-display text-[clamp(18px,1.6vw,24px)]">{title}</p>
                    <p className="ed-mono mt-1 text-[11px] leading-[1.7]">{text}</p>
                  </div>
                </div>
              </Rise>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
