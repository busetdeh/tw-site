import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const callsign = String(body.callsign || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();

    if (callsign.length < 3) {
      return NextResponse.json(
        { error: "Email atau callsign tidak valid." },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return NextResponse.json(
        { error: "Login callsign belum dikonfigurasi di server." },
        { status: 500 }
      );
    }

    const admin = createSupabaseAdmin(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .ilike("callsign", callsign)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Email atau callsign tidak terdaftar." },
        { status: 401 }
      );
    }

    const { data: userData, error: userError } = await admin.auth.admin.getUserById(profile.id);
    if (userError || !userData.user?.email) {
      return NextResponse.json(
        { error: "Email atau callsign tidak terdaftar." },
        { status: 401 }
      );
    }

    return NextResponse.json({ email: userData.user.email });
  } catch {
    return NextResponse.json(
      { error: "Format login tidak valid." },
      { status: 400 }
    );
  }
}
