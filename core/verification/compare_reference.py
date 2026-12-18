"""Offline Pinocchio/Eigen comparison for a pinned illustrative six-arm scenario."""

import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "core" / "kinematics"))
import reference_service as reference  # noqa: E402

SCENARIO_PATH = ROOT / "scenarios" / "phase18-reference-six.json"
SCENARIO_SHA256 = "e08c8330b76b1cdc3ee70fec987ab771d65c6ba22686fd971b8c00c916cc64d1"
EIGEN_EXE = ROOT / "core" / "build-phase18-clean" / ("eigen_fk_cli.exe" if sys.platform == "win32" else "eigen_fk_cli")
POSITION_TOLERANCE_M = 1e-10
ROTATION_MATRIX_TOLERANCE = 1e-10


def load_scenario():
    raw = SCENARIO_PATH.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SCENARIO_SHA256:
        raise ValueError("scenario_hash_mismatch")
    scenario = json.loads(raw)
    if (set(scenario) != {"schemaVersion", "scenarioId", "source", "modelId", "robotCount", "units", "jointRadiansByRobot"}
            or scenario["schemaVersion"] != 1 or scenario["scenarioId"] != "phase18-reference-six"
            or scenario["source"] != "illustrative_joint_samples" or scenario["modelId"] != reference.MODEL_ID
            or scenario["robotCount"] != 6 or scenario["units"] != {"joint": "rad", "position": "m"}
            or not isinstance(scenario["jointRadiansByRobot"], list)
            or len(scenario["jointRadiansByRobot"]) != 6):
        raise ValueError("invalid_scenario")
    return scenario


def read_eigen(joints):
    if not EIGEN_EXE.is_file():
        raise FileNotFoundError("eigen_fk_cli not built")
    completed = subprocess.run([str(EIGEN_EXE)], input=" ".join(format(v, ".17g") for v in joints) + "\n",
                               text=True, capture_output=True, timeout=3, check=True)
    values = [float(part) for part in completed.stdout.split()]
    if len(values) != 12 or not all(math.isfinite(value) for value in values):
        raise ValueError("invalid_eigen_reply")
    return np.array(values[:3]), np.array(values[3:]).reshape(3, 3)


def compare(request, eigen_reader=None):
    if (not isinstance(request, dict) or set(request) != {"schemaVersion", "command", "scenarioId"}
            or type(request["schemaVersion"]) is not int or request["schemaVersion"] != 1
            or request["command"] != "compare_reference_kinematics"
            or request["scenarioId"] != "phase18-reference-six"):
        raise ValueError("invalid_comparison_request")
    scenario = load_scenario()
    model, _ = reference.load_model()
    joint_sets = [reference.valid_joints(model, joints).tolist() for joints in scenario["jointRadiansByRobot"]]
    scene = reference.handle({"schemaVersion": 1, "modelId": reference.MODEL_ID,
                              "command": "scene_samples", "robotCount": 6, "jointRadiansByRobot": joint_sets})
    reader = eigen_reader if eigen_reader is not None else read_eigen
    rows = []
    for index, joints in enumerate(joint_sets):
        fk = reference.handle({"schemaVersion": 1, "modelId": reference.MODEL_ID,
                               "command": "fk", "jointRadians": joints})["baseToTool0"]
        eigen_position, eigen_rotation = reader(joints)
        if eigen_position.shape != (3,) or eigen_rotation.shape != (3, 3) or not np.isfinite(eigen_position).all() or not np.isfinite(eigen_rotation).all():
            raise ValueError("invalid_eigen_reply")
        robot = scene["robots"][index]
        yaw = robot["baseYawRadians"]
        c, s = math.cos(yaw), math.sin(yaw)
        world_from_eigen = np.array(robot["baseTranslationM"]) + np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]) @ eigen_position
        rows.append({
            "robotId": robot["id"],
            "positionErrorM": float(np.linalg.norm(np.array(fk["translationM"]) - eigen_position)),
            "rotationMatrixError": float(np.linalg.norm(np.array(fk["rotationMatrix"]) - eigen_rotation, ord="fro")),
            "worldTcpErrorM": float(np.linalg.norm(np.array(robot["tcpWorldM"]) - world_from_eigen)),
        })
    maxima = {
        "positionErrorM": max(row["positionErrorM"] for row in rows),
        "rotationMatrixError": max(row["rotationMatrixError"] for row in rows),
        "worldTcpErrorM": max(row["worldTcpErrorM"] for row in rows),
    }
    passed = (maxima["positionErrorM"] <= POSITION_TOLERANCE_M
              and maxima["rotationMatrixError"] <= ROTATION_MATRIX_TOLERANCE
              and maxima["worldTcpErrorM"] <= POSITION_TOLERANCE_M)
    return {
        "schemaVersion": 1,
        "mode": "offline_independent_reference",
        "scenarioId": scenario["scenarioId"],
        "scenarioSha256": SCENARIO_SHA256,
        "modelId": reference.MODEL_ID,
        "modelSha256": reference.MODEL_SHA256,
        "robotCount": 6,
        "sampleCount": len(rows),
        "comparison": "Pinocchio URDF versus separate Eigen transform chain; same illustrative geometry",
        "thresholds": {"positionM": POSITION_TOLERANCE_M, "rotationMatrixFrobenius": ROTATION_MATRIX_TOLERANCE},
        "maxima": maxima,
        "rows": rows,
        "decision": "PASS" if passed else "FAIL",
        "physicalValidation": False,
    }


def main():
    try:
        line = sys.stdin.readline(4097)
        if not line or len(line) > 4096:
            raise ValueError("invalid_request_size")
        result = compare(json.loads(line))
        print(json.dumps(result, allow_nan=False, separators=(",", ":")))
        return 0 if result["decision"] == "PASS" else 3
    except (ValueError, TypeError, KeyError, json.JSONDecodeError, FileNotFoundError, subprocess.SubprocessError) as exc:
        print(json.dumps({"schemaVersion": 1, "error": str(exc)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
