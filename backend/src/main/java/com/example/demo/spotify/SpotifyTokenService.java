package com.example.demo.spotify;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestClientException;
import java.nio.charset.StandardCharsets;

import java.time.Instant;
import java.util.Base64;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.IntStream;

/**
 * Spotify access token 관리.
 * - 만료 안 됐으면 그대로 반환
 * - 만료됐으면 refresh token으로 새 access token 발급 후 DB 갱신
 * DB에는 SpotifyTokenCipher로 암호화한 값만 쓴다. 엔티티의 토큰 필드는 저장된 형태이므로 쓰기 전에 open한다.
 */
@Service
public class SpotifyTokenService {
    private static final Logger log = LoggerFactory.getLogger(SpotifyTokenService.class);

    private static final String TOKEN_URL = "https://accounts.spotify.com/api/token";

    private final SpotifyTokenRepository repository;
    private final SpotifyTokenCipher cipher;
    private final RestClient restClient;
    private final String clientId;
    private final String clientSecret;
    private final ObjectMapper objectMapper = new ObjectMapper();
    // 고정 크기 잠금으로 같은 사용자의 갱신을 직렬화한다. 네트워크 대기 중 DB 잠금은 없다.
    // synchronized를 쓰지 않는다: Java 21에서는 그 안에서 DB·HTTP를 기다리는 가상 스레드(분석 작업)가 실행 스레드를 붙잡는다.
    private final ReentrantLock[] refreshLocks = IntStream.range(0, 64).mapToObj(i -> new ReentrantLock())
            .toArray(ReentrantLock[]::new);

    public SpotifyTokenService(
            SpotifyTokenRepository repository,
            SpotifyTokenCipher cipher,
            @Value("${spring.security.oauth2.client.registration.spotify.client-id}") String clientId,
            @Value("${spring.security.oauth2.client.registration.spotify.client-secret}") String clientSecret,
            RestClient.Builder builder
    ) {
        this.repository = repository;
        this.cipher = cipher;
        this.restClient = builder.build();
        this.clientId = clientId;
        this.clientSecret = clientSecret;
    }

    public String getValidAccessToken(Long userId) {
        ReentrantLock lock = refreshLocks[Math.floorMod(userId.hashCode(), refreshLocks.length)];
        lock.lock();
        try {
            return resolveAccessToken(userId);
        } finally {
            lock.unlock();
        }
    }

    /** 로그인으로 받은 토큰을 저장한다. 새 refresh 토큰이 없으면 기존 것을 유지한다. */
    @Transactional
    public void store(Long userId, String accessToken, String refreshToken, Instant expiresAt) {
        String access = cipher.seal(userId, accessToken);
        String refresh = refreshToken == null ? null : cipher.seal(userId, refreshToken);
        repository.findById(userId).ifPresentOrElse(
                existing -> existing.update(access, refresh, expiresAt),
                () -> repository.save(new SpotifyToken(userId, access, refresh, expiresAt)));
    }

    /**
     * 암호화 도입 전에 평문으로 저장된 토큰을 암호화한다. 시작할 때마다 실행되며 이미 암호화된 행은 건너뛴다.
     * 갱신과 같은 조건부 교체(replaceIfCurrent)를 써서 그사이 바뀐 행은 덮지 않는다.
     * 실패해도 평문 토큰은 계속 읽을 수 있으므로 시작을 막지 않고, 다음 시작에서 다시 시도한다.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void sealLegacyTokens() {
        int sealed = 0;
        try {
            for (SpotifyToken token : repository.findAll()) {
                boolean refreshSealed = token.getRefreshToken() == null || SpotifyTokenCipher.isSealed(token.getRefreshToken());
                if (SpotifyTokenCipher.isSealed(token.getAccessToken()) && refreshSealed) continue;
                Long userId = token.getUserId();
                String refresh = token.getRefreshToken() == null ? null
                        : cipher.seal(userId, cipher.open(userId, token.getRefreshToken()));
                sealed += repository.replaceIfCurrent(userId, token.getAccessToken(),
                        cipher.seal(userId, cipher.open(userId, token.getAccessToken())), refresh, token.getExpiresAt());
            }
        } catch (RuntimeException e) {
            log.warn("spotify_token_sealing_failed type={}", e.getClass().getSimpleName());
        }
        if (sealed > 0) log.info("spotify_token_sealed count={}", sealed);
    }

    private String resolveAccessToken(Long userId) {
        SpotifyToken token = repository.findById(userId)
                .orElseThrow(SpotifyReauthorizationRequiredException::new);
        try {
            return resolve(token);
        } catch (SpotifyTokenCipher.UnreadableToken e) {
            // JWT_SECRET이 바뀌었거나 값이 손상됐다. 이 토큰으로는 Spotify를 쓸 수 없으니 다시 연결하게 한다.
            log.warn("spotify_token_unreadable");
            return forget(token);
        }
    }

    private String resolve(SpotifyToken token) {
        if (!token.isExpired()) {
            return cipher.open(token.getUserId(), token.getAccessToken());
        }

        if (token.getRefreshToken() == null || token.getRefreshToken().isBlank()) {
            return forget(token);
        }

        try {
            return refresh(token);
        } catch (RestClientResponseException e) {
            if (isInvalidGrant(e)) return forget(token);
            // 통신/서버/앱 설정 오류에는 토큰을 삭제하지 않는다.
            throw e;
        }
    }

    /** 이 토큰을 지우고 재연결을 요구한다. 그사이 재로그인으로 토큰이 바뀌었으면 새 토큰을 쓴다. */
    private String forget(SpotifyToken token) {
        if (repository.deleteIfCurrent(token.getUserId(), token.getAccessToken()) == 0) {
            return currentAccessToken(token.getUserId());
        }
        throw new SpotifyReauthorizationRequiredException();
    }

    private boolean isInvalidGrant(RestClientResponseException error) {
        if (error.getStatusCode().value() != 400) return false;
        try {
            var body = objectMapper.readTree(error.getResponseBodyAsString());
            return body != null && "invalid_grant".equals(body.path("error").asText());
        } catch (JsonProcessingException e) {
            return false;
        }
    }

    private record TokenResponse(@JsonProperty("access_token") String accessToken,
                                 @JsonProperty("expires_in") Long expiresIn,
                                 @JsonProperty("refresh_token") String refreshToken) {}

    private String refresh(SpotifyToken token) {
        Long userId = token.getUserId();
        String currentRefresh = cipher.open(userId, token.getRefreshToken());
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "refresh_token");
        form.add("refresh_token", currentRefresh);

        String basic = Base64.getEncoder().encodeToString((clientId + ":" + clientSecret).getBytes(StandardCharsets.UTF_8));

        TokenResponse response = restClient.post()
                .uri(TOKEN_URL)
                .header("Authorization", "Basic " + basic)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(TokenResponse.class);

        if (response == null || response.accessToken() == null || response.accessToken().isBlank()
                || response.expiresIn() == null || response.expiresIn() <= 0) {
            throw new RestClientException("Invalid Spotify token response");
        }

        String refresh = response.refreshToken() == null ? currentRefresh : response.refreshToken();
        int updated = repository.replaceIfCurrent(userId, token.getAccessToken(),
                cipher.seal(userId, response.accessToken()), cipher.seal(userId, refresh),
                Instant.now().plusSeconds(response.expiresIn()));
        return updated == 1 ? response.accessToken() : currentAccessToken(userId);
    }

    private String currentAccessToken(Long userId) {
        try {
            return repository.findById(userId).filter(token -> !token.isExpired())
                    .map(token -> cipher.open(userId, token.getAccessToken()))
                    .orElseThrow(SpotifyReauthorizationRequiredException::new);
        } catch (SpotifyTokenCipher.UnreadableToken e) {
            throw new SpotifyReauthorizationRequiredException();
        }
    }
}
