package store.musicpets.analysis;

import store.musicpets.error.ApiException;
import store.musicpets.error.ErrorCode;

public class AnalysisExpiredException extends ApiException {
    public AnalysisExpiredException() {
        super(ErrorCode.ANALYSIS_EXPIRED);
    }
}
