package store.musicpets;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/** Spring Boot 진입점. @ConfigurationPropertiesScan으로 *Properties 자동 등록. */
@SpringBootApplication
@ConfigurationPropertiesScan
public class MusicPetsApplication {

	public static void main(String[] args) {
		SpringApplication.run(MusicPetsApplication.class, args);
	}

}
