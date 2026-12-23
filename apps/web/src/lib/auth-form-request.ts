import { errorCode } from "./auth-messages";

type AuthFlow="signin"|"signup"|"email-link"|"email-code-send"|"email-code-verify";
const known=new Set(["INVALID_ORIGIN","INVALID_CALLBACK_URL","INVALID_EMAIL_OR_PASSWORD","INVALID_CREDENTIALS","INVALID_PASSWORD","INVALID_EMAIL","EMAIL_NOT_VERIFIED","EMAIL_NOT_CONFIRMED","USER_ALREADY_EXISTS","USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL","USER_NOT_FOUND","EMAIL_EXISTS","PASSWORD_TOO_SHORT","WEAK_PASSWORD","INVALID_OTP","OTP_EXPIRED","OTP_NOT_FOUND","TOO_MANY_ATTEMPTS","TOO_MANY_REQUESTS","RATE_LIMIT_EXCEEDED","NETWORK_TIMEOUT","NETWORK_ERROR","NETWORK_CONNECTION","NETWORK_DNS","NETWORK_TLS","NETWORK_ABORTED","AUTH_UNAVAILABLE","WEBHOOK_DELIVERY_FAILED","FAILED_TO_SEND_EMAIL","FORBIDDEN","UNAUTHORIZED","BAD_REQUEST","INTERNAL_SERVER_ERROR"]);
function safeCategory(code:unknown):string{
 if(typeof code!=="string")return "UNKNOWN_AUTH_ERROR";
 const normalized=code.toUpperCase();
 return known.has(normalized)?normalized:"UNKNOWN_AUTH_ERROR";
}
function report(flow:AuthFlow|undefined,code:unknown,stage:"response"|"exception"){
 if(flow)console.warn("[auth-form]",{flow,code:safeCategory(code),stage});
}
/** Journal minimal facultatif : jamais d'e-mail, mot de passe, code, URL, erreur brute ou stack. */
export async function authFormErrorCode(request: () => Promise<{ error?: unknown }>,flow?:AuthFlow): Promise<string | null> {
  try {
    const { error } = await request();
    if(!error)return null;
    const code=errorCode(error)??"UNKNOWN_AUTH_ERROR";
    report(flow,code,"response");
    return code;
  } catch (error) {
    const category=safeCategory(errorCode(error));
    const code=category==="UNKNOWN_AUTH_ERROR"?"AUTH_UNAVAILABLE":category;
    report(flow,code,"exception");
    return code;
  }
}
