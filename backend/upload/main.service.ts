import { randomBytes } from "crypto"
import { getDatabase } from "../database/context.sql"
import MakeAUploadOnStorageDataBase from "./main"
import { MakeAUploadOnStorageDataBase_RemoveImage } from "./main.storage"


export async function uploadPhoto(userId: number, file: File) {
    const database = getDatabase()
    const [profile] = await database`
        SELECT id
        FROM photography.profile
        WHERE owner_id = ${userId}
        LIMIT 1
    `
    if (!profile) {
        throw new Error("upload.profile_required")
    }


    const STORE_ID = randomBytes(32).toString("base64url")

    const data = await MakeAUploadOnStorageDataBase(STORE_ID, file, "SM")

    if (data.error) {
        return { alert: data.error }
    }
    const storageId = `i_${STORE_ID}`

    try {
        const [post] = await database`
            INSERT INTO photography.photo
                (storage_id, description, profile_id, aspect, base_color, alt, content_id)
            VALUES
                (${storageId}, '', ${profile.id}, ${data.INFO!.aspect!}, ${data.INFO!.dominant!}, 'Story image', ${data.INFO!.contentId!}::bit(64))
            RETURNING id::text AS id
        `
        if (!post) throw new Error("Photo record was not created")
        return { postId: String(post.id), href: `/post/${post.id}`, alert: "Post Created" }
    } catch (error) {
        try {
            await MakeAUploadOnStorageDataBase_RemoveImage(STORE_ID)
        } catch (rollbackError) {
            console.error("Failed to remove an unreferenced uploaded image", {
                storageId,
                error: rollbackError,
            })
        }
        throw error
    }
}
