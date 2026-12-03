package com.example.demo.user;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class UserTest {
    @Test
    void publicNamePrefersNicknameThenDisplayNameAndNeverExposesTheSpotifyId() {
        User user = new User("spotify-account-name", null, " ");
        assertThat(user.publicName()).isEqualTo(User.UNNAMED).doesNotContain("spotify-account-name");

        User named = new User("spotify-account-name", null, "표시 이름");
        assertThat(named.publicName()).isEqualTo("표시 이름");
        named.editProfile("별명");
        assertThat(named.publicName()).isEqualTo("별명");
    }
}
