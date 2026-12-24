import { Context } from "hono";
import ResponseJsonCreateJson from "../modules/utils/response.json";
import { randomBytes } from "crypto";
import MakeAUploadOnStorageDataBase from "./main";
import { getDatabase } from "../database/context.sql";
import { Auth$$getProfileData } from "../main/authentication/auth";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

export default async function ServiceUploadProfile(c: Context) {
    try {

        const userData = Auth$$getProfileData(c)
        if (userData === 0) return c.body(ResponseJsonCreateJson([-0x0a, "Your session is expire, do reload page for re-loged"]))
        if (!userData) return c.body(ResponseJsonCreateJson([-0x0a, "requirelogin"]))

        const [image, d] = await Promise.all([c.req.blob(), getDatabase()`select 1 from photography.profile where id = ${userData[2]} and not hidden`])

        if (!d[0]) {
            return c.body(ResponseJsonCreateJson([-0x0a, "Create Profile"]), 413)
        }
        if (image.size > MAX_UPLOAD_BYTES) {
            return c.body(ResponseJsonCreateJson([-0x0a, "So long file"]), 413)
        }
        const STORE_ID = "Astro_" + randomBytes(16).toString("base64url");


        const { error } = await MakeAUploadOnStorageDataBase(STORE_ID, new File([image], STORE_ID, { type: image.type }), "SM")

        if (error) {
            return c.body(ResponseJsonCreateJson([-0x0a, error]))
        }
        console.log(userData)
        await getDatabase()`
WITH old_storage AS (
    SELECT id, storage_id
    FROM photography.profile
    WHERE id = ${userData[2]}
      AND hidden = false
),
pending AS (
    INSERT INTO photography.storage_pedding (storage_id, expire_at)
    SELECT storage_id, NOW() + INTERVAL '30 days'
    FROM old_storage
    WHERE storage_id LIKE 'i\_%' ESCAPE '\'
    RETURNING storage_id
)
UPDATE photography.profile
SET storage_id = ${"i_" + STORE_ID}
WHERE id = ${userData[2]}
  AND hidden = false`

        return c.body(ResponseJsonCreateJson([0]), 200)
    } catch (e) {
        console.log(e)
        return c.newResponse(null, 400)
    }
}