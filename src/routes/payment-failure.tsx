import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XCircle } from "lucide-react";

type SearchParams = { status?: string; error?: string; error_Message?: string };

export const Route = createFileRoute("/payment-failure")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    status: typeof search.status === "string" ? search.status : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
    error_Message: typeof search.error_Message === "string" ? search.error_Message : undefined,
  }),
  component: PaymentFailure,
});

function PaymentFailure() {
  const search = Route.useSearch();
  const status = search.status || "failed";
  const error = search.error_Message || search.error || "";

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-hero p-4">
      <Card className="w-full max-w-md bg-gradient-card shadow-card border-border/50">
        <CardHeader className="text-center">
          <XCircle className="mx-auto mb-2 h-12 w-12 text-destructive" />
          <CardTitle>Payment Failed</CardTitle>
          <CardDescription>
            Your payment did not complete{status ? ` (${status})` : ""}.
            {error && <span className="block mt-1 text-xs">{error}</span>}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button asChild className="bg-gradient-primary text-primary-foreground hover:opacity-90">
            <Link to="/wallet">Try Again</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
