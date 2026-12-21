"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, UserPlus } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function RegisterPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <section className="w-full max-w-2xl rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              100% Free Community Membership
            </span>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              JOIN THROTTLE WARRIORS
            </h1>
            <p className="text-sm text-on-surface-muted">
              Claim your unique pilot callsign to showcase rigs, buy &amp; sell spareparts, and rent streamer gear.
            </p>
          </div>

          {submitted ? (
            <div className="p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <h2 className="font-headline text-headline-md uppercase">Welcome to the Squadron</h2>
              <p className="text-sm text-on-surface-muted">
                Your free membership request is registered. Head to your Member Hub to view your Digital Member Card.
              </p>
              <Link
                href="/dashboard"
                className="mt-2 px-5 py-2.5 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider"
              >
                Open Member Hub
              </Link>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSubmitted(true);
              }}
              className="flex flex-col gap-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Unique Pilot Callsign
                  <input required type="text" placeholder="VORTEXFPV" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Full Name
                  <input required type="text" placeholder="Rama Pratama" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Email
                  <input required type="email" placeholder="pilot@domain.com" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  WhatsApp Number
                  <input required type="tel" placeholder="0812xxxxxxxx" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Origin City (for Seller Shipping)
                  <input required type="text" placeholder="Bandung" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Flying Specialty
                  <select className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0">
                    <option>Freestyle</option>
                    <option>Racing</option>
                    <option>Cinelifter</option>
                    <option>Whoop / Micro</option>
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                Password
                <input required type="password" placeholder="Create a strong password" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
              </label>

              <button
                type="submit"
                className="mt-2 w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Create Free Account
              </button>
            </form>
          )}

          <p className="text-center text-xs text-on-surface-muted">
            Already a member?{" "}
            <Link href="/login" className="text-on-surface font-semibold underline hover:text-primary">
              Login here
            </Link>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
