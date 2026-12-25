/** Supabase refuses a password without all three. It asks for only 6 characters. The forms ask for 8. */
export const passwordRule = "At least 8 characters, with a small letter, a capital letter and a number.";

/** What went wrong with signing in, in plain words, by the code Supabase gives. */
const problems: Record<string, string> = {
  invalid_credentials: "Email or password is wrong. Check both and try again.",
  user_already_exists: "This email already has an account. Sign in instead.",
  weak_password: `Pick a different password. ${passwordRule}`,
  same_password: "That is your old password. Pick a new one.",
  email_address_invalid: "This email address doesn't look right. Check it.",
  email_address_not_authorized: "This site can't send mail to you yet. The person who runs it needs to connect a mail service.",
  over_email_send_rate_limit: "Too many mails went out just now. Wait a minute and try again. If you still see this, try in an hour.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
  unexpected_failure: "The mail didn't go out. Try again in a few minutes.",
  session_not_found: "This page was open too long. Ask for a new link.",
};

export function problemText(code: string | undefined) {
  return problems[code ?? ""] ?? "That didn't work. Check your internet, then try again.";
}
