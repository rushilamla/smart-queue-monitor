"""Optional desktop comparison. Never receives website uploads."""
import json
import sys
import os
sys.path.insert(0, ".local/forecast-deps")
os.environ["OMP_NUM_THREADS"] = "1"
import numpy as np
import xgboost as xgb
import lightgbm as lgb


def measure(block):
    train, test = block["train"], block["test"]
    def arrays(rows):
        return np.array([r["x"] for r in rows]), np.array([r["y"] for r in rows])
    x, y = arrays(train)
    xt, yt = arrays(test)
    floor = 0
    if x.shape[1] == 9:
        floor = xt[:, -1]
        x, xt = x[:, :-1], xt[:, :-1]
    settings = dict(n_estimators=60, learning_rate=0.08, max_depth=4,
                    random_state=147, n_jobs=1, verbosity=0)
    models = {"XGBoost": xgb.XGBRegressor(**settings),
              "LightGBM": lgb.LGBMRegressor(**{**settings, "verbosity": -1}, num_leaves=16)}
    scores = {}
    for name, model in models.items():
        model.fit(x, y)
        prediction = (model.booster_.predict(xt, num_threads=1) if name == "LightGBM"
                      else model.predict(xt))
        scores[name] = round(float(np.mean(np.abs(yt - np.maximum(floor, prediction)))), 4)
    return scores


blocks = json.load(sys.stdin)
print(json.dumps({"versions": [xgb.__version__, lgb.__version__],
                  "scores": [measure(block) for block in blocks]}))
