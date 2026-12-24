import type { ModelInfo } from "../../../backend/types/main";
import { createElement } from "../shared/scripts/utils/document/create";
import { querySelectorAll } from "../shared/scripts/utils/document/selector";
import { app, CreateRequest, URL_MAST } from "./conf";
import { L } from "./constructor";
import "./model.scss"

export function RenderModel(data: ModelInfo) {

    const o =
        createElement("div", { className: "UiModel" },
            [
                createElement("div", { className: "UiModelContent" },
                    [
                        createElement("div", { className: "UiModelHeader" }, [
                            createElement("h3", { textContent: data[0] }, []),
                            createElement("button", { className: "UiModelClose", ariaLabel: data[2][0], }, [
                                createElement("i", { textContent: "close" })
                            ],
                                {
                                    click: e => window.history.back()
                                }
                            )
                        ]),
                        createElement("div", { className: "UiModelBody" }, data[1].map((a) => {
                            switch (a[0]) {
                                case 0:
                                    return createElement("p", { className: a[2], textContent: a[1] }, [])
                                case 1:
                                    return createElement("img", { className: a[3], src: a[1], alt: a[2] }, [])
                                case 3:
                                    return createElement("form", {
                                        className: "UiModelForm",
                                        action: a[2][0]
                                    }, a[1].map((b) => {
                                        switch (b[0]) {
                                            case 0:
                                                return createElement("input", { name: b[1], value: b[2], autocomplete: "off", autofocus: true, autocorrect: false, placeholder: b[3] }, [])
                                            case 2:
                                                return createElement("label", { htmlFor: b[2], textContent: b[1],  }, [])
                                            case 1:
                                                return createElement("button", {
                                                    type: b[2] === "H" ? "submit" : "button",
                                                    className: b[2] === "H" ? "UiButtonH" : "UiButtonB",
                                                    textContent: b[1]
                                                })
                                            default:
                                                return createElement("div")
                                        }
                                    }),
                                        {
                                            submit: (e, d) => {
                                                const data = querySelectorAll<HTMLInputElement>("input", d)
                                                let _: any = {}
                                                for (const element of data) {
                                                    _[element.name] = element.value;
                                                }
                                                o.setAttribute("loading", "")
                                                const P = CreateRequest(URL_MAST.href + "&tk=8", undefined, "json")
                                                try {
                                                    P._xml.setRequestHeader("Content-Type", "application/json; charset=utf-8")
                                                } catch { }
                                                P._send(JSON.stringify([0x12, app[1], _]), (X) => {
                                                    o.removeAttribute("loading")
                                                    if (X) {
                                                        const c = createElement("a", { href: document.location.href });
                                                        c.pathname = X[0]
                                                        c.search = X[1] || c.search;
                                                        L(e, c)
                                                    }
                                                })
                                                e.preventDefault()
                                            }
                                        }
                                    )
                            }
                        }))
                    ],
                    {
                        click: e => e.stopPropagation()
                    }
                )
            ],
            {
                click: e => window.history.back()
            }
        )
    document.body.appendChild(o)
    return o
}