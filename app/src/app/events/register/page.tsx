"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function EventRegisterPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-6">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Events
        </Link>

        <div className="rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col gap-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Event RSVP • Free Pilot Slot
            </span>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface mt-1">
              PILOT EVENT REGISTRATION
            </h1>
          </div>

          {submitted ? (
            <div className="p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
              <h2 className="font-headline text-headline-md uppercase">RSVP Confirmed</h2>
              <p className="text-sm text-on-surface-muted">
                Your pilot slot has been reserved. Check your Member Hub for your event QR check-in code.
              </p>
              <Link href="/dashboard" className="mt-2 px-5 py-2.5 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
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
                  Event
                  <select className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0">
                    <option>Jakarta Night Bando Jam (24 Jan)</option>
                    <option>West Java Spec Cup Qualifier (08 Feb)</option>
                    <option>Surabaya Micro Whoop Open (22 Feb)</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Pilot Callsign
                  <input required type="text" placeholder="@YOUR_CALLSIGN" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  VTX System
                  <select className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0">
                    <option>DJI O3 / O4</option>
                    <option>HDZero</option>
                    <option>Walksnail Avatar</option>
                    <option>Analog 5.8GHz</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  WhatsApp Number
                  <input required type="tel" placeholder="0812xxxxxxxx" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
              </div>
              <button
                type="submit"
                className="mt-2 w-full px-6 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer"
              >
                Complete Pilot Registration
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
