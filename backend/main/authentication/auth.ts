import { createHmac, timingSafeEqual } from "crypto";
import { Context } from "hono";
import { getCookie } from "hono/cookie";

export function Auth$$getProfileData(c: Context) {
    const LI = getCookie(c, "LOGIN_INFO");

    if (!LI) return;

    const index = LI.indexOf(":");

    const data = LI.slice(0, index)
    const hax = LI.slice(index + 1)

    if (!timingSafeEqual(Buffer.from(createHmac('sha256', process.env.PASS!).update(data).digest("binary"), "binary"), Buffer.from(hax, "base64url"))) return null;

    const jdata = Buffer.from(data, "base64url").toString("utf8").split("\n\b", 5)

    if (parseInt(jdata[0], 32) < Date.now()) return 0

    return jdata as [N: string, IDD: string, PIA: string]

}