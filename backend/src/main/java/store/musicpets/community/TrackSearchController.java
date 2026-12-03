package store.musicpets.community;

import store.musicpets.ratelimit.RateLimited;
import store.musicpets.ratelimit.RequestLimits.Operation;
import store.musicpets.spotify.SpotifyService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import store.musicpets.error.ApiException;
import store.musicpets.error.ErrorCode;
import java.util.List;

@RestController
@RequestMapping("/api/tracks")
public class TrackSearchController {
    private final SpotifyService spotify;
    public TrackSearchController(SpotifyService spotify) { this.spotify = spotify; }

    @RateLimited(Operation.SEARCH)
    @GetMapping("/search")
    public List<SpotifyService.TrackHit> search(@AuthenticationPrincipal Long userId, @RequestParam String q) {
        String query = q.strip();
        if (query.isBlank() || query.length() > 100) throw new ApiException(ErrorCode.INVALID_REQUEST, "검색어는 1~100자로 입력해주세요.");
        return spotify.searchTracks(userId, query, 10);
    }
}
