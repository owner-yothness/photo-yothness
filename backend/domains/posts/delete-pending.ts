import type { Context } from "hono"
import { getDatabase } from "../../database/context.sql"
import { MakeAUploadOnStorageDataBase_RemoveImage } from "../../upload/main.storage"

const BATCH_SIZE = 100

export async function handleDeletePending(c: Context) {
    const secret = process.env.CRON_SECRET
    if (!secret || c.req.header("authorization") !== `Bearer ${secret}`) {
        return c.json({ ok: false }, 401)
    }

    const database = getDatabase()
    const pending = await database`
        WITH batch AS (
            SELECT post_id
            FROM photography.delete_pending
            WHERE expires_at <= now()
                AND (processing_until IS NULL OR processing_until <= now())
            ORDER BY expires_at
            LIMIT ${BATCH_SIZE}
            FOR UPDATE SKIP LOCKED
        )
        UPDATE photography.delete_pending AS item
        SET processing_until = now() + INTERVAL '10 minutes',
            attempts = item.attempts + 1
        FROM batch
        WHERE item.post_id = batch.post_id
        RETURNING item.post_id, item.storage_key
    `

    let removed = 0
    let failed = 0
    for (const item of pending) {
        try {
            await MakeAUploadOnStorageDataBase_RemoveImage(String(item.storage_key))
            await database`
                DELETE FROM photography.delete_pending
                WHERE post_id = ${String(item.post_id)}
            `
            removed += 1
        } catch (error) {
            failed += 1
            const message = error instanceof Error ? error.message.slice(0, 500) : "Unknown storage cleanup error"
            console.error("Failed to expire a deleted post image", {
                postId: item.post_id,
                error,
            })
            await database`
                UPDATE photography.delete_pending
                SET processing_until = NULL, last_error = ${message}
                WHERE post_id = ${String(item.post_id)}
            `
        }
    }

    return c.json({ ok: failed === 0, processed: pending.length, removed, failed }, failed ? 503 : 200)
}
