package store.musicpets.recommendation;

import store.musicpets.error.ApiException;
import store.musicpets.error.ErrorCode;

public class InvalidPlaylistException extends ApiException {
    public InvalidPlaylistException() {
        super(ErrorCode.INVALID_PLAYLIST);
    }
}
