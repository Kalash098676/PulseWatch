"""Run:  python -m unittest"""

import unittest

import numpy as np

from models import analyse, baseline_detect, forest_detect, train_forest


def normal_checks(rng, count, hour):
    return [[float(rng.integers(65, 135)), 5000, hour] for _ in range(count)]


class ModelTests(unittest.TestCase):
    def setUp(self):
        self.rng = np.random.default_rng(1)

    def test_baseline_waits_for_enough_checks(self):
        self.assertFalse(baseline_detect(normal_checks(self.rng, 9, 10), [9000, 5000, 10])[0])
        self.assertTrue(baseline_detect(normal_checks(self.rng, 50, 10), [9000, 5000, 10])[0])

    def test_forest_starts_at_100_checks(self):
        point = [100, 5000, 10]
        self.assertEqual(analyse(normal_checks(self.rng, 99, 10), point)["model"], "baseline")
        self.assertEqual(analyse(normal_checks(self.rng, 100, 10), point)["model"], "isolation-forest")

    def test_an_hour_never_seen_before_is_not_unusual(self):
        # Regression: nearly every normal check was flagged when the hour changed.
        forest = train_forest(normal_checks(self.rng, 500, 10))
        flags = [forest_detect(forest, check)[0] for check in normal_checks(self.rng, 200, 11)]
        self.assertLess(np.mean(flags), 0.08)

    def test_slow_and_small_responses_are_caught(self):
        history = normal_checks(self.rng, 300, 10)
        self.assertTrue(analyse(history, [1200, 5000, 11])["isAnomaly"])
        self.assertTrue(analyse(history, [100, 900, 11])["isAnomaly"])


if __name__ == "__main__":
    unittest.main()
