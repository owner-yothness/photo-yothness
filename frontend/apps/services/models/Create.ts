import "./index.scss"
import { createElement } from "../../shared/scripts/utils/document/create";
import { RequestHttp } from "../../shared/services/https/http";
import { Dialog } from "./inst";


class ModelMain extends Dialog {
}

let beforeAc: AbortController | null;
let before: ModelMain;
export function CreateRequestContent(data: any) {
    // RequestHttp._getXmlBased()._send("/$34/model/29", {
    //     priority: "high",
    //     method: "POST",
    //     credentials: "include",

    // })

    beforeAc?.abort()

    if (!before) {
        before = new ModelMain;
    }

    before._open()

    before._spinner.style.display = ""
    before._container.style.display = "none"

    beforeAc = new window.AbortController ? new window.AbortController : null

    RequestHttp._getXmlBased()._send("/$jsdata/Model", {
        priority: "high",
        body: JSON.stringify(data),
        method: "POST",
        credentials: "include",
        signal: beforeAc?.signal
    }, "json").then((a) => {
        before._element.ariaLabel = a[0]
        before._title.textContent = a[0]
        while (before._right.firstChild) {
            before._right.firstChild.remove()
        }

        if (a[2]) {
            if (a[2][0] === 2) {
                const list = createElement("div", {

                })
                let i = 0
                for (const element of a[2][1]) {
                    if (element[0] === 0) {
                        list.appendChild(createElement("div", {
                            className:"input"
                        }, [
                            createElement("input", {
                                name: "I" + i,
                                placeholder: element[1]
                            }, [], {
                                change: (e) => {
                                    
                                }
                            })
                        ]))
                    }
                    i++
                }
                before._right.appendChild(list)
            }
        }
        before._container.style.display = ""
        before._spinner.style.display = "none"
    })
}