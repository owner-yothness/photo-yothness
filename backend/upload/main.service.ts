import { randomBytes } from "crypto"
import { getDatabase } from "../database/context.sql"
import MakeAUploadOnStorageDataBase from "./main"
import { MakeAUploadOnStorageDataBase_RemoveImage } from "./main.storage"
import I18N_DATA from "../main/internationalization/main"


export async function uploadPhoto(profile_id: string, file: File, I18N: typeof I18N_DATA.en) {

    const database = getDatabase()
    const STORE_ID = randomBytes(32).toString("base64url")


    const data = await MakeAUploadOnStorageDataBase(STORE_ID, file, "SM")

    if (data.error) {
        return { alert: data.error }
    }
    const storageId = `i_${STORE_ID}`

    try {
        const title = ""
        const [post] = await database`
            INSERT INTO photography.photo
                (storage_id, description, profile_id, aspect, base_color, alt, content_id)
            VALUES
                (${storageId}, ${title}, ${profile_id}, ${data.INFO!.aspect!}, ${data.INFO!.dominant!}, 'Story image', ${hashToBuffer(data.INFO!.contentId!)})
            RETURNING id, (SELECT name FROM photography.profile WHERE id = ${profile_id}) AS name;
        `
        if (!post) throw new Error("Photo record was not created")
        return { postId: String(post.id), href: `/post/${post.id}`, alert: I18N["album.create.alert"].replace("$name", post.name).replace("$title", title || I18N["no.title"]) }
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
function hashToBuffer(hash: bigint): Buffer {
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(hash);
    return buffer;
}