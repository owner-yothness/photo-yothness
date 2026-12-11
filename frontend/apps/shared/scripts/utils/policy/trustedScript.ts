const trustedTypes = (window as any).trustedTypes;

const conf = {
    createScriptURL(input: string) {
        const urlStr = String(input).trim();

        if (urlStr.startsWith("http://") && location.protocol === "https") {
            throw new Error(`Url don\'t allowed: ${urlStr}`);
        }

        return urlStr;
    }

}


export const seviceTrustedTypes: typeof conf = trustedTypes ? trustedTypes.createPolicy("MainPolicy", conf) : conf;