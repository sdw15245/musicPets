package store.musicpets.analysis;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

/** latest_analyses와 analysis_history의 결과 JSON을 읽고 쓴다. */
final class StoredAnalysisJson {
    private final ObjectMapper mapper;

    StoredAnalysisJson(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    AnalysisResult read(String json) {
        try {
            ObjectNode row = mapper.readValue(json, ObjectNode.class);
            if (!row.hasNonNull("notices") && row.path("warnings").isArray()) {
                var notices = row.putArray("notices");
                row.get("warnings").forEach(warning -> notices.add(mapper.<ObjectNode>valueToTree(legacyNotice(warning.asText()))));
            }
            return mapper.treeToValue(row, AnalysisResult.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot read stored analysis", e);
        }
    }

    // 과거 JSON의 원문은 그대로 두고, 읽을 때 한 번만 의미를 복원한다.
    private static AnalysisNotice legacyNotice(String message) {
        if (message.equals("추천곡을 불러오지 못했어요. 추천곡만 다시 시도할 수 있어요.")
                || message.equals("추천 아티스트를 불러오지 못했어요. 잠시 후 다시 시도해주세요.")) {
            return new AnalysisNotice(AnalysisNotice.Type.RECOMMENDATION_FAILURE, message);
        }
        if (message.equals("일부 곡의 청취자 수가 없어 대중성 분석에서 제외했어요.") || message.contains("Last.fm 청취자 수")) {
            return AnalysisNotice.popularity(message);
        }
        return AnalysisNotice.general(message);
    }

    String write(AnalysisResult result) {
        try {
            return mapper.writeValueAsString(result);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot store analysis", e);
        }
    }
}
