/** Only a provider-verified identity may claim profiles or email-addressed invitations. */
export function verifiedAccount(
  user: { id: string; email?: string | undefined; email_confirmed_at?: string | undefined } | null,
): boolean {
  return Boolean(user?.id && user.email && user.email_confirmed_at);
}
