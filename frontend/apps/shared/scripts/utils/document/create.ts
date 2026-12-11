import createSpeculationrules from "../ssr/speculationrules";


export function createElement(tagName: "frag", data?: undefined, child?: Node[], events?: undefined, template?: DocumentFragment): DocumentFragment
export function createElement<K extends keyof HTMLElementTagNameMap>(tagName: K, data?: Partial<HTMLElementTagNameMap[K]>, child?: Node[], events?: Record<string, (event: Event, target: HTMLElementTagNameMap[K]) => void>, template?: HTMLElementTagNameMap[K]): HTMLElementTagNameMap[K]
export function createElement<K extends keyof HTMLElementTagNameMap>(tagName: K, data?: Partial<HTMLElementTagNameMap[K]>, child?: Node[], events?: Record<string, (event: Event, target: HTMLElementTagNameMap[K]) => void>, template?: HTMLElementTagNameMap[K]): HTMLElementTagNameMap[K] {
    const tag = template || document.createElement(tagName)


    data && Object.assign(tag, data);
    child && tag.append.apply(tag, child);
    if (events) {
        for (const en of Object.keys(events)) {
            tag.addEventListener(en, (e) => events[en](e, tag))
        }
    }

    if (tagName === "a") {
        const f = (tag as HTMLAnchorElement);
        if ("/url" !== f.pathname && "/search" !== f.pathname) {
            f.addEventListener("mouseover", () => {
                createSpeculationrules({
                    prerender: [{
                        target_hint: f.target as "_self",
                        urls: [f.href]
                    }],
                    prefetch: [{
                        target_hint: f.target as "_self",
                        urls: [f.href]
                    }]
                })
            })
        }
    } else if (tagName === "img") {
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
    return tag;
}

