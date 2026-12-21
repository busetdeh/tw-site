"use client";

import { useState } from "react";
import Image from "next/image";
import { CheckCircle2, Wrench } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function RepairBookingPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="relative aspect-square rounded-md overflow-hidden border border-outline bg-surface-deep">
              <Image src="/images/repair/image_1.png" alt="TW Basecamp repair bench" fill priority sizes="400px" className="object-cover" />
            </div>
            <div className="rounded-md bg-surface-container border border-outline p-4 flex flex-col gap-1 text-sm">
              <p className="inline-flex items-center gap-2 font-semibold text-on-surface">
                <Wrench className="w-4 h-4 text-primary" />
                TW Basecamp Workshop
              </p>
              <p className="text-on-surface-muted text-[13px]">
                Jakarta Selatan • Est. 1–2 days turnaround for FC/ESC soldering, ELRS binding, and Blackbox PID tuning.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col gap-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Service &amp; Coaching
              </span>
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface mt-1">
                FPV REPAIR &amp; TRAINING BOOKING
              </h1>
            </div>

            {submitted ? (
              <div className="p-6 rounded-md bg-surface border border-success/40 flex flex-col items-center text-center gap-3">
                <CheckCircle2 className="w-10 h-10 text-green-500" />
                <h2 className="font-headline text-headline-md uppercase">Booking Received</h2>
                <p className="text-sm text-on-surface-muted">
                  Our Basecamp technician will confirm your drop-off slot via WhatsApp shortly.
                </p>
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
                    Service Type
                    <select className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0">
                      <option>ESC / FC Soldering &amp; Repair</option>
                      <option>Custom Full Rig Build</option>
                      <option>Blackbox PID &amp; Filter Tune</option>
                      <option>1-on-1 Acro &amp; Race Coaching</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    Preferred Drop-off Date
                    <input type="date" required defaultValue="2026-01-25" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    Pilot Callsign / Name
                    <input required type="text" placeholder="@VORTEXFPV" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                    WhatsApp Number
                    <input required type="tel" placeholder="0812xxxxxxxx" className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Issue / Notes
                  <textarea rows={4} placeholder="Describe frame size, VTX system, crash symptoms..." className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2.5 focus:border-secondary focus:ring-0" />
                </label>
                <button
                  type="submit"
                  className="w-full px-6 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Confirm Repair Booking
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
