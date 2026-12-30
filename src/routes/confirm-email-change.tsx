import { createFileRoute } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth/AuthShell";
import { authHead } from "@/components/auth/helpers";
import { TokenConfirm } from "@/components/auth/TokenConfirm";
import { api } from "@/lib/api";

export const Route = createFileRoute("/confirm-email-change")({
  head: authHead("Confirm your new email"),
  validateSearch: (s: Record<string, unknown>): { token?: string } => {
    const token = s["token"];
    return typeof token === "string" && /^[A-Za-z0-9_-]{20,128}$/.test(token) ? { token } : {};
  },
  component: ConfirmEmailChange,
});

/** Opened from the link sent to the NEW address. The link alone proves the mailbox, so no sign-in is needed. */
function ConfirmEmailChange() {
  const { token } = Route.useSearch();
  return (
    <AuthShell eyebrow="Account" title="New email address">
      <TokenConfirm
        token={token}
        confirm={api.auth.confirmEmailChange}
        prompt="Press the button to start using this email address for your account."
        buttonLabel="Change my email"
        successText="Your email address was changed. Use it the next time you sign in."
        retryTo="/account"
      />
    </AuthShell>
  );
}
