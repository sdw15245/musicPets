package com.example.demo.notification;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.*;
import java.time.Instant;
import java.util.Optional;

public interface ActivityNotificationRepository extends JpaRepository<ActivityNotification, Long> {
    @EntityGraph(attributePaths = "actor")
    Slice<ActivityNotification> findByRecipientIdOrderByIdDesc(Long recipientId, Pageable pageable);
    Optional<ActivityNotification> findByIdAndRecipientId(Long id, Long recipientId);
    long countByRecipientIdAndReadAtIsNull(Long recipientId);
    // 이름 규칙 삭제(deleteBy…)는 행마다 읽고 지운다. 게시글 잠금 안에서 실행되므로 한 문장으로 지운다.
    @Modifying
    @Query("delete from ActivityNotification n where n.postId = :postId")
    void deleteByPostId(Long postId);
    @Modifying
    @Query("delete from ActivityNotification n where n.commentId = :commentId")
    void deleteByCommentId(Long commentId);
    @Modifying
    @Query("delete from ActivityNotification n where n.postId = :postId and n.actor.id = :actorId and n.kind = :kind")
    void deleteByPostIdAndActorIdAndKind(Long postId, Long actorId, ActivityNotification.Kind kind);
    @Modifying
    @Query("update ActivityNotification n set n.readAt = :now where n.recipient.id = :userId and n.readAt is null")
    void markAllRead(Long userId, Instant now);
}
