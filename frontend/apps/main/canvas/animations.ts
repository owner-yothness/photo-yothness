async function run(el: HTMLElement, keyframes: Keyframe[]) {
    try {
        el.getAnimations()[0]?.cancel()
        await el.animate(keyframes, { duration: 200, iterations: 1 }).finished
    } catch { }
}

export const fadeIn = (el: HTMLElement) =>
    run(el, [{ opacity: "0" }, { opacity: "1" }])

export const slideOut = (el: HTMLElement) =>
    run(el, [{ transform: "translateY(10px)" }, { transform: "translateY(0px)" }])
