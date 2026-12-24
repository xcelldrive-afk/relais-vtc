import { errorCode } from "./auth-messages";
import { safeAuthCategory } from "./auth-diagnostics";

type AuthFlow="signin"|"signup"|"email-link"|"email-code-send"|"email-code-verify";
function report(flow:AuthFlow|undefined,code:unknown,stage:"response"|"exception"){
 if(flow)console.warn("[auth-form]",{flow,code:safeAuthCategory(code),stage});
}
/** Journal minimal facultatif : jamais d'e-mail, mot de passe, code, URL, erreur brute ou stack. */
export async function authFormErrorCode(request: () => Promise<{ error?: unknown }>,flow?:AuthFlow): Promise<string | null> {
  try {
    const { error } = await request();
    if(!error)return null;
    const code=safeAuthCategory(errorCode(error));
    report(flow,code,"response");
    return code;
  } catch (error) {
    const category=safeAuthCategory(errorCode(error));
    const code=category==="UNKNOWN_AUTH_ERROR"?"AUTH_UNAVAILABLE":category;
    report(flow,code,"exception");
    return code;
  }
}
