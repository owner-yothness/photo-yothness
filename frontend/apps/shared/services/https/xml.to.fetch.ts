import { SuperEventTarget } from "../../scripts/utils/events/eventTarget";

if (!!window.fetch) {
    class XHR extends SuperEventTarget implements XMLHttpRequest {
        static readonly UNSENT = 0;
        static readonly OPENED = 1;
        static readonly HEADERS_RECEIVED = 2;
        static readonly LOADING = 3;
        static readonly DONE = 4;

        readonly UNSENT = 0;
        readonly OPENED = 1;
        readonly HEADERS_RECEIVED = 2;
        readonly LOADING = 3;
        readonly DONE = 4;

        readyState = 0;
        status = 0;
        statusText = "";
        response: any = null;
        responseType: XMLHttpRequestResponseType = "";
        responseURL = "";
        responseXML: Document | null = null;
        timeout = 0;
        withCredentials = false;
        upload: XMLHttpRequestUpload = new EventTarget() as XMLHttpRequestUpload;

        onabort: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null = null;
        onerror: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null = null;
        onload: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null = null;
        onloadend: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null = null;
        onloadstart: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null = null;
        onprogress: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null = null;
        onreadystatechange: ((this: XMLHttpRequest, ev: Event) => any) | null = null;
        ontimeout: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null = null;

        private _method = "GET";
        private _url = "";
        private _headers = new Headers();
        private _responseHeaders: Headers | null = null;
        private _controller: AbortController | null = null;
        private _timedOut = false;
        private _aborted = false;
        private _sent = false;
        private _mimeOverride: string | null = null;



        get responseText(): string {
            if (this.responseType !== "" && this.responseType !== "text") {
                throw new DOMException(
                    "\n",
                    "InvalidStateError"
                );
            }
            return typeof this.response === "string" ? this.response : "";
        }


        private _fire(type: string, target: EventTarget = this): void {
            const ev: Event = type === "readystatechange"
                ? new Event(type)
                : new ProgressEvent(type);
            const handler = (this as any)["on" + type];
            if (target === this && typeof handler === "function") {
                handler.call(this, ev);
            }
            target.dispatchEvent(ev);
        }

        private _setReadyState(state: number): void {
            if (this.readyState === state) return;
            this.readyState = state;
            this._fire("readystatechange");
        }

        private _reset(): void {
            this.status = 0;
            this.statusText = "";
            this.response = null;
            this.responseURL = "";
            this.responseXML = null;
            this._responseHeaders = null;
            this._timedOut = false;
            this._aborted = false;
            this._sent = false;
        }


        open(method: string, url: string | URL): void;
        open(method: string, url: string | URL, async: boolean, username?: string | null, password?: string | null): void;
        open(method: unknown, url: unknown, async?: unknown, username?: unknown, password?: unknown): void {
            if (async === false) {
                throw new DOMException(
                    "\n.",
                    "InvalidAccessError"
                );
            }
            this._reset();
            this._controller?.abort();
            this._controller = null;
            this._headers = new Headers();
            this._method = String(method).toUpperCase();

            const u = new URL(String(url), document.baseURI);
            if (username != null) u.username = String(username);
            if (password != null) u.password = String(password);
            this._url = u.href;

            this._setReadyState(this.OPENED);
        }

        setRequestHeader(name: string, value: string): void {
            if (this.readyState !== this.OPENED || this._sent) {
                throw new DOMException("\n.", "InvalidStateError");
            }
            this._headers.append(name, value);
        }

        overrideMimeType(mime: string): void {
            if (this.readyState === this.LOADING || this.readyState === this.DONE) {
                throw new DOMException("Estado inválido.", "InvalidStateError");
            }
            this._mimeOverride = mime;
        }

        getResponseHeader(name: string): string | null {
            return this._responseHeaders ? this._responseHeaders.get(name) : null;
        }

        getAllResponseHeaders(): string {
            if (!this._responseHeaders) return "";
            let out = "";
            this._responseHeaders.forEach((value, key) => {
                out += `${key}: ${value}\r\n`;
            });
            return out;
        }

        abort(): void {
            if (!this._controller) return;
            this._aborted = true;
            this._controller.abort();
        }

        async send(body?: Document | XMLHttpRequestBodyInit | null) {
            if (this.readyState !== this.OPENED || this._sent) {
                throw new DOMException("\n", "InvalidStateError");
            }
            this._sent = true;

            const controller = new AbortController();
            this._controller = controller;

            const hasBody = body != null && this._method !== "GET" && this._method !== "HEAD";
            let payload: BodyInit | null = null;
            if (hasBody) {
                payload = body instanceof Document
                    ? new XMLSerializer().serializeToString(body)
                    : (body as BodyInit);
            }

            let timer: ReturnType<typeof setTimeout> | undefined;
            if (this.timeout > 0) {
                timer = setTimeout(() => {
                    this._timedOut = true;
                    controller.abort();
                }, this.timeout);
            }

            this._fire("loadstart");
            try {
                const res = await fetch(this._url, {
                    method: this._method,
                    headers: this._headers,
                    body: payload,
                    credentials: this.withCredentials ? "include" : "same-origin",
                    signal: controller.signal,
                })
                this.status = res.status;
                this.statusText = res.statusText;
                this.responseURL = res.url;
                this._responseHeaders = res.headers;
                this._setReadyState(this.HEADERS_RECEIVED);
                this._setReadyState(this.LOADING);

                switch (this.responseType) {
                    case "arraybuffer":
                        this.response = await res.arrayBuffer();
                        break;
                    case "blob":
                        this.response = await res.blob();
                        break;
                    case "json": {
                        const text = await res.text();
                        try {
                            this.response = JSON.parse(text);
                        } catch {
                            this.response = null;
                        }
                        break;
                    }
                    case "document": {
                        const text = await res.text();
                        const mime = (this._mimeOverride ||
                            res.headers.get("content-type") ||
                            "text/xml").split(";")[0].trim() as DOMParserSupportedType;
                        this.response = new DOMParser().parseFromString(text, mime);
                        this.responseXML = this.response;
                        break;
                    }
                    default:
                        this.response = await res.text();
                }

                if (timer) clearTimeout(timer);
                this._fire("progress");
                this._setReadyState(this.DONE);
                this._fire("load");
                this._fire("loadend");
            } catch {
                if (timer) clearTimeout(timer);
                this.status = 0;
                this.statusText = "";
                this.response = this.responseType === "" || this.responseType === "text" ? "" : null;
                this._setReadyState(this.DONE);

                if (this._timedOut) this._fire("timeout");
                else if (this._aborted) this._fire("abort");
                else this._fire("error");
                this._fire("loadend");
            }
            finally {
                this._controller = null;
                this._sent = false;
            };
        }
    }

    window.XMLHttpRequest = XHR as unknown as typeof XMLHttpRequest;
}
export { }