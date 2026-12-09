-- 기존 행이 있으면 중단한다. 검사와 삭제 사이의 새 쓰기도 막는다.
ALTER TABLE saved_tracks ADD CONSTRAINT saved_tracks_must_be_empty CHECK (FALSE);
DROP TABLE saved_tracks;
