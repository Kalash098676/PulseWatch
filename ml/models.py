"""The two anomaly detectors, shared by detector.py (live) and evaluate.py (tests).

A check is a list: [response_time_ms, size_bytes, hour_of_day].
`history` is a list of earlier healthy checks, oldest first.
"""

import math

import numpy as np
from sklearn.ensemble import IsolationForest

BASELINE_WINDOW = 50  # rolling window: the last 50 healthy checks
BASELINE_MINIMUM = 10  # with fewer checks than this we cannot judge
Z_LIMIT = 3.0  # "unusual" means more than 3 standard deviations away
FOREST_MINIMUM = 100  # below this only the baseline is used
CONTAMINATION = 0.02  # share of training checks the forest treats as outliers


def baseline_detect(history, point):
    """Rolling mean and standard deviation (z-score)."""
    if len(history) < BASELINE_MINIMUM:
        return False, 0.0

    recent = np.array(history[-BASELINE_WINDOW:], dtype=float)[:, :2]
    mean = recent.mean(axis=0)
    # Very steady sites have almost no deviation, so a tiny change would look
    # huge. A minimum of 5% of the mean (and 5 ms / 5 bytes) prevents that.
    std = np.maximum(recent.std(axis=0), np.maximum(mean * 0.05, 5.0))

    z_time, z_size = (np.array(point[:2], dtype=float) - mean) / std
    # Being faster than usual is fine. Size is suspicious in both directions.
    score = max(z_time, abs(z_size))
    return bool(score > Z_LIMIT), float(score)


def covers_whole_day(history):
    return len({hour for _, _, hour in history}) == 24


def to_features(rows, use_hour):
    """Hour becomes a point on a circle, so 23:00 and 00:00 are neighbours."""
    if not use_hour:
        return [[time, size] for time, size, _ in rows]
    return [
        [time, size, math.sin(2 * math.pi * hour / 24), math.cos(2 * math.pi * hour / 24)]
        for time, size, hour in rows
    ]


def train_forest(history):
    """Returns the model and whether it uses the hour.

    The hour only helps when every hour has been seen. Otherwise each new hour
    of the first day would look unusual just because it is new.
    """
    use_hour = covers_whole_day(history)
    forest = IsolationForest(n_estimators=100, contamination=CONTAMINATION, random_state=42)
    return forest.fit(to_features(history, use_hour)), use_hour


def forest_detect(trained, point):
    """A negative score means the point was unusually easy to isolate."""
    forest, use_hour = trained
    score = float(forest.decision_function(to_features([point], use_hour))[0])
    return score < 0, score


def analyse(history, point, forest=None):
    """The decision used by the live app. Returns a JSON-friendly dictionary.

    The baseline always runs. Once there are enough healthy checks the forest
    runs as well, and a check is unusual if either model says so.
    """
    baseline_flag, baseline_score = baseline_detect(history, point)
    if len(history) < FOREST_MINIMUM:
        return {"isAnomaly": baseline_flag, "model": "baseline", "score": baseline_score}

    forest_flag, forest_score = forest_detect(forest or train_forest(history), point)
    if baseline_flag and not forest_flag:
        return {"isAnomaly": True, "model": "baseline", "score": baseline_score}
    return {"isAnomaly": forest_flag, "model": "isolation-forest", "score": forest_score}
