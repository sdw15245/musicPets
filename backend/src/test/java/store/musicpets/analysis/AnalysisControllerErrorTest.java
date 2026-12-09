package store.musicpets.analysis;

import store.musicpets.error.ApiExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.client.RestClientException;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AnalysisControllerErrorTest {
    private final AnalysisService analysis = mock(AnalysisService.class);
    private final org.springframework.test.web.servlet.MockMvc mvc = MockMvcBuilders
            .standaloneSetup(new AnalysisController(analysis, mock(AnalysisStorage.class)))
            .setControllerAdvice(new ApiExceptionHandler())
            .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver()).build();

    @Test void analysisReturnsTheCoreWithOrWithoutTheLegacyProgressiveHeader() throws Exception {
        mvc.perform(post("/api/analysis").header("X-Analysis-Mode", "progressive")).andExpect(status().isOk());
        mvc.perform(post("/api/analysis")).andExpect(status().isOk());
        verify(analysis, times(2)).start(any());
        verifyNoMoreInteractions(analysis);
    }

    @Test void externalFailureAndProgrammingErrorHaveDifferentContracts() throws Exception {
        when(analysis.start(any())).thenThrow(new RestClientException("secret upstream URL"))
                .thenThrow(new IllegalArgumentException("internal bug"));
        mvc.perform(post("/api/analysis")).andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error").value("EXTERNAL_SERVICE_FAILED"));
        mvc.perform(post("/api/analysis")).andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error").value("ANALYSIS_FAILED"))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("internal bug"))));
    }
}
