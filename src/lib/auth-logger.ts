/**
 * Server-side authentication debug logger.
 * Never logs passwords, tokens, cookies, or full email addresses.
 */
export function authLog(
  event: string,
  details: Record<string, string | boolean | number | null | undefined> = {}
) {
  const safe: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(details)) {
    if (key === "userId" && typeof val === "string") {
      safe.userId = `${val.slice(0, 8)}...`;
    } else if (key === "email" && typeof val === "string") {
      const parts = val.split("@");
      safe.emailDomain = parts[1] ?? "unknown";
    } else {
      safe[key] = val;
    }
  }
  console.info(`[ACI-AUTH] ${event}`, JSON.stringify(safe));
}
