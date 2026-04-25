import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const schema = z.object({
  aadhaar_number: z.string().regex(/^\d{12}$/, "Aadhaar must be 12 digits"),
});

async function getSandboxAccessToken() {
  const apiKey = process.env.SANDBOX_API_KEY;
  const apiSecret = process.env.SANDBOX_API_SECRET;
  if (!apiKey || !apiSecret) {
    throw new Error("Sandbox API credentials are not configured.");
  }
  const res = await fetch("https://api.sandbox.co.in/authenticate", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "x-api-secret": apiSecret,
      "x-api-version": "1.0",
    },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Sandbox auth failed (${res.status}): ${txt.slice(0, 200)}`);
  }
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("Sandbox auth did not return an access token.");
  return { token: json.access_token, apiKey };
}

export const verifyDigilocker = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => schema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { token, apiKey } = await getSandboxAccessToken();

    const res = await fetch("https://api.sandbox.co.in/kyc/digilocker/user/verify", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-api-key": apiKey,
        "x-api-version": "1.0",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ aadhaar_number: data.aadhaar_number }),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      data?: { user_exists?: boolean; message?: string };
      message?: string;
    };

    if (!res.ok) {
      return {
        success: false,
        message: payload?.message || `Verification failed (${res.status}).`,
      };
    }

    const userExists = payload?.data?.user_exists === true;
    if (!userExists) {
      return { success: false, message: "User not found in DigiLocker." };
    }

    const { error } = await supabase
      .from("profiles")
      .update({ is_verified: true })
      .eq("user_id", userId);
    if (error) {
      return { success: false, message: "Verified by DigiLocker but failed to update profile." };
    }

    return { success: true, message: "KYC verified via DigiLocker." };
  });
