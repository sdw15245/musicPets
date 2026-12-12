package store.musicpets.analysis;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import store.musicpets.recommendation.RecommendationService.RecommendedArtist;
import store.musicpets.spotify.SpotifyLimitException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/**
 * 한 번의 분석에서 파생된 결과. 원본 트랙은 서버 메모리(RecentTracks)에만 보관한다.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record AnalysisResult(String id, Instant analyzedAt, Genres genres, MatchedCharacter character,
                             Profile profile, boolean recommendationsAvailable, List<AnalysisNotice> notices,
                             SpotifyLimitException.Limit recommendationLimit,
                             boolean profilePending, boolean recommendationsPending,
                             List<RecommendedArtist> recommendedArtists) {
    public AnalysisResult {
        notices = notices == null ? List.of() : List.copyOf(notices);
        recommendedArtists = recommendedArtists == null ? List.of() : List.copyOf(recommendedArtists);
    }

    /** 이전 웹앱과 저장 형식의 호환용. 갱신은 notices에만 적용한다. */
    @JsonProperty(value = "warnings", access = JsonProperty.Access.READ_ONLY)
    public List<String> warnings() {
        return notices.stream().map(AnalysisNotice::message).toList();
    }

    public record Genres(Map<String, Double> vector, List<String> unmappedTags, int tagCount, int trackCount, String timeRange) {
        public Genres {
            // 분석 기간을 저장하기 전에는 최근 6개월을 사용했다.
            if (timeRange == null) timeRange = "medium_term";
        }
    }
    public record MatchedCharacter(String slug, String name, String description, String imageUrl, double score) {}
    public record Profile(Double mainstream, Double obscurity, String comment) {}

    /** 펫 매칭까지만 끝나고 AI 해설과 추천 아티스트는 아직 기다리는 결과. */
    static AnalysisResult pending(String id, Instant analyzedAt, Genres genres, MatchedCharacter character, List<AnalysisNotice> notices) {
        return new AnalysisResult(id, analyzedAt, genres, character, new Profile(null, null, ""), false,
                notices, null, true, true, List.of());
    }

    AnalysisResult withProfile(Profile value, List<AnalysisNotice> additional) {
        return new AnalysisResult(id, analyzedAt, genres, character, value, recommendationsAvailable,
                Stream.concat(notices.stream(), additional.stream()).distinct().toList(), recommendationLimit, false, recommendationsPending, recommendedArtists);
    }

    public AnalysisResult withArtistRecommendations(List<RecommendedArtist> artists) {
        return withArtistRecommendations(artists, true, null);
    }

    /** 사용량 제한(limit)은 별도 화면으로 안내하므로 일반 실패일 때만 경고 문구를 붙인다. */
    AnalysisResult withArtistRecommendations(List<RecommendedArtist> artists, boolean available, SpotifyLimitException.Limit limit) {
        var remaining = notices.stream().filter(n -> n.type() != AnalysisNotice.Type.RECOMMENDATION_FAILURE);
        if (!available && limit == null) remaining = Stream.concat(remaining, Stream.of(AnalysisNotice.recommendationFailure()));
        return new AnalysisResult(id, analyzedAt, genres, character, profile, available,
                remaining.toList(), limit, profilePending, false, artists);
    }
}
