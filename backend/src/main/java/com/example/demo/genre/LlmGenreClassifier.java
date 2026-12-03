package com.example.demo.genre;

import com.example.demo.llm.GeminiClient;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientResponseException;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * 태그를 Gemini로 13 메인 장르 중 하나로 일괄 분류한다.
 * 분석 핵심 경로에서 실행되므로 Gemini 장애는 분석 실패로 넘기지 않고 "이번에는 분류하지 못함"으로 처리한다.
 */
@Component
public class LlmGenreClassifier {
    private static final Logger log = LoggerFactory.getLogger(LlmGenreClassifier.class);

    /** 한 번에 묻는 태그 수. 응답이 읽기 제한 시간(ExternalApiConfig) 안에 오도록 나눈다. */
    static final int BATCH_SIZE = 50;

    private static final String BATCH_PROMPT_TEMPLATE = """
            You classify each music tag into one of these main genres:
            %s

            Tags:
            %s

            For EACH tag, decide the best matching genre from the list above.
            If a tag is not a genre (e.g., "favorites", "2020", "seen live", artist names) or unclear, use "none".

            Respond ONLY with a JSON object mapping each tag to its genre, no other text or markdown.
            Example: {"pop": "pop", "trap": "hip-hop", "favorites": "none"}
            """;

    private final GeminiClient gemini;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public LlmGenreClassifier(GeminiClient gemini) {
        this.gemini = gemini;
    }

    /**
     * 태그를 BATCH_SIZE개씩 나눠 분류한다.
     * 반환: tag → Optional<메인 장르>. empty는 명시적인 "none" 응답만 의미한다.
     * 파싱 실패·누락·잘못된 값·요청 실패는 키를 반환하지 않아 저장되지 않고 다음 분석에서 재시도한다.
     * 요청이 한 번 실패하면 남은 묶음은 묻지 않는다(장애 중에 제한 시간만큼 반복해서 기다리지 않게).
     */
    public Map<String, Optional<String>> classifyBatch(List<String> tags) {
        Map<String, Optional<String>> result = new LinkedHashMap<>();
        for (int from = 0; from < tags.size(); from += BATCH_SIZE) {
            List<String> chunk = tags.subList(from, Math.min(tags.size(), from + BATCH_SIZE));
            Optional<String> response = request(chunk, tags.size() - from);
            if (response.isEmpty()) break;
            result.putAll(parse(chunk, response.get()));
        }
        return result;
    }

    private Optional<String> request(List<String> chunk, int remaining) {
        String genreList = String.join(", ", GenreDictionary.MAIN_GENRES);
        try {
            return Optional.ofNullable(gemini.generateJson(BATCH_PROMPT_TEMPLATE.formatted(genreList, tagList(chunk))));
        } catch (RuntimeException e) {
            // 예외 메시지·본문에는 요청 주소나 비밀값이 섞일 수 있어 유형과 상태만 남긴다.
            log.warn("genre_classification_unavailable unclassified_tags={} type={} status={}", remaining,
                    e.getClass().getSimpleName(),
                    e instanceof RestClientResponseException response ? response.getStatusCode().value() : null);
            return Optional.empty();
        }
    }

    private String tagList(List<String> tags) {
        StringBuilder list = new StringBuilder();
        for (int i = 0; i < tags.size(); i++) {
            list.append(i + 1).append(". ").append(quoted(tags.get(i))).append('\n');
        }
        return list.toString();
    }

    /** 따옴표·줄바꿈이 든 태그도 목록 형식을 깨지 않도록 JSON 문자열로 적는다. */
    private String quoted(String tag) {
        try {
            return objectMapper.writeValueAsString(tag);
        } catch (JsonProcessingException impossible) {
            throw new IllegalStateException("Cannot quote tag", impossible);
        }
    }

    private Map<String, Optional<String>> parse(List<String> tags, String response) {
        Map<String, Optional<String>> result = new LinkedHashMap<>();
        if (response.isBlank()) return result;
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> parsed = objectMapper.readValue(stripCodeFences(response), Map.class);
            if (parsed == null) return result;

            Map<String, String> normalized = new HashMap<>();
            parsed.forEach((k, v) -> {
                if (v instanceof String genre) {
                    normalized.put(GenreDictionary.normalizeTag(k), GenreDictionary.normalizeTag(genre));
                }
            });

            for (String tag : tags) {
                String genre = normalized.get(GenreDictionary.normalizeTag(tag));
                if (genre != null && GenreDictionary.MAIN_GENRES.contains(genre)) {
                    result.put(tag, Optional.of(genre));
                } else if ("none".equals(genre)) {
                    result.put(tag, Optional.empty());
                }
            }
        } catch (JsonProcessingException e) {
            // 응답을 읽지 못한 태그는 결과에서 제외해 DB에 저장되지 않게 한다.
        }
        return result;
    }

    /** JSON 응답 형식을 요청해도 ```json ... ``` 블록으로 감싸 오는 경우를 대비해 제거한다. */
    private String stripCodeFences(String s) {
        String trimmed = s.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline > 0) trimmed = trimmed.substring(firstNewline + 1);
            if (trimmed.endsWith("```")) trimmed = trimmed.substring(0, trimmed.length() - 3);
        }
        return trimmed.trim();
    }
}
