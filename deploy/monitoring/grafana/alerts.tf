locals {
  alerts = {
    backend = {
      title   = "백엔드 지표 수집 중단", duration = "3m", threshold = 1, op = "lt"
      expr    = "max(last_over_time(up{${local.scope},job=\"musicpets-backend\"}[2m])) or vector(0)"
      summary = "백엔드와 Alloy의 상태, Grafana Cloud 전송 연결을 확인하세요."
    }
    errors = {
      title   = "API 서버 오류 증가", duration = "5m", threshold = 0.05, op = "gt"
      expr    = "(sum(rate(http_server_requests_seconds_count{${local.api},status=~\"5..\"}[5m])) / sum(rate(http_server_requests_seconds_count{${local.api}}[5m])) and sum(increase(http_server_requests_seconds_count{${local.api},status=~\"5..\"}[5m])) >= 5) or vector(0)"
      summary = "최근 5분의 5xx 오류가 5건 이상이고 오류 비율이 5%를 넘는 상태가 지속됩니다."
    }
    memory = {
      title   = "EC2 가용 메모리 부족", duration = "10m", threshold = 134217728, op = "lt"
      expr    = "min(node_memory_MemAvailable_bytes{${local.scope}})"
      summary = "가용 메모리가 10분간 128MiB 아래입니다. 컨테이너별 메모리 사용량을 확인하세요."
    }
  }
}

resource "grafana_rule_group" "musicpets" {
  name             = "MusicPets 운영"
  folder_uid       = grafana_folder.musicpets.uid
  interval_seconds = 60

  dynamic "rule" {
    for_each = local.alerts
    content {
      name           = rule.value.title
      uid            = "musicpets-${rule.key}"
      condition      = "B"
      for            = rule.value.duration
      no_data_state  = "OK"
      exec_err_state = "Error"
      labels         = { service = "musicpets", environment = "production" }
      annotations    = { summary = rule.value.summary }
      notification_settings {
        contact_point = grafana_contact_point.discord.name
      }
      data {
        ref_id         = "A"
        datasource_uid = data.grafana_data_source.metrics.uid
        relative_time_range {
          from = 600
          to   = 0
        }
        model = jsonencode({ refId = "A", datasource = local.ds, expr = rule.value.expr, instant = true, range = false })
      }
      data {
        ref_id         = "B"
        datasource_uid = "__expr__"
        relative_time_range {
          from = 0
          to   = 0
        }
        model = jsonencode({
          refId      = "B", type = "threshold", expression = "A", datasource = { type = "__expr__", uid = "__expr__" },
          conditions = [{ type = "query", evaluator = { type = rule.value.op, params = [rule.value.threshold] }, operator = { type = "and" }, query = { params = ["B"] }, reducer = { type = "last", params = [] } }]
        })
      }
    }
  }
}
