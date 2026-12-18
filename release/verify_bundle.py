"""Verify ZIP, install into isolated LOCALAPPDATA path, run app, uninstall."""

import hashlib
import json
import os
import shutil
import subprocess
import sys
import uuid
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RELEASES = ROOT / "releases"
NAME = "MultiRobotStudio-0.1.0-win-x64"
ARCHIVE_NAME = NAME + "-r6"
ZIP = RELEASES / (ARCHIVE_NAME + ".zip")
EXTRACT = RELEASES / ("_phase19_test_extract_" + uuid.uuid4().hex[:8])
LOCAL = Path(os.environ["LOCALAPPDATA"]).resolve()
TARGET = LOCAL / ("MultiRobotStudioPhase19Test-" + uuid.uuid4().hex[:8])


def sha(path):
    result = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            result.update(block)
    return result.hexdigest()


def run(args, expected=0):
    completed = subprocess.run(args, cwd=ROOT, text=True, capture_output=True, errors="replace")
    print("COMMAND", " ".join(str(a) for a in args), flush=True)
    if completed.stdout:
        print(completed.stdout.strip(), flush=True)
    if completed.stderr:
        print(completed.stderr.strip(), flush=True)
    print("EXIT", completed.returncode, flush=True)
    if completed.returncode != expected:
        raise AssertionError("Unexpected command exit code")


def verify_manifest(root):
    manifest = json.loads((root / "release-manifest.json").read_text(encoding="utf-8"))
    assert manifest["schemaVersion"] == 1
    assert manifest["productId"] == "multi-robot-studio-simulation"
    assert manifest["mode"] == "simulation" and manifest["maxRobots"] == 6
    assert manifest["motionEnabled"] is False and manifest["robotWriteEnabled"] is False
    for relative, expected_hash in manifest["criticalSha256"].items():
        assert sha(root / relative) == expected_hash, relative
    bom = json.loads((root / "SBOM.cdx.json").read_text(encoding="utf-8"))
    assert bom["bomFormat"] == "CycloneDX" and bom["specVersion"] == "1.5"
    assert len(bom["components"]) == manifest["sbomComponents"]
    assert len(bom["components"]) >= 100
    assert all(item["licenses"][0]["license"]["name"] for item in bom["components"])
    assert (root / "runtime/electron/LICENSE").is_file()
    assert (root / "runtime/electron/LICENSES.chromium.html").is_file()
    assert (root / "licenses/npm/react/LICENSE").is_file()
    print("PASS manifest critical hashes, simulation-only capability flags, CycloneDX licenses and notices:", len(bom["components"]), "components", flush=True)


def main():
    expected_line = (RELEASES / (ARCHIVE_NAME + ".zip.sha256")).read_text(encoding="ascii").split()
    assert expected_line[1] == ZIP.name
    assert sha(ZIP) == expected_line[0]
    print("PASS ZIP SHA-256", expected_line[0], "bytes", ZIP.stat().st_size, flush=True)
    assert not EXTRACT.exists() and not TARGET.exists()
    try:
        with zipfile.ZipFile(ZIP) as archive:
            for item in archive.infolist():
                parts = Path(item.filename).parts
                assert parts and parts[0] == NAME and ".." not in parts
                if len(parts) > 1 and parts[1] == "core":
                    assert "__pycache__" not in parts and not item.filename.endswith(".pyc")
            assert archive.testzip() is None
            print("PASS ZIP CRC and contained paths:", len(archive.infolist()), "entries", flush=True)
            EXTRACT.mkdir()
            archive.extractall(EXTRACT)
        source = EXTRACT / NAME
        guide = (source / "docs/FAZ-19-KULLANIM.md").read_text(encoding="utf-8")
        assert ARCHIVE_NAME + ".zip" in guide and "../reports/" not in guide
        verify_manifest(source)
        run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
             str(source / "Install-Studio.ps1"), "-Destination", str(TARGET), "-NoShortcut"])
        verify_manifest(TARGET)
        run(["node", str(ROOT / "release" / "test_installed.cjs"), str(TARGET)])
        run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
             str(TARGET / "Uninstall-Studio.ps1"), "-Destination", str(TARGET)])
        assert not TARGET.exists()
        print("PASS isolated installation removed; test user data handled separately", flush=True)
        # A changed application file must be rejected before another installation starts.
        with (source / "apps/desktop/main.cjs").open("ab") as stream:
            stream.write(b"\n// tampered release test\n")
        tampered_target = LOCAL / ("MultiRobotStudioPhase19Tampered-" + uuid.uuid4().hex[:8])
        completed = subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                                    str(source / "Install-Studio.ps1"), "-Destination", str(tampered_target), "-NoShortcut"],
                                   cwd=ROOT, capture_output=True, text=True, errors="replace")
        assert completed.returncode != 0 and not tampered_target.exists()
        print("PASS tampered package refused before copying", flush=True)
        invalid = subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
                                  str(source / "Uninstall-Studio.ps1"), "-Destination", str(ROOT)],
                                 cwd=ROOT, capture_output=True, text=True, errors="replace")
        assert invalid.returncode != 0 and ROOT.exists()
        print("PASS uninstall rejects a target outside LOCALAPPDATA", flush=True)
    finally:
        # Keep any failed installation for inspection; remove only the verified temporary extraction.
        resolved = EXTRACT.resolve()
        if resolved.is_dir():
            if not resolved.is_relative_to(RELEASES.resolve()) or not resolved.name.startswith("_phase19_test_extract_"):
                raise RuntimeError("Unsafe temporary extraction cleanup")
            shutil.rmtree(resolved)


if __name__ == "__main__":
    main()
