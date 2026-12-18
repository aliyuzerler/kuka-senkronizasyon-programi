"""Exercise Start Menu and Desktop shortcuts with an isolated install."""

import os
import subprocess
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "releases" / "MultiRobotStudio-0.1.0-win-x64"
TARGET = Path(os.environ["LOCALAPPDATA"]) / ("MultiRobotStudioPhase19Shortcut-" + uuid.uuid4().hex[:8])
SHORTCUT_NAME = "Multi Robot Studio (Simulasyon).lnk"
START_SHORTCUT = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs" / SHORTCUT_NAME
DESKTOP_DIR = Path(subprocess.run(["powershell.exe", "-NoProfile", "-Command", "[Environment]::GetFolderPath('Desktop')"],
                                  check=True, capture_output=True, text=True).stdout.strip())
DESKTOP_SHORTCUT = DESKTOP_DIR / SHORTCUT_NAME


def run(path, *args):
    result = subprocess.run(["powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(path), *args],
                            check=False)
    if result.returncode:
        raise RuntimeError(f"{path.name} failed: {result.returncode}")


def main():
    if START_SHORTCUT.exists() or DESKTOP_SHORTCUT.exists() or TARGET.exists():
        raise RuntimeError("Test would overwrite an existing shortcut or installation")
    run(SOURCE / "Install-Studio.ps1", "-Destination", str(TARGET))
    try:
        assert TARGET.is_dir()
        script = ("$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:MRS_SHORTCUT_TEST_PATH); "
                  "Write-Output $s.TargetPath; Write-Output $s.IconLocation")
        for shortcut in (START_SHORTCUT, DESKTOP_SHORTCUT):
            assert shortcut.is_file(), shortcut
            result = subprocess.run(["powershell.exe", "-NoProfile", "-Command", script],
                                    check=True, capture_output=True, text=True,
                                    env={**os.environ, "MRS_SHORTCUT_TEST_PATH": str(shortcut)})
            target, icon_location = result.stdout.strip().splitlines()
            expected = (TARGET / "START-STUDIO.cmd").resolve()
            expected_icon = (TARGET / "release/assets/robot-studio.ico").resolve()
            assert Path(target).resolve() == expected, (target, expected)
            assert Path(icon_location.rsplit(",", 1)[0]).resolve() == expected_icon, (icon_location, expected_icon)
        print("PASS Start Menu and Desktop shortcuts target installed launcher and robot icon", flush=True)
    finally:
        if TARGET.exists():
            run(TARGET / "Uninstall-Studio.ps1", "-Destination", str(TARGET))
    assert not TARGET.exists() and not START_SHORTCUT.exists() and not DESKTOP_SHORTCUT.exists()
    print("PASS both shortcuts and isolated installation removed", flush=True)


if __name__ == "__main__":
    main()
