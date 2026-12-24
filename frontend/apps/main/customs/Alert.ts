
import { Animate } from "../utils/animate";

let data: Promise<void> = null!;
import"./index.scss"
export function Alert(msg: string, time_visible_ms = 5000) {
    data = (data || Promise.resolve()).then(async () => {
        const el = document.createElement("div");

        el.textContent = msg;
        el.className = "UiCustomsAlert";

        document.body.appendChild(el);

        try {
            // Entrada
            await Animate(el, [
                {
                    opacity: 0,
                    transform: "translateY(-15px)"
                },
                {
                    opacity: 1,
                    transform: "translateY(0)"
                }
            ], {
                easing:"ease-out"
            });

            await new Promise<void>(resolve =>
                setTimeout(resolve, time_visible_ms)
            );

            await Animate(el, [
                {
                    opacity: 1,
                    transform: "translateY(0)"
                },
                {
                    opacity: 0,
                    transform: "translateY(15px)"
                }
            ], {
                easing:"ease-in"
            });
        } finally {
            el.remove();
        }
    }).catch(console.error);

    return data;
}

window.alert = Alert