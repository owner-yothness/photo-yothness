
import { createElement } from "../../shared/scripts/utils/document/create";
import { listen } from "../../shared/scripts/utils/events/simple";

const reducedMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
);

export function Reg<T extends HTMLElement>(El: T): T {

    const effect = createElement("div", {
        className: "effect-el"
    });

    const cursor = createElement("div", {
        className: "effect-el1"
    });

    const duration = 300;
    const easing = "cubic-bezier(0.25, 1, 0.5, 1)";

    let rect: DOMRect | null = null;
    let lastTime = 0;
    let lastPointerDown = 0;

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let animation: Animation | undefined;
    let fade: Animation | undefined;

    const getRect = () => rect ??= El.getBoundingClientRect();

    const hide = () => {
        clearTimeout(timeout);

        const elapsed = Date.now() - lastTime;

        timeout = setTimeout(() => {

            if (reducedMotion?.matches) {
                effect.style.opacity = "0";
                return;
            }

            const { width, height, opacity } = getComputedStyle(effect);
            animation?.cancel();
            fade?.cancel();

            effect.style.width = width;
            effect.style.height = height;
            effect.style.opacity = `${opacity || 0.5}`;

            fade = effect.animate(
                [{ opacity }, { opacity: 0 }],
                {
                    duration: 1000,
                    easing,
                    fill: "forwards"
                }
            );
        }, Math.max(0, duration - elapsed));
    };

    El.classList.add("effect-021");
    El.append(cursor, effect);

    listen(El, "pointerenter", (event) => {
        clearTimeout(timeout);

        const bounds = getRect();
        const size = bounds.height * 2.5;

        Object.assign(cursor.style, {
            width: `${size}px`,
            height: `${size}px`,
            opacity: ".4"
        });

        const pointer = event as PointerEvent;

        Object.assign(cursor.style, {
            left: `${pointer.clientX - bounds.left}px`,
            top: `${pointer.clientY - bounds.top}px`
        });
    });

    listen(El, "pointerdown", (event) => {
        const now = Date.now();

        if (now - lastPointerDown < 100) return;

        lastPointerDown = now;
        lastTime = now;

        const bounds = getRect();
        const pointer = event as PointerEvent;

        const x = pointer.clientX - bounds.left;
        const y = pointer.clientY - bounds.top;

        const size = Math.max(
            bounds.width * 2,
            bounds.height * 8.5
        );

        clearTimeout(timeout);
        animation?.cancel();
        fade?.cancel();

        effect.style.left = `${x}px`;
        effect.style.top = `${y}px`;

        if (reducedMotion?.matches) return;

        animation = effect.animate([
            {
                width: "0px",
                height: "0px",
                opacity: ".306"
            },
            {
                width: `${size * .25}px`,
                height: `${size * .25}px`,
                opacity: ".774",
                offset: .25
            },
            {
                width: `${size * .6}px`,
                height: `${size * .6}px`,
                opacity: ".828",
                offset: .6
            },
            {
                width: `${size}px`,
                height: `${size}px`,
                opacity: ".9"
            }
        ], {
            duration: 1200,
            fill: "forwards",
            easing: "cubic-bezier(0.17, 0.17, 0.1, 1)"
        });
        try {
            navigator.vibrate([15, 20, 30, 15, 45]);
        } catch {}
    });

    listen(El, "pointerup", hide);
    listen(El, "pointercancel", hide);

    listen(El, "pointermove", (event) => {
        const pointer = event as PointerEvent;
        const bounds = getRect();

        if (
            pointer.clientX < bounds.left ||
            pointer.clientX > bounds.right ||
            pointer.clientY < bounds.top ||
            pointer.clientY > bounds.bottom
        ) {
            hide();
            return;
        }

        Object.assign(cursor.style, {
            left: `${pointer.clientX - bounds.left}px`,
            top: `${pointer.clientY - bounds.top}px`
        });
    });

    listen(El, "pointerleave", () => {
        clearTimeout(timeout);
        rect = null;

        cursor.style.opacity = "0";
        hide();
    });

    return El;
}
