import FramewerkServer from "hono";


import PageSameLogs from "./telemetry/publicLogsPage";
import LOG from "./telemetry/Logs";

import Lang from "../internationalization/language.json"
import KEYBOARD from "../internationalization/keyboard.json";

import { isDev } from "../constants";

import { createRealtimeToken, PageHenadle, validRealtimeToken } from "../pages/_handles/main";

import { FF } from "../req";
import { getDatabase } from "../databases/sql";

import { ContinuationDynamic } from "./protobuf/_types";
import { PageErr } from "./err.page";
import { PageHenadleData } from "./api/main.data";
import { handlePostAction } from "./api/post.actions";
import { createHash, randomBytes } from "crypto";
import { read } from "fs";
import { Auth$getDataLoginData, Auth$setDataLoginDataByCookie } from "./api/auth";



const Application = new FramewerkServer.Hono();

isDev && Application.use("/s/*", require("@hono/node-server/serve-static").serveStatic({ root: "./public", rewriteRequestPath: (s: string) => s.substring(3) }));




Application.get("/handle_login", async c => {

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

})
const ONE_DAY = 7 * 24 * 60 * 60 * 1000;
Application.post("/_/Run/Upload", async (c) => {
    const userIndex = Number(c.req.query("authuser") || c.req.query("au") || "0")
    const user = await Auth$getDataLoginData(c, userIndex)
    if (!user) return c.json({ ok: false, error: "Unauthorized" }, 401)

    const contentLength = Number(c.req.header("content-length") || 0)
    if (contentLength > 30 * 1024 * 1024) {
        return c.json({ ok: false, error: "Image is too large" }, 413)
    }

    let form: FormData
    try {
        form = await c.req.formData()
    } catch (error) {
        console.error("Invalid image upload request", error)
        return c.json({ ok: false, error: "Invalid multipart upload" }, 400)
    }

    const image = form.get("image")
    if (!image || typeof image === "string" || !image.type.startsWith("image/")) {
        return c.json({ ok: false, error: "An image file is required" }, 400)
    }
    if (image.size > 30 * 1024 * 1024) {
        return c.json({ ok: false, error: "Image is too large" }, 413)
    }

    console.log("Story image upload received", {
        userId: user.user_id,
        filename: image.name.replace(/[\r\n]/g, ""),
        contentType: image.type,
        size: image.size,
    })
    return c.json({ ok: true, logged: true }, 202)
})

Application.post("/_/Run/PostAction", handlePostAction)

Application.post("/_/Run/Application", async (c) => {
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
})

Application.get("/", PageHenadle)
Application.get("/:A", PageHenadle)
Application.get("/:A/:B", PageHenadle)



Application.notFound(PageErr)
Application.onError((err, c) => {
    console.error(err)
    return PageErr(c, 500)
})
export { Application as App };
export default Application;
