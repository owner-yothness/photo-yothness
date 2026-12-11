
interface RequestHttpInit {
    body?: BodyInit | null;
    cache?: RequestCache;
    credentials?: RequestCredentials;
    headers?: Record<string, string>;
    integrity?: string;
    keepalive?: boolean;
    method?: "GET" | "POST" | "HEAD";
    mode?: RequestMode;
    priority?: RequestPriority;
    redirect?: RequestRedirect;
    referrer?: string;
    referrerPolicy?: ReferrerPolicy;
    signal?: AbortSignal | null;
}


export class RequestHttp {
    public _send<T = any>(input: string | URL, init: RequestHttpInit, type: "text" | "json" = "text"): Promise<T> {
        input = new URL(input, location.origin)
        if (input.origin === location.origin) {
            init.credentials = "include"
            Object.assign(init.headers || (init.headers = {}), {
                "X-Fetch-Link": "1"
            })
            init.referrerPolicy = "origin"
        }
        
        init.mode = "cors"
        init.priority = "high"
        init.referrer = location.href;
        init.redirect || (init.redirect = "follow")


        return fetch(new Request(input, init))
            .then(r => {
                if (type === "text")
                    return r.text()
                else
                    return r.json()
            }) as Promise<T>
    }
    private static _xhr?: RequestHttp
    public static _getXmlBased() {
        return RequestHttp._xhr || (RequestHttp._xhr = new RequestHttp)
    }
}