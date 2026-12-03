# Build context: repository root (shared/characters.json is required).
FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /workspace/backend
COPY backend/gradlew backend/build.gradle backend/settings.gradle ./
COPY backend/gradle ./gradle
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew
COPY shared /workspace/shared
COPY backend/src ./src
# Local image builds run the tests by default. CI passes RUN_TESTS=false because
# its backend job has already run test and migrationTest on the same commit.
ARG RUN_TESTS=true
RUN --mount=type=cache,target=/root/.gradle \
    if [ "$RUN_TESTS" = "true" ]; then ./gradlew --no-daemon test bootJar; \
    else ./gradlew --no-daemon bootJar; fi

FROM eclipse-temurin:21-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 musicpets \
    && useradd --uid 10001 --gid musicpets --no-create-home musicpets
WORKDIR /app
COPY --from=build --chown=musicpets:musicpets /workspace/backend/build/libs/app.jar ./app.jar
USER musicpets
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
