terraform {
  required_version = ">= 1.6, < 2.0"
  required_providers {
    grafana = {
      source  = "grafana/grafana"
      version = "4.53.0"
    }
  }
}

# GRAFANA_URL and GRAFANA_AUTH refer to the Grafana stack and its service account.
provider "grafana" {}

variable "prometheus_name" {
  type        = string
  description = "Grafana Cloud metrics data source name"
  default     = "grafanacloud-mintfudge261-prom"
}

variable "discord_webhook" {
  type        = string
  sensitive   = true
  description = "Discord webhook for the MusicPets operations channel"
}

data "grafana_data_source" "metrics" {
  name = var.prometheus_name
}

resource "grafana_folder" "musicpets" {
  uid   = "musicpets-operations"
  title = "MusicPets 운영"
}

resource "grafana_contact_point" "discord" {
  name = "MusicPets 운영 알림"
  discord {
    url = var.discord_webhook
  }
}

locals {
  scope = "service=\"musicpets\",environment=\"production\""
  api   = "${local.scope},uri=~\"/api/.*\""
  ds    = { type = "prometheus", uid = data.grafana_data_source.metrics.uid }
  panels = [
    { title = "API 요청량", unit = "reqps", legend = "{{method}}", query = "sum by (method) (rate(http_server_requests_seconds_count{${local.api}}[5m]))" },
    { title = "API 응답 시간 p95", unit = "s", legend = "p95", query = "histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{${local.api}}[5m])))" },
    { title = "API 서버 오류", unit = "reqps", legend = "{{status}}", query = "sum by (status) (rate(http_server_requests_seconds_count{${local.api},status=~\"5..\"}[5m]))" },
    { title = "펫 분석 완료 비율", unit = "percentunit", legend = "완료", query = "(sum(rate(musicpets_analysis_stage_seconds_count{${local.scope},stage=\"core\",outcome=\"completed\"}[15m])) or vector(0)) / sum(rate(musicpets_analysis_stage_seconds_count{${local.scope},stage=\"core\"}[15m]))" },
    { title = "분석 단계별 평균 소요 시간", unit = "s", legend = "{{stage}}", query = "sum by (stage) (rate(musicpets_analysis_stage_seconds_sum{${local.scope}}[15m])) / sum by (stage) (rate(musicpets_analysis_stage_seconds_count{${local.scope}}[15m]))" },
    { title = "외부 API 평균 응답 시간", unit = "s", legend = "{{client_name}}", query = "sum by (client_name) (rate(http_client_requests_seconds_sum{${local.scope}}[5m])) / sum by (client_name) (rate(http_client_requests_seconds_count{${local.scope}}[5m]))" },
    { title = "외부 API 오류 및 요청 제한", unit = "short", legend = "{{client_name}} · {{status}}", query = "sum by (client_name,status) (increase(http_client_requests_seconds_count{${local.scope},status!~\"[23]..\"}[10m]))" },
    { title = "음악 메타데이터 캐시 조회", unit = "ops", legend = "{{result}}", query = "sum by (result) (rate(musicpets_cache_lookups_total{${local.scope}}[5m]))" },
    { title = "Redis 메모리", unit = "bytes", legend = "사용량", query = "redis_memory_used_bytes{${local.scope}}" },
    { title = "MySQL 연결 풀", unit = "short", legend = "{{__name__}}", query = "{__name__=~\"hikaricp_connections_(active|pending|max)\",${local.scope}}" },
    { title = "EC2 CPU 사용률", unit = "percentunit", legend = "CPU", query = "1 - avg(rate(node_cpu_seconds_total{${local.scope},mode=\"idle\"}[5m]))" },
    { title = "EC2 가용 메모리", unit = "bytes", legend = "사용 가능", query = "node_memory_MemAvailable_bytes{${local.scope}}" },
    { title = "JVM 힙 사용량", unit = "bytes", legend = "힙", query = "sum(jvm_memory_used_bytes{${local.scope},area=\"heap\"})" },
    { title = "백엔드 지표 수집", unit = "short", legend = "{{instance}}", query = "up{${local.scope},job=\"musicpets-backend\"}" }
  ]
}

resource "grafana_dashboard" "musicpets" {
  folder = grafana_folder.musicpets.uid
  config_json = jsonencode({
    uid           = "musicpets-overview", title = "MusicPets 서비스 상태", tags = ["musicpets"],
    schemaVersion = 39, timezone = "browser", refresh = "1m", time = { from = "now-3h", to = "now" },
    panels = [for i, p in local.panels : {
      id          = i + 1, type = "timeseries", title = p.title, datasource = local.ds,
      gridPos     = { x = (i % 2) * 12, y = floor(i / 2) * 7, w = 12, h = 7 },
      fieldConfig = { defaults = { unit = p.unit }, overrides = [] },
      targets     = [{ refId = "A", datasource = local.ds, expr = p.query, legendFormat = p.legend, range = true }]
    }]
  })
}
