# __init__.py: package marker and the pinned constants shared by the pipeline modules.
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
OUT_DIR = ROOT / "web" / "public" / "data"
CONTROL_FIXTURE = ROOT / "contracts" / "fixtures" / "valid" / "QU1001.json"

SOURCE_REPO = "open-quipu/quipus"
SOURCE_COMMIT = "3b88bc3ed15bf18b404a89337156ab82695c0031"
SOURCE_BASE_URL = f"https://raw.githubusercontent.com/{SOURCE_REPO}/{SOURCE_COMMIT}"
