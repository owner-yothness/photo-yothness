


export async function Animate(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions = {}) {
    try {
        el.getAnimations()[0]?.cancel();
        await el?.animate(keyframes, {
            duration: 300,
            iterations: 1,
            easing: "ease-out",
            ...options
        }).finished;
    } catch (error) {
    }
}
