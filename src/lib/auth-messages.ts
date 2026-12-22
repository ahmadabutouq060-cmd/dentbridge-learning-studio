/** Preserve generic authentication failures; never reveal whether a particular account exists. */
export function authMessage(error: unknown, lang: "ar" | "en"): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const ar = lang === "ar";
  if (/invalid.*(credentials|login)|invalid_grant/i.test(message))
    return ar
      ? "تعذّر تسجيل الدخول. تحقّق من البريد وكلمة المرور، أو استخدم استعادة كلمة المرور."
      : "Sign-in failed. Check your email and password, or reset your password.";
  if (/email.*not.*confirm|verify.*email/i.test(message))
    return ar
      ? "أكّد بريدك الإلكتروني من رسالة التفعيل ثم حاول مجددًا."
      : "Verify your email using the confirmation message, then try again.";
  if (/rate.?limit|too many|429/i.test(message))
    return ar
      ? "محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا."
      : "Too many attempts. Wait a moment, then try again.";
  if (/fetch|network|connection/i.test(message))
    return ar
      ? "تعذّر الاتصال. تحقّق من الشبكة وحاول مجددًا."
      : "Connection failed. Check your network and try again.";
  return ar
    ? "لم تكتمل العملية. حاول مجددًا، وتواصل مع مسؤول المنصة إذا استمرت المشكلة."
    : "The request did not complete. Try again and contact your platform administrator if it continues.";
}
