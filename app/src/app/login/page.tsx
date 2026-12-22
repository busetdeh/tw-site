"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitNext = searchParams.get("next");
  const nextPath = explicitNext || "/dashboard";
  const callbackError = searchParams.get("error");

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    callbackError === "auth_callback_failed"
      ? "Verifikasi login gagal. Silakan coba masuk kembali."
      : ""
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes("@")) {
      setError("Masukkan alamat email yang terdaftar untuk masuk.");
      return;
    }

    if (!isSupabaseConfigured()) {
      router.push(nextPath.startsWith("/") ? nextPath : "/dashboard");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data: authData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

      if (signInError) {
        setError(
          signInError.message === "Invalid login credentials"
            ? "Email atau password tidak sesuai."
            : signInError.message
        );
        return;
      }

      if (explicitNext && explicitNext.startsWith("/")) {
        router.push(explicitNext);
        router.refresh();
        return;
      }

      let target = "/dashboard";
      if (authData.user) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (profileData?.role === "admin") {
          target = "/admin";
        }
      }

      router.push(target);
      router.refresh();
    } catch {
      setError("Terjadi kendala koneksi. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="w-full max-w-md rounded-md bg-surface-container border border-outline p-6 sm:p-8 flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
          Squadron Access
        </span>
        <h1 className="font-headline text-display-md-mobile uppercase text-on-surface">
          MEMBER LOGIN
        </h1>
        <p className="text-sm text-on-surface-muted">
          Sign in with your registered email to access your rigs, orders, and seller hub.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
          Email Address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="pilot@domain.com"
            className="rounded bg-surface border border-outline text-sm text-on-surface placeholder:text-on-surface-muted px-3 py-2.5 focus:border-secondary focus:ring-0"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
          Password
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

        {error && (
          <div
            role="alert"
            className="p-3 rounded bg-surface border border-primary/60 text-sm text-primary"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-sm font-semibold uppercase tracking-wider cursor-pointer transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Signing In...
            </>
          ) : (
            <>
              Sign In to Member Hub
              <ArrowRight className="w-4 h-4" />
            </>
          )}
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
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <Suspense
          fallback={
            <div className="w-full max-w-md h-80 rounded-md bg-surface-container border border-outline animate-pulse" />
          }
        >
          <LoginForm />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
