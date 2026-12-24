import { Context } from "hono"
import { createHash, randomBytes } from "node:crypto";
import { AUTH_HOST, IMAGE_FAVICON_MAIN, STATIC_PATH, USER_DATA_UAA } from "../constants";
import version from "../../out.json";
import escapeHTML from "escape-html";
import { Auth$getDataLoginData } from "../main/authentication/api";
import { URLSearchParams } from "node:url";

import { getCookie, setCookie } from "hono/cookie";
import I18N_DATA, { I18N_DATA_KEYS } from "../main/internationalization/main";
import { decodeSearchParameters, PageHenadleData } from "../main/batch/application";
import { getDatabase } from "../database/context.sql";
import { Auth$$getProfileData } from "../main/authentication/auth";
import { DataPageRenderApplication } from "../types/main";


const MAIN_JS = STATIC_PATH + "js/base/main.js";
const MAIN_CSS = STATIC_PATH + "ss/base.css";



export async function PageHenadle(c: Context) {
    //#region get values for page
    const PREF = new URLSearchParams(getCookie(c, "PREF") || "");
    const url = new URL(c.req.url);
    const nonce = randomBytes(12).toString("base64url")
    const au = c.req.query("au") || PREF.get("au") || "0";
    const PATH = c.req.path
    //#endregion


    //#region Language get
    let HL = c.req.query('hl') || PREF.get("hl") || c.req.header('Accept-Language')?.slice(0, 5) || 'en'
    let I18N: typeof I18N_DATA['en'] = null!


    if (HL) {
        I18N = I18N_DATA[HL as keyof typeof I18N_DATA]
        if (!I18N) {
            HL = HL.slice(0, 2)
            I18N = I18N_DATA[HL as keyof typeof I18N_DATA]
        }
    }
    if (!I18N) {
        HL = 'en'
        I18N = I18N_DATA.en
    }
    //#endregion


    let JSON_LD = "";



    const clientName: 0 | 1 | 2 | 3 = 1;
    const L = Auth$getDataLoginData(c, +au);


    const A = Auth$$getProfileData(c)

    const [page, [X]] = await Promise.all([
        PageHenadleData(c, c.req.path, HL, clientName, +au, L, url.searchParams, true),
        A ? getDatabase()`select name, storage_id from photography.profile where owner_id = ${parseInt(A[1], 32)} and id = ${A[2]} and owner_id = ${(await L)?.user_id || ""}` as unknown as Promise<Array<{ name: string; storage_id: string } | null>> : []
    ])

    if (page[0] === -11) return c.redirect(page[1])
    const [data, extra] = page
    if (data[0]) {
        for (const E of data[0]) {
            JSON_LD += `<script type="application/ld+json">${JSON.stringify(E)}</script>`
        }
    }
    const userData = await L

    let title = (data[7][0] ? data[7][0] + " - " : "") + "Yothness Photo"


    const searchFilters = extra?.[0] === 0 ? extra[1] : undefined
    const searchParameters = searchFilters
        ? decodeSearchParameters(url.searchParams.get("pp"))
        : { sort: 0, type: 0 }
    const selectedPp = searchFilters?.[3].find(
        ([sort, type]) => sort === searchParameters.sort && type === searchParameters.type
    )?.[2] || ""
    const searchValue = escapeHTML(url.searchParams.get("q") || "")






    //#region Language Render
    let languageOptions = ""
    for (const language of I18N_DATA_KEYS ?? []) {
        const selected = language === HL ? ' aria-current="true"' : ""
        const name = I18N_DATA[language as keyof typeof I18N_DATA].NAME
        languageOptions += `<button type="button" role="menuitem" data-language="${language}"${selected}>${name}</button>`
    }
    //#endregion



    let body = `<header class="UiHeader">` +
        `<a jsnav href="/" class="lmg"><span>Yothness</span> Photo</a><button jsaction="click:skp" class="sknav">${I18N["skip.navigation"]}</button>` +
        `<div class="UiSearchBox"><form action="/search" jsaction="submit:fa" jsref="fe"><input type="hidden" name="pp" value="${selectedPp}"><input autocomplete="off" autocorrect="off" placeholder="${I18N["u/search"]}" name="q" value="${searchValue}"><button aria-label="${I18N["u/search"]}"><i>search</i></button></form><button type="button" class="UiSearchFilterButton" aria-label="Search filters" aria-expanded="false" hidden><i>tune</i></button></div>` +
        `<div class="UiLanguagePicker">` +
        `<button type="button" class="UiLanguageButton" aria-label="Change language" aria-expanded="false" aria-haspopup="menu"><i>language</i></button>` +
        `</div>${X ? `<button class="use" jsmenu="${USER_DATA_UAA}"><img src="https://beta-storage.vercel.app/${X?.storage_id}=s64-c-k-c0x00ffffff-no-rj"></button>` : `<button class="use" jsmenu="${USER_DATA_UAA}"><i>settings</i></button>`}
    </header><div class="UiLanguageMenu" role="menu" hidden>${languageOptions}</div><div class="UiGuide">` +
        `<a jsnav href="/" aria-label="${I18N["u/home"]}"><i>home</i><span>${I18N["u/home"]}</span></a>` +
        `<a jsnav href="/feed"><i>explore</i><span>Feed</span></a>` +
        `<a jsnav href="/create" aria-label="${I18N["u/create"]}"><i>add</i><span>${I18N["u/create"]}</span></a>` +
        `<a jsnav href="/feed/follow"><i>favorite</i><span>${I18N["u/following"]}</span></a>` +
        `<a jsnav href="/feed/you"><i>person</i><span>${I18N["u/you"]}</span></a>` +
        `<a jsnav href="/about"><i>info</i><span>${I18N["u/about"]}</span></a>` +

        `</div><div jsref="pma" role="main" jsdata="${escapeHTML(JSON.stringify(page))}" ssr><div class="sp2"></div></div>`

    const YOTH_VALUE_AUTH = [
        HL,
        createRealtimeToken(),
        "0",
        ""
    ]

    const Info: DataPageRenderApplication[7] = data[7]

    Info[5] = Info[5] || "summary_large_image"
    Info[6] = Info[6] || "website"


    const connic = new URL(Info[4] || url.pathname, url.origin);
    const title_ = escapeHTML(Info[0] || "Yothness Photo")
    const desc = escapeHTML(Info[1] || "")
    const image = Info[2] || `/s/img/applications/app_banner-12.png`

    const HTML = `<!doctype html><html lang="${I18N.ID}"><head>` +
    /*  */`<meta charset="UTF-8">` +
    /*  */`<meta name="application-name" content="Yothness Photo">` +
    /*  */`<meta property="og:site_name" content="Yothness Photo">` +
    /*  */`<meta name="author" content="Yothness">` +
    /*  */`<meta property="og:image" content="${image}">` +
    /*  */`<meta property="twitter:image" content="${image}">` +
    /*  */`<meta property="twitter:card" content="${Info[5]}">` +
    /*  */`<meta property="twitter:title" content="${title_}">` +
    /*  */`<meta property="twitter:description" content="${desc}">` +
    /*  */`<meta property="og:title" content="${title_}">` +
    /*  */`<meta property="og:url" content="${connic}">` +
    /*  */`<meta property="og:type" content="${Info[6]}"><meta name="robots" content="max-image-preview:standard">` +
    /*  */`<link rel="canonical" href="${connic}" />` +
    /*  */`<link rel="preload" href="https://beta-storage.vercel.app/gen_204" as="fetch">` +
    /*  */`<link rel="preconnect" href="https://beta-storage.vercel.app">` +
    /*  */`<link rel="dns-prefetch" href="https://beta-storage.vercel.app">` +
    /*  */`<link as="script" rel="preload" href="${MAIN_JS}" nonce="${nonce}">` +
    /*  */`<meta property="description" content="${desc}">` +
    /*  */`<meta property="og:description" content="${desc}">` +
    /*  */`<meta property="keywords" content="${escapeHTML(Info[3] || "")}">` +
    /*  */JSON_LD +
    /*  */`<script nonce="${nonce}">window.yva=${JSON.stringify(YOTH_VALUE_AUTH)}</script>` +
    /*  */`<link href="https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100..900;1,100..900&amp;family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap" rel="stylesheet">` +
    /*  */`<script nonce="${nonce}">if(document.fonts&&document.fonts.load){document.fonts.load("400 10pt Roboto");document.fonts.load("500 10pt Roboto");document.fonts.load("700 10pt Roboto");document.fonts.load("400 24px 'Material Symbols Rounded'")}</script>` +
    /*  */`<title>${escapeHTML(title)}</title><meta content="width=device-width,minimum-scale=1.0" name="viewport">` +
    /*  */`<link href="${MAIN_CSS}" rel="stylesheet" nonce="${nonce}"><style nonce="${nonce}">[hidden]{display:none}</style>` +
        `</head><body dir="${I18N.DIR}">` +
    /*  */body +
    /*  */(!(userData && A) ? `<iframe src="${AUTH_HOST}&amp;hl=${HL}&amp;passive=true&amp;continue=${encodeURIComponent(url.origin + "/handle_login?passive=mode")}" style="display:none"></iframe>` : "") +
    /*  */`<script src="${MAIN_JS}" defer nonce="${nonce}"></script>` +
        `</body></html>`



    return c.html(HTML, 200, {
        "Content-Digest": `sha-256=:${createHash('sha256').update(HTML, 'utf8').digest('base64')}:`,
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