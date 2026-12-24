
import { Animate } from "../utils/animate";

let data: Promise<void> = null!;

export function Alert(msg: string, time_visible_ms = 5000) {
    data = (data || Promise.resolve()).then(async () => {
        const el = document.createElement("div");

        el.textContent = msg;
        el.className = "alert";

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
            ]);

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
                    transform: "translateY(-15px)"
                }
            ]);
        } finally {
            el.remove();
        }
    }).catch(console.error);

    return data;
}
