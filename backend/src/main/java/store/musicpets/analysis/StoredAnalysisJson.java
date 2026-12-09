package store.musicpets.analysis;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/** latest_analyses와 analysis_history의 결과 JSON을 읽고 쓴다. */
final class StoredAnalysisJson {
    private final ObjectMapper mapper;

    StoredAnalysisJson(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    AnalysisResult read(String json) {
        try {
            return mapper.readValue(json, AnalysisResult.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot read stored analysis", e);
        }
    }

    String write(AnalysisResult result) {
        try {
            return mapper.writeValueAsString(result);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot store analysis", e);
        }
    }
}
