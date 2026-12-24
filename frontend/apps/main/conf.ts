import { RequestXmlSecure } from "../shared/services/https/secure.fetch";
import { RequestInitXml } from "../shared/services/https/secure.fetch.type";

export const app = window.yva;
export const URL_MAST = new URL(location.href);

export function CreateRequest(_url: string, _requestInit: RequestInitXml = {}, responseType: XMLHttpRequestResponseType = "text") {
    const requestXmlSecure = new RequestXmlSecure(_url, {
        ..._requestInit,
        _credentials: "include",
        _headers: [
            ["X-Origin", location.origin],
            ["X-Yoth-Authuser", String(app[2])]
        ],
        _method: "POST",
        _cache: "no-store",
    })
    requestXmlSecure._xml.responseType = responseType
    return requestXmlSecure
}