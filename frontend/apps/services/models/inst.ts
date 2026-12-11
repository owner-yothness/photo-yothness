import { Dispose } from "../../shared/scripts/core/dispose";
import { createElement } from "../../shared/scripts/utils/document/create";

export class Dialog extends Dispose {
    public readonly _title = createElement("span", {
        className: "_title",
        ariaLevel: "1",
        role: "heading"
    }, [])
    public readonly _spinner = createElement("div", {
        className: "AppDialogLoading"
    }, [createElement("span")])

    public readonly _screm = createElement("div", {
        className: "AppDialogScrem"
    }, undefined, {
        click: () => this._close()
    })
    public readonly _right = createElement("div", {
        className: "AppDialogRight"
    }, [])
    public readonly _container = createElement("div", {
        className: "AppDialogContainer",
        tabIndex: -1,

    }, [
        createElement("div", {
            className: "AppDialogLeft"
        }, [
            this._title
        ]),
        this._right
    ], {
        click: (r) => r.stopPropagation()
    })
    public readonly _element = createElement("div", {
        className: "AppDialog",
        role: "dialog"
    }, [

        createElement("div", {
            className: "AppDialogContent",
        }, [
            this._container,
            this._spinner
        ])
    ])

    constructor() {
        super()
        this._close()
    }

    public _open() {
        if (!this._screm.parentElement) {
            document.body.appendChild(this._screm)
        }
        if (!this._element.parentElement) {
            document.body.appendChild(this._element)
        }
        setTimeout(() => {
            this._screm.style.opacity = "1"
            this._screm.style.pointerEvents = "auto"
        })
    }
    public _close() {
        this._screm.style.opacity = "0"
        this._screm.style.pointerEvents = "none"
    }
}