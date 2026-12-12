package store.musicpets.ratelimit;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.client.RestClientException;
import store.musicpets.analysis.AnalysisService;
import store.musicpets.analysis.AnalysisStorage;
import store.musicpets.jwt.JwtTokenProvider;
import store.musicpets.lastfm.LastfmService;
import store.musicpets.lastfm.LastfmTag;
import store.musicpets.spotify.SpotifyService;
import store.musicpets.user.User;
import store.musicpets.user.UserRepository;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"app.rate-limit.enabled=true", "app.rate-limit.max-concurrent-external=1"})
@ActiveProfiles("test") @AutoConfigureMockMvc
class ExternalWorkIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UserRepository users;
    @Autowired JwtTokenProvider tokens;
    @Autowired AnalysisService analysis;
    @Autowired AnalysisStorage storage;
    @Autowired RequestGuard guard;
    @MockitoBean SpotifyService spotify;
    @MockitoBean LastfmService lastfm;

    private Long user() { return users.save(new User(UUID.randomUUID().toString(), "", "작성자")).getId(); }
    private String auth(Long id) { return "Bearer " + tokens.createAccessToken(id); }

    private String analyze(Long id) {
        when(spotify.getTopTracks(id, 20)).thenReturn(List.of(new SpotifyService.TopTrack("Song", "Seed")));
        when(lastfm.getTrackTags("Seed", "Song")).thenReturn(List.of(new LastfmTag("pop", 100)));
        return analysis.start(id).id();
    }

    @Test void deletedAnalysisRejectsBothRecommendationPathsBeforeLookup() throws Exception {
        Long user = user();
        String id = analyze(user);
        mvc.perform(delete("/api/analysis/history/" + id).header("Authorization", auth(user)))
                .andExpect(status().isNoContent());
        for (var path : List.of("/recommendations/initial", "/recommendations", "/profile")) {
            mvc.perform(post("/api/analysis/" + id + path).header("Authorization", auth(user)))
                    .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("ANALYSIS_EXPIRED"));
        }
        verify(lastfm, never()).getSimilarArtists(anyString(), anyInt());
        verify(lastfm, never()).getTrackListeners(anyString(), anyString());
    }

    @Test void deletingAnOlderRunKeepsCurrentTracksAndLateResultsCannotRestoreDeletedHistory() throws Exception {
        Long user = user();
        String old = analyze(user);
        String id = analyze(user);
        mvc.perform(delete("/api/analysis/history/" + old).header("Authorization", auth(user)))
                .andExpect(status().isNoContent());
        var started = new CountDownLatch(1);
        var finish = new CountDownLatch(1);
        when(lastfm.getSimilarArtists("Seed", 10)).thenAnswer(call -> {
            started.countDown();
            if (!finish.await(5, TimeUnit.SECONDS)) throw new AssertionError("lookup timed out");
            return List.of();
        });
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var pending = pool.submit(() -> mvc.perform(post("/api/analysis/" + id + "/recommendations")
                    .header("Authorization", auth(user))));
            try {
                assertThat(started.await(5, TimeUnit.SECONDS)).isTrue();
                mvc.perform(delete("/api/analysis/history/" + id).header("Authorization", auth(user)))
                        .andExpect(status().isNoContent());
            } finally {
                finish.countDown();
            }
            pending.get(5, TimeUnit.SECONDS).andExpect(status().isConflict());
        }
        assertThat(storage.latest(user)).isEmpty();
        assertThat(storage.history(user)).isEmpty();
    }

    @Test void postsShareExternalCapacityOnlyWhenFetchingATrackAndReleaseItOnFailure() throws Exception {
        Long user = user();
        String track = "5VBjyOQzqlPNgdRPMM6prF";
        String body = "{\"trackUri\":\"spotify:track:" + track + "\",\"caption\":\"글\",\"tags\":[]}";
        when(spotify.getTrack(user, track)).thenThrow(new RestClientException("offline"))
                .thenReturn(new SpotifyService.TrackHit("spotify:track:" + track, "Song", "Artist", ""));
        mvc.perform(post("/api/posts").header("Authorization", auth(user)).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadGateway());
        var created = mvc.perform(post("/api/posts").header("Authorization", auth(user))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated()).andReturn();
        String path = "/api/posts/" + mapper.readTree(created.getResponse().getContentAsByteArray()).path("id").asText();
        try (var ignored = guard.acquire(RequestLimits.Operation.ANALYSIS, user, "test")) {
            mvc.perform(put(path).header("Authorization", auth(user)).contentType(MediaType.APPLICATION_JSON)
                    .content(body.replace("글", "수정"))).andExpect(status().isOk());
            mvc.perform(post("/api/posts").header("Authorization", auth(user)).contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.operation").value("WRITE"));
            mvc.perform(put(path).header("Authorization", auth(user)).contentType(MediaType.APPLICATION_JSON)
                    .content(body.replace(track, "a".repeat(22)))).andExpect(status().isTooManyRequests());
        }
        verify(spotify, times(2)).getTrack(eq(user), anyString());
    }
}
