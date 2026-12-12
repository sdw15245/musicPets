package store.musicpets.loadtest;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import store.musicpets.genre.GenreDictionary;
import store.musicpets.genre.LlmGenreClassifier;
import store.musicpets.genre.NormalizationService;
import store.musicpets.genre.TagNormalizationRepository;
import store.musicpets.llm.GeminiClient;
import store.musicpets.llm.GeminiProperties;
import java.util.List;
import java.util.Optional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@SpringBootTest @ActiveProfiles("test") @AutoConfigureMockMvc
class ExternalStubsTest {
    @Autowired TagNormalizationRepository tags;

    @Test @Transactional
    void classificationIsReusableAndTasteCommentsStayPlainText() {
        var builder = RestClient.builder();
        ExternalStubs.customizer(new ObjectMapper()).customize(builder);
        var props = new GeminiProperties();
        props.setBaseUrl("https://generativelanguage.googleapis.com/v1beta");
        props.setApiKey("fixture");
        props.setModel("fixture");
        var client = spy(new GeminiClient(props, builder));
        var normalization = new NormalizationService(new GenreDictionary(), tags, new LlmGenreClassifier(client));

        String tag = "fixture-microgenre";
        assertThat(normalization.normalizeAll(List.of(tag))).containsEntry(tag, Optional.of("indie"));
        tags.flush();
        assertThat(tags.findById(tag).orElseThrow().getMainGenre()).isEqualTo("indie");
        assertThat(normalization.normalizeAll(List.of(tag))).containsEntry(tag, Optional.of("indie"));
        verify(client, times(1)).generateJson(anyString());
        assertThat(client.generateWithoutThinking("responseMimeType application/json"))
                .contains("취향").doesNotContain("fixture-microgenre");
    }
}
