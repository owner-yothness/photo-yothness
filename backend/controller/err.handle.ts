import type FramewerkServer from "hono"
import type { ContentfulStatusCode } from "hono/utils/http-status"

export function HandleError(c: FramewerkServer.Context, status: ContentfulStatusCode = 404) {
    const STYLE = `<style>` + (
        `*{margin:0;padding:0}` +
        `ins{color:#888;text-decoration:none}` +
        `code{font-weight:500;opacity:.9}` +
        `body{max-width:240px;margin:81px auto}html,code{font:15px/22px arial,sans-serif}`
    ) + `</style>`
    const HTML_ERR = `<!DOCTYPE html><html lang=en><meta content="dark light" name=color-scheme>${STYLE}<meta charset=utf-8><meta name=viewport content="initial-scale=1, minimum-scale=1, width=device-width"><title>Error ${status}</title><a href=/></a><p><b>${status}.</b><ins>That’s an error.</ins><p>The requested URL <code>${c.req.path}</code> error ${status}`
    return c.html(HTML_ERR, status, {
        "referrer-policy": "no-referrer"
    })
}