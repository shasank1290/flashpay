import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Navbar from "@/components/Navbar";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, ShieldCheck, ArrowLeftRight, History, IndianRupee, Bitcoin, DollarSign, Fingerprint, CheckCircle2, XCircle, Pencil } from "lucide-react";
import { verifyDigilocker } from "@/server/kyc.functions";

export const Route = createFileRoute("/dashboard")({
  component: () => (
    <ProtectedRoute>
      <Dashboard />
    </ProtectedRoute>
  ),
});

function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState<{ name: string; is_verified: boolean } | null>(null);
  const [wallet, setWallet] = useState<{ inr: number; btc: number; usd: number } | null>(null);
  const [aadhaar, setAadhaar] = useState("");
  const [kycLoading, setKycLoading] = useState(false);
  const [kycStep, setKycStep] = useState<"input" | "verifying" | "verified" | "failed">("input");
  const [kycError, setKycError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [profileRes, walletRes] = await Promise.all([
        supabase.from("profiles").select("name, is_verified").eq("user_id", user.id).single(),
        supabase.from("wallets").select("inr, btc, usd").eq("user_id", user.id).single(),
      ]);
      if (profileRes.data) setProfile(profileRes.data);
      if (walletRes.data) setWallet(walletRes.data);
      setLoading(false);
    };
    load();
  }, [user]);

  const handleKyc = async () => {
    if (!/^\d{12}$/.test(aadhaar)) {
      toast.error("KYC Failed", { description: "Aadhaar must be exactly 12 digits" });
      return;
    }
    setKycLoading(true);
    setKycError(null);
    setKycStep("verifying");
    try {
      const result = await verifyDigilocker({ data: { aadhaar_number: aadhaar } });
      if (result.success) {
        toast.success("KYC Verified ✅", { description: result.message });
        setKycStep("verified");
        setProfile(prev => prev ? { ...prev, is_verified: true } : prev);
      } else {
        setKycStep("failed");
        setKycError(result.message);
        toast.error("KYC Failed", { description: result.message });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to verify right now.";
      setKycStep("failed");
      setKycError(msg);
      toast.error("KYC Failed", { description: msg });
    } finally {
      setKycLoading(false);
    }
  };

  const resetKyc = () => {
    setKycStep("input");
    setKycError(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </div>
    );
  }

  const balanceCards = [
    { label: "INR", value: wallet?.inr ?? 0, icon: IndianRupee, prefix: "₹", color: "text-primary" },
    { label: "BTC", value: wallet?.btc ?? 0, icon: Bitcoin, prefix: "", color: "text-amber-400" },
    { label: "USD", value: wallet?.usd ?? 0, icon: DollarSign, prefix: "$", color: "text-emerald-400" },
  ];

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="container mx-auto max-w-5xl px-4 py-8">
        <h1 className="mb-2 text-3xl font-bold">
          Welcome, <span className="text-gradient-primary">{profile?.name || "User"}</span>
        </h1>
        <p className="mb-8 text-muted-foreground">
          {profile?.is_verified ? "Your account is fully verified" : "Complete KYC to unlock all features"}
        </p>

        {!profile?.is_verified && (
          <Card className="mb-8 border-primary/30 bg-gradient-card shadow-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Fingerprint className="h-5 w-5 text-primary" />
                Aadhaar KYC Verification
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Stepper */}
              <KycStepper step={kycStep} />

              {kycStep === "input" && (
                <>
                  <p className="mb-4 text-sm text-muted-foreground">Enter your 12-digit Aadhaar number to verify your identity</p>
                  <div className="flex gap-3">
                    <Input
                      placeholder="123456789012"
                      value={aadhaar}
                      onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, '').slice(0, 12))}
                      maxLength={12}
                      disabled={kycLoading}
                      className="max-w-xs"
                    />
                    <Button onClick={handleKyc} disabled={kycLoading || aadhaar.length !== 12} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
                      {kycLoading ? (<><Loader2 className="h-4 w-4 animate-spin" /> Verifying...</>) : "Verify KYC"}
                    </Button>
                  </div>
                </>
              )}

              {kycStep === "verifying" && (
                <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <div>
                    <p className="font-medium">Contacting DigiLocker…</p>
                    <p className="text-muted-foreground">Verifying Aadhaar •••• •••• {aadhaar.slice(-4)}</p>
                  </div>
                </div>
              )}

              {kycStep === "failed" && (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm">
                    <XCircle className="mt-0.5 h-5 w-5 text-destructive" />
                    <div>
                      <p className="font-medium text-destructive">Verification failed</p>
                      <p className="text-muted-foreground">{kycError ?? "Something went wrong."}</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button variant="outline" onClick={resetKyc} disabled={kycLoading}>
                      <Pencil className="h-4 w-4" /> Edit Aadhaar
                    </Button>
                    <Button onClick={handleKyc} disabled={kycLoading || aadhaar.length !== 12} className="bg-gradient-primary text-primary-foreground hover:opacity-90">
                      {kycLoading ? (<><Loader2 className="h-4 w-4 animate-spin" /> Retrying...</>) : "Retry Verification"}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {profile?.is_verified && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 py-2 text-sm text-primary">
            <ShieldCheck className="h-4 w-4" /> KYC Verified
          </div>
        )}

        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          {balanceCards.map(({ label, value, icon: Icon, prefix, color }) => (
            <Card key={label} className="bg-gradient-card shadow-card border-border/50">
              <CardContent className="flex items-center gap-4 p-6">
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-secondary ${color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{label} Balance</p>
                  <p className="text-2xl font-bold">
                    {prefix}{label === 'BTC' ? Number(value).toFixed(8) : Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="cursor-pointer bg-gradient-card shadow-card border-border/50 transition-all hover:shadow-glow" onClick={() => navigate({ to: "/convert" })}>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary">
                <ArrowLeftRight className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <p className="font-semibold">Convert Currency</p>
                <p className="text-sm text-muted-foreground">INR → BTC → USD</p>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer bg-gradient-card shadow-card border-border/50 transition-all hover:shadow-glow" onClick={() => navigate({ to: "/transactions" })}>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-accent">
                <History className="h-6 w-6 text-accent-foreground" />
              </div>
              <div>
                <p className="font-semibold">Transaction History</p>
                <p className="text-sm text-muted-foreground">View all your transactions</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

type KycStep = "input" | "verifying" | "verified" | "failed";

function KycStepper({ step }: { step: KycStep }) {
  const steps = [
    { key: "input", label: "Enter ID" },
    { key: "verifying", label: "Verifying" },
    { key: "result", label: step === "failed" ? "Failed" : "Verified" },
  ] as const;

  const activeIndex = step === "input" ? 0 : step === "verifying" ? 1 : 2;
  const isFailed = step === "failed";

  return (
    <div className="mb-6 flex items-center gap-2">
      {steps.map((s, i) => {
        const isActive = i === activeIndex;
        const isComplete = i < activeIndex;
        const isLast = i === activeIndex && (step === "verified" || step === "failed");

        const circleClass = isFailed && isLast
          ? "bg-destructive text-destructive-foreground border-destructive"
          : isComplete || (isLast && step === "verified")
          ? "bg-primary text-primary-foreground border-primary"
          : isActive
          ? "border-primary text-primary bg-primary/10"
          : "border-border text-muted-foreground bg-secondary";

        const labelClass = isFailed && isLast
          ? "text-destructive font-medium"
          : isActive || isComplete
          ? "text-foreground font-medium"
          : "text-muted-foreground";

        return (
          <div key={s.key} className="flex flex-1 items-center gap-2">
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${circleClass}`}>
              {isFailed && isLast ? (
                <XCircle className="h-4 w-4" />
              ) : isLast && step === "verified" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : isActive && step === "verifying" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isComplete ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                i + 1
              )}
            </div>
            <span className={`text-xs sm:text-sm ${labelClass}`}>{s.label}</span>
            {i < steps.length - 1 && (
              <div className={`h-px flex-1 ${i < activeIndex ? "bg-primary" : "bg-border"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
