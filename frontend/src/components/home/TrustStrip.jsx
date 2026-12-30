// Four short promises. Text is the same as the old features carousel (shipping, support, payment)
// plus the 7-day return rule used in the help centre.

import { motion } from "framer-motion";
import { CreditCard, Headphones, RotateCcw, Truck } from "lucide-react";

const ITEMS = [
  { icon: Truck, title: "Free shipping", text: "Available across India" },
  { icon: RotateCcw, title: "7-day returns", text: "Raise a request from your orders" },
  { icon: CreditCard, title: "Secure payment", text: "Cards, UPI and COD" },
  { icon: Headphones, title: "Helpful support", text: "Monday to Friday, 10 am to 7 pm" },
];

export default function TrustStrip() {
  return (
    <section className="border-y border-[#E7E4DE] bg-white py-12 md:py-14">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-5 sm:grid-cols-2 md:px-12 lg:grid-cols-4">
        {ITEMS.map(({ icon: Icon, title, text }, i) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: i * 0.08 }}
            className="flex items-center gap-4"
          >
            <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-[#F4F2EE]">
              <Icon className="h-6 w-6" strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-[15px] font-semibold">{title}</p>
              <p className="mt-0.5 text-[13px] text-neutral-600">{text}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
