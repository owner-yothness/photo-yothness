ALTER TABLE photography.photo
    ADD COLUMN IF NOT EXISTS cache_like BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS cache_dislike BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS photography.photo_like (
    user_id BIGINT NOT NULL,
    post_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS photo_like_post_id_idx
    ON photography.photo_like (post_id);

CREATE TABLE IF NOT EXISTS photography.photo_dislike (
    user_id BIGINT NOT NULL,
    post_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS photo_dislike_post_id_idx
    ON photography.photo_dislike (post_id);

CREATE TABLE IF NOT EXISTS photography.photo_repost (
    user_id BIGINT NOT NULL,
    post_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS photo_repost_post_id_idx
    ON photography.photo_repost (post_id);
