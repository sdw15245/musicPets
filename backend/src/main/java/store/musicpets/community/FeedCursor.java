package store.musicpets.community;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import store.musicpets.error.ApiException;
import store.musicpets.error.ErrorCode;
import java.time.Instant;
import java.time.format.DateTimeParseException;

/** 마지막으로 표시한 글의 정렬값. 공감 수가 바뀌거나 그 글이 삭제돼도 다시 조회하지 않는다. */
record FeedCursor(long id, long likes, Instant createdAt) {
    static String encode(FeedQuery.Order order, Post last) {
        if (order == FeedQuery.Order.LATEST) return last.getId().toString();
        return last.getLikes() + "," + last.getCreatedAt() + "," + last.getId();
    }

    static FeedCursor parse(FeedQuery.Order order, String value) {
        if (value == null) return null;
        if (value.length() > 80) throw invalid();
        String[] parts = value.split(",", -1);
        try {
            if (order == FeedQuery.Order.LATEST && parts.length == 1) {
                return new FeedCursor(positive(parts[0]), 0, null);
            }
            if (order == FeedQuery.Order.POPULAR && parts.length == 3) {
                Instant createdAt = Instant.parse(parts[1]);
                if (!createdAt.toString().matches("[1-9][0-9]{3}-.*")) throw invalid();
                return new FeedCursor(positive(parts[2]), positive(parts[0]), createdAt);
            }
        } catch (NumberFormatException | DateTimeParseException e) {
            throw invalid();
        }
        throw invalid();
    }

    private static long positive(String value) {
        if (!value.matches("[1-9][0-9]*")) throw invalid();
        return Long.parseLong(value);
    }

    private static ApiException invalid() {
        return new ApiException(ErrorCode.INVALID_REQUEST, "글 목록의 커서를 확인해주세요.");
    }

    Predicate after(Root<Post> post, CriteriaBuilder cb) {
        Predicate lowerId = cb.lessThan(post.get("id"), id);
        if (createdAt == null) return lowerId;
        return cb.or(
                cb.lessThan(post.get("likes"), likes),
                cb.and(cb.equal(post.get("likes"), likes), cb.lessThan(post.get("createdAt"), createdAt)),
                cb.and(cb.equal(post.get("likes"), likes), cb.equal(post.get("createdAt"), createdAt), lowerId));
    }
}
