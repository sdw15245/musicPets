package store.musicpets.config;

import io.micrometer.core.instrument.MeterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.actuate.observability.AutoConfigureObservability;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles("test")
@SpringBootTest(properties = "management.endpoints.web.exposure.include=health,prometheus")
@AutoConfigureObservability
@AutoConfigureMockMvc
class PrometheusEndpointTest {
    @Autowired MockMvc mvc;
    @Autowired MeterRegistry meters;

    @Test void collectorCanScrapeWithoutUserCredentialsOrOutboundUrls() throws Exception {
        meters.timer("http.client.requests", "client.name", "api.spotify.com", "uri", "/tracks/private-example")
                .record(java.time.Duration.ofMillis(50));
        mvc.perform(get("/actuator/prometheus"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("http_client_requests_seconds_count")))
                .andExpect(content().string(containsString("api.spotify.com")))
                .andExpect(content().string(not(containsString("private-example"))));
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
    }
}
