"""Offline kinematics for a pinned public reference URDF; never controls hardware."""

import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
import pinocchio as pin

MODEL_ID = "reference-kr6r900sixx"
MODEL_SHA256 = "0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520"
MODEL_PATH = Path(__file__).resolve().parents[2] / "models" / "reference" / "kr6r900sixx.urdf"
LAYOUT_PATH = Path(__file__).resolve().parents[2] / "scenarios" / "phase08-reference-cell.json"
LAYOUT_SHA256 = "af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce"
JOINT_NAMES = [f"joint_a{i}" for i in range(1, 7)]


def load_model():
    if hashlib.sha256(MODEL_PATH.read_bytes()).hexdigest() != MODEL_SHA256:
        raise ValueError("reference_model_hash_mismatch")
    # The workspace path may contain non-ASCII characters on Windows; parse the
    # already verified XML bytes instead of passing that path to urdfdom.
    model = pin.buildModelFromXML(MODEL_PATH.read_text(encoding="utf-8"))
    if model.nq != 6 or model.nv != 6 or [model.names[i] for i in range(1, 7)] != JOINT_NAMES:
        raise ValueError("reference_model_joint_mismatch")
    frame_id = model.getFrameId("tool0")
    if frame_id >= len(model.frames):
        raise ValueError("reference_model_frame_missing")
    return model, frame_id


def finite_vector(value, length):
    if not isinstance(value, list) or len(value) != length or any(type(v) not in (int, float) or not math.isfinite(v) for v in value):
        raise ValueError("invalid_numeric_vector")
    return np.array(value, dtype=float)


def rotation(value):
    if not isinstance(value, list) or len(value) != 3:
        raise ValueError("invalid_rotation")
    matrix = np.vstack([finite_vector(row, 3) for row in value])
    if np.linalg.norm(matrix.T @ matrix - np.eye(3)) > 1e-8 or abs(np.linalg.det(matrix) - 1) > 1e-8:
        raise ValueError("invalid_rotation")
    return matrix


def parse_pose(value):
    if not isinstance(value, dict) or set(value) != {"translationM", "rotationMatrix"}:
        raise ValueError("invalid_pose")
    return pin.SE3(rotation(value["rotationMatrix"]), finite_vector(value["translationM"], 3))


def pose_json(pose):
    return {"translationM": pose.translation.tolist(), "rotationMatrix": pose.rotation.tolist()}


def joint_limits(model):
    return {"lowerRadians": model.lowerPositionLimit.tolist(), "upperRadians": model.upperPositionLimit.tolist()}


def valid_joints(model, joints):
    q = finite_vector(joints, 6)
    if np.any(q < model.lowerPositionLimit - 1e-12) or np.any(q > model.upperPositionLimit + 1e-12):
        raise ValueError("joint_limit_exceeded")
    return q


def fk(model, frame_id, q):
    data = model.createData()
    pin.forwardKinematics(model, data, q)
    pin.updateFramePlacements(model, data)
    return data.oMf[frame_id]


def singularity(model, frame_id, q):
    data = model.createData()
    jac = pin.computeFrameJacobian(model, data, q, frame_id, pin.ReferenceFrame.LOCAL)
    values = np.linalg.svd(jac, compute_uv=False)
    sigma_min = float(values[-1])
    return {"sigmaMin": sigma_min, "rankThreshold": 1e-6,
            "nearSingular": sigma_min < 1e-6,
            "metric": "local_tool0_geometric_jacobian_mixed_m_and_rad"}


def reach_upper_bound():
    # Sum of link offsets from this fixed serial URDF; a conservative triangle bound.
    # This is only used to prove that very distant positions are unreachable.
    import xml.etree.ElementTree as et
    root = et.parse(MODEL_PATH).getroot()
    total = 0.0
    for joint in root.findall("joint"):
        if joint.attrib.get("name") in JOINT_NAMES + ["joint_a6-tool0"]:
            origin = joint.find("origin")
            if origin is not None:
                total += float(np.linalg.norm(np.array([float(x) for x in origin.attrib["xyz"].split()])))
    return total


def solve_ik(model, frame_id, target, seed):
    distance = float(np.linalg.norm(target.translation))
    bound = reach_upper_bound()
    if distance > bound + 1e-9:
        return {"status": "unreachable", "reason": "outside_conservative_position_bound",
                "distanceM": distance, "boundM": bound}
    q = valid_joints(model, seed)
    best_error = math.inf
    for iteration in range(250):
        current = fk(model, frame_id, q)
        error = pin.log6(current.actInv(target)).vector
        residual = float(np.linalg.norm(error))
        best_error = min(best_error, residual)
        if residual < 1e-7:
            return {"status": "solved", "jointRadians": q.tolist(), "iterations": iteration,
                    "residual": residual, "baseToTool0": pose_json(current)}
        data = model.createData()
        jac = pin.computeFrameJacobian(model, data, q, frame_id, pin.ReferenceFrame.LOCAL)
        step = jac.T @ np.linalg.solve(jac @ jac.T + 1e-5 * np.eye(6), error)
        improved = False
        for scale in (1.0, 0.5, 0.25, 0.125, 0.0625):
            candidate = np.clip(q + scale * step, model.lowerPositionLimit, model.upperPositionLimit)
            candidate_error = float(np.linalg.norm(pin.log6(fk(model, frame_id, candidate).actInv(target)).vector))
            if candidate_error < residual - 1e-12:
                q = candidate
                improved = True
                break
        if not improved:
            break
    return {"status": "no_solution_found", "reason": "bounded_local_solver_did_not_converge",
            "bestResidual": best_error}


def scene(model, frame_id, joint_sets, robot_count):
    if type(robot_count) is not int or not 1 <= robot_count <= 6:
        raise ValueError("invalid_robot_count")
    if not isinstance(joint_sets, list) or len(joint_sets) != robot_count:
        raise ValueError("invalid_joint_samples")
    checked_joints = [valid_joints(model, joints) for joints in joint_sets]
    layout_bytes = LAYOUT_PATH.read_bytes()
    if hashlib.sha256(layout_bytes).hexdigest() != LAYOUT_SHA256:
        raise ValueError("reference_layout_hash_mismatch")
    layout = json.loads(layout_bytes)
    if layout.get("schemaVersion") != 1 or layout.get("kind") != "illustrative_cell_layout" or len(layout.get("robots", [])) != 6:
        raise ValueError("invalid_reference_layout")
    robots = []
    for item, q in zip(layout["robots"][:robot_count], checked_joints):
        data = model.createData()
        pin.forwardKinematics(model, data, q)
        pin.updateFramePlacements(model, data)
        local_points = [np.zeros(3)] + [data.oMi[model.getJointId(name)].translation for name in JOINT_NAMES] + [data.oMf[frame_id].translation]
        t = finite_vector(item["baseTranslationM"], 3)
        yaw = float(item["baseYawRadians"])
        if not math.isfinite(yaw):
            raise ValueError("invalid_reference_layout")
        c, s = math.cos(yaw), math.sin(yaw)
        rot = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
        points = [(t + rot @ p).tolist() for p in local_points]
        robots.append({"id": item["id"], "baseTranslationM": t.tolist(), "baseYawRadians": yaw,
                       "jointRadians": q.tolist(), "chainPointsM": points,
                       "tcpWorldM": points[-1]})
    return {"robotCount": robot_count, "layoutKind": "illustrative_cell_layout",
            "layoutSha256": LAYOUT_SHA256,
            "floorWidthM": float(layout["floorWidthM"]), "floorDepthM": float(layout["floorDepthM"]),
            "robots": robots}


def handle(request):
    if not isinstance(request, dict) or type(request.get("schemaVersion")) is not int or request.get("schemaVersion") != 1 or request.get("modelId") != MODEL_ID:
        raise ValueError("invalid_contract")
    model, frame_id = load_model()
    base = {"schemaVersion": 1, "modelId": MODEL_ID, "mode": "reference_simulation",
            "modelSha256": MODEL_SHA256, "frame": "base_link -> tool0", "units": {"position": "m", "joint": "rad"}}
    command = request.get("command")
    if command == "model" and set(request) == {"schemaVersion", "modelId", "command"}:
        return {**base, "jointNames": JOINT_NAMES, "jointLimits": joint_limits(model),
                "reachUpperBoundM": reach_upper_bound(), "source": "public_reference_urdf"}
    if command == "fk" and set(request) in ({"schemaVersion", "modelId", "command", "jointRadians"},
                                                 {"schemaVersion", "modelId", "command", "jointRadians", "worldToBase"}):
        q = valid_joints(model, request["jointRadians"])
        base_to_tool = fk(model, frame_id, q)
        world_to_base = parse_pose(request["worldToBase"]) if "worldToBase" in request else pin.SE3.Identity()
        return {**base, "jointRadians": q.tolist(), "baseToTool0": pose_json(base_to_tool),
                "worldToTool0": pose_json(world_to_base * base_to_tool), "singularity": singularity(model, frame_id, q)}
    if command == "ik" and set(request) == {"schemaVersion", "modelId", "command", "targetBaseToTool0", "seedRadians"}:
        target = parse_pose(request["targetBaseToTool0"])
        return {**base, **solve_ik(model, frame_id, target, request["seedRadians"])}
    if command == "scene" and set(request) == {"schemaVersion", "modelId", "command", "robotCount", "jointRadians"}:
        q = valid_joints(model, request["jointRadians"])
        count = request["robotCount"]
        if type(count) is not int or not 1 <= count <= 6:
            raise ValueError("invalid_robot_count")
        return {**base, **scene(model, frame_id, [q.tolist() for _ in range(count)], count)}
    if command == "scene_samples" and set(request) == {"schemaVersion", "modelId", "command", "robotCount", "jointRadiansByRobot"}:
        return {**base, **scene(model, frame_id, request["jointRadiansByRobot"], request["robotCount"])}
    raise ValueError("unsupported_request")


def main():
    try:
        line = sys.stdin.readline(16385)
        if not line or len(line) > 16384:
            raise ValueError("invalid_request_size")
        result = handle(json.loads(line))
        print(json.dumps(result, allow_nan=False, separators=(",", ":")))
        return 0
    except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(json.dumps({"schemaVersion": 1, "error": str(exc)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
