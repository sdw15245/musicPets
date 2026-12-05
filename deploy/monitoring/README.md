# MusicPets 운영 모니터링

EC2에서 Alloy가 30초마다 Spring Boot의 내부 `/actuator/prometheus`를 읽고, 60초마다 호스트와 Redis를 조회합니다. 선별한 지표를 Grafana Cloud의 Prometheus Remote Write 주소로 전송합니다. 공개 API 도메인에서 지표 주소를 요청하면 404가 정상입니다.

## 수집기

운영 서버의 `/opt/musicpets/deploy/monitoring`에 `compose.yaml`과 `config.alloy`를 두고 같은 디렉터리에서 아래 명령을 실행합니다. `.env.example`을 참고해 `.env`에 Remote Write URL, 숫자 Username, 토큰 파일의 절대 경로를 지정합니다. 토큰 파일에는 해당 스택의 `metrics:write` 토큰만 저장하고 소유자만 읽도록 설정합니다.

```sh
sudo docker compose config --quiet
sudo docker compose up -d
sudo docker compose ps
sudo docker compose logs --tail 30 alloy
```

수집기는 기존 운영 Compose 네트워크에 연결됩니다. 메모리 상한은 160MiB입니다. 수집을 중단할 때는 이 디렉터리에서 `sudo docker compose stop alloy`를 실행합니다.

## 대시보드와 Discord 알림

`grafana/`에서 Terraform을 실행합니다. `GRAFANA_URL`은 스택 URL, `GRAFANA_AUTH`는 데이터 소스 조회와 폴더·대시보드·알림 규칙·연락처 생성 권한을 가진 Grafana 서비스 계정 토큰입니다. `TF_VAR_prometheus_name`에는 스택의 Prometheus 데이터 소스 이름을, `TF_VAR_discord_webhook`에는 운영 채널의 웹훅 주소를 지정합니다. Windows에서는 `enter-credentials.ps1`로 두 토큰과 웹훅을 입력할 수 있습니다. 입력값은 현재 Windows 사용자 키로 암호화되어 사용자 프로필에 저장됩니다.

1. Grafana Explore에서 `up{service="musicpets",environment="production",job="musicpets-backend"}`의 최근 값이 1인지 확인합니다.
2. 운영자만 접근할 수 있는 디렉터리에 Terraform 상태를 보관합니다. 상태와 백업에는 웹훅 주소가 포함될 수 있습니다. `terraform init`, `terraform plan`, `terraform apply` 순서로 적용합니다.
3. Grafana의 **MusicPets 운영 → MusicPets 서비스 상태**에서 API 응답 시간, 분석 처리, Redis, DB 연결 풀, JVM과 EC2 지표를 확인합니다. 요청이 있어야 집계되는 패널은 처음에 비어 있을 수 있습니다.
4. **Alerting → Contact points → MusicPets 운영 알림**의 테스트 기능으로 대상 Discord 채널에서 수신을 확인합니다.

백엔드 지표 중단이 3분간 지속되거나, 최근 5분간 API 5xx가 5건 이상이고 오류율 5% 초과가 5분간 지속되거나, EC2 가용 메모리가 10분간 128MiB 미만이면 알림을 보냅니다. 수집기 자체가 꺼지면 마지막 표본의 2분 유효 구간이 지난 뒤 백엔드 중단 판정이 시작됩니다.
