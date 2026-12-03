package com.example.demo.spotify;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

import static java.nio.charset.StandardCharsets.UTF_8;

/**
 * spotify_tokens에 저장하는 Spotify access/refresh 토큰 암호화(AES-256-GCM).
 * 우리 refresh 토큰을 해시로 저장하는 것(V4)과 같은 이유로, DB 백업만 유출돼서는 Spotify 계정에 접근할 수 없게 한다.
 * <p>
 * 키는 JWT_SECRET에서 HKDF-SHA256으로 이 용도 전용 값을 만들어 쓴다(서명 키와 같은 바이트를 쓰지 않는다).
 * 운영 서버의 .env에 새 값을 추가하지 않아도 된다. JWT_SECRET을 바꾸면 저장된 토큰을 읽을 수 없게 되며,
 * 그 사용자는 Spotify에 다시 연결하면 된다(SpotifyTokenService가 재연결 오류로 안내한다).
 * <p>
 * 저장 형식: "v1:" + base64(IV 12바이트 + 암호문 + 인증 태그 16바이트). 사용자 ID를 추가 인증 데이터로 묶어
 * 다른 사용자의 행으로 옮긴 값은 열리지 않는다. 접두사가 없는 값은 암호화 도입 전의 평문이다.
 */
@Component
public class SpotifyTokenCipher {
    private static final String PREFIX = "v1:";
    private static final byte[] KEY_INFO = "musicpets spotify-token v1".getBytes(UTF_8);
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public SpotifyTokenCipher(@Value("${jwt.secret}") String masterSecret) {
        if (masterSecret == null || masterSecret.isBlank()) {
            throw new IllegalStateException("JWT_SECRET must be configured");
        }
        this.key = new SecretKeySpec(deriveKey(masterSecret.getBytes(UTF_8)), "AES");
    }

    /** 저장된 값이 이 형식으로 암호화돼 있는지. 아니면 암호화 도입 전 평문이다. */
    public static boolean isSealed(String stored) {
        return stored != null && stored.startsWith(PREFIX);
    }

    public String seal(Long userId, String token) {
        byte[] iv = new byte[IV_BYTES];
        random.nextBytes(iv);
        try {
            Cipher cipher = cipher(Cipher.ENCRYPT_MODE, iv, userId);
            byte[] sealed = cipher.doFinal(token.getBytes(UTF_8));
            return PREFIX + Base64.getEncoder().encodeToString(ByteBuffer.allocate(iv.length + sealed.length)
                    .put(iv).put(sealed).array());
        } catch (GeneralSecurityException impossible) {
            throw new IllegalStateException("AES-GCM is unavailable", impossible);
        }
    }

    /**
     * 저장된 값을 원래 토큰으로 되돌린다. 평문(암호화 도입 전 값)은 그대로 돌려준다.
     * @throws UnreadableToken 키가 다르거나(JWT_SECRET 변경), 값이 손상됐거나, 다른 사용자의 값일 때
     */
    public String open(Long userId, String stored) {
        if (!isSealed(stored)) return stored;
        try {
            byte[] data = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
            if (data.length <= IV_BYTES) throw new UnreadableToken();
            Cipher cipher = cipher(Cipher.DECRYPT_MODE, Arrays.copyOf(data, IV_BYTES), userId);
            return new String(cipher.doFinal(data, IV_BYTES, data.length - IV_BYTES), UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException unreadable) {
            throw new UnreadableToken();
        }
    }

    private Cipher cipher(int mode, byte[] iv, Long userId) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode, key, new GCMParameterSpec(TAG_BITS, iv));
        cipher.updateAAD(ByteBuffer.allocate(Long.BYTES).putLong(userId).array());
        return cipher;
    }

    /** HKDF-SHA256(RFC 5869), 소금 없음, 32바이트 출력. JDK 21에는 HKDF API가 없어 직접 계산한다. */
    private static byte[] deriveKey(byte[] secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(new byte[32], "HmacSHA256"));
            byte[] pseudoRandomKey = mac.doFinal(secret);
            mac.init(new SecretKeySpec(pseudoRandomKey, "HmacSHA256"));
            mac.update(KEY_INFO);
            mac.update((byte) 1);
            return mac.doFinal();
        } catch (GeneralSecurityException impossible) {
            throw new IllegalStateException("HmacSHA256 is unavailable", impossible);
        }
    }

    /** 저장된 토큰을 읽을 수 없다. 원인(키·손상)은 밝히지 않는다. */
    public static final class UnreadableToken extends RuntimeException {
        UnreadableToken() { super("Stored Spotify token cannot be read", null, false, false); }
    }
}
