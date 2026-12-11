import type { ResponseHeader } from "hono/utils/headers";
import type { Context } from "hono"
import { randomBytes } from "node:crypto";
import { isDev, STATIC_PATH } from "../../constants";
import Lang from "../../internationalization/language.json"
import escapeHtml from 'escape-html';
import { Auth$getDataLoginData } from "../../infra/api/signIn/execute/_reg";


const LIST_ALLOWED = new Set<string>([])


const SCRIPT_WIDGETS_JS = STATIC_PATH + "js/widgets/main.js";
const STYLE_WIDGETS_CSS = STATIC_PATH + "ss/widgets.css";


export async function PageHenadleWidget(c: Context) {
    
    const _URL = new URL(c.req.url, "https://local.app");
    const _nonce = randomBytes(12).toString("base64url");
    

    let { rm: FORCE_THEME, au: AU, hl: HOST_LING = "en", origin = _URL.origin } = c.req.query()
    let AUTHUSER = +(c.req.param("au") || AU || 0)
    let I18N: typeof Lang['en'] = null!


    if (origin !== _URL.origin && !LIST_ALLOWED.has(origin)) {
        return c.newResponse(null, 403, { "X-Frame-Options": "DENY" })
    }


    const referer = c.req.header("Referer") || origin
    const FORCE_THEME_STR = FORCE_THEME === "0" ? "light" : (FORCE_THEME === "1" ? "dark" : "dark light")






    const headerRequest: Array<[ResponseHeader, string] | [string, string]> = [
        ["Cache-Control", "no-cache, no-store, max-age=0, must-revalidate"],
        ["Content-Security-Policy", "frame-ancestors " + origin],
        ["Content-Security-Policy", "script-src 'report-sample' 'nonce-" + _nonce + "' 'unsafe-inline';object-src 'none';base-uri 'self';report-uri /csp-report;worker-src 'self'"],
        ["Content-Security-Policy", "script-src 'unsafe-inline' 'unsafe-eval' blob: data: 'self' " + _URL.origin + (isDev ? " http://localhost:8080" : "") + ";report-uri /csp-report/allowlist"],
        ["Content-Security-Policy", "require-trusted-types-for 'script';report-uri /csp-report"],
        ["content-type", "text/html;charset=utf-8"],
        ["Cross-Origin-Embedder-Policy-Report-Only", "require-corp;report-to=\"AppWidget\""],
        ["Cross-Origin-Opener-Policy", "same-origin"],
        ["Cross-Origin-Resource-Policy", "cross-origin"],
        ["Document-Policy", "include-js-call-stacks-in-crash-reports"],
        ["Pragma", "no-cache"],
        ["Report-to", '{"group":"AppWidget","max_age":2592000,"endpoints":[{"url":"/csp/report-to/AppWidget"}]}'],
        ["reporting-endpoints", 'default="/csp/web-reports/AppWidget"'],
        ["Strict-Transport-Security", "max-age=31536000"],
        ["X-Content-Type-Options", "nosniff"],
        ["X-Frame-Options", "ALLOW-FROM " + origin],
        ["X-Ua-Compatible", "IE=edge"],
        ["x-xss-protection", "0"]
    ]




    if (HOST_LING) {
        I18N = Lang[HOST_LING as keyof typeof Lang]
        if (!I18N) {
            HOST_LING = HOST_LING.slice(0, 2)
            I18N = Lang[HOST_LING as keyof typeof Lang]
        }
    }
    if (!I18N) {
        HOST_LING = 'en'
        I18N = Lang.en
    }




    const refhasSearch = referer.indexOf("?") != -1


    const auths = (await Auth$getDataLoginData(c))?.users;

    if (auths && !auths[AUTHUSER]) {
        AUTHUSER = 0
    }
    
    let authQuery = ""

    let body = ""
    let AccountList = ""
    
    if (auths && auths.length) {
        authQuery = "&au=" + AUTHUSER
        const userSelected = auths[AUTHUSER]
        const userName = escapeHtml(userSelected.data?.name || "")
        const userEmail = escapeHtml(userSelected.data?.email || "")

        for (let index = 1; index < auths.length; index++) {
            if (auths[index].user_id === userSelected.user_id)continue;

            const userName = escapeHtml(auths[index].data?.name || "")
            const userEmail = escapeHtml(auths[index].data?.email || "")
            AccountList += `<span class="Action"><a rel="noopener noreferrer" class="UiFlex UserEntry" target="_top" href="${referer + (refhasSearch ? "&" : "?") + "au=" + index}"><div class="SimpleUserImage"><img jsr class="SimpleUserImageImg" src="https://beta-storage.vercel.app/${auths[index].data?.profile}=s64-c-k-c0x00ffffff-no-rj" alt="" /></div><span class="SimpleUserInfo"><div class="Name">${userName}</div><div class="Email">${userEmail}</div></span></a></span>`
        }
        body = `<div class="UiContentAccount">`
            + `<div class="UiAcconts">`
            + `<div class="MainUser">`
            + `<div class="MainUserImage">`
            + `<a href="/accounts?hl=en&au=${AUTHUSER}" target="_top" aria-label="Redirect to Personal Info page" rel="noopener noreferrer"><img jsr src="https://beta-storage.vercel.app/${userSelected.data?.profile}=s78-c-k-c0x00ffffff-no-rj" class="MainUserImageImg" alt="${I18N["profile.image"]}" /></a>`
            + `</div>`
            + `<div class="MainUserSec" jsref="mUs" jsaction="click:$aa" role="button" tabindex="0" aria-expanded="false" aria-label="${userName}, ${userEmail}. ${I18N["expand.accounts.list"]}">`

            + `<div class="MainUserInfo">`
            + `<div class="MainUserName">${userName}</div>`
            + `<div class="MainUserEmail">${userEmail}</div>`
            + `</div>`
            + `<div class="Icon24" id="ic12134"><svg width="22" height="22" viewBox="0 0 24 24"
                                focusable="false">
                                <path d="M12 16.41l-6.71-6.7 1.42-1.42 5.29 5.3 5.29-5.3 1.42 1.42z" />
                            </svg></div>`
            + `</div>`

            + `</div>`
            + `<div class="UiUsers">`
            + AccountList
            + `<span class="Action"><a rel="noopener noreferrer" href="${_URL.origin}/AddSession?hl=${HOST_LING}&amp;continue=${encodeURIComponent(referer)}" target="_top" class="UiAction"><svg width="21" height="21" viewBox="0 0 24 24" focusable="false"><path d="M20 13h-7v7h-2v-7H4v-2h7V4h2v7h7v2z"/></svg><span class="UiActionText">Add another account</span></a></span>`
            + `<span class="Action"><a rel="noopener noreferrer" href="${_URL.origin}/Logout?hl=${HOST_LING}&amp;continue=${encodeURIComponent(referer)}" target="_top" class="UiAction"><svg height="24" viewBox="0 0 24 24" width="24" focusable="false"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/></svg><span class="UiActionText">${I18N["accounts.signout.all"]}</span></a></span>`
            + `</div>`
            + `</div>` +
            "</div>"
    } else {
        body = "<a  target=\"_top\" class=\"UiEndpointSignIn\" href=\"" + _URL.origin + "/serviceLogin?hl=" + HOST_LING + "&continue=" + encodeURIComponent(referer) + "\">" + I18N["signin.text"] + "</a>"
    }

    body += '<a class=\"UiOptions\" rel="noopener noreferrer" target="_top" href="' + _URL.origin + '/settings?hl=' + HOST_LING + authQuery  + '"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M10.83,22q-0.68,0-1.16-0.45t-0.59-1.1L8.85,18.8q-0.32-0.13-0.61-0.3T7.68,18.13L6.13,18.77Q5.5,19.05 4.88,18.83T3.9,18.02L2.73,15.98q-0.35-0.57-0.2-1.22T3.2,13.68l1.33-1Q4.5,12.5 4.5,12.34q0-0.16 0-0.34t0-0.34t0.03-0.34l-1.33-1Q2.68,9.9 2.53,9.25t0.2-1.23L3.9,5.97Q4.25,5.4 4.88,5.18T6.13,5.22L7.68,5.88Q7.95,5.68 8.25,5.5t0.6-0.3L9.08,3.55q0.1-0.65 0.59-1.1T10.83,2h2.35q0.68,0 1.16,0.45t0.59,1.1L15.15,5.2q0.33,0.13 0.61,0.3t0.56,0.38l1.55-0.65q0.63-0.27 1.25-0.05t0.98,0.8l1.18,2.05q0.35,0.58 0.2,1.23T20.8,10.33l-1.32,1q0.02,0.18 0.02,0.34t0,0.34t0,0.34t-0.05,0.34l1.32,1q0.52,0.43 0.68,1.08t-0.2,1.22l-1.2,2.05q-0.35,0.58-0.98,0.8t-1.25-0.05l-1.5-0.65q-0.27,0.2-0.57,0.38t-0.6,0.3l-0.22,1.65q-0.1,0.65-0.59,1.1T13.18,22H10.83ZM11,20h1.98l0.35-2.65q0.78-0.2 1.44-0.59t1.21-0.94l2.47,1.03l0.98-1.7l-2.15-1.63q0.13-0.35 0.17-0.74T17.5,12t-0.05-0.79q-0.05-0.39-0.17-0.74l2.15-1.63l-0.98-1.7L15.98,8.2q-0.55-0.57-1.21-0.96T13.33,6.65L13,4H11.03L10.68,6.65Q9.9,6.85 9.24,7.24T8.03,8.17L5.55,7.15L4.58,8.85l2.15,1.6Q6.6,10.83 6.55,11.2T6.5,12q0,0.4 0.05,0.77t0.17,0.75L4.58,15.15l0.98,1.7L8.03,15.8q0.55,0.58 1.21,0.96t1.44,0.59L11,20Zm1.05-4.5q1.45,0 2.47-1.03T15.55,12T14.53,9.52T12.05,8.5q-1.47,0-2.49,1.02T8.55,12t1.01,2.47t2.49,1.03ZM12,12Z"></path></svg>' + I18N["setting.text"] + '</a>'

    body += "<div class=\"UiApps\">" + (
        '<a target="_top" rel="noopener noreferrer" href="' + _URL.origin + '/?hl=' + HOST_LING + authQuery + '"><img jsr src="data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20height%3D%2224px%22%20width%3D%2224px%22%20fill%3D%22%23888%22%3E%3Cpath%20d%3D%22M19.6%2C21l-6.3-6.3q-0.75%2C0.6-1.72%2C0.95T9.5%2C16q-2.72%2C0-4.61-1.89Q3%2C12.23%203%2C9.5Q3%2C6.77%204.89%2C4.89T9.5%2C3t4.61%2C1.89T16%2C9.5q0%2C1.1-0.35%2C2.07T14.7%2C13.3L21%2C19.6L19.6%2C21ZM9.5%2C14q1.88%2C0%203.19-1.31T14%2C9.5T12.69%2C6.31T9.5%2C5T6.31%2C6.31T5%2C9.5t1.31%2C3.19T9.5%2C14Z%22%2F%3E%3C%2Fsvg%3E">' + I18N["search.text"] + '</a>'
    ) + "</div>"

    return c.html(`<html lang="en" dir="ltr">` +
        `<head>`
        + `<link href="${STYLE_WIDGETS_CSS}" rel="stylesheet" nonce="${_nonce}"><meta content="${FORCE_THEME_STR}" name="color-scheme">`
        + `<script src="${SCRIPT_WIDGETS_JS}" nonce="${_nonce}"></script>`
        + `<meta name="referrer" content="origin">` +
        `</head><body><div class="main-0" id="main"><div class="UIHeaderWidget"><button class="UiMenuButton" jsaction="click:$ab" jsref="cls" aria-label="${I18N["label.close"]}"><svg width="22" height="22" viewBox="1 1 22 22" focusable="false"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" /></svg><div role="tooltip" aria-hidden="true">${I18N["label.close"]}</div></button></div>`
        + `<div class="UiContent">`
        + body +
        `</div><script nonce="${_nonce}">yoth.v2()</script></body></html>`, {
        status: 200,
        headers: headerRequest
    }
    )
}