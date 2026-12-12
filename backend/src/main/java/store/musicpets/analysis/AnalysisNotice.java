package store.musicpets.analysis;

/** 문구를 바꿔도 표시 위치와 재추천으로 해소되는 안내는 달라지지 않는다. */
public record AnalysisNotice(Type type, String message) {
    public enum Type { GENERAL, POPULARITY, RECOMMENDATION_FAILURE }

    static AnalysisNotice general(String message) {
        return new AnalysisNotice(Type.GENERAL, message);
    }

    static AnalysisNotice popularity(String message) {
        return new AnalysisNotice(Type.POPULARITY, message);
    }

    static AnalysisNotice recommendationFailure() {
        return new AnalysisNotice(Type.RECOMMENDATION_FAILURE,
                "추천 아티스트를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
    }
}
