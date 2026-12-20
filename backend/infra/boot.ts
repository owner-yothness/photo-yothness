import FramewerkServer from "hono";

import { isDev } from "../constants";
import { PageHenadle } from "../pages/_handles/main";
import { getDatabase } from "../databases/sql";
import { PageHenadleData } from "../domains/pages/data";
import { handlePostAction } from "../domains/posts/actions";
import { handleDeletePending } from "../domains/posts/delete-pending";
import { handleImageUpload } from "../domains/uploads/handler";
import { handleProfileAction } from "../domains/profiles/actions";
import { handleStudioAction } from "../domains/studio/actions";
import { createHash, randomBytes } from "crypto";
import { Auth$getDataLoginData, Auth$setDataLoginDataByCookie } from "../domains/auth/api";
import { ContentfulStatusCode } from "hono/utils/http-status";

const ONE_DAY = 7 * 24 * 60 * 60 * 1000;

export class ServerApplication extends FramewerkServer.Hono {
    constructor() {
        super();
        isDev && this.use("/s/*", require("@hono/node-server/serve-static").serveStatic({ root: "./public", rewriteRequestPath: (s: string) => s.substring(3) }));

        this.get("/handle_login", ServerApplication["/handle_login"])

        this.get("/sitemap.xml", ServerApplication["/sitemap.xml"])
        this.get("/robots.txt", ServerApplication["/robots.txt"])
        this.post("/_/Run/Upload", handleImageUpload)
        this.post("/_/Run/PostAction", handlePostAction)
        this.get("/_/Cron/DeletePending", handleDeletePending)
        this.post("/_/Run/ProfileAction", handleProfileAction)
        this.post("/_/Run/StudioAction", handleStudioAction)
        this.post("/_/Run/Application", ServerApplication["/_/Run/Application"])

        this.get("/", PageHenadle)
        this.get("/:A", PageHenadle)
        this.get("/:A/:B", PageHenadle)



        this.notFound(ServerApplication["/error"])
        this.onError((err, c) => {
            console.error(err)
            return ServerApplication["/error"](c, 500)
        })
    }
    private static "/sitemap.xml"(c: FramewerkServer.Context) {
        const origen = new URL(c.req.url).origin;
        const now = new Date().toISOString().split("T")[0]
        return c.newResponse(
            `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
            `<url><loc>${origen}</loc><lastmod>${now}</lastmod></url>` +
            `<url><loc>${origen}/about</loc><lastmod>${now}</lastmod></url>` +
            `</urlset>`, {
            status: 200,
            headers: {
                "Content-Type": "application/xml",
                "Cache-Control": "max-age=3600"
            }
        }

        )
    }
    private static "/robots.txt"(c: FramewerkServer.Context) {
        return c.text("User-agent: *\nDisallow: /private/\nsitemap: " + new URL(c.req.url).origin + "/sitemap.xml", 200, {
            "Content-Type": "text/plain",
            "Cache-Control": "max-age=3600"
        })
    }
    private static "/error"(c: FramewerkServer.Context, status: ContentfulStatusCode = 404) {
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
    private static async "/handle_login"(c: FramewerkServer.Context) {
        const { next, code, passive } = c.req.query();
        const [D] = await getDatabase()`DELETE FROM acc.login_code WHERE code = ${code} RETURNING cookies;`
        D && await Auth$setDataLoginDataByCookie(c, D.cookies)

        if (passive === "mode") {
            const nonce = randomBytes(12).toString("base64url")
            return c.html("<!DOCTYPE html><script nonce=\"" + nonce + "\">window.top.location.reload()</script>", 200, {
                "Content-Security-Policy": "object-src 'none';base-uri 'self';script-src 'nonce-" + nonce + "' 'strict-dynamic' 'report-sample' 'unsafe-eval' 'unsafe-inline' https: http:;report-uri /csp-report",
            })
        } else {
            return c.redirect(next)
        }
    }
    private static async "/_/Run/Application"(c: FramewerkServer.Context) {
        try {
            const { path, hl, cl, authuser = "0", tk } = c.req.query()

            if (tk === "1") {
                let Prom: null | Promise<any> = null;
                let [P, D] = await c.req.json()
                D = JSON.parse(D)
                if (D[0] && D[1] && createHash("sha256").update(`${D[0]}\n${process.env.PASS}`).digest("base64url") === D[1]) {
                    const data = new URLSearchParams(D[0])
                    if (P === 36 && (+data.get("t")! - Date.now()) < ONE_DAY) { // traking
                        Prom = getDatabase()`INSERT INTO photography.view_history_photo (user_id, post_id, view_count) VALUES (${data.get("v")}, ${data.get("p")}, 1) ON CONFLICT (user_id, post_id) DO UPDATE SET view_count = photography.view_history_photo.view_count + 1`
                    }

                    try {
                        Prom && c.executionCtx.waitUntil(Prom)
                    } catch {
                        Prom && await Prom
                    }

                    return c.newResponse(null, 204)
                }
                return c.newResponse(null, 401)
            } else if (tk === "8") {
                let [P, D, N] = await c.req.json()
                /// CREATE PROFILE
                if (P == 0x12) {
                    N.n = N.n.replace(/^ | $/g).replaceAll("\xa0", "")
                    N.h = N.h.replace(/^ | $/g).replaceAll("\xa0", "").replaceAll("@", "")
                    if (N.n.length > 64 || N.n.length < 2) return c.newResponse(null, 401)
                    if (N.h.length > 32 || N.h.length < 2 || !/^[A-Za-z\.\_\-0-9]+$/.test(N.h)) return c.newResponse(null, 401)
                    const A = await Auth$getDataLoginData(c, +authuser)
                    A && await getDatabase()`
          MERGE INTO photography.profile AS target
          USING (
            SELECT ${N.h} AS handle, id AS owner_id, ${N.n} AS name, profile AS storage_id
            FROM acc.users
            WHERE id = ${A.user_id}
          ) AS source
          ON target.owner_id = source.owner_id
          WHEN MATCHED THEN
            UPDATE SET 
              name = source.name, 
              handle = source.handle, 
              hidden = false
          WHEN NOT MATCHED THEN
            INSERT (handle, owner_id, name, storage_id, hidden)
            VALUES (source.handle, source.owner_id, source.name, source.storage_id, false)
        `;
                    if (A) return c.json(["/@" + N.h])
                }

            }
            if (!path || !cl) return c.newResponse(null, 401)
            const data = new URLSearchParams(await c.req.text())
            const DATA = await PageHenadleData(c, path, hl || "en", +cl as 1, +authuser, undefined, data)

            return c.body(`)}]',${JSON.stringify(JSON.stringify(DATA))},[["a",-1]]`, { headers: { "Content-Type": "application/json" } })
        } catch (error) {
            console.log(error)
            return c.newResponse(null, 204)
        }
    }
}





export default new ServerApplication;
