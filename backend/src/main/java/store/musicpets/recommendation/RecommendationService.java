package store.musicpets.recommendation;

import store.musicpets.lastfm.LastfmService;
import store.musicpets.spotify.ArtistNames;
import store.musicpets.spotify.SpotifyService;
import store.musicpets.spotify.SpotifyService.ArtistHit;
import store.musicpets.spotify.SpotifyService.TopTrack;

import org.springframework.stereotype.Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

/** 청취 기록을 바탕으로 아티스트를 추천한다. */
@Service
public class RecommendationService {
    private static final Logger log = LoggerFactory.getLogger(RecommendationService.class);

    private final SpotifyService spotify;
    private final LastfmService lastfm;

    public RecommendationService(SpotifyService spotify, LastfmService lastfm) {
        this.spotify = spotify;
        this.lastfm = lastfm;
    }

    public record RecommendedArtist(String name, String uri, String imageUrl, List<String> basedOn) {}
    private record ArtistSeed(String name, int count) {}
    private record ListeningHistory(List<ArtistSeed> seeds, Set<String> knownNames, Set<String> knownIds) {}

    private static final class ArtistCandidate<T> {
        final T artist;
        final Map<String, Double> scoresBySeed = new LinkedHashMap<>();

        ArtistCandidate(T artist) { this.artist = artist; }

        void recordMatch(String seed, double score) { scoresBySeed.merge(seed, score, Math::max); }

        double score() { return scoresBySeed.values().stream().mapToDouble(Double::doubleValue).sum(); }

        List<String> basedOn() {
            return scoresBySeed.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                    .map(Map.Entry::getKey).toList();
        }
    }

    // 기준 아티스트는 상위 다섯 명만 뽑지만, 이미 들은 아티스트는 모두 추천에서 제외한다.
    private static ListeningHistory summarize(List<TopTrack> tracks) {
        Map<String, ArtistSeed> counts = new LinkedHashMap<>();
        Set<String> knownNames = new HashSet<>();
        Set<String> knownIds = new HashSet<>();
        for (TopTrack track : tracks) {
            Set<String> counted = new HashSet<>();
            for (var artist : track.artists()) {
                if (artist.id() != null && !artist.id().isBlank()) knownIds.add(artist.id());
                if (artist.name() == null || artist.name().isBlank()) continue;
                String name = artist.name().trim();
                knownNames.add(ArtistNames.key(name));
                // Last.fm은 이름으로만 조회한다. 같은 조회명은 곡당 한 번 세고 첫 표기를 근거로 쓴다.
                String lookup = name.toLowerCase(Locale.ROOT);
                if (counted.add(lookup)) {
                    counts.compute(lookup, (key, seed) -> seed == null
                            ? new ArtistSeed(name, 1)
                            : new ArtistSeed(seed.name(), seed.count() + 1));
                }
            }
        }
        var seeds = counts.values().stream().sorted(Comparator.comparingInt(ArtistSeed::count).reversed()).limit(5).toList();
        return new ListeningHistory(seeds, knownNames, knownIds);
    }

    public List<RecommendedArtist> recommendArtists(Long userId, List<TopTrack> tracks) {
        ListeningHistory history = summarize(tracks);
        var seeds = history.seeds();
        Map<String, ArtistCandidate<String>> candidates = new LinkedHashMap<>();
        int similarCount = 0;
        int failedSeeds = 0;
        RuntimeException seedFailure = null;
        for (ArtistSeed seed : seeds) {
            checkInterrupted();
            List<LastfmService.SimilarArtist> similarArtists;
            try {
                similarArtists = lastfm.getSimilarArtists(seed.name(), 10);
            } catch (RuntimeException e) {
                // 한 아티스트의 조회 실패로 추천 전체를 버리지 않는다. 모두 실패했을 때만 실패로 알려 재시도를 안내한다.
                failedSeeds++;
                if (seedFailure == null) seedFailure = e;
                continue;
            }
            for (var similar : similarArtists) {
                similarCount++;
                String nameKey = ArtistNames.key(similar.name());
                if (history.knownNames().contains(nameKey) || !Double.isFinite(similar.match()) || similar.match() <= 0) continue;
                candidates.computeIfAbsent(nameKey, k -> new ArtistCandidate<>(similar.name().trim()))
                        .recordMatch(seed.name(), similar.match());
            }
        }
        if (seedFailure != null && failedSeeds == seeds.size()) throw seedFailure;
        var result = resolveSpotifyArtists(userId, candidates.values(), history);
        String outcome;
        if (!result.isEmpty()) outcome = "ready";
        else if (seeds.isEmpty()) outcome = "no_seeds";
        else if (similarCount == 0) outcome = "no_similar_artists";
        else if (candidates.isEmpty()) outcome = "only_known_artists";
        else outcome = "no_spotify_match";
        log.info("artist_recommendation_summary seeds={} failed_seeds={} similar_artists={} candidates={} results={} outcome={}",
                seeds.size(), failedSeeds, similarCount, candidates.size(), result.size(), outcome);
        return result;
    }

    private List<RecommendedArtist> resolveSpotifyArtists(Long userId, Collection<ArtistCandidate<String>> candidates,
                                                         ListeningHistory history) {
        Map<String, ArtistCandidate<ArtistHit>> resolved = new LinkedHashMap<>();
        for (var candidate : topCandidates(candidates, 15).toList()) {
            checkInterrupted();
            var hit = spotify.searchArtist(userId, candidate.artist);
            if (hit == null || hit.id() == null || hit.uri() == null || history.knownIds().contains(hit.id())
                    || history.knownNames().contains(ArtistNames.key(hit.name()))) continue;
            var combined = resolved.computeIfAbsent(hit.id(), id -> new ArtistCandidate<>(hit));
            candidate.scoresBySeed.forEach(combined::recordMatch);
        }
        return topCandidates(resolved.values(), 3).map(candidate -> {
            var hit = candidate.artist;
            return new RecommendedArtist(hit.name(), hit.uri(), hit.imageUrl(), candidate.basedOn());
        }).toList();
    }

    private static <T> Stream<ArtistCandidate<T>> topCandidates(Collection<ArtistCandidate<T>> candidates, int limit) {
        return candidates.stream().sorted(Comparator.comparingDouble(ArtistCandidate<T>::score).reversed())
                .limit(limit);
    }

    private static void checkInterrupted() {
        if (Thread.currentThread().isInterrupted()) throw new IllegalStateException("Recommendations cancelled");
    }
}
