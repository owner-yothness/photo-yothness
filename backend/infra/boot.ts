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
import { randomBytes } from "crypto";
import { read } from "fs";
import { Auth$setDataLoginDataByCookie } from "./api/auth";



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
Application.post("/_/Run/Application", async (c) => {
    try {
        const { path, hl, cl, authuser = "0" } = c.req.query()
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
