import { browserClient } from "@/lib/supabase/client";
import { problemText } from "./auth-problems";

/** signup: prove the email is yours. recovery: pick a new password. */
export type MailKind = "signup" | "recovery";

/** Where the mail brings people back if the project still uses Supabase's own mail text. */
export const returnAddress = (kind: MailKind) => `${window.location.origin}/confirm${kind === "recovery" ? "?for=password" : ""}`;

/** Sends one mail. Returns a problem to show, or an empty text when it went. */
export async function sendMailLink(kind: MailKind, email: string): Promise<string> {
  const { auth } = browserClient();
  const { error } =
    kind === "signup"
      ? await auth.resend({ type: "signup", email, options: { emailRedirectTo: returnAddress(kind) } })
      : await auth.resetPasswordForEmail(email, { redirectTo: returnAddress(kind) });
  return error ? problemText(error.code) : "";
}
