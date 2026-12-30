import {
    ArrowRight,
    Facebook,
    Headphones,
    Instagram,
    MessageCircle,
    ShieldCheck,
    Truck,
} from "lucide-react";
import { useState } from "react";
import { motion } from "framer-motion";
import api from "@/utils/config";
import { errorMessage } from "@/utils/session";
import { toast } from "react-hot-toast";
import { Link, useLocation } from "react-router-dom";
import Logo from "./Logo.jsx";

const EASE = [0.16, 1, 0.3, 1];

export default function Footer() {
    const { pathname } = useLocation();
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);


const handleSubmit = async (e) => {
  e.preventDefault();

  if (!email || !email.includes("@")) {
    toast.error("Enter a valid email");
    return;
  }

  try {
    setLoading(true);

    await api.post("/newsletter", { email });

    toast.success("Subscribed successfully 🎉");

    setEmail(""); // reset input

  } catch (err) {
    toast.error(errorMessage(err, "Failed to subscribe"));
  } finally {
    setLoading(false);
  }
};
    const columns = [
        {
            title: "Shop",
            links: [
                { label: "Men", to: "/products" },
                { label: "New Arrivals", to: "/newarrivals" },
                { label: "Collections", to: "/collections" },
                { label: "Create Bundle", to: "/build-your-look" },
            ],
        },
        {
            title: "Help",
            links: [
                { label: "FAQs", to: "/pages/faq" },
                { label: "Contact Us", to: "/contact" },
                { label: "Shipping Policy", to: "/policies/shipping-policy" },
                { label: "Return & Exchange", to: "/return" },
                { label: "Refund Policy", to: "/policies/refund-policy" },
            ],
        },
        {
            title: "About",
            links: [
                { label: "Our Story", to: "/about" },
                { label: "Terms & Conditions", to: "/pages/terms-conditions" },
                { label: "Privacy Policy", to: "/policies/privacy-policy" },
            ],
        },
    ];

    const socials = [
        { label: "Instagram", href: "https://instagram.com", Icon: Instagram },
        { label: "Facebook", href: "https://facebook.com", Icon: Facebook },
        { label: "WhatsApp", href: "https://wa.me/9876543210", Icon: MessageCircle },
    ];

    const benefits = [
        { Icon: Truck, text: "Free Shipping on All Orders" },
        { Icon: Headphones, text: "Customer Support Mon–Fri, 10 am – 7 pm" },
        { Icon: ShieldCheck, text: "Secure & Smooth Payments" },
    ];

    return (
        <footer className="overflow-hidden bg-[var(--ed-brown)] text-[var(--ed-cream)]">
            <div className="mx-auto max-w-[1440px] px-5 pt-16 md:px-12 md:pt-20">

                {/* NEWSLETTER */}
                <div className="grid gap-10 border-b border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] pb-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end lg:gap-20 lg:pb-16">
                    <motion.div
                        initial={{ opacity: 0, y: 40 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, ease: EASE }}
                    >
                        <p className="ed-eyebrow mb-5 text-[var(--ed-orange)]">[ Newsletter ]</p>
                        <h3 className="ed-display text-[clamp(38px,5.4vw,84px)]">
                            Never miss
                            <br />
                            a drop
                        </h3>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 40 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
                    >
                        <p className="ed-mono max-w-md text-[12px] leading-[1.8] opacity-80">
                            Subscribe to our newsletter and never miss a drop, deal or new collection.
                        </p>

                        <form onSubmit={handleSubmit} className="mt-6 max-w-lg">
                            <div className="relative flex h-14 items-center border border-[color-mix(in_srgb,var(--ed-cream)_35%,transparent)] transition-colors focus-within:border-[var(--ed-orange)]">
                                <label htmlFor="footer-email" className="sr-only">
                                    Email address
                                </label>
                                <input
                                    id="footer-email"
                                    type="email"
                                    required
                                    autoComplete="email"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="ed-mono h-full w-full bg-transparent pl-5 pr-16 text-[13px] text-[var(--ed-cream)] outline-none placeholder:text-[color-mix(in_srgb,var(--ed-cream)_50%,transparent)]"
                                />
                                <button
                                    type="submit"
                                    disabled={loading}
                                    aria-label="Subscribe"
                                    className="absolute right-0 flex h-14 w-14 items-center justify-center bg-[var(--ed-orange)] text-white transition-colors duration-300 hover:bg-[var(--ed-cream)] hover:text-[var(--ed-brown)] active:scale-95 disabled:opacity-60"
                                >
                                    <ArrowRight size={18} />
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>

                {/* LINKS */}
                <div className="grid grid-cols-2 gap-x-8 gap-y-12 py-14 md:grid-cols-4 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:py-16">

                    {/* Brand */}
                    <div className="col-span-2 md:col-span-4 lg:col-span-1">
                        <Link to="/" aria-label="ENDPOINT home" className="inline-block">
                            <Logo className="h-9 w-auto max-w-full text-[var(--ed-cream)]" />
                        </Link>
                        <p className="ed-mono mt-5 max-w-xs text-[12px] leading-[1.8] opacity-80">
                            Premium casual wear for the modern generation. Style, comfort and quality in every piece.
                        </p>
                        <div className="mt-7 flex gap-3">
                            {socials.map(({ label, href, Icon }) => (
                                <a
                                    key={label}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={label}
                                    className="flex h-11 w-11 items-center justify-center border border-[color-mix(in_srgb,var(--ed-cream)_35%,transparent)] transition-colors duration-300 hover:border-[var(--ed-orange)] hover:bg-[var(--ed-orange)] hover:text-white"
                                >
                                    <Icon size={18} />
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Link columns */}
                    {columns.map(({ title, links }, ci) => (
                        <motion.div
                            key={title}
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.8, ease: EASE, delay: ci * 0.08 }}
                        >
                            <h3 className="ed-eyebrow mb-5 text-[var(--ed-orange)]">[ {title} ]</h3>
                            <ul className="space-y-3.5">
                                {links.map(({ label, to }) => (
                                    <li key={label}>
                                        <Link
                                            to={to}
                                            className="ed-mono group inline-flex items-center gap-2 text-[12px] uppercase transition-all duration-300 hover:translate-x-1 hover:text-[var(--ed-orange)]"
                                        >
                                            {label}
                                            <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </motion.div>
                    ))}
                </div>

                {/* BENEFITS + COPYRIGHT */}
                <div className="flex flex-col gap-5 border-t border-[color-mix(in_srgb,var(--ed-cream)_20%,transparent)] py-7 lg:flex-row lg:items-center lg:justify-between">
                    <ul className="ed-mono flex flex-col gap-3 text-[11px] uppercase md:flex-row md:items-center md:gap-0">
                        {benefits.map(({ Icon, text }, i) => (
                            <li
                                key={text}
                                className={`flex items-center gap-2.5 md:pr-8 ${
                                    i > 0 ? "md:border-l md:border-[color-mix(in_srgb,var(--ed-cream)_25%,transparent)] md:pl-8" : ""
                                }`}
                            >
                                <Icon className="h-5 w-5 shrink-0 text-[var(--ed-orange)]" strokeWidth={1.5} aria-hidden="true" />
                                {text}
                            </li>
                        ))}
                    </ul>
                    <p className="ed-mono text-[11px] uppercase opacity-70">
                        © {new Date().getFullYear()} ENDPOINT – All Rights Reserved
                    </p>
                </div>

            </div>

            {/* Giant wordmark rising in, cropped by the bottom edge. The home page already ends with one (ClosingBand). */}
            {pathname !== "/" && (
                <div className="mx-auto mt-4 max-w-[1440px] overflow-hidden px-5 md:px-12" aria-hidden="true">
                    <motion.p
                        initial={{ y: "70%" }}
                        whileInView={{ y: "14%" }}
                        viewport={{ once: true, margin: "0px 0px -5% 0px" }}
                        transition={{ duration: 1.4, ease: EASE }}
                        className="ed-display text-center text-[clamp(70px,21vw,340px)] leading-[0.82] text-[var(--ed-cream)]"
                    >
                        ENDPOINT
                    </motion.p>
                </div>
            )}
        </footer>
    );
}
