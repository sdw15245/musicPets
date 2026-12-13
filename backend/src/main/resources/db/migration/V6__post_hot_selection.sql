ALTER TABLE posts
    ADD COLUMN hot_at DATETIME(6) NULL,
    ADD INDEX idx_posts_hot (hot_at, id),
    DROP INDEX idx_posts_popular;

-- 기존 공감에는 시각이 없다. 오래된 글을 일괄 재노출하지 않도록 작성 시각으로 대체한다.
UPDATE posts SET hot_at = created_at WHERE like_count >= 10 AND hot_at IS NULL;
