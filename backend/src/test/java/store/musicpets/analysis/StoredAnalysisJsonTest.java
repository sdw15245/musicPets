package store.musicpets.analysis;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class StoredAnalysisJsonTest {
    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
    private final StoredAnalysisJson format = new StoredAnalysisJson(mapper);

    private AnalysisResult current(String timeRange) {
        return new AnalysisResult("run", Instant.parse("2026-11-25T00:00:00Z"),
                new AnalysisResult.Genres(Map.of("pop", 1.0), List.of(), 1, 1, timeRange), null,
                new AnalysisResult.Profile(50.0, 50.0, "설명"), true, List.of(), null, false, false, List.of());
    }

    /** 현재 형식으로 저장한 JSON에서 필드를 지워 예전 형식을 만든다. */
    private String withoutFields(AnalysisResult result, String... paths) {
        ObjectNode stored = mapper.valueToTree(result);
        for (String path : paths) {
            int dot = path.indexOf('.');
            if (dot < 0) stored.remove(path);
            else ((ObjectNode) stored.path(path.substring(0, dot))).remove(path.substring(dot + 1));
        }
        return stored.toString();
    }

    @Test
    void successfulRetryClearsOnlyRecommendationFailuresFromOldRecords() {
        var old = format.read("""
                {"id":"old","analyzedAt":"2026-11-01T00:00:00Z",
                 "genres":{"vector":{"pop":1},"unmappedTags":[],"tagCount":1,"trackCount":1},
                 "recommendations":[],"recommendationsAvailable":false,
                 "warnings":["기간 안내","추천곡을 불러오지 못했어요. 추천곡만 다시 시도할 수 있어요.",
                             "일부 곡의 청취자 수가 없어 대중성 분석에서 제외했어요."]}
                """);
        assertThat(old.warnings()).hasSize(3);
        assertThat(old.notices()).extracting(AnalysisNotice::type).containsExactly(
                AnalysisNotice.Type.GENERAL, AnalysisNotice.Type.RECOMMENDATION_FAILURE, AnalysisNotice.Type.POPULARITY);
        var success = old.withArtistRecommendations(List.of());
        assertThat(format.read(format.write(success)).warnings())
                .containsExactly("기간 안내", "일부 곡의 청취자 수가 없어 대중성 분석에서 제외했어요.");
        var failed = old.withArtistRecommendations(List.of(), false, null);
        assertThat(failed.warnings()).hasSize(3).last().isEqualTo("추천 아티스트를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
        assertThat(failed.withArtistRecommendations(List.of()).warnings()).isEqualTo(success.warnings());
    }

    @Test
    void noticeMeaningSurvivesCopyChangesAndRetryClearsOnlyTheFailure() throws Exception {
        ObjectNode row = mapper.valueToTree(current("short_term"));
        var notices = row.putArray("notices");
        notices.addObject().put("type", "POPULARITY").put("message", "바뀐 청취 안내");
        notices.addObject().put("type", "RECOMMENDATION_FAILURE").put("message", "바뀐 추천 안내");
        var updated = format.read(row.toString()).withArtistRecommendations(List.of());
        var json = mapper.readTree(format.write(updated));
        assertThat(json.path("notices").size()).isEqualTo(1);
        assertThat(json.at("/notices/0/type").asText()).isEqualTo("POPULARITY");
        assertThat(updated.warnings()).containsExactly("바뀐 청취 안내");
        assertThat(json.at("/warnings/0").asText()).isEqualTo("바뀐 청취 안내");
    }

    @Test
    void currentResultsRoundTripUnchanged() {
        var result = current("short_term");
        assertThat(format.read(format.write(result))).isEqualTo(result);
    }

    @Test
    void resultsFromBeforeTheFourWeekPeriodReadAsSixMonths() {
        var old = format.read(withoutFields(current("short_term"), "genres.timeRange"));
        assertThat(old.genres().timeRange()).isEqualTo("medium_term");
    }

    @Test
    void storedTracksAreIgnoredAndOnlyArtistsAreReturned() throws Exception {
        ObjectNode stored = mapper.valueToTree(current("short_term"));
        stored.remove("recommendedArtists");
        stored.putArray("recommendations").addObject().put("name", "old song");
        var result = format.read(stored.toString());
        assertThat(result.recommendedArtists()).isEmpty();
        assertThat(mapper.readTree(format.write(result)).has("recommendations")).isFalse();
    }

    @Test
    void resultsFromBeforeStagedAnalysisReadAsFinished() {
        var old = format.read(withoutFields(current("short_term"), "profilePending", "recommendationsPending"));
        assertThat(old.profilePending()).isFalse();
        assertThat(old.recommendationsPending()).isFalse();
    }
}
