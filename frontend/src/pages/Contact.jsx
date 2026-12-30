import { useId, useState } from "react"
import { Link } from "react-router-dom"
import { Clock3, Package, RotateCcw, Truck } from "lucide-react"
import toast from "react-hot-toast"
import api from "@/utils/config"
import { errorMessage } from "@/utils/session"
import { Magnetic, SplitHeading } from "@/components/home/Reveal"
import { Arrow, Rise } from "@/components/home/editorial/shared"

// Label + bordered wrapper (the storefront strips borders from bare inputs). Every other prop goes to the input.
function Field({ label, as: Tag = "input", ...props }) {
  const id = useId()

  return (
    <div>
      <label htmlFor={id} className="ed-eyebrow mb-2 block">
        {label}
      </label>
      <div className="ed-field">
        <Tag
          id={id}
          className={`block w-full min-w-0 px-4 outline-none ${Tag === "textarea" ? "min-h-[150px] resize-none py-3" : "h-12"}`}
          {...props}
        />
      </div>
    </div>
  )
}

const EMPTY = { name: "", email: "", message: "" }

const HELP = [
  { icon: Package, title: "Track an order", text: "See where your order is right now.", to: "/trackorder" },
  { icon: RotateCcw, title: "Returns & exchange", text: "Start a return or an exchange.", to: "/return" },
  { icon: Truck, title: "Your orders", text: "All your past and current orders.", to: "/orders" },
]

export default function Contact() {
  const [form, setForm] = useState(EMPTY)
  const [sending, setSending] = useState(false)

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (sending) return

    try {
      setSending(true)
      await api.post("/contact", {
        name: form.name.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
      })
      toast.success("Message sent successfully")
      setForm(EMPTY)
    } catch (err) {
      toast.error(errorMessage(err, "Failed to send message"))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="text-[var(--ed-brown)]">
      <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-12 md:px-12 md:pt-20">
        <header className="border-b border-[color-mix(in_srgb,var(--ed-brown)_20%,transparent)] pb-10 md:pb-14">
          <Rise y={16}>
            <p className="ed-eyebrow mb-5">[ CONTACT ]</p>
          </Rise>
          <SplitHeading
            as="h1"
            lines={["Let's talk"]}
            delay={0.1}
            className="ed-display text-[clamp(52px,11vw,170px)] leading-[0.88]"
          />
          <Rise delay={0.35} y={20}>
            <p className="ed-mono mt-6 max-w-xl text-[12px] leading-[1.8] ed-muted">
              Questions about an order, a fit or anything else? Send us a message and we'll get back to you.
            </p>
          </Rise>
        </header>

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20">
          {/* HELP */}
          <div className="space-y-4">
            <Rise>
              <div className="flex items-center gap-4 bg-[var(--ed-brown)] p-6 text-[var(--ed-cream)]">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-orange)] text-white">
                  <Clock3 className="h-5 w-5" />
                </span>
                <div>
                  <p className="ed-eyebrow opacity-70">[ SUPPORT HOURS ]</p>
                  <p className="ed-mono mt-1 text-[13px] font-bold">Monday to Friday, 10 am – 7 pm</p>
                </div>
              </div>
            </Rise>

            <p className="ed-eyebrow pt-6">[ QUICK HELP ]</p>

            {HELP.map(({ icon: Icon, title, text, to }, i) => (
              <Rise key={to} delay={i * 0.08} y={24}>
                <Link
                  to={to}
                  className="group flex items-center gap-4 border ed-hair p-5 transition-colors duration-300 hover:border-[var(--ed-orange)] hover:bg-[var(--ed-sand)]"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--ed-sand)] text-[var(--ed-orange)] transition-colors group-hover:bg-[var(--ed-cream)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="ed-display block text-[20px]">{title}</span>
                    <span className="ed-mono ed-muted mt-1 block text-[11px] leading-[1.7]">{text}</span>
                  </span>
                  <Arrow className="h-9 w-9" />
                </Link>
              </Rise>
            ))}
          </div>

          {/* FORM */}
          <Rise>
            <form onSubmit={handleSubmit} className="ed-panel space-y-5 p-6 sm:p-10">
              <div className="mb-2">
                <h2 className="ed-display text-[clamp(28px,3vw,44px)]">Send a message</h2>
                <p className="ed-mono ed-muted mt-2 text-[11px]">All fields are required.</p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                  placeholder="Your name"
                  autoComplete="name"
                />
                <Field
                  label="Email"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>

              <Field
                as="textarea"
                label="Message"
                name="message"
                value={form.message}
                onChange={handleChange}
                required
                rows={5}
                placeholder="How can we help?"
              />

              <Magnetic className="w-full">
                <button type="submit" disabled={sending} className="ed-btn group w-full">
                  {sending ? "Sending..." : "Send message"}
                  {!sending && <Arrow className="h-8 w-8 !bg-[var(--ed-brown)]" />}
                </button>
              </Magnetic>
            </form>
          </Rise>
        </div>
      </div>
    </div>
  )
}
