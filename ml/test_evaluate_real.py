"""Run:  python -m unittest"""

import unittest

import numpy as np

from evaluate_real import replay, report

MINUTE = 60 * 1000


def site(count, feedback, minutes=30):
    """Generated checks with a run of 4 very slow ones every 100 checks."""
    rng = np.random.default_rng(1)
    checks, alerts = [], []
    for i in range(count):
        slow = i >= 200 and i % 100 < 4
        time = i * minutes * MINUTE
        if slow and i % 100 == 0:
            alerts.append({"start": time, "feedback": feedback})
        ms = 1500.0 if slow else float(rng.integers(90, 110))
        checks.append({
            "time": time, "point": [ms, 5000, (time // (60 * MINUTE)) % 24],
            "ok": True, "unusual": slow, "training": not slow,
        })
    return {"checks": checks, "alerts": alerts}


class RealDataTests(unittest.TestCase):
    def test_no_scores_without_enough_data(self):
        self.assertIn("Not enough data yet", report([]))
        text = report([site(300, "real", minutes=5)])
        self.assertIn("Not enough data yet", text)
        self.assertNotIn("%", text)

    def test_no_precision_without_enough_answers(self):
        text = report([site(1000, None)])
        self.assertIn("Share", text)
        self.assertIn("Not enough answers yet", text)
        self.assertNotIn("Precision", text)

    def test_answers_become_a_comparison(self):
        text = report([site(1400, "real")])
        self.assertIn("| Baseline (mean + std) | 12 of 12 | 0 of 0 | 100.0% |", text)
        text = report([site(1400, "false")])
        self.assertIn("| Baseline (mean + std) | 0 of 0 | 12 of 12 | 0.0% |", text)

    def test_failed_and_early_checks_are_not_judged(self):
        checks = site(160, None)["checks"]
        checks[150] = {**checks[150], "ok": False, "training": False, "point": [None, None, 3]}
        flags = replay(checks)
        self.assertEqual(len(flags), 160)
        self.assertIsNone(flags[50])
        self.assertIsNone(flags[150])
        self.assertIsNotNone(flags[159])


if __name__ == "__main__":
    unittest.main()
