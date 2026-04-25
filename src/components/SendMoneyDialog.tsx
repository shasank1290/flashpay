import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { sendMoney } from "@/server/wallet.functions";
import { IndianRupee, Mail, Loader2 } from "lucide-react";

interface SendMoneyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (newBalance: number) => void;
}

const SendMoneyDialog = ({ open, onOpenChange, onSuccess }: SendMoneyDialogProps) => {
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const sendMoneyFn = useServerFn(sendMoney);

  const reset = () => { setEmail(""); setAmount(""); };

  const handleSend = async () => {
    if (submitting) return;
    const numeric = Number(amount);
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      toast.error("Invalid email", { description: "Enter a valid recipient email." });
      return;
    }
    if (!numeric || numeric <= 0) {
      toast.error("Invalid amount", { description: "Enter an amount greater than 0." });
      return;
    }

    setSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not signed in.");

      const result = await sendMoneyFn({
        data: { recipientEmail: email.trim(), amount: numeric },
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success("Money sent", { description: `₹${numeric.toFixed(2)} sent to ${email.trim()}.` });
      onSuccess?.(result.newBalance);
      reset();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send money.";
      toast.error("Transfer failed", { description: message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send Money</DialogTitle>
          <DialogDescription>Transfer INR to another FlashPay user.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="send-email">Recipient Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="send-email"
                type="email"
                placeholder="recipient@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10"
                disabled={submitting}
                autoFocus
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="send-amount">Amount (INR)</Label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="send-amount"
                type="number"
                inputMode="decimal"
                min="1"
                step="1"
                placeholder="Enter amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-10"
                disabled={submitting}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSend}
            disabled={submitting}
            className="bg-gradient-primary text-primary-foreground hover:opacity-90"
          >
            {submitting ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</>) : "Send Money"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SendMoneyDialog;
