


export async function Animate(el: Element, keyframes: Keyframe[]) {
    try {
        el.getAnimations()[0]?.cancel();
        await el?.animate(keyframes, {
            duration: 300,
            iterations: 1,
            easing: "ease-out"
        }).finished;
    } catch (error) {
    }
}
