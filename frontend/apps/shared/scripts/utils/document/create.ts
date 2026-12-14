import createSpeculationrules from "../ssr/speculationrules";

export function createElement(tagName: "frag", data?: undefined, child?: Node[], events?: undefined, template?: DocumentFragment): DocumentFragment
export function createElement<K extends keyof HTMLElementTagNameMap>(tagName: K, data?: Partial<HTMLElementTagNameMap[K]>, child?: Node[], events?: Record<string, (event: Event, target: HTMLElementTagNameMap[K]) => void>, template?: HTMLElementTagNameMap[K]): HTMLElementTagNameMap[K]
export function createElement<K extends keyof HTMLElementTagNameMap>(tagName: K, data?: Partial<HTMLElementTagNameMap[K]>, child?: Node[], events?: Record<string, (event: Event, target: HTMLElementTagNameMap[K]) => void>, template?: HTMLElementTagNameMap[K]): HTMLElementTagNameMap[K] {
    let Sk = false;
    const tag = template || document.createElement(tagName)

    if (tagName === "img" && (data as any).src && !!window.IntersectionObserver) {
        tag.style.opacity = "0"
        Sk = true
        const src = (data as any).src
        delete (data as any).src
        const j = new IntersectionObserver(([e]) => {
            if (e.isIntersecting) {
                tag.onerror = () => {
                    tag.style.backgroundColor = "#888"
                }
                tag.onload = () => {
                    tag.className = "transition-load"
                    tag.style.opacity = "1"
                }
                j.disconnect();

                (tag as any).src = src;
            }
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
    return tag;
}

