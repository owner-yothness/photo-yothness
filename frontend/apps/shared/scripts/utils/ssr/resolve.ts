import { createElement } from "../document/create";
import { querySelectorAll } from "../document/selector"

export const allEventForServerSizeRender: Record<string, (e: Event, ...[]) => void> = {}

export let refServerSizeRenderElement: Record<string, HTMLElement> = {}

export function InicializeServerSizeRenderElement() {
    const list = querySelectorAll<HTMLDivElement>("[jsr]");
    for (const element of list) {
        createElement(element.localName as "div", undefined, undefined, undefined, element)
        element.removeAttribute("jsr")
    }
    const jsref = querySelectorAll<HTMLElement>("[jsref]")
    for (const el of jsref) {
        refServerSizeRenderElement[el.getAttribute("jsref")! || ""] = el
        el.removeAttribute("jsref")
    }
    const jsaction = querySelectorAll<HTMLElement>("[jsaction]")
    for (const element of jsaction) {
        const keys = (element.getAttribute?.("jsaction") || "").split(";")
        element.removeAttribute("jsaction")
        for (let index = 0; index < keys.length; index++) {
            const en = keys[index].split(":");
            en && en[0] && element.addEventListener(en[0], (e) => allEventForServerSizeRender[en[1]]?.(e))
        }
    }
}