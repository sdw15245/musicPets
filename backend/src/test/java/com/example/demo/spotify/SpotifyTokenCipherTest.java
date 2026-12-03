package com.example.demo.spotify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.*;

class SpotifyTokenCipherTest {
    private static final String SECRET = "test-secret-test-secret-test-secret-test-secret";
    private final SpotifyTokenCipher cipher = new SpotifyTokenCipher(SECRET);

    @Test
    void sealedTokensHideTheValueAndOpenOnlyForTheSameUser() {
        String token = "BQC-spotify-access-token";
        String sealed = cipher.seal(7L, token);

        assertThat(sealed).startsWith("v1:").doesNotContain(token);
        assertThat(SpotifyTokenCipher.isSealed(sealed)).isTrue();
        assertThat(cipher.open(7L, sealed)).isEqualTo(token);
        // 같은 값도 매번 다른 암호문이 된다(무작위 IV).
        assertThat(cipher.seal(7L, token)).isNotEqualTo(sealed);
        // 다른 사용자의 행으로 옮긴 값은 열리지 않는다.
        assertThatThrownBy(() -> cipher.open(8L, sealed)).isInstanceOf(SpotifyTokenCipher.UnreadableToken.class);
    }

    @Test
    void anotherSecretCannotOpenTheToken() {
        String sealed = cipher.seal(7L, "token");
        var other = new SpotifyTokenCipher("another-secret-another-secret-another-secret");
        assertThatThrownBy(() -> other.open(7L, sealed)).isInstanceOf(SpotifyTokenCipher.UnreadableToken.class);
        assertThat(new SpotifyTokenCipher(SECRET).open(7L, sealed)).isEqualTo("token");
    }

    @ParameterizedTest
    @ValueSource(strings = {"v1:", "v1:not base64!", "v1:AAAA", "v1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"})
    void damagedValuesAreUnreadableWithoutDetails(String stored) {
        assertThatThrownBy(() -> cipher.open(7L, stored))
                .isInstanceOf(SpotifyTokenCipher.UnreadableToken.class)
                .hasNoCause();
    }

    @Test
    void valuesStoredBeforeEncryptionAreReadAsPlaintext() {
        assertThat(SpotifyTokenCipher.isSealed("AQ-legacy-refresh")).isFalse();
        assertThat(cipher.open(7L, "AQ-legacy-refresh")).isEqualTo("AQ-legacy-refresh");
    }

    @Test
    void sealedValuesFitTheExistingColumn() {
        // spotify_tokens 열 길이는 1024. Spotify 토큰(수백 자)보다 넉넉히 긴 값도 들어가야 한다.
        assertThat(cipher.seal(7L, "x".repeat(700))).hasSizeLessThanOrEqualTo(1024);
    }

    @Test
    void missingSecretFailsAtStartup() {
        assertThatThrownBy(() -> new SpotifyTokenCipher(" ")).isInstanceOf(IllegalStateException.class);
    }
}
