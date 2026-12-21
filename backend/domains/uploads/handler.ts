import type { Context } from "hono"
import { Auth$getDataLoginData } from "../../main/authentication/api"
import { UploadError } from "./errors"
import { uploadPhoto } from "./service"
import I18N_DATA from "../../main/internationalization/language"

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024

export async function handleImageUpload(c: Context) {
    const hl = c.req.query("hl") || "en"
    const I18N = I18N_DATA[hl as keyof typeof I18N_DATA]
    const userIndex = Number(c.req.query("authuser") || c.req.query("au") || "0")
    if (!Number.isSafeInteger(userIndex) || userIndex < 0) {
        return c.json({ ok: false, error: I18N["upload.invalid_user"] }, 400)
    }

    let user
    try {
        user = await Auth$getDataLoginData(c, userIndex)
    } catch (error) {
        console.error("Image upload authentication failed", error)
        return c.json({ ok: false, error: I18N["upload.auth_unavailable"] }, 500)
    }
    if (!user) return c.json({ ok: false, error: I18N["upload.unauthorized"] }, 401)

    const contentLengthHeader = c.req.header("content-length")
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0
    if (!Number.isFinite(contentLength)) {
        return c.json({ ok: false, error: I18N["upload.invalid_content_length"] }, 400)
    }
    if (contentLength > MAX_UPLOAD_BYTES) {
        return c.json({ ok: false, error: I18N["upload.too_large"] }, 413)
    }

    let form: FormData
    try {
        form = await c.req.formData()
    } catch (error) {
        console.error("Invalid image upload request", error)
        return c.json({ ok: false, error: I18N["upload.invalid_request"] }, 400)
    }

    const image = form.get("image")
    if (!image || typeof image === "string") {
        return c.json({ ok: false, error: I18N["upload.image_required"] }, 400)
    }
    if (image.size > MAX_UPLOAD_BYTES) {
        return c.json({ ok: false, error: I18N["upload.too_large"] }, 413)
    }

    try {
        const result = await uploadPhoto(user.user_id, Buffer.from(await image.arrayBuffer()))
        return c.json({ ok: true, ...result }, 201)
    } catch (error) {
        if (error instanceof UploadError) {
            console.error("Image upload failed", error)
            const key = error.message as keyof typeof I18N_DATA.en
            return c.json({ ok: false, error: I18N[key] || I18N_DATA.en[key] }, error.status)
        }
        console.error("Image upload failed", error)
        return c.json({ ok: false, error: I18N["upload.failed"] }, 500)
    }
}
