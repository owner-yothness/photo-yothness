import type { Context } from "hono"
import { Auth$getDataLoginData } from "../auth/api"
import { UploadError } from "./errors"
import { uploadPhoto } from "./service"

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024

export async function handleImageUpload(c: Context) {
    const userIndex = Number(c.req.query("authuser") || c.req.query("au") || "0")
    if (!Number.isSafeInteger(userIndex) || userIndex < 0) {
        return c.json({ ok: false, error: "Invalid user index." }, 400)
    }

    let user
    try {
        user = await Auth$getDataLoginData(c, userIndex)
    } catch (error) {
        console.error("Image upload authentication failed", error)
        return c.json({ ok: false, error: "Authentication is unavailable." }, 500)
    }
    if (!user) return c.json({ ok: false, error: "Unauthorized" }, 401)

    const contentLengthHeader = c.req.header("content-length")
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0
    if (!Number.isFinite(contentLength)) {
        return c.json({ ok: false, error: "Invalid content length." }, 400)
    }
    if (contentLength > MAX_UPLOAD_BYTES) {
        return c.json({ ok: false, error: "Image is too large." }, 413)
    }

    let form: FormData
    try {
        form = await c.req.formData()
    } catch (error) {
        console.error("Invalid image upload request", error)
        return c.json({ ok: false, error: "Invalid multipart upload." }, 400)
    }

    const image = form.get("image")
    if (!image || typeof image === "string") {
        return c.json({ ok: false, error: "An image file is required." }, 400)
    }
    if (image.size > MAX_UPLOAD_BYTES) {
        return c.json({ ok: false, error: "Image is too large." }, 413)
    }

    try {
        const result = await uploadPhoto(user.user_id, Buffer.from(await image.arrayBuffer()))
        return c.json({ ok: true, ...result }, 201)
    } catch (error) {
        if (error instanceof UploadError) {
            return c.json({ ok: false, error: error.message }, error.status)
        }
        console.error("Image upload failed", error)
        return c.json({ ok: false, error: "Image upload failed." }, 500)
    }
}
