package store.musicpets.community;

import store.musicpets.spotify.SpotifyService.TrackHit;
import store.musicpets.user.User;
import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.DynamicUpdate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@DynamicUpdate
@Table(name = "posts", indexes = {
        @Index(name = "idx_posts_author_id", columnList = "author_id,id"),
        @Index(name = "idx_posts_hot", columnList = "hot_at,id")
})
public class Post {
    private static final int HOT_THRESHOLD = 10;
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false, updatable = false)
    private User author;
    @Column(nullable = false, length = 280)
    private String caption;
    @Column(nullable = false, length = 64)
    private String trackUri;
    @Column(nullable = false, length = 1000)
    private String trackName;
    @Column(nullable = false, length = 2000)
    private String trackArtist;
    @Column(nullable = false, length = 2000)
    private String trackImageUrl;
    @ElementCollection
    @CollectionTable(name = "post_tags", joinColumns = @JoinColumn(name = "post_id"))
    @OrderColumn(name = "tag_order")
    @Column(name = "tag", nullable = false, length = 30)
    @BatchSize(size = 20)
    private List<String> tags = new ArrayList<>();
    @Column(nullable = false, updatable = false)
    private Instant createdAt;
    @Column(nullable = false)
    private Instant updatedAt;
    @Column(name = "like_count", nullable = false)
    private long likes;
    @Column(name = "hot_at")
    private Instant hotAt;

    protected Post() {}
    public Post(User author) { this.author = author; this.createdAt = Instant.now(); }
    public Long getId() { return id; }
    public User getAuthor() { return author; }
    public String getCaption() { return caption; }
    public List<String> getTags() { return List.copyOf(tags); }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public long getLikes() { return likes; }
    public Instant getHotAt() { return hotAt; }
    void addLike() {
        likes++;
        // 공감을 취소했다가 다시 눌러도 HOT 순서와 노출 기간은 바뀌지 않는다.
        if (hotAt == null && likes == HOT_THRESHOLD) hotAt = Instant.now();
    }
    void removeLike() { likes--; }
    public TrackHit getTrack() { return new TrackHit(trackUri, trackName, trackArtist, trackImageUrl); }
    public void edit(TrackHit track, String caption, List<String> tags) {
        this.trackUri = track.uri(); this.trackName = track.name();
        this.trackArtist = track.artist(); this.trackImageUrl = track.imageUrl();
        this.caption = caption;
        this.tags.clear(); this.tags.addAll(tags);
        this.updatedAt = Instant.now();
    }
}
