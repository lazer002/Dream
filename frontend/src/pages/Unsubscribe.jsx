// The "Unsubscribe" link at the bottom of our marketing emails lands here: /unsubscribe?email=...&token=...

import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";

import { useOptOutOfEmailsMutation } from "@/store/api";
import { errorMessage } from "@/utils/session";

export default function Unsubscribe() {
  const [params] = useSearchParams();
  const email = params.get("email")?.trim() || "";
  const token = params.get("token") || "";

  const [optOut, { isLoading }] = useOptOutOfEmailsMutation();
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");

    try {
      await optOut({ email, token }).unwrap();
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, "This link isn't valid any more. Write to support@garrib.com and we'll remove you."));
    }
  }

  const invalid = !email || !token;

  return (
    <main className="min-h-[70vh] bg-[var(--ed-cream)] px-5 py-20 text-[var(--ed-brown)]">
      <div className="mx-auto max-w-xl">
        <p className="ed-eyebrow text-[var(--ed-orange)]">[ Emails ]</p>

        <h1 className="ed-display mt-4 text-[clamp(44px,7vw,84px)]">{done ? "You're unsubscribed." : "Unsubscribe"}</h1>

        {done ? (
          <>
            <p className="ed-mono ed-muted mt-6 text-[13px] leading-[1.8]">
              <strong className="text-[var(--ed-brown)]">{email}</strong> won't get promotions or news from us any more. You'll still get emails about
              your orders.
            </p>
            <Link to="/" className="ed-btn mt-8">
              Back to the store
            </Link>
          </>
        ) : invalid ? (
          <p className="ed-mono ed-muted mt-6 text-[13px] leading-[1.8]">
            This link is incomplete. Open the unsubscribe link from the email again, or write to{" "}
            <a href="mailto:support@garrib.com" className="font-bold text-[var(--ed-brown)] underline">
              support@garrib.com
            </a>
            .
          </p>
        ) : (
          <>
            <p className="ed-mono ed-muted mt-6 text-[13px] leading-[1.8]">
              Stop promotions and news emails to <strong className="text-[var(--ed-brown)]">{email}</strong>? Emails about your orders will still arrive.
            </p>

            {error && (
              <p role="alert" className="ed-mono mt-5 text-[12px] leading-[1.7] text-[#C42A1F]">
                {error}
              </p>
            )}

            <button type="button" onClick={submit} disabled={isLoading} className="ed-btn mt-8">
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Unsubscribe me
            </button>
          </>
        )}
      </div>
    </main>
  );
}
