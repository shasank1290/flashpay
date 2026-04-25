import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const sendSchema = z.object({
  recipientEmail: z.string().trim().toLowerCase().email().max(255),
  amount: z.number().positive().finite().max(10_000_000),
});

export const sendMoney = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => sendSchema.parse(input))
  .handler(async ({ data, context }) => {
    const senderId = context.userId;
    const amount = Math.round(data.amount * 100) / 100;

    // Look up recipient by email via admin auth API
    const { data: list, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    if (listErr) throw new Error("Could not look up recipient.");
    const recipient = list.users.find(
      (u) => (u.email || "").toLowerCase() === data.recipientEmail,
    );
    if (!recipient) throw new Error("Recipient not found.");
    if (recipient.id === senderId) throw new Error("You cannot send money to yourself.");

    // Sender wallet
    const { data: senderWallet, error: sErr } = await supabaseAdmin
      .from("wallets")
      .select("inr")
      .eq("user_id", senderId)
      .single();
    if (sErr || !senderWallet) throw new Error("Sender wallet not found.");
    if (Number(senderWallet.inr) < amount) throw new Error("Insufficient balance.");

    // Recipient wallet
    const { data: recipWallet, error: rErr } = await supabaseAdmin
      .from("wallets")
      .select("inr")
      .eq("user_id", recipient.id)
      .single();
    if (rErr || !recipWallet) throw new Error("Recipient wallet not initialized.");

    const newSender = Number(senderWallet.inr) - amount;
    const newRecip = Number(recipWallet.inr) + amount;

    const { error: u1 } = await supabaseAdmin
      .from("wallets")
      .update({ inr: newSender })
      .eq("user_id", senderId);
    if (u1) throw new Error("Failed to debit sender.");

    const { error: u2 } = await supabaseAdmin
      .from("wallets")
      .update({ inr: newRecip })
      .eq("user_id", recipient.id);
    if (u2) {
      // rollback sender
      await supabaseAdmin.from("wallets").update({ inr: senderWallet.inr }).eq("user_id", senderId);
      throw new Error("Failed to credit recipient.");
    }

    const { data: senderUser } = await supabaseAdmin.auth.admin.getUserById(senderId);
    const senderEmail = senderUser?.user?.email ?? null;

    const txnid = `SEND-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await supabaseAdmin.from("transactions").insert([
      {
        user_id: senderId,
        type: "SEND",
        amount_from: amount,
        amount_to: amount,
        currency_from: "INR",
        currency_to: "INR",
        status: "SUCCESS",
        txnid: `${txnid}:to:${recipient.id}`,
        counterparty_email: recipient.email ?? data.recipientEmail,
      },
      {
        user_id: recipient.id,
        type: "RECEIVE",
        amount_from: amount,
        amount_to: amount,
        currency_from: "INR",
        currency_to: "INR",
        status: "SUCCESS",
        txnid: `${txnid}:from:${senderId}`,
        counterparty_email: senderEmail,
      },
    ]);

    return { success: true, newBalance: newSender };
  });
