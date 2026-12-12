import json
import unittest
from unittest.mock import patch
from report import assess, read_summary


class ResultTests(unittest.TestCase):
    def setUp(self):
        self.summary = {'state': {'testRunDurationMs': 10000}, 'metrics': {
            'successful': {'values': {'count': 1000}},
            'http_req_duration': {'values': {'p(95)': 250}, 'thresholds': {'p(95)<500': {'ok': True}}},
        }}

    def test_failed_k6_run_cannot_pass_with_fast_responses(self):
        with patch('pathlib.Path.read_text', return_value=json.dumps(self.summary)):
            self.assertTrue(read_summary('read.json')['pass'])
            self.assertFalse(read_summary('read.json', k6_exit=99)['pass'])

    def test_endpoint_threshold_failure_overrides_fast_overall_latency(self):
        self.summary['metrics']['http_req_duration{endpoint:search}'] = {
            'values': {'p(95)': 800}, 'thresholds': {'p(95)<500': {'ok': False}},
        }
        with patch('pathlib.Path.read_text', return_value=json.dumps(self.summary)):
            result = read_summary('read.json')
        self.assertFalse(result['pass'])
        self.assertEqual(result['successful_rps'], 100)

    def test_fast_rejections_are_not_successful_capacity(self):
        result = assess({'successful': 5, 'rate_limited': 95, 'server_errors': 0,
                         'other_errors': 0, 'dropped': 0, 'p95_ms': 5, 'duration_s': 10})
        self.assertFalse(result['pass'])
        self.assertEqual(result['successful_rps'], 0.5)

    def test_dropped_work_invalidates_requested_capacity(self):
        result = assess({'successful': 100, 'rate_limited': 0, 'server_errors': 0,
                         'other_errors': 0, 'dropped': 10, 'p95_ms': 100, 'duration_s': 10})
        self.assertFalse(result['pass'])

    def test_slow_valid_responses_fail_latency_goal(self):
        result = assess({'successful': 100, 'rate_limited': 0, 'server_errors': 0,
                         'other_errors': 0, 'dropped': 0, 'p95_ms': 1200, 'duration_s': 10})
        self.assertFalse(result['pass'])

    def test_only_successful_completed_requests_count(self):
        result = assess({'successful': 200, 'rate_limited': 0, 'server_errors': 0,
                         'other_errors': 0, 'dropped': 0, 'p95_ms': 200, 'duration_s': 20})
        self.assertTrue(result['pass'])
        self.assertEqual(result['successful_rps'], 10)


if __name__ == '__main__':
    unittest.main()
