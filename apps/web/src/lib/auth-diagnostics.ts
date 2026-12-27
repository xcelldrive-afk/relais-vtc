/** Métadonnées strictement bornées : aucune chaîne arbitraire du SDK. */
const known=new Set(["INVALID_ORIGIN","INVALID_CALLBACK_URL","INVALID_EMAIL_OR_PASSWORD","INVALID_CREDENTIALS","INVALID_PASSWORD","INVALID_EMAIL","EMAIL_NOT_VERIFIED","EMAIL_NOT_CONFIRMED","USER_ALREADY_EXISTS","USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL","USER_NOT_FOUND","EMAIL_EXISTS","PASSWORD_TOO_SHORT","WEAK_PASSWORD","INVALID_OTP","OTP_EXPIRED","OTP_NOT_FOUND","TOO_MANY_ATTEMPTS","TOO_MANY_REQUESTS","RATE_LIMIT_EXCEEDED","NETWORK_TIMEOUT","NETWORK_ERROR","NETWORK_CONNECTION","NETWORK_DNS","NETWORK_TLS","NETWORK_ABORTED","AUTH_UNAVAILABLE","WEBHOOK_DELIVERY_FAILED","FAILED_TO_SEND_EMAIL","FORBIDDEN","UNAUTHORIZED","BAD_REQUEST","INTERNAL_SERVER_ERROR","INTERNAL_ERROR","SESSION_NOT_FOUND","SESSION_EXPIRED","INVALID_SESSION"]);
export function safeAuthCategory(code:unknown):string{
 if(typeof code!=="string")return "UNKNOWN_AUTH_ERROR";
 const normalized=code.toUpperCase();
 return known.has(normalized)?normalized:"UNKNOWN_AUTH_ERROR";
}

export function sdkAuthDiagnostic(meta: unknown): { code: string; status?: number } {
  const value = meta as { code?: unknown; status?: unknown } | null | undefined;
  const code = safeAuthCategory(value?.code);
  const status = value?.status;
  return { code, ...(typeof status === "number" && Number.isInteger(status) && status >= 400 && status <= 599 ? { status } : {}) };
}

/** Un 401 explicite, sans données de session, n'est pas une panne réseau. */
export function confirmedAbsentSession(meta: unknown): boolean {
  const { code, status } = sdkAuthDiagnostic(meta);
  return status === 401 && ["UNAUTHORIZED", "SESSION_EXPIRED", "SESSION_NOT_FOUND", "INVALID_SESSION"].includes(code);
}
