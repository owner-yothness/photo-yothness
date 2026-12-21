import type { Context } from "hono"
import { getDatabase } from "../../database/context.sql"
import { Auth$getDataLoginData } from "../../main/authentication/api"

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/

function isText(value: FormDataEntryValue | null): value is string {
    return typeof value === "string"
}

export async function handleStudioAction(c: Context) {
    const userIndex = Number(c.req.query("authuser") || "0")
    if (!Number.isSafeInteger(userIndex) || userIndex < 0) {
        return c.json({ ok: false, error: "Invalid account" }, 400)
    }

    let form: FormData
    try {
        form = await c.req.formData()
    } catch (error) {
        console.error("Invalid Studio action request", error)
        return c.json({ ok: false, error: "Invalid request" }, 400)
    }

    let user
    try {
        user = await Auth$getDataLoginData(c, userIndex)
    } catch (error) {
        console.error("Studio authentication failed", error)
        return c.json({ ok: false, error: "Could not verify your account" }, 503)
    }
    if (!user) return c.json({ ok: false, error: "Sign in to use Studio" }, 401)

    const action = form.get("action")
    const database = getDatabase()

    try {
        if (action === "visibility") {
            const hidden = form.get("hidden")
            if (hidden !== "true" && hidden !== "false") {
                return c.json({ ok: false, error: "Invalid visibility setting" }, 400)
            }
            const [profile] = await database`
                UPDATE photography.profile
                SET hidden = ${hidden === "true"}
                WHERE owner_id = ${user.user_id}
                RETURNING id
            `
            if (!profile) return c.json({ ok: false, error: "Create a profile before using Studio" }, 409)
            return c.json({ ok: true })
        }

        if (action === "update_post") {
            const postId = form.get("postId")
            const description = form.get("description")
            const alt = form.get("alt")
            if (
                !isText(postId) || !ID_PATTERN.test(postId) ||
                !isText(description) || description.length > 500 ||
                !isText(alt) || alt.length > 150
            ) {
                return c.json({ ok: false, error: "Check the post details and try again" }, 400)
            }
            const [updated] = await database`
                UPDATE photography.photo post
                SET description = ${description.trim()}, alt = ${alt.trim()}
                FROM photography.profile profile
                WHERE post.profile_id = profile.id
                    AND profile.owner_id = ${user.user_id}
                    AND post.id::text = ${postId}
                RETURNING post.id::text AS id
            `
            if (!updated) return c.json({ ok: false, error: "Post not found" }, 404)
            return c.json({ ok: true })
        }

        if (action === "album_create") {
            const name = form.get("name")
            if (!isText(name) || !name.trim() || name.trim().length > 80) {
                return c.json({ ok: false, error: "Album name must be between 1 and 80 characters" }, 400)
            }
            const [album] = await database`
                INSERT INTO photography.profile_album (profile_id, name, content_count)
                SELECT id, ${name.trim()}, 0
                FROM photography.profile
                WHERE owner_id = ${user.user_id}
                RETURNING id::text AS id
            `
            if (!album) return c.json({ ok: false, error: "Create a profile before using Studio" }, 409)
            return c.json({ ok: true, albumId: String(album.id) }, 201)
        }

        if (action === "album_rename") {
            const albumId = form.get("albumId")
            const name = form.get("name")
            if (!isText(albumId) || !ID_PATTERN.test(albumId) ||
                !isText(name) || !name.trim() || name.trim().length > 80) {
                return c.json({ ok: false, error: "Check the album details and try again" }, 400)
            }
            const [album] = await database`
                UPDATE photography.profile_album album
                SET name = ${name.trim()}
                FROM photography.profile profile
                WHERE album.profile_id = profile.id
                    AND profile.owner_id = ${user.user_id}
                    AND album.id::text = ${albumId}
                RETURNING album.id
            `
            if (!album) return c.json({ ok: false, error: "Album not found" }, 404)
            return c.json({ ok: true })
        }

        if (action === "album_delete") {
            const albumId = form.get("albumId")
            if (!isText(albumId) || !ID_PATTERN.test(albumId)) {
                return c.json({ ok: false, error: "Invalid album" }, 400)
            }
            const removed = await database.begin(async (transaction) => {
                const [album] = await transaction`
                    SELECT album.id
                    FROM photography.profile_album album
                    JOIN photography.profile profile ON profile.id = album.profile_id
                    WHERE album.id::text = ${albumId} AND profile.owner_id = ${user.user_id}
                    FOR UPDATE OF album
                `
                if (!album) return false
                await transaction`
                    DELETE FROM photography.profile_album_contents
                    WHERE album_id = ${album.id}
                `
                await transaction`
                    DELETE FROM photography.profile_album
                    WHERE id = ${album.id}
                `
                return true
            })
            if (!removed) return c.json({ ok: false, error: "Album not found" }, 404)
            return c.json({ ok: true })
        }

        if (action === "album_add_photo" || action === "album_remove_photo") {
            const albumId = form.get("albumId")
            const postId = form.get("postId")
            if (!isText(albumId) || !ID_PATTERN.test(albumId) ||
                !isText(postId) || !ID_PATTERN.test(postId)) {
                return c.json({ ok: false, error: "Invalid album or post" }, 400)
            }
            const result = await database.begin(async (transaction) => {
                const [album] = await transaction`
                    SELECT album.id, album.profile_id
                    FROM photography.profile_album album
                    JOIN photography.profile profile ON profile.id = album.profile_id
                    WHERE album.id::text = ${albumId} AND profile.owner_id = ${user.user_id}
                    FOR UPDATE OF album
                `
                if (!album) return "album_not_found" as const
                const [post] = await transaction`
                    SELECT id
                    FROM photography.photo
                    WHERE id::text = ${postId} AND profile_id = ${album.profile_id}
                `
                if (!post) return "post_not_found" as const

                if (action === "album_add_photo") {
                    const [existing] = await transaction`
                        SELECT id
                        FROM photography.profile_album_contents
                        WHERE album_id = ${album.id} AND photo_id = ${post.id}
                        LIMIT 1
                    `
                    if (!existing) {
                        await transaction`
                            INSERT INTO photography.profile_album_contents (album_id, photo_id)
                            VALUES (${album.id}, ${post.id})
                        `
                    }
                } else {
                    await transaction`
                        DELETE FROM photography.profile_album_contents
                        WHERE album_id = ${album.id} AND photo_id = ${post.id}
                    `
                }
                await transaction`
                    UPDATE photography.profile_album
                    SET content_count = (
                        SELECT count(*)::int
                        FROM photography.profile_album_contents
                        WHERE album_id = ${album.id}
                    )
                    WHERE id = ${album.id}
                `
                return "ok" as const
            })
            if (result === "album_not_found") return c.json({ ok: false, error: "Album not found" }, 404)
            if (result === "post_not_found") return c.json({ ok: false, error: "Post not found" }, 404)
            return c.json({ ok: true })
        }

        return c.json({ ok: false, error: "Unknown Studio action" }, 400)
    } catch (error) {
        console.error("Studio action failed", { action, error })
        return c.json({ ok: false, error: "Studio could not complete that action" }, 503)
    }
}
