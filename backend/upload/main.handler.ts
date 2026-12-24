import type { Context } from "hono"
import { Auth$getDataLoginData } from "../main/authentication/api"
import { uploadPhoto } from "./main.service"
import I18N_DATA from "../main/internationalization/main"
import ResponseJsonCreateJson from "../modules/utils/response.json"
import { Auth$$getProfileData } from "../main/authentication/auth"

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024

export async function handleImageUpload(c: Context) {
    const getUserData = Auth$$getProfileData(c);
    if (!getUserData) return c.notFound();
    const user = await Auth$getDataLoginData(c)
    if (!user) return c.notFound();

    let allow = false, uId = parseInt(getUserData[1], 32)
    for (const element of user.users) {
        if (element.user_id == uId) {
            allow = true
            break
        }
    }
    if (!allow) return c.newResponse(null, 403)

    const contentLengthHeader = c.req.header("content-length")
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0


    if (!Number.isFinite(contentLength) || contentLength > MAX_UPLOAD_BYTES) {
        return c.body(ResponseJsonCreateJson([-0x0a, "So long file"]), 413)
    }

    let blobFile: File
    try {
        blobFile = new File([await c.req.blob()], "", { type: c.req.header("Content-Type") })
    } catch (error) {
        console.error("Invalid image upload request", error)
        return c.body("\b", 400)
    }

    if (blobFile.size > MAX_UPLOAD_BYTES) {
        return c.body(ResponseJsonCreateJson([-0x0a, "So long file"]), 413)
    }

    try {
        const result = await uploadPhoto(getUserData[2], blobFile, I18N_DATA[c.req.query("hl") as "en" || "en"] || I18N_DATA.en)
        return result.postId ? c.body(ResponseJsonCreateJson([-11, result.href]), 200) : c.body(ResponseJsonCreateJson([-0x0a, "Same error doding"]))
    } catch (error) {
        console.error("[DEBUG:ERROR]", error)
        return c.body(ResponseJsonCreateJson([-0x0a, "Erro on the server"]), 500)
    }
}
