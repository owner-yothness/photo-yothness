import type { Context } from "hono"
import { Auth$getDataLoginData } from "../main/authentication/api"
import { uploadPhoto } from "./main.service"
import I18N_DATA from "../main/internationalization/main"
import ResponseJsonCreateJson from "../modules/utils/response.json"

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024

export async function handleImageUpload(c: Context) {
    const hl = c.req.query("hl") || "en"
    const I18N = I18N_DATA[hl as keyof typeof I18N_DATA]
    const userIndex = Number(c.req.query("authuser") || c.req.query("au") || "0")
    if (!Number.isSafeInteger(userIndex) || userIndex < 0) {
        return c.body("\b", 400)
    }

    let user
    try {
        user = await Auth$getDataLoginData(c, userIndex)
    } catch (error) {
        console.error("Image upload authentication failed", error)
        return c.body("\b", 400)
    }
    if (!user) return c.body("\b", 400)

    const contentLengthHeader = c.req.header("content-length")
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0
    if (!Number.isFinite(contentLength)) {
        return c.body("\b", 400)
    }
    if (contentLength > MAX_UPLOAD_BYTES) {
        return c.body("\b", 400)
    }

    let form: FormData
    try {
        form = await c.req.formData()
    } catch (error) {
        console.error("Invalid image upload request", error)
        return c.body("\b", 400)
    }

    const image = form.get("image")
    if (!image || typeof image === "string") {
        return c.body("\b", 400)
    }
    if (image.size > MAX_UPLOAD_BYTES) {
        return c.body(ResponseJsonCreateJson([-0x0a, "So long file"]), 413)
    }

    try {
        const result = await uploadPhoto(user.user_id, image)
        return result.postId ? c.body(ResponseJsonCreateJson([-0x12, result.href]), 201) : c.body(ResponseJsonCreateJson([-0x0a, "Same error doding"]))
    } catch (error) {
        return c.body(ResponseJsonCreateJson([-0x0a, "Erro on the server"]), 500)
    }
}
