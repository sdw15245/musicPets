package store.musicpets.lastfm;

import store.musicpets.cache.CacheCategory;
import store.musicpets.cache.MusicMetadataCache;
import com.fasterxml.jackson.core.type.TypeReference;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Last.fm 태그 조회.
 * 곡 태그가 부족(<3)하면 아티스트 태그로 자동 fallback.
 * 응답의 count(0~100)를 같이 가져와 가중치로 활용.
 * 주의: 응답을 타입 레코드가 아닌 Map으로 읽는 것은 의도다. Last.fm은 숫자를 문자열로 주거나
 * 항목이 하나면 목록 대신 객체를 주는 등 형식이 일정하지 않아, 필드별로 방어적으로 읽는다.
 */
@Service
public class LastfmService {

    private static final int MIN_TRACK_TAGS = 3;

    private final LastfmProperties props;
    private final RestClient restClient;
    private final MusicMetadataCache cache;
    private static final TypeReference<List<LastfmTag>> TAGS = new TypeReference<>() {};
    private static final TypeReference<Long> LISTENERS = new TypeReference<>() {};
    private static final TypeReference<List<SimilarArtist>> SIMILAR_ARTISTS = new TypeReference<>() {};

    public LastfmService(LastfmProperties props, RestClient.Builder builder, MusicMetadataCache cache) {
        this.props = props;
        this.cache = cache;
        this.restClient = builder.baseUrl(props.getBaseUrl()).build();
    }

    /**
     * 곡의 태그 (이름 + count). 3개 미만이면 아티스트 태그로 fallback.
     */
    public List<LastfmTag> getTrackTags(String artist, String track) {
        List<LastfmTag> trackTags = cache.get(CacheCategory.TRACK_TAGS, List.of(artist, track), TAGS, () -> fetchTags(q -> q
                .queryParam("method", "track.gettoptags")
                .queryParam("artist", artist)
                .queryParam("track", track)));

        if (trackTags.size() >= MIN_TRACK_TAGS) {
            return trackTags;
        }

        List<LastfmTag> artistTags = cache.get(CacheCategory.ARTIST_TAGS, List.of(artist), TAGS, () -> fetchTags(q -> q
                .queryParam("method", "artist.gettoptags")
                .queryParam("artist", artist)));
        // 보충할 아티스트 정보가 없더라도 이미 확인한 곡 태그는 보존한다.
        return artistTags.isEmpty() ? trackTags : artistTags;
    }

    /**
     * Last.fm에 집계된 곡의 청취자 수(listeners). 서비스 내 대중성 추정용.
     * 곡을 못 찾으면 0. (Spotify popularity 제거 대체 신호)
     */
    public long getTrackListeners(String artist, String track) {
        return cache.get(CacheCategory.LISTENERS, List.of(artist, track), LISTENERS, () -> fetchTrackListeners(artist, track));
    }

    private long fetchTrackListeners(String artist, String track) {
        Map<?, ?> response = request(q -> q
                .queryParam("method", "track.getInfo")
                .queryParam("artist", artist)
                .queryParam("track", track));

        if (!(response.get("track") instanceof Map<?, ?> trackInfo)) return 0;

        Object listeners = trackInfo.get("listeners");
        if (listeners == null) return 0;
        try {
            return Long.parseLong(listeners.toString().trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    public record SimilarArtist(String name, double match) {}

    public List<SimilarArtist> getSimilarArtists(String artist, int limit) {
        return cache.get(CacheCategory.SIMILAR_ARTISTS, List.of(artist, Integer.toString(limit)), SIMILAR_ARTISTS, () -> {
            Map<?, ?> response = request(q -> q.queryParam("method", "artist.getsimilar")
                    .queryParam("artist", artist).queryParam("autocorrect", 1).queryParam("limit", limit));
            if ("6".equals(String.valueOf(response.get("error")))) return List.of();
            List<?> artists = response.get("similarartists") instanceof Map<?, ?> root ? items(root.get("artist")) : null;
            if (artists == null) throw new RestClientException("Last.fm similar artists: invalid response");
            List<SimilarArtist> results = new ArrayList<>();
            for (Object item : artists) {
                if (!(item instanceof Map<?, ?> entry) || !(entry.get("name") instanceof String name) || name.isBlank()) continue;
                try {
                    double score = Double.parseDouble(String.valueOf(entry.get("match")));
                    if (Double.isFinite(score) && score > 0 && score <= 1) results.add(new SimilarArtist(name.trim(), score));
                } catch (NumberFormatException ignored) { }
            }
            return List.copyOf(results);
        });
    }

    private Map<?, ?> request(Consumer<UriBuilder> queryCustomizer) {
        Map<?, ?> response = restClient.get()
                .uri(uriBuilder -> {
                    queryCustomizer.accept(uriBuilder);
                    uriBuilder.queryParam("api_key", props.getApiKey())
                              .queryParam("format", "json");
                    return uriBuilder.build();
                })
                .retrieve()
                .body(Map.class);

        checkResponse(response);
        return response;
    }

    private List<LastfmTag> fetchTags(Consumer<UriBuilder> queryCustomizer) {
        Map<?, ?> response = request(queryCustomizer);
        // 미등록과 정상 빈 배열만 빈 결과로 캐시한다. 형식 오류는 다음 요청에서 다시 조회한다.
        if ("6".equals(String.valueOf(response.get("error")))) return List.of();
        List<?> tags = response.get("toptags") instanceof Map<?, ?> topTags ? items(topTags.get("tag")) : null;
        if (tags == null) throw new RestClientException("Last.fm tags: invalid response");

        List<LastfmTag> result = new ArrayList<>();
        for (Object tag : tags) {
            // 깨진 항목은 건너뛰지 않고 응답 오류로 본다(태그 일부만 반영된 결과를 정상처럼 캐시하지 않게).
            if (!(tag instanceof Map<?, ?> tagData) || !(tagData.get("name") instanceof String name) || name.isBlank()) {
                throw new RestClientException("Last.fm tags: invalid entry");
            }
            result.add(new LastfmTag(name, parseCount(tagData.get("count"))));
        }
        return List.copyOf(result);
    }

    /** Last.fm은 항목이 하나면 목록 대신 객체 하나를 준다. 둘 다 목록으로 읽고, 그 밖의 형태는 null. */
    private static List<?> items(Object value) {
        if (value instanceof List<?> list) return list;
        if (value instanceof Map<?, ?> single) return List.of(single);
        return null;
    }

    private static int parseCount(Object value) {
        if (value == null) return 0;
        try {
            return Integer.parseInt(value.toString().trim());
        } catch (NumberFormatException e) {
            throw new RestClientException("Last.fm tags: invalid count");
        }
    }

    private static void checkResponse(Map<?, ?> response) {
        if (response == null) throw new RestClientException("Empty Last.fm response");
        Object error = response.get("error");
        // code 6: 곡/아티스트 없음. 태그 fallback 또는 빈 결과로 처리한다.
        if (error != null && !"6".equals(error.toString())) {
            throw new RestClientException("Last.fm request failed");
        }
    }
}
