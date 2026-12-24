import { Context } from "hono";
import { UserDataLogin } from "../../proto/proto.config";
import { createHash, timingSafeEqual } from "crypto";
import { getDatabase } from "../../database/context.sql";
import { CookieOptions } from "hono/utils/cookie";
import { isDev } from "../../constants";
import { getCookie, getSignedCookie, setCookie, setSignedCookie } from "hono/cookie";
import { UsersLoggedData } from "../../proto/proto.lockups";

type LoginUser = UserDataLogin["users"][0];

const COOKIE_PREFIX = "secure";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function hashLSID(lsid: string, id = "sha256"): string {
    return createHash(id).update(lsid).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
    const A = Buffer.from(a);
    const B = Buffer.from(b);
    return A.length === B.length && timingSafeEqual(A, B);
}

function encodeLoginData(data: UserDataLogin): string {
    const slim = { sessionData: data.sessionData, users: data.users };
    const err = UsersLoggedData.verify(slim);
    if (err) throw new Error(`UsersLoggedData 1: ${err}`);

    const buffer = UsersLoggedData.encode(UsersLoggedData.create(slim)).finish();
    return Buffer.from(buffer).toString("base64url");
}

export function decodeLoginData(lsid: string): UserDataLogin | null {
    try {
        const message = UsersLoggedData.decode(Buffer.from(lsid, "base64url"));
        const obj = UsersLoggedData.toObject(message, {
            defaults: true,
            arrays: true,
        }) as UserDataLogin;

        const users: LoginUser[] = [];
        for (const u of obj.users ?? []) {
            users.push({
                user_id: u.user_id,
                cookie: u.cookie,
                data: u.data ?? undefined,
            });
        }

        return { sessionData: obj.sessionData ?? "", users };
    } catch {
        return null;
    }
}

async function loadUserData(user_id: number): Promise<LoginUser["data"] | undefined> {
    return (await getDatabase<{ email: string; name: string }>()`select email, profile, name from acc.users where id = ${user_id}`)[0] as { email: string; name: string }
}

async function fillUserData(user: LoginUser): Promise<[LoginUser, boolean]>
async function fillUserData(user: LoginUser, is: true): Promise<LoginUser>
async function fillUserData(user: LoginUser, is?: boolean): Promise<[LoginUser, boolean] | LoginUser> {
    let isUp = false
    user.data = user.data || ((isUp = true), await loadUserData(user.user_id))
    return !is ? [user, isUp] : user;
}

export async function Auth$getDataLoginData(c: Context, index?: undefined, isRotateMode?: boolean): Promise<null | UserDataLogin>
export async function Auth$getDataLoginData(c: Context, index: number): Promise<null | UserDataLogin["users"][0]>
export async function Auth$getDataLoginData(c: Context, index?: number): Promise<null | UserDataLogin | UserDataLogin["users"][0]> {

    const LSID = getCookie(c, "LSID");
    const SID = getCookie(c, "SID", COOKIE_PREFIX);
    if (!LSID || !SID) return null;

    const _SID = await getSignedCookie(c, process.env.PASS!, "SID", COOKIE_PREFIX);
    if (!_SID || !safeEqual(_SID, hashLSID(LSID))) return null;

    const data = decodeLoginData(LSID);
    if (!data) return null;

    if (index !== undefined) {
        const user = data.users[index];
        if (!user) return null;
        const a = await fillUserData(user);
        if (a[1]) {
            await Auth$setDataLoginData(c, data)
        }
        return a[0]
    }

    const filled: LoginUser[] = data.users;
    for (const user of data.users) {
        await fillUserData(user, true)
    }
    data.users = filled;
    await Auth$setDataLoginData(c, data)
    return data;
}

export async function Auth$setDataLoginData(c: Context, data?: UserDataLogin, isRotateMode?: boolean) {
    //   const APIs_ID = (getCookie(c, "APISID") || Date.now() + "\b\n\t") + "\n" + process.env.PASS!

    const options: CookieOptions = {
        domain: new URL(c.req.url).hostname,
        httpOnly: true,
        path: "/",
        maxAge: COOKIE_MAX_AGE,
        secure: !isDev,
        priority: "High"
    };

    const OTA: CookieOptions = {
        path: "/",
        secure: !isDev,
        maxAge: COOKIE_MAX_AGE,
        priority: "High",
        domain: options.domain,
        httpOnly: true,
        prefix: "secure",
    }
    if (!isDev) {
        OTA.sameSite = options.sameSite = "None"
    }

    if (isRotateMode || !data) {
        //     setCookie(c, "3PAPISID", hashLSID(APIs_ID, "shake128"), OTA);

        //   return
    }

    // const userData: string[] = []



    // const SID = `${1}`

    //setCookie(c, "SID", SID, options)
    //setCookie(c, "SSID", createHash('shake256', { outputLength: 16 }).update(SID).digest("base64url"), options)



    const LSID =data&& encodeLoginData(data);

    if (data && (isRotateMode ? Math.random() < .1 : true)) {

    }

    let API_CLIENT_IDENT_SECURE = getCookie(c, "APISID")

    if (isRotateMode || !API_CLIENT_IDENT_SECURE) {

    }
}


export async function Auth$setDataLoginDataByCookie(c: Context, LSID: string) {
    const options: CookieOptions = {
        domain: new URL(c.req.url).hostname,
        httpOnly: true,
        path: "/",
        maxAge: COOKIE_MAX_AGE,
        secure: !isDev,
        priority: "High"
    };

    const OTA: CookieOptions = {
        path: "/",
        secure: !isDev,
        maxAge: COOKIE_MAX_AGE,
        priority: "High",
        domain: options.domain,
        httpOnly: true,
        prefix: "secure",
    }
    if (!isDev) {
        OTA.sameSite = options.sameSite = "None"
    }
    setCookie(c, "LSID", LSID, options);
    await setSignedCookie(c, "SID", hashLSID(LSID), process.env.PASS!, OTA);
    return 
}
