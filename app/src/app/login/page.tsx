"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [identity, setIdentity] = useState("");
  const [message, setMessage] = useState("");

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <section className="w-full max-w-md rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Squadron Access
            </span>
            <h1 className="font-headline text-display-md-mobile uppercase text-on-surface">
              MEMBER LOGIN
            </h1>
            <p className="text-sm text-on-surface-muted">
              Sign in with your pilot callsign or email to access your rigs, orders, and seller hub.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMessage(`Signed in as ${identity || "Pilot"}.`);
            }}
            className="flex flex-col gap-4"
          >
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
              Callsign or Email
              <input
                type="text"
                required
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
                placeholder="@VORTEXFPV or pilot@domain.com"
                className="rounded bg-surface border border-outline text-sm text-on-surface placeholder:text-on-surface-muted px-3 py-2.5 focus:border-secondary focus:ring-0"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
              Password
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="Enter your password"
                  className="w-full rounded bg-surface border border-outline text-sm text-on-surface placeholder:text-on-surface-muted pl-3 pr-11 py-2.5 focus:border-secondary focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {message && (
              <div className="p-3 rounded bg-surface border border-outline text-sm text-on-surface">
                {message}{" "}
                <Link href="/dashboard" className="text-primary font-semibold underline ml-1">
                  Open Member Hub
                </Link>
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Sign In to Member Hub
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="border-t border-outline pt-5 flex flex-col gap-3 text-center">
            <p className="text-xs text-on-surface-muted">
              Don&apos;t have a squadron account yet?
            </p>
            <Link
              href="/register"
              className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded border border-outline-strong hover:border-secondary bg-surface text-on-surface text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Create Free Membership
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
