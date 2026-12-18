import type { Context } from "hono";
import { getDatabase } from "../../databases/sql";
import Lang from "../../internationalization/language.json";
import { Auth$getDataLoginData } from "../auth/api";

type PostAction = "status" | "like" | "dislike" | "repost"

function isPostAction(value: FormDataEntryValue | null): value is PostAction {
    return value === "status" || value === "like" || value === "dislike" || value === "repost"
}

export async function handlePostAction(c: Context) {
    const hl = c.req.query("hl") || "en"
    const I18N = { ...Lang.en, ...Lang[hl as keyof typeof Lang] }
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
                SELECT id::text AS id
                FROM photography.photo
                WHERE id::text = ${postId}
                FOR UPDATE
            `
            if (!post) return { notFound: true as const }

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
            }
        })

        if (result.notFound) return c.json({ ok: false, error: I18N["post.not_found"] }, 404)
        return c.json({ ok: true, ...result })
    } catch (error) {
        console.error("Post action failed", error)
        return c.json({ ok: false, error: I18N["post.action_unavailable"] }, 503)
    }
}
