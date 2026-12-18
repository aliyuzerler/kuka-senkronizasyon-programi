"""Build a self-contained, offline Windows ZIP with install/uninstall scripts."""

import hashlib
import json
import os
import shutil
import subprocess
import sys
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DESKTOP = ROOT / "apps" / "desktop"
NAME = "MultiRobotStudio-0.1.0-win-x64"
ARCHIVE_NAME = NAME + "-r6"
OUTPUT = ROOT / "releases"
STAGE = OUTPUT / NAME
ARCHIVE = OUTPUT / (ARCHIVE_NAME + ".zip")
CRITICAL = (
    "Install-Studio.ps1",
    "Uninstall-Studio.ps1",
    "START-STUDIO.cmd",
    "release/assets/robot-studio.ico",
    "release/assets/robot-studio.png",
    "runtime/electron/electron.exe",
    "apps/desktop/main.cjs",
    "apps/desktop/preload.cjs",
    "apps/desktop/dist/index.html",
    "apps/desktop/node_modules/sql.js/dist/sql-wasm.wasm",
    "core/build-ninja/mrs_core.exe",
    "core/build-phase18-clean/eigen_fk_cli.exe",
    ".pixi/envs/default/python.exe",
    "models/reference/kr6r900sixx.urdf",
    "scenarios/phase08-reference-cell.json",
    "scenarios/phase18-reference-six.json",
)
SCENARIOS = (
    "phase08-reference-cell.json", "phase08-reference-joint-trace.json",
    "phase11-reference-paths.json", "phase12-reference-part.json",
    "phase13-grip-fixture.json", "phase18-reference-six.json",
)
RUNTIME_MODULES = ("sql.js", "yauzl", "pend")


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def copy_file(source, relative):
    if not source.is_file():
        raise FileNotFoundError(source)
    dest = STAGE / relative
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, dest)


def copy_tree(source, relative):
    if not source.is_dir():
        raise FileNotFoundError(source)
    shutil.copytree(source, STAGE / relative)


def installed_npm_components():
    result = subprocess.run(["pnpm.cmd", "list", "--prod", "--depth", "Infinity", "--json"],
                            cwd=DESKTOP, text=True, encoding="utf-8", capture_output=True, check=True)
    graph = json.loads(result.stdout)[0]["dependencies"]
    unique = {}

    def visit(dependencies):
        for name, node in dependencies.items():
            unique[name] = node
            visit(node.get("dependencies", {}))

    visit(graph)
    components = []
    for name, node in sorted(unique.items()):
        path = Path(node["path"])
        if not (path / "package.json").is_file():
            if name.startswith("@types/"):
                continue  # Type-only dependency is not present in the release or bundle.
            raise FileNotFoundError("Production package metadata unavailable: " + name)
        package = json.loads((path / "package.json").read_text(encoding="utf-8"))
        license_name = package.get("license")
        if not isinstance(license_name, str) or not license_name:
            raise ValueError("Missing npm license metadata: " + name)
        component = {"type": "library", "name": name, "version": node["version"],
                     "bom-ref": "npm:" + name + "@" + node["version"],
                     "licenses": [{"license": {"name": license_name}}],
                     "properties": [{"name": "studio:origin", "value": "pnpm production graph"}]}
        if name.startswith("@types/"):
            component["scope"] = "optional"
        components.append(component)
        notice_dir = STAGE / "licenses" / "npm" / name.replace("/", "__").replace("@", "at-")
        notice_dir.mkdir(parents=True, exist_ok=True)
        for file in path.iterdir():
            if file.is_file() and file.name.upper().startswith(("LICENSE", "NOTICE", "COPYING")):
                shutil.copy2(file, notice_dir / file.name)
    return components


def installed_conda_components():
    components = []
    for path in sorted((ROOT / ".pixi" / "envs" / "default" / "conda-meta").glob("*.json")):
        package = json.loads(path.read_text(encoding="utf-8"))
        license_name = package.get("license")
        if not isinstance(license_name, str) or not license_name:
            raise ValueError("Missing conda license metadata: " + package["name"])
        components.append({"type": "library", "name": package["name"], "version": package["version"],
                           "bom-ref": "conda:" + package["name"] + "@" + package["version"],
                           "licenses": [{"license": {"name": license_name}}],
                           "properties": [{"name": "studio:origin", "value": "bundled pixi environment"}]})
    return components


def write_sbom():
    components = installed_npm_components() + installed_conda_components()
    electron = json.loads((DESKTOP / "node_modules" / "electron" / "package.json").read_text(encoding="utf-8"))
    components.append({"type": "application", "name": "electron", "version": electron["version"],
                       "bom-ref": "npm:electron@" + electron["version"],
                       "licenses": [{"license": {"name": electron["license"]}}],
                       "properties": [{"name": "studio:origin", "value": "bundled Electron runtime"}]})
    bom = {"bomFormat": "CycloneDX", "specVersion": "1.5", "serialNumber": "urn:uuid:" + str(uuid.uuid4()),
           "version": 1, "metadata": {"timestamp": datetime.now(timezone.utc).isoformat(),
             "component": {"type": "application", "name": "Multi Robot Studio", "version": "0.1.0"}},
           "components": components}
    (STAGE / "SBOM.cdx.json").write_text(json.dumps(bom, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return len(components)


def copy_release_files():
    print("Copying Electron and compiled UI", flush=True)
    copy_tree(DESKTOP / "node_modules" / "electron" / "dist", "runtime/electron")
    copy_tree(DESKTOP / "dist", "apps/desktop/dist")
    copy_file(DESKTOP / "package.json", "apps/desktop/package.json")
    for source in DESKTOP.glob("*.cjs"):
        if source.name not in {"desktop-integration.cjs", "phase17-integration.cjs", "phase16-benchmark.cjs", "create-sample-archives.cjs"}:
            copy_file(source, "apps/desktop/" + source.name)
    for name in RUNTIME_MODULES:
        if name == "pend":
            source = DESKTOP / "node_modules" / ".pnpm" / "pend@1.2.0" / "node_modules" / "pend"
        else:
            source = (DESKTOP / "node_modules" / name).resolve()
        copy_tree(source, "apps/desktop/node_modules/" + name)
    print("Copying offline Python/MuJoCo environment", flush=True)
    shutil.copytree(ROOT / ".pixi" / "envs" / "default", STAGE / ".pixi/envs/default",
                    ignore=shutil.ignore_patterns("conda-meta"))
    for area in ("kinematics", "planning", "physics", "verification"):
        for source in (ROOT / "core" / area).glob("*.py"):
            copy_file(source, "core/" + area + "/" + source.name)
    copy_file(ROOT / "core" / "build-phase18-clean" / "mrs_core.exe", "core/build-ninja/mrs_core.exe")
    copy_file(ROOT / "core" / "build-phase18-clean" / "eigen_fk_cli.exe", "core/build-phase18-clean/eigen_fk_cli.exe")
    copy_file(ROOT / "models" / "reference" / "kr6r900sixx.urdf", "models/reference/kr6r900sixx.urdf")
    copy_file(ROOT / "models" / "fixtures" / "phase08-drop.xml", "models/fixtures/phase08-drop.xml")
    for name in SCENARIOS:
        copy_file(ROOT / "scenarios" / name, "scenarios/" + name)
    for name in ("START-STUDIO.cmd", "DENE-FAZ18.cmd", "INSTALL-STUDIO.cmd", "UNINSTALL-STUDIO.cmd"):
        copy_file(ROOT / "release" / name if name != "DENE-FAZ18.cmd" else ROOT / name, name)
    for name in ("Install-Studio.ps1", "Uninstall-Studio.ps1"):
        copy_file(ROOT / "release" / name, name)
    for name in ("robot-studio.ico", "robot-studio.png"):
        copy_file(ROOT / "release" / "assets" / name, "release/assets/" + name)
    for name in ("FAZ-19-KULLANIM.md", "FAZ-19-SURUM-NOTLARI.md"):
        copy_file(ROOT / "docs" / name, "docs/" + name)
    copy_file(ROOT / "pixi.lock", "pixi.lock")
    copy_file(ROOT / "apps" / "desktop" / "pnpm-lock.yaml", "pnpm-lock.yaml")


def finalize():
    print("Generating SBOM and manifest", flush=True)
    count = write_sbom()
    critical = {name: digest(STAGE / name) for name in CRITICAL}
    manifest = {"schemaVersion": 1, "productId": "multi-robot-studio-simulation",
                "version": "0.1.0", "platform": "win-x64", "mode": "simulation",
                "maxRobots": 6, "motionEnabled": False, "robotWriteEnabled": False,
                "criticalSha256": critical, "sbom": "SBOM.cdx.json", "sbomComponents": count}
    (STAGE / "release-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Compressing Windows release ZIP", flush=True)
    with zipfile.ZipFile(ARCHIVE, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as archive:
        for base, dirs, files in os.walk(STAGE):
            if Path(base).is_relative_to(STAGE / "core"):
                dirs[:] = [directory for directory in dirs if directory != "__pycache__"]
            dirs.sort()
            for file in sorted(files):
                if Path(base).is_relative_to(STAGE / "core") and file.endswith(".pyc"):
                    continue
                path = Path(base) / file
                archive.write(path, arcname=(Path(NAME) / path.relative_to(STAGE)).as_posix())
    checksum = digest(ARCHIVE)
    (OUTPUT / (ARCHIVE_NAME + ".zip.sha256")).write_text(checksum + "  " + ARCHIVE.name + "\n", encoding="ascii")
    print(json.dumps({"archive": str(ARCHIVE), "bytes": ARCHIVE.stat().st_size,
                      "sha256": checksum, "sbomComponents": count}), flush=True)


def build():
    if sys.platform != "win32":
        raise RuntimeError("Windows bundle can only be built on Windows")
    OUTPUT.mkdir(exist_ok=True)
    if "--resume" in sys.argv[1:]:
        if not STAGE.is_dir() or ARCHIVE.exists() or any(not (STAGE / name).is_file() for name in CRITICAL):
            raise FileNotFoundError("Incomplete or already archived release stage")
        print("Resuming existing release stage", flush=True)
    else:
        if STAGE.exists() or ARCHIVE.exists():
            raise FileExistsError("Release target exists; choose a new version or inspect the existing output")
        STAGE.mkdir()
        copy_release_files()
    finalize()


if __name__ == "__main__":
    build()
