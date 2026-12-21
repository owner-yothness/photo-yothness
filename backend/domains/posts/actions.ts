import type { Context } from "hono";
import { getDatabase } from "../../database/context.sql";
import { Auth$getDataLoginData } from "../../main/authentication/api";
import I18N_DATA from "../../main/internationalization/language";

type PostAction = "status" | "like" | "dislike" | "repost" | "delete"

function isPostAction(value: FormDataEntryValue | null): value is PostAction {
    return value === "status" || value === "like" || value === "dislike" ||
        value === "repost" || value === "delete"
}

export async function handlePostAction(c: Context) {
    const hl = c.req.query("hl") || "en"
    const I18N = I18N_DATA[hl as keyof typeof I18N_DATA]
    let form: FormData
    try {
        form = await c.req.formData()
    } catch (error) {
        console.error("Invalid post action request", error)
        return c.json({ ok: false, error: I18N["post.invalid_body"] }, 400)
    }

    const action = form.get("action")
    const postId = form.get("postId")
    const userIndex = Number(c.req.query("authuser") || "0")
    if (
        !isPostAction(action) ||
        typeof postId !== "string" ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(postId) ||
        !Number.isSafeInteger(userIndex) ||
        userIndex < 0
    ) {
        return c.json({ ok: false, error: I18N["post.invalid_action"] }, 400)
    }

    const user = await Auth$getDataLoginData(c, userIndex)

    try {
        const database = getDatabase()
        if (action === "status") {
            if (!user) {
                const [post] = await database`
                    SELECT
                        COALESCE((to_jsonb(p)->>'cache_like')::bigint, 0) AS likes,
                        COALESCE((to_jsonb(p)->>'cache_dislike')::bigint, 0) AS dislikes
                    FROM photography.photo p
                    WHERE p.id::text = ${postId}
                `
                if (!post) return c.json({ ok: false, error: I18N["post.not_found"] }, 404)
                return c.json({
                    ok: true,
                    likes: Number(post.likes),
                    dislikes: Number(post.dislikes),
                    liked: false,
                    disliked: false,
                    reposted: false,
                })
            }

            const [post] = await database`
                SELECT
                    COALESCE((to_jsonb(p)->>'cache_like')::bigint, 0) AS likes,
                    COALESCE((to_jsonb(p)->>'cache_dislike')::bigint, 0) AS dislikes,
                    EXISTS (
                        SELECT 1 FROM photography.photo_like l
                        WHERE l.user_id = ${user.user_id} AND l.post_id = p.id::text
                    ) AS liked,
                    EXISTS (
                        SELECT 1 FROM photography.photo_dislike d
                        WHERE d.user_id = ${user.user_id} AND d.post_id = p.id::text
                    ) AS disliked,
                    EXISTS (
                        SELECT 1 FROM photography.photo_repost r
                        WHERE r.user_id = ${user.user_id} AND r.post_id = p.id::text
                    ) AS reposted
                FROM photography.photo p
                WHERE p.id::text = ${postId}
            `
            if (!post) return c.json({ ok: false, error: I18N["post.not_found"] }, 404)
            return c.json({
                ok: true,
                likes: Number(post.likes),
                dislikes: Number(post.dislikes),
                liked: post.liked === true,
                disliked: post.disliked === true,
                reposted: post.reposted === true,
            })
        }

        if (!user) return c.json({ ok: false, error: I18N["post.signin_required"] }, 401)
        const result = await database.begin(async (transaction) => {
            const [post] = await transaction`
                SELECT p.id::text AS id, p.storage_id, profile.owner_id::text AS owner_id
                FROM photography.photo p
                JOIN photography.profile profile ON profile.id = p.profile_id
                WHERE p.id::text = ${postId}
                FOR UPDATE OF p
            `
            if (!post) return { type: "not_found" as const }

            if (action === "delete") {
                if (String(post.owner_id) !== String(user.user_id)) {
                    return { type: "forbidden" as const }
                }

                const storageId = String(post.storage_id || "")
                if (!storageId) throw new Error("Post has no storage ID")
                const [otherReference] = await transaction`
                    SELECT id
                    FROM photography.photo
                    WHERE storage_id = ${storageId} AND id::text <> ${postId}
                    LIMIT 1
                `
                if (!otherReference) {
                    const storageKey = storageId.startsWith("i_")
                        ? storageId.slice(2)
                        : storageId
                    await transaction`
                        INSERT INTO photography.delete_pending (post_id, storage_key, expires_at)
                        VALUES (${postId}, ${storageKey}, now() + INTERVAL '2 months')
                        ON CONFLICT (post_id) DO NOTHING
                    `
                }

                const albumItems = await transaction`
                    DELETE FROM photography.profile_album_contents
                    WHERE photo_id::text = ${postId}
                    RETURNING album_id::text AS album_id
                `
                for (const albumId of new Set(albumItems.map((item) => String(item.album_id)))) {
                    await transaction`
                        UPDATE photography.profile_album
                        SET content_count = (
                            SELECT count(*)::int
                            FROM photography.profile_album_contents
                            WHERE album_id::text = ${albumId}
                        )
                        WHERE id::text = ${albumId}
                    `
                }

                await transaction`
                    DELETE FROM photography.photo_like WHERE post_id = ${postId}
                `
                await transaction`
                    DELETE FROM photography.photo_dislike WHERE post_id = ${postId}
                `
                await transaction`
                    DELETE FROM photography.photo_repost WHERE post_id = ${postId}
                `
                await transaction`
                    DELETE FROM photography.view_history_photo WHERE post_id::text = ${postId}
                `
                await transaction`
                    DELETE FROM photography.photo WHERE id::text = ${postId}
                `
                return { type: "deleted" as const }
            }

            if (action === "like") {
                const [removed] = await transaction`
                    DELETE FROM photography.photo_like
                    WHERE user_id = ${user.user_id} AND post_id = ${postId}
                    RETURNING post_id
                `
                if (!removed) {
                    await transaction`
                        DELETE FROM photography.photo_dislike
                        WHERE user_id = ${user.user_id} AND post_id = ${postId}
                    `
                    await transaction`
                        INSERT INTO photography.photo_like (user_id, post_id)
                        VALUES (${user.user_id}, ${postId})
                        ON CONFLICT (user_id, post_id) DO NOTHING
                    `
                }
            } else if (action === "dislike") {
                const [removed] = await transaction`
                    DELETE FROM photography.photo_dislike
                    WHERE user_id = ${user.user_id} AND post_id = ${postId}
                    RETURNING post_id
                `
                if (!removed) {
                    await transaction`
                        DELETE FROM photography.photo_like
                        WHERE user_id = ${user.user_id} AND post_id = ${postId}
                    `
                    await transaction`
                        INSERT INTO photography.photo_dislike (user_id, post_id)
                        VALUES (${user.user_id}, ${postId})
                        ON CONFLICT (user_id, post_id) DO NOTHING
                    `
                }
            } else {
                const [removed] = await transaction`
                    DELETE FROM photography.photo_repost
                    WHERE user_id = ${user.user_id} AND post_id = ${postId}
                    RETURNING post_id
                `
                if (!removed) {
                    await transaction`
                        INSERT INTO photography.photo_repost (user_id, post_id)
                        VALUES (${user.user_id}, ${postId})
                        ON CONFLICT (user_id, post_id) DO NOTHING
                    `
                }
            }

            const [counts] = await transaction`
                UPDATE photography.photo p
                SET cache_like = (
                        SELECT count(*) FROM photography.photo_like l WHERE l.post_id = p.id::text
                    ),
                    cache_dislike = (
                        SELECT count(*) FROM photography.photo_dislike d WHERE d.post_id = p.id::text
                    )
                WHERE p.id::text = ${postId}
                RETURNING cache_like AS likes, cache_dislike AS dislikes
            `
            const [state] = await transaction`
                SELECT
                    EXISTS (
                        SELECT 1 FROM photography.photo_like l
                        WHERE l.user_id = ${user.user_id} AND l.post_id = ${postId}
                    ) AS liked,
                    EXISTS (
                        SELECT 1 FROM photography.photo_dislike d
                        WHERE d.user_id = ${user.user_id} AND d.post_id = ${postId}
                    ) AS disliked,
                    EXISTS (
                        SELECT 1 FROM photography.photo_repost r
                        WHERE r.user_id = ${user.user_id} AND r.post_id = ${postId}
                    ) AS reposted
            `
            return {
                notFound: false as const,
                likes: Number(counts.likes),
                dislikes: Number(counts.dislikes),
                liked: state.liked === true,
                disliked: state.disliked === true,
                reposted: state.reposted === true,
                type: "updated" as const,
            }
        })

        if (result.type === "not_found" || result.type === "forbidden") {
            return c.json({ ok: false, error: I18N["post.not_found"] }, 404)
        }
        if (result.type === "deleted") return c.json({ ok: true, deleted: true })
        return c.json({ ok: true, ...result })
    } catch (error) {
        console.error("Post action failed", error)
        return c.json({ ok: false, error: I18N["post.action_unavailable"] }, 503)
    }
}
