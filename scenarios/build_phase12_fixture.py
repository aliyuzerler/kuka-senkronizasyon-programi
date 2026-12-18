"""Rebuild the illustrative part/grip fixture from pinned reference poses."""
import json
import math
import sys
from pathlib import Path

import pinocchio as pin
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "core" / "kinematics"))
import reference_service as reference


def yaw(angle):
    c, s = math.cos(angle), math.sin(angle)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def main():
    model, frame_id = reference.load_model()
    layout_bytes = reference.LAYOUT_PATH.read_bytes()
    import hashlib
    if hashlib.sha256(layout_bytes).hexdigest() != reference.LAYOUT_SHA256:
        raise ValueError("reference_layout_hash_mismatch")
    layout = json.loads(layout_bytes)
    part = pin.SE3(yaw(math.pi / 6), np.array([0.0, 0.0, 0.6]))
    targets = [
        [0.10, -0.50, 0.70, 0.10, 0.40, 0.20],
        [0.15, -0.45, 0.65, -0.05, 0.45, 0.15],
        [0.05, -0.55, 0.75, 0.05, 0.35, 0.25],
        [0.20, -0.48, 0.68, -0.10, 0.42, 0.10],
        [0.00, -0.52, 0.72, 0.12, 0.38, 0.18],
        [-0.08, -0.46, 0.66, -0.08, 0.44, 0.22],
    ]
    grips = []
    for item, target in zip(layout["robots"], targets):
        base = pin.SE3(yaw(item["baseYawRadians"]), np.array(item["baseTranslationM"]))
        world_tcp = base * reference.fk(model, frame_id, reference.valid_joints(model, target))
        grip = part.inverse() * world_tcp
        seed = [q + 0.005 * (1 if axis % 2 == 0 else -1) for axis, q in enumerate(target)]
        grips.append({"robotId": item["id"], "partToTcp": reference.pose_json(grip), "seedRadians": seed})
    fixture = {"schemaVersion": 1, "command": "coordinate_reference_part", "modelId": reference.MODEL_ID,
               "layoutSha256": reference.LAYOUT_SHA256, "robotCount": 6,
               "worldToPart": reference.pose_json(part), "grips": grips, "calibrationError": None}
    output = ROOT / "scenarios" / "phase12-reference-part.json"
    output.write_text(json.dumps(fixture, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(output)


if __name__ == "__main__":
    main()
