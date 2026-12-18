import { Context } from "hono"
import { createHash, randomBytes } from "node:crypto";
import { AUTH_HOST, IMAGE_FAVICON_MAIN, STATIC_PATH, USER_DATA_UAA } from "../../constants";
import Lang from "../../internationalization/language.json"
import version from "../../../out.json";
import escapeHTML from "escape-html";
import { PageHenadleData } from "../../domains/pages/data";
import { Auth$getDataLoginData } from "../../domains/auth/api";
import { URLSearchParams } from "node:url";

const LANG_LIST = Object.keys(Lang);

const MAIN_JS = STATIC_PATH + "js/base/main.js";
const MAIN_CSS = STATIC_PATH + "ss/base.css";



export async function PageHenadle(c: Context) {
    const url = new URL(c.req.url);
    const nonce = randomBytes(12).toString("base64url")
    const au = c.req.query("au") || "0";
    const PATH = c.req.path
    
    let HL = c.req.query('hl') || c.req.header('Accept-Language')?.slice(0, 5) || 'en'
    let I18N: typeof Lang['en'] = null!
    
    

    if (HL) {
        I18N = Lang[HL as keyof typeof Lang]
        if (!I18N) {
            HL = HL.slice(0, 2)
            I18N = Lang[HL as keyof typeof Lang]
        }
    }
    if (!I18N) {
        HL = 'en'
        I18N = Lang.en
    }

    const clientName: 0 | 1 | 2 | 3 = 1;
    const L = Auth$getDataLoginData(c, +au)

    const data = await PageHenadleData(c, c.req.path, HL, clientName, +au, L, url.searchParams)
    if (data[0] === -11) return c.redirect(data[1])
    const userData = await L

    let title = (data[7][0] ? data[7][0] + " - " : "") + "Yothness"
    const sortValue = ["relevance", "newest", "popular"].indexOf(
        url.searchParams.get("sort") || ""
    ) !== -1 ? url.searchParams.get("sort") : "relevance"
    const sortOptions = [
        ["relevance", I18N["search.sort.relevance"]],
        ["newest", I18N["search.sort.newest"]],
        ["popular", I18N["search.sort.popular"]],
    ].map(([value, label]) =>
        `<option value="${value}"${sortValue === value ? " selected" : ""}>${label}</option>`
    ).join("")
    const searchValue = escapeHTML(url.searchParams.get("q") || "")
    let body = `<header class="UiHeader"><a jsnav href="/" class="lmg"><span>Yothness</span> Photo</a><form action="/search" jsaction="submit:fa" jsref="fe"><input autocomplete="off" autocorrect="off" placeholder="${I18N["u/search"]}" name="q" value="${searchValue}"><select class="UiSearchSort" name="sort" aria-label="${I18N["search.sort.aria"]}">${sortOptions}</select><button aria-label="${I18N["u/search"]}"><i>search</i></button></form>${userData? `<button class="use" jsmenu="${USER_DATA_UAA}"><img src="https://beta-storage.vercel.app/${userData.data?.profile}=s64-c-k-c0x00ffffff-no-rj"></button>`:`<button class="use" jsmenu="${USER_DATA_UAA}"><i>settings</i></button>`}</header><div class="UiGuide">` +
        `<a jsnav href="/" aria-label="${I18N["u/home"]}"><i>home</i><span>${I18N["u/home"]}</span></a>` +
        `<a jsnav href="/feed"><i>explore</i><span>${I18N["nav.feed"]}</span></a>` +
        `<a jsnav href="/create" aria-label="${I18N["u/create"]}"><i>add</i><span>${I18N["u/create"]}</span></a>` +
        `<a jsnav href="/feed/follow"><i>favorite</i><span>${I18N["nav.follow"]}</span></a>` +
        `<a jsnav href="/feed/you"><i>person</i><span>${I18N["nav.you"]}</span></a>` +

        `</div><div jsref="pma" role="main" jsdata="${escapeHTML(JSON.stringify(data))}" ssr><div class="sp2"></div></div>`

    const YOTH_VALUE_AUTH = [
        HL,
        createRealtimeToken(),
        { ...Lang.en, ...I18N },
    ]

    return c.html(`<!doctype html><html itemscope itemtype="http://schema.org/WebPage" lang="${I18N.ID}"><head><meta charset="UTF-8"><img style="display:none" src="https://beta-storage.vercel.app/gen_204"/><link rel="search" type="application/opensearchdescription+xml" href="/opensearch?hl=${HL}" title="Yothness"><link href="${IMAGE_FAVICON_MAIN}" rel="icon"><meta name="theme-color" content="#fff"><meta name="theme-color" media="(prefers-color-scheme:dark)" content="#211"><meta content="width=device-width,minimum-scale=1.0" name="viewport"><meta content="dark_light" name="color-scheme"><meta content="origin" name="referrer"><title>${escapeHTML(title)}</title><script nonce="${nonce}">window._startAt=Date.now()</script><link href="${MAIN_CSS}" rel="stylesheet" nonce="${nonce}"><style>[hidden]{display:none}</style></head><body dir="${I18N.DIR}"><script nonce="${nonce}">window.yva=${JSON.stringify(YOTH_VALUE_AUTH)}</script>${body}<script src="${MAIN_JS}" defer nonce="${nonce}"></script>${!userData?`<iframe src="${AUTH_HOST}&hl=${HL}&passive=true&continue=${encodeURIComponent(url.origin+"/handle_login?passive=mode")}" style="display:none">`:""}</body></html>`, 200, {
        "X-Content-Type-Options": "nosniff",
        'X-UA-Compatible': 'IE=edge',
        "Cache-Control": "private,max-age=0",
        "Content-Security-Policy": "object-src 'none';base-uri 'self';script-src 'nonce-" + nonce + "' 'strict-dynamic' 'report-sample' 'unsafe-eval' 'unsafe-inline' https: http:;report-uri /csp-report",
        "Cross-Origin-Opener-Policy": "same-origin-allow-popups;report-to=\"Main\"",
        "Permissions-Policy": "unload=()",
        "Report-to": '{"group":"Main","max_age":2592000,"endpoints":[{"url":"/csp/report-to/Main"}]}',
        "Strict-Transport-Security": "max-age=31536000",
        "X-Frame-Options": "SAMEORIGIN",
        "X-XSS-Protection": "0",
        'Vary': 'Accept-Language',
    })
}


export function createRealtimeToken() {
    const j = ((Date.now() * Math.random())).toString(32)
    return [j, createHash('sha256').update(j + "\n" + process.env.PASS + "\b\t\b").digest('base64url')]
}
export function validRealtimeToken(sig?: string, sigv?: string) {
    if (!sig || !sigv) return;
    sigv += "\n" + process.env.PASS + "\b\t\b";
    return sig === createHash('sha256').update(sigv).digest('base64url')
}