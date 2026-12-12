package store.musicpets.jwt;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;
import store.musicpets.error.ErrorCode;
import store.musicpets.error.ErrorResponseWriter;

import java.io.IOException;
import java.util.Collections;

/**
 * 일반 API의 Authorization 헤더를 검증해서 SecurityContext에 사용자 ID를 채운다.
 * 보안 체인에만 등록한다(SecurityConfig). 빈으로 만들면 Spring Boot가 서블릿 필터로 한 번 더 등록한다.
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String AUTH_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtTokenProvider tokenProvider;
    private final ErrorResponseWriter errors;

    public JwtAuthenticationFilter(JwtTokenProvider tokenProvider, ErrorResponseWriter errors) {
        this.tokenProvider = tokenProvider;
        this.errors = errors;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        // 세션 복구·로그아웃은 쿠키와 CSRF로 처리한다. 만료된 access 토큰이 복구를 막으면 안 된다.
        String path = request.getRequestURI().substring(request.getContextPath().length());
        return !path.startsWith("/api/") || path.startsWith("/api/auth/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = resolveToken(request);
        if (token != null) {
            var userId = tokenProvider.verify(token, JwtTokenProvider.TokenType.ACCESS);
            // 공개 글도 회원의 own·liked를 포함한다. 갱신이 필요한 요청에 게스트 결과를 보내지 않는다.
            if (userId.isEmpty()) {
                errors.write(response, ErrorCode.UNAUTHORIZED);
                return;
            }
            UsernamePasswordAuthenticationToken auth =
                    new UsernamePasswordAuthenticationToken(userId.get(), null, Collections.emptyList());
            auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(auth);
        }

        filterChain.doFilter(request, response);
    }

    private String resolveToken(HttpServletRequest request) {
        String header = request.getHeader(AUTH_HEADER);
        if (StringUtils.startsWithIgnoreCase(header, BEARER_PREFIX)) {
            return header.substring(BEARER_PREFIX.length());
        }
        return null;
    }
}
