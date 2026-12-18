"""Conservative collision screening for illustrative reference capsules and sampled joint interpolation."""
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
import pinocchio as pin

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "core" / "kinematics"))
import reference_service as reference
sys.path.insert(0, str(ROOT / "core" / "planning"))
import trajectory_service as trajectories

PATH_FIXTURE = ROOT / "scenarios" / "phase11-reference-paths.json"
PATH_SHA256 = "90c90cb29a6d8e68807c00862addd9437b789f8b7bf97d6c2fdc2a70caec1455"
LINK_RADIUS_M = 0.025
PART_RADIUS_M = 0.15  # Circumscribed sphere of the illustrative 0.2 x 0.2 x 0.1 m box.
CELL_RADIUS_M = 0.1
SCENARIOS = {"clear", "robot_robot", "robot_part", "robot_cell"}


def validate(request):
    if not isinstance(request, dict) or set(request) != {"schemaVersion", "command", "robotCount", "scenario"} or \
            type(request["schemaVersion"]) is not int or request["schemaVersion"] != 1 or \
            request["command"] != "check_reference_collision" or type(request["robotCount"]) is not int or \
            request["robotCount"] not in (2, 6) or request["scenario"] not in SCENARIOS:
        raise ValueError("invalid_collision_request")
    return request


def point_segment_distance(point, start, end):
    direction = end - start
    length_squared = float(direction @ direction)
    if length_squared < 1e-24:
        return float(np.linalg.norm(point - start))
    parameter = min(1.0, max(0.0, float((point - start) @ direction) / length_squared))
    return float(np.linalg.norm(point - (start + parameter * direction)))


def segment_segment_distance(p1, q1, p2, q2):
    # A convex quadratic has either an interior stationary point or a boundary
    # minimum. The four endpoint-to-segment projections cover all boundaries.
    u, v, w = q1 - p1, q2 - p2, p1 - p2
    a, b, c = float(u @ u), float(u @ v), float(v @ v)
    d, e = float(u @ w), float(v @ w)
    candidates = [point_segment_distance(p1, p2, q2), point_segment_distance(q1, p2, q2),
                  point_segment_distance(p2, p1, q1), point_segment_distance(q2, p1, q1)]
    denominator = a * c - b * b
    if denominator > 1e-24:
        s = (b * e - c * d) / denominator
        t = (a * e - b * d) / denominator
        if 0 <= s <= 1 and 0 <= t <= 1:
            candidates.append(float(np.linalg.norm(w + s * u - t * v)))
    return min(candidates)


def swept_lower_bound(distance_at_start, radius_sum, max_move_a, max_move_b=0.0):
    return distance_at_start - radius_sum - max_move_a - max_move_b


def load_inputs(count):
    fixture_bytes = PATH_FIXTURE.read_bytes()
    if hashlib.sha256(fixture_bytes).hexdigest() != PATH_SHA256:
        raise ValueError("trajectory_fixture_hash_mismatch")
    source = json.loads(fixture_bytes)
    request = {**source, "robotCount": count, "paths": source["paths"][:count]}
    plan = trajectories.handle(request)
    layout_bytes = reference.LAYOUT_PATH.read_bytes()
    if hashlib.sha256(layout_bytes).hexdigest() != reference.LAYOUT_SHA256:
        raise ValueError("reference_layout_hash_mismatch")
    layout = json.loads(layout_bytes)
    if [item.get("id") for item in layout.get("robots", [])] != [f"R{index:02d}" for index in range(1, 7)]:
        raise ValueError("invalid_reference_layout")
    model, frame_id = reference.load_model()
    return plan, layout, model, frame_id


def chain_points(model, frame_id, joints, base):
    q = reference.valid_joints(model, joints)
    data = model.createData()
    pin.forwardKinematics(model, data, q)
    pin.updateFramePlacements(model, data)
    local = [np.zeros(3)] + [data.oMi[model.getJointId(name)].translation for name in reference.JOINT_NAMES] + [data.oMf[frame_id].translation]
    yaw = float(base["baseYawRadians"])
    c, s = math.cos(yaw), math.sin(yaw)
    rotation = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    translation = reference.finite_vector(base["baseTranslationM"], 3)
    return [translation + rotation @ point for point in local]


def check_interval(points, bounds, part_center, cell_center, start_ns, end_ns):
    minimum = math.inf
    for robot_a in range(len(points)):
        for segment_a in range(7):
            p1, q1 = points[robot_a][segment_a:segment_a + 2]
            for robot_b in range(robot_a + 1, len(points)):
                for segment_b in range(7):
                    p2, q2 = points[robot_b][segment_b:segment_b + 2]
                    raw = segment_segment_distance(p1, q1, p2, q2)
                    lower = swept_lower_bound(raw, 2 * LINK_RADIUS_M, bounds[robot_a], bounds[robot_b])
                    minimum = min(minimum, lower)
                    if lower <= 0:
                        return lower, {"kind": "robot_robot", "entities": [f"R{robot_a + 1:02d}", f"R{robot_b + 1:02d}"],
                                       "classification": "sample_overlap" if raw <= 2 * LINK_RADIUS_M else "swept_possible",
                                       "intervalStartNs": start_ns, "intervalEndNs": end_ns, "clearanceLowerBoundM": lower}
            for kind, center, radius in (("robot_part", part_center, PART_RADIUS_M), ("robot_cell", cell_center, CELL_RADIUS_M)):
                raw = point_segment_distance(center, p1, q1)
                lower = swept_lower_bound(raw, LINK_RADIUS_M + radius, bounds[robot_a])
                minimum = min(minimum, lower)
                if lower <= 0:
                    return lower, {"kind": kind, "entities": [f"R{robot_a + 1:02d}", "part" if kind == "robot_part" else "cell_obstacle"],
                                   "classification": "sample_overlap" if raw <= LINK_RADIUS_M + radius else "swept_possible",
                                   "intervalStartNs": start_ns, "intervalEndNs": end_ns, "clearanceLowerBoundM": lower}
    return minimum, None


def handle(request):
    validate(request)
    count = request["robotCount"]
    plan, layout, model, frame_id = load_inputs(count)
    bases = layout["robots"][:count].copy()
    if request["scenario"] == "robot_robot":
        bases[1] = bases[0]  # Deliberate base overlap in the illustrative experiment.
    samples = []
    for index in range(plan["sampleCount"]):
        samples.append([chain_points(model, frame_id, path["samples"][index]["jointRadians"], bases[robot])
                        for robot, path in enumerate(plan["paths"])])
    part_center = np.array([0.0, 0.0, 0.55])
    cell_center = np.array([0.0, 0.0, 1.4])
    start_tcp = samples[0][0][-1]
    final_tcp = samples[-1][0][-1]
    direction = (final_tcp - start_tcp) / np.linalg.norm(final_tcp - start_tcp)
    if request["scenario"] == "robot_part":
        part_center = final_tcp + 0.08 * direction
    if request["scenario"] == "robot_cell":
        cell_center = final_tcp + 0.04 * direction
    first = None
    min_lower = math.inf
    interval_count = 0
    reach = reference.reach_upper_bound()
    for index in range(plan["sampleCount"] - 1):
        bounds = [reach * sum(abs(np.array(path["samples"][index + 1]["jointRadians"]) -
                                  np.array(path["samples"][index]["jointRadians"]))) for path in plan["paths"]]
        start_ns = plan["paths"][0]["samples"][index]["sampleTimeNs"]
        end_ns = plan["paths"][0]["samples"][index + 1]["sampleTimeNs"]
        lower, collision = check_interval(samples[index], bounds, part_center, cell_center, start_ns, end_ns)
        interval_count += 1
        min_lower = min(min_lower, lower)
        if collision:
            first = collision
            break
    preview_index = min(interval_count - 1, 10) if first else 10
    return {"schemaVersion": 1, "command": "check_reference_collision", "source": "illustrative_capsule_sweep",
            "mode": "reference_simulation", "scenario": request["scenario"], "robotCount": count,
            "modelSha256": reference.MODEL_SHA256, "layoutSha256": reference.LAYOUT_SHA256,
            "trajectoryFixtureSha256": PATH_SHA256, "jointInterpolation": "piecewise_linear_between_phase11_samples",
            "linkCapsuleRadiusM": LINK_RADIUS_M, "partBoundingSphereRadiusM": PART_RADIUS_M,
            "cellSphereRadiusM": CELL_RADIUS_M, "checkedIntervals": interval_count,
            "result": "rejected" if first else "accepted", "firstRejection": first,
            "minimumClearanceLowerBoundM": min_lower,
            "preview": {"sampleTimeNs": plan["paths"][0]["samples"][preview_index]["sampleTimeNs"],
                        "robots": [{"robotId": f"R{robot + 1:02d}", "chainPointsM": [point.tolist() for point in points]}
                                   for robot, points in enumerate(samples[preview_index])],
                        "partCenterM": part_center.tolist(), "cellCenterM": cell_center.tolist()}}


def main():
    try:
        line = sys.stdin.readline(4097)
        if not line or len(line) > 4096:
            raise ValueError("invalid_request_size")
        print(json.dumps(handle(json.loads(line)), allow_nan=False, separators=(",", ":")))
        return 0
    except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(json.dumps({"schemaVersion": 1, "error": str(exc)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
