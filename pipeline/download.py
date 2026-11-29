# download.py: fetches the Medium database and the Ascher color table from the pinned commit
# into data/ and verifies each file against SHA256SUMS and the SHA-256 values pinned in the repo.
# Idempotent; fails on any hash mismatch.
import hashlib
import urllib.request
from pathlib import Path

from . import DATA_DIR, PINNED_SHA256, SOURCE_BASE_URL

SUMS_NAME = "SHA256SUMS"
FILES = ("medium/quipus.sqlite", "large/csv/okr_ascher_color_dc.csv")


class HashMismatch(RuntimeError):
    """A downloaded or cached file does not match its published SHA-256."""


def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def parse_sums(text):
    """Parse `sha256sum` output into {relative path: hex digest}."""
    sums = {}
    for line in text.splitlines():
        parts = line.strip().split(None, 1)
        if len(parts) == 2:
            sums[parts[1].lstrip("*").strip()] = parts[0].lower()
    return sums


def _fetch(url, dest, timeout=120):
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    with urllib.request.urlopen(url, timeout=timeout) as resp, open(part, "wb") as out:
        while chunk := resp.read(1 << 20):
            out.write(chunk)
    return part


def download(data_dir=DATA_DIR, base_url=SOURCE_BASE_URL, files=FILES, pinned=PINNED_SHA256):
    """Download what is missing, verify everything, return {path: sha256}. Raises HashMismatch."""
    data_dir = Path(data_dir)
    sums_part = _fetch(f"{base_url}/{SUMS_NAME}", data_dir / SUMS_NAME)
    sums_part.replace(data_dir / SUMS_NAME)
    sums = parse_sums((data_dir / SUMS_NAME).read_text(encoding="utf-8"))
    verified = {}
    for rel in files:
        if rel not in sums:
            raise HashMismatch(f"{rel}: not listed in {SUMS_NAME}")
        if rel not in pinned:
            raise HashMismatch(f"{rel}: no pinned SHA-256 in the repo")
        if sums[rel] != pinned[rel]:
            raise HashMismatch(f"{rel}: {SUMS_NAME} says {sums[rel]}, pinned {pinned[rel]}")
        dest = data_dir / rel
        if dest.exists() and sha256_of(dest) == sums[rel]:
            verified[rel] = sums[rel]
            continue
        part = _fetch(f"{base_url}/{rel}", dest)
        got = sha256_of(part)
        if got != sums[rel]:
            part.unlink()
            raise HashMismatch(f"{rel}: expected {sums[rel]}, got {got}")
        part.replace(dest)
        verified[rel] = got
    return verified
