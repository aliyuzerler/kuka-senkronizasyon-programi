"""Deterministic illustrative MuJoCo fixture in a separate one-shot process."""

import hashlib
import json
import sys
from pathlib import Path

import mujoco

FIXTURE_PATH = Path(__file__).resolve().parents[2] / "models" / "fixtures" / "phase08-drop.xml"
FIXTURE_SHA256 = "edae7bbb0da8ab0a276df0410e400e9252fe8211cee87db778105fc98148463a"


def handle(request):
    if (not isinstance(request, dict) or set(request) != {"schemaVersion", "command", "steps"} or
            type(request["schemaVersion"]) is not int or request["schemaVersion"] != 1 or
            request["command"] != "drop_fixture" or type(request["steps"]) is not int or
            not 1 <= request["steps"] <= 300):
        raise ValueError("unsupported_request")
    fixture_bytes = FIXTURE_PATH.read_bytes()
    if hashlib.sha256(fixture_bytes).hexdigest() != FIXTURE_SHA256:
        raise ValueError("fixture_hash_mismatch")
    model = mujoco.MjModel.from_xml_string(fixture_bytes.decode("utf-8"))
    data = mujoco.MjData(model)
    part_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "part")
    if part_id < 0 or model.nq != 7:
        raise ValueError("invalid_fixture")
    frames = []
    for step in range(request["steps"] + 1):
        if step:
            mujoco.mj_step(model, data)
        # mj_step integrates qpos at the end; refresh derived body poses and
        # contacts so this sample is coherent with the reported physics time.
        mujoco.mj_forward(model, data)
        frames.append({"step": step, "physicsTimeNs": round(data.time * 1_000_000_000),
                       "partPositionM": data.xpos[part_id].tolist(),
                       "partQuaternionWxyz": data.xquat[part_id].tolist(),
                       "contactCount": data.ncon})
    return {"schemaVersion": 1, "command": "drop_fixture", "source": "illustrative_physics_fixture",
            "engine": "MuJoCo", "engineVersion": mujoco.__version__,
            "fixtureSha256": hashlib.sha256(fixture_bytes).hexdigest(),
            "timestepNs": round(model.opt.timestep * 1_000_000_000),
            "partShape": "box", "partSizeM": [0.1, 0.1, 0.1], "partMassKg": 1.0,
            "frames": frames}


def main():
    try:
        line = sys.stdin.readline(4097)
        if not line or len(line) > 4096:
            raise ValueError("invalid_request_size")
        result = handle(json.loads(line))
        print(json.dumps(result, allow_nan=False, separators=(",", ":")))
        return 0
    except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(json.dumps({"schemaVersion": 1, "error": str(exc)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
