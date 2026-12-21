import type { Context } from "hono"
import { getDatabase } from "../../database/context.sql"
import { Auth$getDataLoginData } from "../../main/authentication/api"
import I18N_DATA from "../../main/internationalization/language"

type FollowAction = "follow" | "unfollow"

export async function handleProfileAction(c: Context) {
    const hl = c.req.query("hl") || "en"
    const I18N = I18N_DATA[hl as keyof typeof I18N_DATA]
    const userIndex = Number(c.req.query("authuser") || c.req.query("au") || "0")

    let form: FormData
    try {
        form = await c.req.formData()
    } catch (error) {
        console.error("Invalid profile action request", error)
        return c.json({ ok: false, error: I18N["profile.follow.invalid_request"] }, 400)
    }

    const action = form.get("action")
    const profileId = form.get("profileId")
    if (
        (action !== "follow" && action !== "unfollow") ||
        typeof profileId !== "string" ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(profileId) ||
        !Number.isSafeInteger(userIndex) ||
        userIndex < 0
    ) {
        return c.json({ ok: false, error: I18N["profile.follow.invalid_request"] }, 400)
    }

    let user
    try {
        user = await Auth$getDataLoginData(c, userIndex)
    } catch (error) {
        console.error("Profile action authentication failed", error)
        return c.json({ ok: false, error: I18N["profile.follow.unavailable"] }, 503)
    }
    if (!user) {
        return c.json({ ok: false, error: I18N["profile.follow.signin_required"] }, 401)
    }

    try {
        const result = await getDatabase().begin(async (transaction) => {
            const [target] = await transaction`
                SELECT id, owner_id
                FROM photography.profile
                WHERE id::text = ${profileId}
                FOR UPDATE
            `
            if (!target) return { error: "not_found" as const }
            if (String(target.owner_id) === String(user.user_id)) {
                return { error: "self" as const }
            }

            const [subscriber] = await transaction`
                SELECT id
                FROM photography.profile
                WHERE owner_id = ${user.user_id}
                LIMIT 1
            `
            if (!subscriber) return { error: "profile_required" as const }

            const [existing] = await transaction`
                SELECT 1
                FROM photography.profile_subscription
                WHERE profile_id = ${target.id}
                    AND subscriber_id = ${subscriber.id}
                LIMIT 1
            `
            if (action === "follow" && !existing) {
                await transaction`
                    INSERT INTO photography.profile_subscription (profile_id, subscriber_id)
                    VALUES (${target.id}, ${subscriber.id})
                `
            } else if (action === "unfollow" && existing) {
                await transaction`
                    DELETE FROM photography.profile_subscription
                    WHERE profile_id = ${target.id}
                        AND subscriber_id = ${subscriber.id}
                `
            }

            const [counts] = await transaction`
                UPDATE photography.profile target
                SET cache_subscription = (
                    SELECT count(*)::integer
                    FROM photography.profile_subscription subscription
                    WHERE subscription.profile_id = target.id
                )
                WHERE target.id = ${target.id}
                RETURNING cache_subscription
            `

            return {
                error: null,
                followed: action === "follow",
                subscriptions: Number(counts.cache_subscription),
            }
        })

        if (result.error === "not_found") {
            return c.json({ ok: false, error: I18N["profile.follow.not_found"] }, 404)
        }
        if (result.error === "self") {
            return c.json({ ok: false, error: I18N["profile.follow.self"] }, 400)
        }
        if (result.error === "profile_required") {
            return c.json({ ok: false, error: I18N["profile.follow.profile_required"] }, 409)
        }
        return c.json({ ok: true, followed: result.followed, subscriptions: result.subscriptions })
    } catch (error) {
        console.error("Profile action failed", error)
        return c.json({ ok: false, error: I18N["profile.follow.unavailable"] }, 503)
    }
}
