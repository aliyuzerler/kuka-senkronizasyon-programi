"""Offline part-to-TCP transforms in a pinned illustrative reference cell."""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
import pinocchio as pin

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "kinematics"))
import reference_service as reference


def yaw_pose(translation, angle):
    c, s = math.cos(angle), math.sin(angle)
    return pin.SE3(np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]), np.array(translation, dtype=float))


def target_in_base(world_to_base, world_to_part, part_to_tcp):
    return world_to_base.inverse() * world_to_part * part_to_tcp


def pose_error(expected, actual):
    return {"positionM": float(np.linalg.norm(actual.translation - expected.translation)),
            "orientationRad": float(np.linalg.norm(pin.log3(expected.rotation.T @ actual.rotation)))}


def validate(request):
    if not isinstance(request, dict) or set(request) != {"schemaVersion", "command", "modelId", "layoutSha256",
                                                  "robotCount", "worldToPart", "grips", "calibrationError"} or \
            type(request["schemaVersion"]) is not int or request["schemaVersion"] != 1 or \
            request["command"] != "coordinate_reference_part" or request["modelId"] != reference.MODEL_ID or \
            request["layoutSha256"] != reference.LAYOUT_SHA256:
        raise ValueError("invalid_geometry_contract")
    count = request["robotCount"]
    if type(count) is not int or not 2 <= count <= 6 or not isinstance(request["grips"], list) or len(request["grips"]) != count:
        raise ValueError("invalid_geometry_count")
    reference.parse_pose(request["worldToPart"])
    for index, item in enumerate(request["grips"]):
        if not isinstance(item, dict) or set(item) != {"robotId", "partToTcp", "seedRadians"} or item["robotId"] != f"R{index + 1:02d}":
            raise ValueError("invalid_grip_identity")
        reference.parse_pose(item["partToTcp"])
        reference.finite_vector(item["seedRadians"], 6)
    error = request["calibrationError"]
    if error is not None:
        if not isinstance(error, dict) or set(error) != {"robotId", "worldTranslationM", "yawRadians"} or \
                error["robotId"] not in [f"R{index + 1:02d}" for index in range(count)]:
            raise ValueError("invalid_calibration_error")
        shift = reference.finite_vector(error["worldTranslationM"], 3)
        angle = error["yawRadians"]
        if np.linalg.norm(shift) > 0.05 or type(angle) not in (int, float) or not math.isfinite(angle) or abs(angle) > 0.1:
            raise ValueError("invalid_calibration_error")
    return request


def load_layout():
    layout_bytes = reference.LAYOUT_PATH.read_bytes()
    if hashlib.sha256(layout_bytes).hexdigest() != reference.LAYOUT_SHA256:
        raise ValueError("reference_layout_hash_mismatch")
    layout = json.loads(layout_bytes)
    if layout.get("schemaVersion") != 1 or layout.get("kind") != "illustrative_cell_layout" or \
            len(layout.get("robots", [])) != 6 or [item.get("id") for item in layout["robots"]] != [f"R{i:02d}" for i in range(1, 7)]:
        raise ValueError("invalid_reference_layout")
    return layout


def handle(request):
    validate(request)
    model, frame_id = reference.load_model()
    layout = load_layout()
    part = reference.parse_pose(request["worldToPart"])
    error = request["calibrationError"]
    robots = []
    for item, grip_input in zip(layout["robots"][:request["robotCount"]], request["grips"]):
        base_translation = reference.finite_vector(item["baseTranslationM"], 3)
        base_yaw = item["baseYawRadians"]
        if type(base_yaw) not in (int, float) or not math.isfinite(base_yaw):
            raise ValueError("invalid_reference_layout")
        nominal_base = yaw_pose(base_translation, base_yaw)
        grip = reference.parse_pose(grip_input["partToTcp"])
        desired_world = part * grip
        target_base = target_in_base(nominal_base, part, grip)
        solved = reference.solve_ik(model, frame_id, target_base, grip_input["seedRadians"])
        if solved["status"] != "solved":
            raise ValueError(f"ik_{solved['status']}_{item['id']}")
        q = reference.valid_joints(model, solved["jointRadians"])
        achieved_base = reference.fk(model, frame_id, q)
        nominal_world = nominal_base * achieved_base
        shift = np.zeros(3)
        yaw_error = 0.0
        if error is not None and error["robotId"] == item["id"]:
            shift = reference.finite_vector(error["worldTranslationM"], 3)
            yaw_error = error["yawRadians"]
        perturbed_base = yaw_pose(base_translation + shift, base_yaw + yaw_error)
        perturbed_world = perturbed_base * achieved_base
        robots.append({"robotId": item["id"], "baseWorldPose": reference.pose_json(nominal_base),
                       "partToTcp": reference.pose_json(grip), "targetBaseToTcp": reference.pose_json(target_base),
                       "desiredWorldToTcp": reference.pose_json(desired_world), "jointRadians": q.tolist(),
                       "nominalWorldToTcp": reference.pose_json(nominal_world),
                       "nominalError": pose_error(desired_world, nominal_world),
                       "perturbedWorldToTcp": reference.pose_json(perturbed_world),
                       "perturbedError": pose_error(desired_world, perturbed_world)})
    return {"schemaVersion": 1, "mode": "reference_simulation", "source": "illustrative_part_geometry",
            "modelId": reference.MODEL_ID, "modelSha256": reference.MODEL_SHA256,
            "layoutSha256": reference.LAYOUT_SHA256, "robotCount": request["robotCount"],
            "worldToPart": reference.pose_json(part), "calibrationError": error, "robots": robots}


def main():
    try:
        line = sys.stdin.readline(65537)
        if not line or len(line) > 65536:
            raise ValueError("invalid_request_size")
        print(json.dumps(handle(json.loads(line)), allow_nan=False, separators=(",", ":")))
        return 0
    except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(json.dumps({"schemaVersion": 1, "error": str(exc)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
