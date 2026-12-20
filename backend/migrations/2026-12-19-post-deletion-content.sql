ALTER TABLE photography.photo
    ADD COLUMN IF NOT EXISTS content_id BIT(64);

CREATE INDEX IF NOT EXISTS photo_content_id_idx
    ON photography.photo (content_id)
    WHERE content_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS photography.delete_pending (
    post_id TEXT PRIMARY KEY,
    storage_key TEXT NOT NULL,
    deleted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '2 months'),
    processing_until TIMESTAMPTZ,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
);

CREATE INDEX IF NOT EXISTS delete_pending_expiration_idx
    ON photography.delete_pending (expires_at, processing_until);
