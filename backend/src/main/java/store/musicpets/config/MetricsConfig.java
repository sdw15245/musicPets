package store.musicpets.config;

import io.micrometer.core.instrument.Meter;
import io.micrometer.core.instrument.config.MeterFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class MetricsConfig {
    @Bean
    MeterFilter externalRequestLabels() {
        // Outbound URI templates can contain a music search or a Spotify track ID.
        // Keep the provider, status and timing without creating a series for each URL.
        return new MeterFilter() {
            private final MeterFilter omitUri = MeterFilter.ignoreTags("uri");

            @Override
            public Meter.Id map(Meter.Id id) {
                return id.getName().startsWith("http.client.requests") ? omitUri.map(id) : id;
            }
        };
    }
}
