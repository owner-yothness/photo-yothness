import { CreateAbort } from "./abort";
import { RequestInitXml } from "./secure.fetch.type";

export class RequestXmlSecure {
    public readonly _xml = new XMLHttpRequest;
    constructor(
        _url: string,
        private _requestInit: RequestInitXml,
        private _abort = new CreateAbort
    ) {
        this._xml.open(_requestInit._method || "GET", _url)

        if (_requestInit._headers) {
            for (const element of _requestInit._headers) {
                try {
                    this._xml.setRequestHeader(element[0], element[1])
                } catch { }
            }
        }

        if (_requestInit._credentials === "include") {
            this._xml.withCredentials = true;
        }
        if (_requestInit._signal) {
            _requestInit._signal.onabort = () => {
                this._xml.abort()
            }
        }

    }
    public _send(data?: any, onRender?: (e: any) => void) {
        this._xml.send(data)
        if (!onRender) return
        this._xml.onerror = () => {
            onRender(null)
        }
        this._xml.onload = () => {
            onRender(this._xml.response)
        }

    }
    public _verifyPop() {

    }
    public _getUrl() {
        return this._xml.responseURL
    }
}