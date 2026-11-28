# __init__.py: package marker and the pinned constants shared by the pipeline modules.
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
OUT_DIR = ROOT / "web" / "public" / "data"
CONTROL_FIXTURE = ROOT / "contracts" / "fixtures" / "valid" / "QU1001.json"

SOURCE_REPO = "open-quipu/quipus"
SOURCE_COMMIT = "3b88bc3ed15bf18b404a89337156ab82695c0031"
SOURCE_BASE_URL = f"https://raw.githubusercontent.com/{SOURCE_REPO}/{SOURCE_COMMIT}"

# SHA-256 of each source file at SOURCE_COMMIT, pinned in-repo so a tampered SHA256SUMS cannot vouch for itself.
PINNED_SHA256 = {
    "medium/quipus.sqlite": "68e521b04b7e2b97e17e0615b3e3f497d7a3ba9e4dbf9a83e755535ba4128404",
    "large/csv/okr_ascher_color_dc.csv": "4ef0e8314bb6517f219776de06156a4f7a0df5c3c882bc27c00e2df653d213d0",
}
