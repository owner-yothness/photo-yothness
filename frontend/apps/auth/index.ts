import { createElement } from "../shared/scripts/utils/document/create"
import { querySelector, querySelectorAll } from "../shared/scripts/utils/document/selector"
import { listen } from "../shared/scripts/utils/events/simple"
import { setProp } from "../shared/scripts/utils/object/set-props"
import { allEventForServerSizeRender, InicializeServerSizeRenderElement, refServerSizeRenderElement } from "../shared/scripts/utils/ssr/resolve"
import { PushState } from "../shared/services/history.es5"
import { RequestXmlSecure } from "../shared/services/https/secure.fetch"

import "./index.scss"

function createBlobOsO() {
    const arr: any = {}
    arr[10] = {}
    return arr
}
export const Func = (
    new class {
        private _url = new URL(location.href)
        private _header: Array<[string, string]> = [
            ["X", "1"]
        ]

        private _current = 0
        private _ignorePop = false

        public _inicialze() {

            if (!history.state) history.replaceState({ s: location.search, t: 0 }, "")
            this._current = history.state?.t ?? 0

            window.addEventListener("popstate", ({ state }) => this._onPopState(state))

            InicializeServerSizeRenderElement()
            this._url.pathname = "/v3/signin/_/ExecuteBatch"
            const form = refServerSizeRenderElement.fesg
            if (!form) return this._sendCode(-12);
            this._data = JSON.parse(form.getAttribute("jsdata") || "[]")
            listen(form, "submit", e => (e.preventDefault(), this._submit()))

            allEventForServerSizeRender["$2ca|42"] = () => this._submit(42)
        }

        private _onPopState(state?: {
            t?: number;
        }) {

            if (this._ignorePop) {
                this._ignorePop = false
                return
            }
            if (!state || typeof state.t !== "number") return
            if (state.t === this._current) return



            if (state.t > this._current) {
                this._ignorePop = true
                history.back()
                return
            }


            const url = new URL(this._url.href)
            url.searchParams.set("nv", "-1")

            this._requestXmlSecure = new RequestXmlSecure(url.href, {
                _credentials: "include",
                _headers: this._header,
                _method: "POST",
                _cache: "no-store"
            })
            this._requestXmlSecure._xml.responseType = "text"
            refServerSizeRenderElement.mn.setAttribute("loading", "")

            this._requestXmlSecure._send("[1]", (e) => this._next(e, url.href, { t: state.t }))
        }

        private _data: any = []
        public _sendCode(n: number) {
            const err = new window.Error("called:" + (n).toString(32))
            if (!!window.setTimeout) {
                setTimeout(() => {
                    throw err
                })
            } else {
                throw err
            }
        }
        private _elementRef: Record<string, HTMLElement> = {}
        private _dataForRequest!: any
        private _requestXmlSecure!: RequestXmlSecure
        private _submitDataSets() {
            const new_ = this._dataForRequest = createBlobOsO()
            const of = querySelectorAll<HTMLInputElement>("input, select")
            for (let index = 0; index < of.length; index++) {
                const element = of[index];
                new_[0xa][element.name] = element.value
                this._elementRef[element.name] = element
            }
            this._requestXmlSecure = new RequestXmlSecure(this._url.href, {
                _credentials: "include",
                _headers: this._header,
                _method: "POST",
                _cache: "no-store"
            })
            this._requestXmlSecure._xml.responseType = "json"
        }
        private _elementBeforeError!: HTMLElement
        private _submit(force?: number) {
            this._elementBeforeError?.parentElement?.removeAttribute("data-err")
            this._submitDataSets()
            this._requestXmlSecure._verifyPop()
            refServerSizeRenderElement.mn.setAttribute("loading", "")
            refServerSizeRenderElement.err.textContent = ""
            this._requestXmlSecure._send(this._getData(this._dataForRequest, force), (c) => this._next(c, this._requestXmlSecure._getUrl()))
        }

        async _next(c: any, urlA: string, data?: any) {

            if (!c) {
                refServerSizeRenderElement.mn.removeAttribute("loading")
                refServerSizeRenderElement.err.textContent = "something went wrong please try again"
                return
            }
            c[0] !== 0x10 && refServerSizeRenderElement.mn.removeAttribute("loading")

            const k = c[1]
            switch (c[0]) {
                case -2:
                    this._elementRef["" + c[2] + ""].parentElement!.setAttribute("data-err", c[1])
                    this._elementRef["" + c[2] + ""].focus()
                    this._elementBeforeError = this._elementRef["" + c[2] + ""]
                    break;

                case 0x24: {
                    document.location.href = k
                    break
                }
                case 1: {
                    data ??= {}
                    const url_ = new URL(urlA, location.origin)
                    url_.pathname = k[2]


                    const isPop = data.t !== undefined
                    data.t ??= Date.now()
                    if (!isPop) PushState(url_.href, data)
                    this._current = data.t

                    document.title = k[3]
                    await this._trayAnimate(-1)

                    refServerSizeRenderElement.h1.textContent = k[0x3]
                    refServerSizeRenderElement.st.textContent = k[0x9]
                    while (refServerSizeRenderElement.fesg.firstChild) {
                        refServerSizeRenderElement.fesg.firstChild.remove()
                    }
                    for (const e of k[0x7]) {
                        refServerSizeRenderElement.fesg.appendChild(this._createInputHTML(e[1], e[0], !!e[5], e[2], e[3] === 9, e[4], e[6]))
                    }
                    for (const element of k[0x4]) {
                        refServerSizeRenderElement.fesg.appendChild(this._createBtnHTML(element[2] === -1 ? "button" : "submit", element[0], element[1]))
                    }
                    this._data = k[0x20]
                    await this._trayAnimate(1)
                    break;
                }

                case 0x10: {

                    for (const [key, tex] of c[1]) {
                        if (key === "_") continue
                        this._url.searchParams.set(key, tex)
                    }
                    const url = new URL(this._url.href)
                    url.searchParams.set("rr", "1")

                    this._requestXmlSecure = new RequestXmlSecure(url.href, {
                        _credentials: "include",
                        _headers: this._header,
                        _method: "POST",
                        _cache: "no-store"
                    })
                    this._requestXmlSecure._xml.responseType = "json"
                    this._requestXmlSecure._send("[1]", (e) => {
                        url.searchParams.delete("rr")

                        this._next(e, url.href, { ...data, s: url.search })
                    })
                    break;
                }

                default:
                    break;
            }
        }
        private _createInputHTML(name: string, title: string, opt = false, id = name, isMa?: boolean, type = "text", data?: any) {
            return createElement("div", {
                className: "sgi9" + (isMa ? " fl3" : "")
            }, [
                (data ?
                    createElement("select", {
                        name: id,
                        id: "lb-" + name,
                        autofocus: true,
                        required: !opt,
                        className: "render-b"
                    }, data.map((d: string, i: number) => createElement("option", { value: i.toString() }, [document.createTextNode(d)]))) :
                    createElement("input", {
                        type,
                        placeholder: title,
                        name: id,
                        id: "lb-" + name, autocorrect: false,
                        autocomplete: "off",
                        autofocus: true,
                        required: !opt,
                        className: "render-b"
                    })),
                createElement("label", {
                    htmlFor: "lb-" + name,
                    className: "render-b"
                }, [document.createTextNode(title)])
            ])
        }
        private _createBtnHTML(type: "submit" | "button", titleSafe: string, id: number) {
            return createElement("div", {
                className: "sgi5"
            }, [
                createElement("button", {
                    title: titleSafe, type
                }, [document.createTextNode(titleSafe)])
            ], {
                click: (e) => type === "button" && allEventForServerSizeRender["$2ca|" + id]?.(e)
            })
        }
        private _getData(data?: any, force?: number) {
            return JSON.stringify([data, 0xff, this._data, force])
        }
        private async _trayAnimate(a: 1 | -1) {
            try {
                await refServerSizeRenderElement.mn.animate(
                    a === 1 ? [
                        { transform: "translateX(16px)", opacity: "0" },
                        { transform: "translateX(0px)" },
                    ] : [
                        { transform: "translateX(0px)" },
                        { transform: "translateX(-16px)", opacity: "0" },
                    ], {
                    duration: 200, iterations: 1,
                    easing: "ease-out"
                }).finished
            } catch { }
        }
    }
)

setProp("yoth.in2", () => Func._inicialze())