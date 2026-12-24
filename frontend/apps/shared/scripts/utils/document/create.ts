import { Reg } from "../../../../main/effect";
import { querySelectorAll } from "./selector";



let a = false;
export function createElement(tagName: "frag", data?: undefined, child?: Node[], events?: undefined, template?: DocumentFragment): DocumentFragment
export function createElement<K extends keyof HTMLElementTagNameMap>(tagName: K, data?: Partial<HTMLElementTagNameMap[K]>, child?: Node[], events?: Record<string, (event: Event, target: HTMLElementTagNameMap[K]) => void>, template?: HTMLElementTagNameMap[K]): HTMLElementTagNameMap[K]
export function createElement<K extends keyof HTMLElementTagNameMap>(tagName: K, data?: Partial<HTMLElementTagNameMap[K]>, child?: Node[], events?: Record<string, (event: Event, target: HTMLElementTagNameMap[K]) => void>, template?: HTMLElementTagNameMap[K]): HTMLElementTagNameMap[K] {
    let Sk = false;
    const tag = template || document.createElement(tagName)





    if (tagName === "img" && (data as any).src && !!window.IntersectionObserver) {
        tag.style.opacity = "0"
        Sk = true
        const img = tag as HTMLImageElement
        const src = (data as any).src
        delete (data as any).src
        const j = new IntersectionObserver(([e]) => {
            if (e.isIntersecting) {
                img.loading = "eager"
                img.fetchPriority = "high"
                img.onerror = () => {
                    img.style.backgroundColor = "#888"
                }
                img.onload = () => {
                    img.loading = "lazy"
                    img.fetchPriority = "auto"
                    img.className = "transition-load"
                    img.style.opacity = "1"
                }
                j.disconnect();

                (img as any).src = src;
            }
        }, {
            rootMargin: "200px 500px",
            threshold: 0
        })
        j.observe(tag)
    }

    data && Object.assign(tag, data);
    child && tag.append.apply(tag, child);
    if (events) {
        for (const en of Object.keys(events)) {
            tag.addEventListener(en, (e) => events[en](e, tag))
        }
    }
    if (tagName === "img" && !Sk) {
        const f = (tag as HTMLImageElement);
        if (!f.complete) {
            f.style.opacity = "0"

            f.onerror = () => {
                f.style.backgroundColor = "#888"
            }
            f.onload = () => {
                f.className = "transition-load"
                f.style.opacity = "1"
            }
        }
        if (template) {
            (template as HTMLImageElement).fetchPriority = "high"
        }
    }
    if (tagName === "a" || tagName === "button") {
        Reg(tag)
    }
    if (!a) {
        a = true
        querySelectorAll<HTMLElement>("button, a").forEach(Reg);
    }
    return tag;
}


