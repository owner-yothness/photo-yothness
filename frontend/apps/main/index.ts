
import "./index.scss"
import "./effect/index.scss"
import "./constructor"
import { registerOnClick } from "../shared/scripts/utils/iframe-model"
import { refServerSizeRenderElement } from "../shared/scripts/utils/ssr/resolve"
declare global {
    interface Window {
        yva: [
            HOST_LING: string,
            XSR: [string, string],
            AUTHUSER: number
        ]
    }
}

refServerSizeRenderElement
document.querySelectorAll<HTMLButtonElement>("[jsmenu]").forEach((a) => registerOnClick(a, a.getAttribute("jsmenu") || "data:,"))
export { }