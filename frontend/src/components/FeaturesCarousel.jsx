"use client";

import { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import { Truck, Headphones, CreditCard } from "lucide-react";

const FeaturesCarousel = () => {
  const features = [
    {
      icon: <Truck className="w-12 h-12 text-[var(--ed-orange)] mx-auto" />,
      title: "Free Product Shipping",
      description: "Available across India",
    },
    {
      icon: <Headphones className="w-12 h-12 text-[var(--ed-orange)] mx-auto" />,
      title: "Helpful Customer Support",
      description: "Monday to Friday 10 am - 7 pm",
    },
    {
      icon: <CreditCard className="w-12 h-12 text-[var(--ed-orange)] mx-auto" />,
      title: "Secure & Smooth Payment",
      description: "Includes Credit Card, UPI, and COD",
    },
  ];

  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <section className="bg-[var(--ed-cream)] py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="ed-display mb-12 text-[clamp(32px,4.4vw,56px)] text-[var(--ed-brown)]">
          Why Choose Us
        </h2>

        <Swiper
          modules={[Pagination]}
          spaceBetween={0}
          slidesPerView={1}
          onSlideChange={(swiper) => setActiveIndex(swiper.activeIndex)}
          pagination={false} // Disable default Swiper pagination
          breakpoints={{
            640: { slidesPerView: 2 },
            1024: { slidesPerView: 3 },
          }}
          className="pb-8"
        >
          {features.map((feature, index) => (
            <SwiperSlide key={index}>
              <div
                className={`p-8 flex flex-col items-center text-center transition-all duration-300 cursor-pointer
                  ${
                    index !== features.length - 1
                      ? "border-r ed-hair lg:border-r"
                      : ""
                  }`}
              >
                {feature.icon}
                <h3 className="ed-display mb-2 mt-4 text-[20px] text-[var(--ed-brown)]">
                  {feature.title}
                </h3>
                <p className="ed-mono text-[12px] leading-[1.7] text-[var(--ed-brown)]">{feature.description}</p>
              </div>
            </SwiperSlide>
          ))}
        </Swiper>

        {/* Custom Pagination Dots */}
        <div className="flex justify-center mt-6 space-x-2 md:hidden">
          {features.map((_, index) => (
            <span
              key={index}
              className={`w-3 h-3 rounded-full transition-all ${
                activeIndex === index ? "bg-[var(--ed-orange)]" : "bg-[var(--ed-tan)]"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesCarousel;
