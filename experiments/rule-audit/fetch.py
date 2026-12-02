"""Downloads five public datasets as CSV into .local/datasets (ignored by git; delete when done).
Nothing is written outside the repository folder."""
import io, urllib.request
from pathlib import Path

import pandas as pd
from sklearn.datasets import load_iris

out = Path(__file__).resolve().parents[2] / ".local" / "datasets"
out.mkdir(parents=True, exist_ok=True)

RAW = "https://raw.githubusercontent.com/"
ADULT = ["age", "workclass", "fnlwgt", "education", "education-num", "marital-status", "occupation",
         "relationship", "race", "sex", "capital-gain", "capital-loss", "hours-per-week",
         "native-country", "income"]


def get(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=120) as r:
        return r.read()


def save(name: str, frame: pd.DataFrame) -> None:
    frame.to_csv(out / f"{name}.csv", index=False)
    print(f"{name}: {len(frame)} rows x {frame.shape[1]} columns")


iris = load_iris(as_frame=True).frame
iris["species"] = iris.pop("target").map(dict(enumerate(load_iris().target_names)))
save("iris", iris)
save("titanic", pd.read_csv(io.BytesIO(get(RAW + "datasciencedojo/datasets/master/titanic.csv"))))
save("telco", pd.read_csv(io.BytesIO(get(RAW + "IBM/telco-customer-churn-on-icp4d/master/data/Telco-Customer-Churn.csv"))))
save("adult", pd.read_csv(io.BytesIO(get(RAW + "jbrownlee/Datasets/master/adult-all.csv")), header=None, names=ADULT))
# California housing ships with scikit-learn's downloader; fetch it into the same folder
from sklearn.datasets import fetch_california_housing
save("california", fetch_california_housing(as_frame=True, data_home=out / "_cache").frame)
