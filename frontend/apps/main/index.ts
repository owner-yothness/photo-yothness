
import "./index.scss"
import "./constructor"
import { registerOnClick } from "../shared/scripts/utils/iframe-model"
declare global {
    interface Window {
        yva: [
            HOST_LING: string,
            XSR: [string, string],
            I18N: Record<string, string>,
        ]
    }
}

document.querySelectorAll<HTMLButtonElement>("[jsmenu]").forEach((a) => registerOnClick(a, a.getAttribute("jsmenu") || "data:,"))
export { }