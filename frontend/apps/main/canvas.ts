import "./canvas.scss"
import { createElement } from "../shared/scripts/utils/document/create"
let el: HTMLDivElement = null!
let canvas: HTMLCanvasElement = null!
let gl: CanvasRenderingContext2D = null!



export async function closeCaseOpen() {
    if(true)return
    if (el && el.parentElement) {
        try {
            el.getAnimations()[0]?.cancel()
            await el.animate([
                { transform: "translateY(10px)" },
                { transform: "translateY(0px)" }
            ], {
                duration: 200,
                iterations: 1
            }).finished
        } catch (error) {

        }
        el.parentElement!.removeChild(el)

    }
}

export async function OpenCanvas() {
    if(true)return

    if (!canvas || !el) {
        canvas = createElement(
            "canvas",
            {
                className: "UICanvas"
            },
            [],
            {
                dragover: (e) => e.preventDefault(),
                dragenter: () => el.classList.add("drop"),
                dragleave: () => el.classList.remove("drop"),
                drop: (e, T) => {
                    e.preventDefault()
                    const target = e as DragEvent;
                    const [data] = target.dataTransfer?.files || [];
                    const url = URL.createObjectURL(data);

                    const img = new Image();

                    img.onload = () => {
                        const ratio = 9 / 16;

                        const h = Math.max(img.width / ratio, img.height);

                        T.width = Math.round(h * ratio);
                        T.height = Math.round(h);

                        // Blurred background
                        gl.filter = `blur(${h / 4}px)`;
                        gl.drawImage(img, 0, 0, T.width, T.height);

                        // Original image
                        gl.filter = "none";

                        const scale = Math.min(
                            T.width / img.width,
                            T.height / img.height
                        ) * .9;
                        const radius = T.height * .01;

                        const width = img.width * scale;
                        const height = img.height * scale;

                        const x = (T.width - width) / 2;
                        const y = (T.height - height) / 2;


                        gl.save();

                        gl.beginPath();
                        gl.roundRect(x, y, width, height, radius);
                        gl.clip();
                        gl.drawImage(img, x, y, width, height);
                        gl.restore();
                        URL.revokeObjectURL(url);
                    };
                    img.src = url;
                },
            }
        )
        const wg = canvas.getContext("2d")
        el = createElement(
            "div",
            {
                className: "UICanvasContent"
            },
            [canvas],
            {

            }
        )

        if (wg) {
            //gl= wg

        } else {
            el.textContent = "Brower Editor dont work"
        }

    }















    document.body.appendChild(el)
    try {
        el.getAnimations()[0]?.cancel()
        await el.animate([
            { opacity: "0" },
            { opacity: "1" },
        ], {
            duration: 200,
            iterations: 1
        }).finished
    } catch (error) {

    }
}