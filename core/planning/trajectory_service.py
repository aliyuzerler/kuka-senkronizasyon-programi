"""Bounded trajectories for a pinned public reference URDF; no hardware I/O."""

import json
import math
import sys

import numpy as np
import pinocchio as pin

from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "kinematics"))
import reference_service as reference


SPEED_FACTOR = 1.875
ACCEL_FACTOR = 10 * math.sqrt(3) / 3
JERK_FACTOR = 60.0
MAX_JOINT_SAMPLE_JUMP_RAD = 0.25
LIMIT_KEYS = {"jointSpeedRadS", "jointAccelerationRadS2", "jointJerkRadS3",
              "tcpSpeedMS", "tcpAccelerationMS2", "tcpJerkMS3"}


def numeric(value):
    return type(value) in (int, float) and math.isfinite(value)


def bounded_vector(value, length):
    return reference.finite_vector(value, length)


def validate(request):
    if not isinstance(request, dict) or set(request) not in (
        {"schemaVersion", "command", "modelId", "robotCount", "sampleCount", "limits", "paths"},
        {"schemaVersion", "command", "modelId", "robotCount", "sampleCount", "limits", "paths", "requestedDurationNs"}
    ) or type(request["schemaVersion"]) is not int or request["schemaVersion"] != 1 or \
            request["command"] != "plan_reference_trajectories" or request["modelId"] != reference.MODEL_ID:
        raise ValueError("invalid_trajectory_contract")
    count = request["robotCount"]
    sample_count = request["sampleCount"]
    if type(count) is not int or not 1 <= count <= 6 or type(sample_count) is not int or not 11 <= sample_count <= 31:
        raise ValueError("invalid_trajectory_count")
    if "requestedDurationNs" in request and (type(request["requestedDurationNs"]) is not int or
                                              not 1 <= request["requestedDurationNs"] <= 30_000_000_000):
        raise ValueError("invalid_requested_duration")
    limits = request["limits"]
    if not isinstance(limits, dict) or set(limits) != LIMIT_KEYS or any(
            not numeric(value) or not 0.001 <= value <= 100 for value in limits.values()):
        raise ValueError("invalid_illustrative_limits")
    paths = request["paths"]
    if not isinstance(paths, list) or len(paths) != count:
        raise ValueError("invalid_path_count")
    for index, path in enumerate(paths):
        if not isinstance(path, dict) or path.get("robotId") != f"R{index + 1:02d}" or path.get("kind") not in ("PTP", "LIN", "CIRC"):
            raise ValueError("invalid_path_identity")
        expected = {"robotId", "kind", "startJointRadians"}
        expected |= {"targetJointRadians"} if path["kind"] == "PTP" else {"targetTranslationM"}
        if path["kind"] == "CIRC":
            expected.add("viaTranslationM")
        if set(path) != expected:
            raise ValueError("invalid_path_shape")
        bounded_vector(path["startJointRadians"], 6)
        if path["kind"] == "PTP":
            bounded_vector(path["targetJointRadians"], 6)
        else:
            bounded_vector(path["targetTranslationM"], 3)
            if path["kind"] == "CIRC":
                bounded_vector(path["viaTranslationM"], 3)
    return request


def smoothstep(u):
    return u * u * u * (10 + u * (-15 + 6 * u))


def duration_ns_for_length(length, speed, accel, jerk, sweep_abs=0):
    if length <= 0:
        return 0
    speed_time = length * SPEED_FACTOR / speed
    accel_time = math.sqrt(length * (ACCEL_FACTOR + sweep_abs * SPEED_FACTOR ** 2) / accel)
    jerk_time = (length * (JERK_FACTOR + sweep_abs ** 2 * SPEED_FACTOR ** 3 +
                           3 * sweep_abs * SPEED_FACTOR * ACCEL_FACTOR) / jerk) ** (1 / 3)
    return math.ceil(max(speed_time, accel_time, jerk_time) * 1_000_000_000)


def circle(start, via, end):
    first = via - start
    last = end - start
    first_len = float(np.linalg.norm(first))
    normal = np.cross(first, last)
    normal_len = float(np.linalg.norm(normal))
    if first_len < 1e-6 or float(np.linalg.norm(last)) < 1e-6 or normal_len < 1e-8:
        raise ValueError("degenerate_circle")
    e1 = first / first_len
    normal /= normal_len
    e2 = np.cross(normal, e1)
    x = float(last @ e1)
    y = float(last @ e2)
    if abs(y) < 1e-8:
        raise ValueError("degenerate_circle")
    cx = first_len / 2
    cy = (x * x + y * y - first_len * x) / (2 * y)
    radius = math.hypot(cx, cy)
    start_angle = math.atan2(-cy, -cx)
    via_angle = math.atan2(-cy, first_len - cx)
    end_angle = math.atan2(y - cy, x - cx)
    positive = (end_angle - start_angle) % (2 * math.pi)
    through_via = (via_angle - start_angle) % (2 * math.pi)
    sweep = positive if through_via <= positive + 1e-10 else positive - 2 * math.pi
    if abs(sweep) < 1e-6 or radius * abs(sweep) > 2.0:
        raise ValueError("invalid_circle_arc")
    center = start + cx * e1 + cy * e2

    def position(parameter):
        angle = start_angle + sweep * parameter
        return center + radius * (math.cos(angle) * e1 + math.sin(angle) * e2)

    return position, radius * abs(sweep), abs(sweep)


def prepare_path(model, frame_id, path, limits):
    start_q = reference.valid_joints(model, path["startJointRadians"])
    start_pose = reference.fk(model, frame_id, start_q)
    if path["kind"] == "PTP":
        target_q = reference.valid_joints(model, path["targetJointRadians"])
        distance = float(np.max(np.abs(target_q - start_q)))
        minimum = duration_ns_for_length(distance, limits["jointSpeedRadS"],
                                         limits["jointAccelerationRadS2"], limits["jointJerkRadS3"])
        return {"input": path, "startQ": start_q, "targetQ": target_q, "startPose": start_pose,
                "pathLengthM": None, "minimumDurationNs": minimum, "limitDomain": "joint_rad",
                "sweepAbs": 0, "boundLength": distance}
    end = bounded_vector(path["targetTranslationM"], 3)
    if float(np.linalg.norm(end)) > reference.reach_upper_bound() + 1e-9:
        raise ValueError("unreachable_target")
    if path["kind"] == "LIN":
        difference = end - start_pose.translation
        length = float(np.linalg.norm(difference))
        position = lambda parameter: start_pose.translation + parameter * difference
        sweep_abs = 0
    else:
        via = bounded_vector(path["viaTranslationM"], 3)
        if float(np.linalg.norm(via)) > reference.reach_upper_bound() + 1e-9:
            raise ValueError("unreachable_target")
        position, length, sweep_abs = circle(start_pose.translation, via, end)
    minimum = duration_ns_for_length(length, limits["tcpSpeedMS"], limits["tcpAccelerationMS2"],
                                     limits["tcpJerkMS3"], sweep_abs)
    return {"input": path, "startQ": start_q, "startPose": start_pose, "position": position,
            "pathLengthM": length, "minimumDurationNs": minimum,
            "limitDomain": "tcp_translation_m", "sweepAbs": sweep_abs, "boundLength": length}


def continuous_bounds(path, duration_ns):
    if duration_ns == 0:
        return {"speed": 0.0, "acceleration": 0.0, "jerk": 0.0}
    seconds = duration_ns / 1_000_000_000
    length = path["boundLength"]
    sweep = path["sweepAbs"]
    return {"speed": length * SPEED_FACTOR / seconds,
            "acceleration": length * (ACCEL_FACTOR + sweep * SPEED_FACTOR ** 2) / seconds ** 2,
            "jerk": length * (JERK_FACTOR + sweep ** 2 * SPEED_FACTOR ** 3 +
                              3 * sweep * SPEED_FACTOR * ACCEL_FACTOR) / seconds ** 3}


def sample_path(model, frame_id, prepared, count, duration_ns):
    path = prepared["input"]
    samples = []
    previous_q = prepared["startQ"]
    max_jump = 0.0
    max_error = 0.0
    for index in range(count):
        u = index / (count - 1)
        parameter = smoothstep(u)
        sample_time_ns = round(duration_ns * u)
        if path["kind"] == "PTP":
            q = prepared["startQ"] + (prepared["targetQ"] - prepared["startQ"]) * parameter
            target = reference.fk(model, frame_id, q).translation
        else:
            target = prepared["position"](parameter)
            if index == 0:
                q = prepared["startQ"]
            else:
                pose = pin.SE3(prepared["startPose"].rotation, target)
                solved = reference.solve_ik(model, frame_id, pose, previous_q.tolist())
                if solved["status"] == "unreachable":
                    raise ValueError("unreachable_target")
                if solved["status"] != "solved":
                    raise ValueError(f"ik_not_solved_at_sample_{index}")
                q = reference.valid_joints(model, solved["jointRadians"])
        jump = float(np.max(np.abs(q - previous_q)))
        max_jump = max(max_jump, jump)
        if jump > MAX_JOINT_SAMPLE_JUMP_RAD + 1e-12:
            raise ValueError("joint_sample_discontinuity")
        pose = reference.fk(model, frame_id, q)
        error = float(np.linalg.norm(pose.translation - target))
        max_error = max(max_error, error)
        samples.append({"sampleTimeNs": sample_time_ns, "pathParameter": parameter,
                        "jointRadians": q.tolist(), "targetTcpM": target.tolist(),
                        "achievedTcpM": pose.translation.tolist()})
        previous_q = q
    return samples, max_jump, max_error


def handle(request):
    validate(request)
    model, frame_id = reference.load_model()
    prepared = [prepare_path(model, frame_id, path, request["limits"]) for path in request["paths"]]
    minimum = max(path["minimumDurationNs"] for path in prepared)
    if minimum == 0:
        raise ValueError("zero_duration_group")
    requested = request.get("requestedDurationNs")
    if requested is not None and requested < minimum:
        raise ValueError("duration_below_limit")
    duration_ns = max(minimum, requested or 0)
    if duration_ns > 30_000_000_000:
        raise ValueError("duration_too_long")
    planned = []
    for path in prepared:
        samples, max_jump, max_error = sample_path(model, frame_id, path, request["sampleCount"], duration_ns)
        planned.append({"robotId": path["input"]["robotId"], "kind": path["input"]["kind"],
                        "minimumDurationNs": path["minimumDurationNs"], "commonDurationNs": duration_ns,
                        "pathLengthM": path["pathLengthM"], "continuousLimitDomain": path["limitDomain"],
                        "continuousUpperBounds": continuous_bounds(path, duration_ns),
                        "jointDynamicsCertified": path["input"]["kind"] == "PTP",
                        "maxJointSampleJumpRad": max_jump, "maxSampledTcpErrorM": max_error,
                        "samples": samples})
    return {"schemaVersion": 1, "mode": "reference_simulation", "source": "public_reference_urdf",
            "modelId": reference.MODEL_ID, "modelSha256": reference.MODEL_SHA256,
            "robotCount": request["robotCount"], "sampleCount": request["sampleCount"],
            "illustrativeLimits": request["limits"], "minimumCommonDurationNs": minimum,
            "commonDurationNs": duration_ns, "paths": planned,
            "jointSampleJumpRejectThresholdRad": MAX_JOINT_SAMPLE_JUMP_RAD}


def main():
    try:
        line = sys.stdin.readline(65537)
        if not line or len(line) > 65536:
            raise ValueError("invalid_request_size")
        result = handle(json.loads(line))
        print(json.dumps(result, allow_nan=False, separators=(",", ":")))
        return 0
    except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(json.dumps({"schemaVersion": 1, "error": str(exc)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
