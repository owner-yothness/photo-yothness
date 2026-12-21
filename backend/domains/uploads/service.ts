import { randomBytes } from "node:crypto"
import { getDatabase } from "../../database/context.sql"
import { UploadError } from "./errors"
import { inspectImage } from "./image"
import { assertFamilySafe } from "./safety"
import { removeImage, storeImage } from "./storage"

export async function uploadPhoto(userId: number, buffer: Buffer) {
    const database = getDatabase()
    const [profile] = await database`
        SELECT id
        FROM photography.profile
        WHERE owner_id = ${userId}
        LIMIT 1
    `
    if (!profile) {
        throw new UploadError(409, "upload.profile_required")
    }

    const image = await inspectImage(buffer)
    await assertFamilySafe(buffer, image.contentType)

    const storageId = `i_${randomBytes(32).toString("base64url")}`
    const storageKey = storageId.slice(2)
    await storeImage(storageKey, buffer, image.contentType)

    try {
        const [post] = await database`
            INSERT INTO photography.photo
                (storage_id, description, profile_id, aspect, base_color, alt, content_id)
            VALUES
                (${storageId}, '', ${profile.id}, ${image.aspect}, ${image.baseColor}, 'Story image', ${image.contentId}::bit(64))
            RETURNING id::text AS id
        `
        if (!post) throw new Error("Photo record was not created")
        return { postId: String(post.id), href: `/post/${post.id}` }
    } catch (error) {
        try {
            await removeImage(storageKey)
        } catch (rollbackError) {
            console.error("Failed to remove an unreferenced uploaded image", {
                storageId,
                error: rollbackError,
            })
        }
        throw error
    }
}
