import { RequestXmlSecure } from "../shared/services/https/secure.fetch";
import { RequestInitXml } from "../shared/services/https/secure.fetch.type";

export const app = window.yva;
export const i18n = (key: string) => app[2][key] || key
export const URL_MAST = new URL(location.href);

export function CreateRequest(_url: string, _requestInit: RequestInitXml = {}, responseType: XMLHttpRequestResponseType = "text") {
    const requestXmlSecure = new RequestXmlSecure(_url, {
        _credentials: "include",
        _headers: [],
        _method: "POST",
        _cache: "no-store",
        ..._requestInit
    })
    requestXmlSecure._xml.responseType = responseType
    return requestXmlSecure
}