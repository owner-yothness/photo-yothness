globalThis.console?.clear?.()
globalThis.console?.debug?.("[INNER:SERVER:BOOTING]")


import { serve } from '@hono/node-server'
import Application from './application';



serve({ fetch: Application.fetch, port: 80 }, (info) => {
    console.debug(`[INNER:SERVER:OPEN:HOST]\n\t>> http://${info.address === "::" ? "localhost" : info.address}:${info.port}`)
})

globalThis.console?.debug?.("[INNER:SERVER:BOOTING:END]")
export { }