import { seviceTrustedTypes } from "./trustedScript";

export function LoadScript(url: string, fetchPriority: HTMLScriptElement["fetchPriority"] = "high", remove = false) {
    const script = document.createElement("script");
    script.charset = "utf-8"
    script.fetchPriority = fetchPriority
    const sc = document.currentScript;
    if (sc && sc.nonce) {
        script.setAttribute("nonce", sc.nonce)
    }
    (fetchPriority !== "high" || remove) && (script.onerror = script.onload = () => script.remove());
    script.src = seviceTrustedTypes.createScriptURL(url);
    document.head.appendChild(script);
    return script
}