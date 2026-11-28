# test_pipeline_download.py: unit tests of pipeline/download.py with a local file:// mirror (no network).
import hashlib

import pytest

from pipeline import download as dl


def make_mirror(root, files):
    root.mkdir()
    lines = []
    for rel, data in files.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_bytes(data)
        lines.append(f"{hashlib.sha256(data).hexdigest()}  {rel}")
    (root / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return root.as_uri()


FILES = {"medium/quipus.sqlite": b"medium-bytes", "large/csv/colors.csv": b"color-bytes"}


def test_parse_sums_accepts_binary_marker():
    assert dl.parse_sums("AB  a/b.txt\ncd *c.txt\n") == {"a/b.txt": "ab", "c.txt": "cd"}


def test_download_verifies_and_is_idempotent(tmp_path, monkeypatch):
    base = make_mirror(tmp_path / "mirror", FILES)
    data = tmp_path / "data"
    first = dl.download(data, base, tuple(FILES))
    assert set(first) == set(FILES)
    assert (data / "medium/quipus.sqlite").read_bytes() == FILES["medium/quipus.sqlite"]
    fetched = []
    real = dl._fetch
    monkeypatch.setattr(dl, "_fetch", lambda url, dest, timeout=120: fetched.append(url) or real(url, dest, timeout))
    assert dl.download(data, base, tuple(FILES)) == first
    assert fetched == [f"{base}/SHA256SUMS"]  # only the checksum list is refreshed


def test_hash_mismatch_fails_and_leaves_no_file(tmp_path):
    base = make_mirror(tmp_path / "mirror", FILES)
    (tmp_path / "mirror" / "medium/quipus.sqlite").write_bytes(b"tampered")
    data = tmp_path / "data"
    with pytest.raises(dl.HashMismatch):
        dl.download(data, base, tuple(FILES))
    assert not (data / "medium/quipus.sqlite").exists()
    assert not (data / "medium/quipus.sqlite.part").exists()


def test_corrupted_cache_is_replaced(tmp_path):
    base = make_mirror(tmp_path / "mirror", FILES)
    data = tmp_path / "data"
    dl.download(data, base, tuple(FILES))
    (data / "medium/quipus.sqlite").write_bytes(b"corrupt")
    dl.download(data, base, tuple(FILES))
    assert (data / "medium/quipus.sqlite").read_bytes() == FILES["medium/quipus.sqlite"]


def test_file_missing_from_sums_fails(tmp_path):
    base = make_mirror(tmp_path / "mirror", FILES)
    with pytest.raises(dl.HashMismatch):
        dl.download(tmp_path / "data", base, ("medium/other.sqlite",))
