import { createElement } from "../shared/scripts/utils/document/create";
import type { CreateScreenData } from "../types";
import { Animate } from "./utils/animate";
import "./canvas.scss"
import { querySelector, querySelectorAll } from "../shared/scripts/utils/document/selector";
import { setUploadHoverContent } from "./setUploadHoverContent";
import { listen } from "../shared/scripts/utils/events/simple";
import { CreateFunctionDrag } from "./canvas/drag";
import { ToggleStateLoading } from "./toggles/body.loading";
import { CreateRequest } from "./conf";
import canvasToPNGBlob from "./canvas/convert.jpg";
import { ParceAndExecure } from "./utils/execute.responce";


let element: Element = null!



let inicialied = false, actived = false;
export async function closeCaseOpen() {
    actived = false
    if (element && element.parentElement) {
        await Animate(element, [
            { transform: "translateY(0)", opacity: "1" },
            { transform: "translateY(12px)", opacity: "0" }
        ])
        try {
            element.parentElement!.removeChild(element)
            element.remove()
        } catch { }
    }
}
let d: Function
export async function OpenCanvas(data: CreateScreenData) {
    actived = true
    if (element?.parentElement) {
        await closeCaseOpen()
    }
    const FA = () => {
        indexBack = -1
        indexSelected = indexSelected
        update()
    }

    if (!inicialied) {
        inicialied = true
        d = listen(document, "keyup", (d?: any) => {
            if (location.pathname === "/create" && element && element.parentElement && actived && (!d || d.key == "Escape")) {
                try {
                    history.back()
                } catch {
                    location.pathname = "/"
                }
            }
        })
    }
    const host = createElement("div", {
        className: "UiCanvasHost"
    });

    let indexSelected = 0;
    let indexBack = 0;
    const update = () => {
        document.documentElement.removeAttribute("upload-edit")
        if (indexBack !== indexSelected || !host.firstElementChild) {
            indexBack = indexSelected
            const array = querySelectorAll<HTMLButtonElement>(".UiCanvasTop button", element)
            for (let index = 0; index < array.length; index++) {
                const element = array[index];
                element.ariaSelected = String(index == indexSelected)
            }

            while (host.firstChild) {
                host.firstChild.remove()
            }
            host.style.setProperty("--app-aspect", "1")

            if (indexSelected === 1) {
                const img = createElement("img", {});
                const editFnHandle = CreateFunctionDrag(host, data, FA, async (w) => {
                    ToggleStateLoading(true);
                    CreateRequest(data[1][1][1])._send(await canvasToPNGBlob(w), (e) => {
                        e = ParceAndExecure(e)
                        ToggleStateLoading(false);
                        d()
                        const url = w.toDataURL("image/png", .6)
                        for (const element of querySelectorAll<HTMLImageElement>(".use[jsmenu] img")) {
                            element.src = url
                        }
                        w.remove()
                    })
                })
                img.style.opacity = "0";
                createElement(
                    "div",
                    {
                        className: "UiCanvasHost PC"
                    },
                    [
                        setUploadHoverContent(createElement("div", {
                            className: "Img"
                        }, [
                            createElement("img", {
                                src: data[1][1][0]
                            }),
                            img,
                            createElement("i", {
                                textContent: "edit"
                            }),

                        ]), true, img, editFnHandle, data[2][6]),
                        setUploadHoverContent(createElement("button", {
                            textContent: data[2][1]
                        }), false, img, editFnHandle, data[2][6])
                    ],
                    undefined,
                    host
                )

            } else if (indexSelected === 0) {
                let file: null | File = null
                const img = createElement("img", {});
                img.style.opacity = "0";
                img.onload = () => {
                    if (indexSelected === 0 && img.complete && img.src) {
                        URL.revokeObjectURL(img.src)
                        img.style.opacity = "1";
                        host.style.setProperty("--app-aspect", String(img.naturalWidth / img.naturalHeight))
                    }
                }
                createElement(
                    "div",
                    {
                        className: "UiCanvasHost"
                    },
                    [
                        createElement("button", {
                            className: "UiCanvasBack AA",
                            ariaLabel: data[2][2]
                        }, [
                            createElement("i", { textContent: "arrow_back" }),
                            document.createTextNode(data[2][2])
                        ],
                            {
                                click: FA as () => void
                            }
                        ),
                        createElement("button", {
                            className: "UiCanvasNext AA",
                            ariaLabel: data[2][2]
                        }, [
                            createElement("i", { textContent: "\ue255" }),
                            document.createTextNode(data[2][3])
                        ],
                            {
                                click: async () => {
                                    if (!file) return
                                    ToggleStateLoading(true);
                                    CreateRequest(data[1][1][2])._send(file, (e) => {
                                        ParceAndExecure(e)
                                        return ToggleStateLoading(false);
                                    })
                                }
                            }
                        ),
                        img,
                        setUploadHoverContent(
                            createElement("div", {
                                className: "UiCanvasPost"
                            },
                                [
                                    createElement("i", { textContent: "photo" }),
                                    createElement("div", { textContent: data[2][5] }),
                                    createElement("button", { textContent: data[2][4] })
                                ]
                            )
                            , true, null, (e) => {
                                host.classList.add("img");
                                img.src = URL.createObjectURL(e);
                                file = e
                            }, data[2][6]
                        )
                    ],
                    undefined,
                    host
                )
            }
        }

    }
    element = document.body.appendChild(createElement("div", {
        className: "UiCanvas"
    },
        [host,
            createElement("div", { className: "UiCanvasTop" }, data[2][0].map((tx, ind) => createElement("button", { textContent: tx }, undefined, { click: () => ((indexSelected = ind), update()), focus: () => ((indexSelected = ind), update()) })))
        ]))
    update()

    await Animate(element, [
        { transform: "translateY(12px)", opacity: "0" },
        { transform: "translateY(0)", opacity: "1" },
    ])
} 