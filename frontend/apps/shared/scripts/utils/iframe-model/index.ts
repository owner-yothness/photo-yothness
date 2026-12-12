
import { app } from "../../../../main/conf";
import { createElement } from "../document/create";

const isMob = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

export function registerOnClick(e: HTMLElement, OrPath: string) {
    let el: HTMLIFrameElement

    const toggleHidden = (is: boolean) => {
        if (el) {
            el.style.visibility = is ? "" : "hidden"
            el.contentWindow!.postMessage(
                { type: "VISIBLE", isHidden: !is },
                "*"
            );
        }
    }

    const createOrGet = () => {
        if (!el) {
            const url = new URL( OrPath)
            url.searchParams.set("hl", app[0] || "en")
            url.searchParams.set("origin", location.origin)
            el = createElement("iframe", {
                src: url.href
            })

            window.addEventListener("message", (event) => {
                if (event.data.type === "pushMensage") {
                    if (event.data.message === "CLOSE") {
                        toggleHidden(false)
                    }
                }
            });
            if (!isMob) {
                el.style.width = "420px"
                el.addEventListener("load", () => {
                    const doc = el.contentDocument;
                    if (!doc) return
                    const resize = (entries?: ResizeObserverEntry[]) => {
                        if (entries && (!Array.isArray(entries) || !entries.length)) return;
                        (window.requestAnimationFrame || setTimeout)(() => {
                            el.style.height = doc.body.getBoundingClientRect().height + "px"
                        })
                    }
                    try {
                        (new ResizeObserver(resize)).observe(doc.body.firstElementChild!)
                    } catch { }
                    el.contentWindow?.addEventListener("resize", () => resize())
                    resize()
                    toggleHidden(el.style.visibility == "")
                });
            }
            el.frameBorder = "0"
            el.style.position = "fixed"
            el.style.visibility = "hidden"
            el.style.zIndex = "9999913299"
            el.style.borderRadius = isMob ? "0px": "24px"
            document.body.appendChild(el)
        }
        const { top, width, left, height } = e.getBoundingClientRect();
        Object.assign(el.style, {
            top: (isMob ? 0 : Math.max(56, top)) + "px",
            left: (isMob ? 0 : Math.min(innerWidth - 432, (left - (width / 2) - 32))) + "px",
            width: !isMob ? 400 + "px" : "100vw",
            height: isMob ? "100%" : "",
            
            maxHeight: !isMob ? ((innerHeight - Math.max(56, top)) - 0) + "px" : ""
        })


        return el
    }
    e.addEventListener("mouseenter", createOrGet)

    e.addEventListener("click", (e) => {
        e.preventDefault()
        toggleHidden(true)

    })
}