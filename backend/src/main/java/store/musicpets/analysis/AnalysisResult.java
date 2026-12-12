package store.musicpets.analysis;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import store.musicpets.recommendation.RecommendationService.RecommendedArtist;
import store.musicpets.spotify.SpotifyLimitException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/**
 * 한 번의 분석에서 파생된 결과. 원본 트랙은 서버 메모리(RecentTracks)에만 보관한다.
 *
 * @param warnings           화면에 그대로 보여줄 안내 문장. 문구 자체가 프론트와의 약속이라 바꿀 때 프론트 필터도 확인한다.
 *                           (코드로 바꾸려면 백엔드·프론트·저장된 기록 변환을 함께 해야 해서 미뤄 둠)
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record AnalysisResult(String id, Instant analyzedAt, Genres genres, MatchedCharacter character,
                             Profile profile, boolean recommendationsAvailable, List<String> warnings,
                             SpotifyLimitException.Limit recommendationLimit,
                             boolean profilePending, boolean recommendationsPending,
                             List<RecommendedArtist> recommendedArtists) {
    private static final String ARTISTS_UNAVAILABLE = "추천 아티스트를 불러오지 못했어요. 잠시 후 다시 시도해주세요.";
    // 예전 추천곡 기록도 같은 실패 안내로 취급한다. 조회만으로는 원문을 변경하지 않는다.
    private static final String LEGACY_TRACKS_UNAVAILABLE = "추천곡을 불러오지 못했어요. 추천곡만 다시 시도할 수 있어요.";

    public AnalysisResult {
        recommendedArtists = recommendedArtists == null ? List.of() : List.copyOf(recommendedArtists);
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
    static AnalysisResult pending(String id, Instant analyzedAt, Genres genres, MatchedCharacter character, List<String> warnings) {
        return new AnalysisResult(id, analyzedAt, genres, character, new Profile(null, null, ""), false,
                warnings, null, true, true, List.of());
    }

    AnalysisResult withProfile(Profile value, List<String> notices) {
        return new AnalysisResult(id, analyzedAt, genres, character, value, recommendationsAvailable,
                Stream.concat(warnings.stream(), notices.stream()).distinct().toList(), recommendationLimit, false, recommendationsPending, recommendedArtists);
    }

    public AnalysisResult withArtistRecommendations(List<RecommendedArtist> artists) {
        return withArtistRecommendations(artists, true, null);
    }

    /** 사용량 제한(limit)은 별도 화면으로 안내하므로 일반 실패일 때만 경고 문구를 붙인다. */
    AnalysisResult withArtistRecommendations(List<RecommendedArtist> artists, boolean available, SpotifyLimitException.Limit limit) {
        var remaining = warnings.stream().filter(warning -> !ARTISTS_UNAVAILABLE.equals(warning)
                && !LEGACY_TRACKS_UNAVAILABLE.equals(warning));
        if (!available && limit == null) remaining = Stream.concat(remaining, Stream.of(ARTISTS_UNAVAILABLE));
        return new AnalysisResult(id, analyzedAt, genres, character, profile, available,
                remaining.toList(), limit, profilePending, false, artists);
    }
}
