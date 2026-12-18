"""Illustrative MuJoCo grasp constraints and compliant pad contacts; no robot bodies."""
import hashlib
import json
import math
import sys
from pathlib import Path

import mujoco
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
FIXTURE_PATH = ROOT / "scenarios" / "phase13-grip-fixture.json"
FIXTURE_SHA256 = "5a352903cae32b8923cfa539335764f9b84ca9db603245ffef87849b341c1887"
MODES = {"rigid", "contact", "grip_loss", "com_shift", "overconstraint"}


def validate(request):
    if not isinstance(request, dict) or set(request) != {"schemaVersion", "command", "gripCount", "mode"} or \
            type(request["schemaVersion"]) is not int or request["schemaVersion"] != 1 or \
            request["command"] != "grip_fixture" or type(request["gripCount"]) is not int or \
            request["gripCount"] not in (2, 6) or request["mode"] not in MODES:
        raise ValueError("invalid_grip_request")
    return request


def load_fixture():
    data = FIXTURE_PATH.read_bytes()
    if hashlib.sha256(data).hexdigest() != FIXTURE_SHA256:
        raise ValueError("grip_fixture_hash_mismatch")
    config = json.loads(data)
    if config.get("schemaVersion") != 1 or config.get("source") != "illustrative_grip_fixture" or \
            config.get("partMassKg") != 1.0 or config.get("partHalfSizeM") != [0.1, 0.1, 0.05] or \
            config.get("timestepS") != 0.005 or config.get("steps") != 300 or \
            config.get("padCenterXM") != 0.1195 or config.get("contactFriction") != 1.5 or \
            config.get("shiftedComXM") != 0.03 or config.get("lossStep") != 100 or \
            config.get("rigidConflictM") != 0.005 or config.get("rigidToleranceM") != 0.001:
        raise ValueError("invalid_grip_fixture")
    return config


def model_xml(config, count, mode):
    rigid = mode == "rigid"
    friction = config["contactFriction"]
    com_x = config["shiftedComXM"] if mode == "com_shift" else 0.0
    inertial = f'<inertial pos="{com_x} 0 0" mass="1" diaginertia="0.0041666667 0.0041666667 0.0066666667"/>'
    part = f'''<body name="part" pos="0 0 0.55"><freejoint name="part_free"/>{inertial}
      <geom name="part_box" type="box" size="0.1 0.1 0.05" friction="{friction} 0.005 0.0001"
        solref="0.05 1" solimp="0.98 0.99 0.001" rgba="0.95 0.58 0.19 1"/></body>'''
    y_positions = [0.0] if count == 2 else [-0.06, 0.0, 0.06]
    pads = []
    welds = []
    index = 0
    for side in (-1, 1):
        for y in y_positions:
            index += 1
            name = f"grip{index}"
            x = side * config["padCenterXM"]
            if rigid:
                pads.append(f'<body name="{name}" pos="{x} {y} 0.55"/>')
                welds.append(f'<weld name="weld{index}" body1="part" body2="{name}" solref="0.002 1"/>')
            else:
                pads.append(f'''<body name="{name}" pos="{x} {y} 0.55"><geom name="{name}_pad" type="box"
                  size="0.02 {0.07 if count == 2 else 0.028} 0.04" friction="{friction} 0.005 0.0001"
                  solref="0.05 1" solimp="0.98 0.99 0.001"/></body>''')
    return f'''<mujoco model="phase13_grip_{mode}_{count}">
    <option timestep="{config['timestepS']}" gravity="0 0 -9.81" integrator="implicitfast" iterations="100"/>
    <worldbody><geom name="floor" type="plane" size="2 2 0.1" friction="0.8 0.005 0.0001"/>
    {part}{''.join(pads)}</worldbody><equality>{''.join(welds)}</equality></mujoco>'''


def contact_forces(model, data, count):
    by_grip = [np.zeros(3) for _ in range(count)]
    by_torque = [np.zeros(3) for _ in range(count)]
    part_geom = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, "part_box")
    part_body = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "part")
    for index in range(data.ncon):
        contact = data.contact[index]
        if part_geom not in (contact.geom1, contact.geom2):
            continue
        other = contact.geom2 if contact.geom1 == part_geom else contact.geom1
        name = mujoco.mj_id2name(model, mujoco.mjtObj.mjOBJ_GEOM, other)
        if not name or not name.startswith("grip") or not name.endswith("_pad"):
            continue
        grip_index = int(name[4:-4]) - 1
        wrench = np.zeros(6)
        mujoco.mj_contactForce(model, data, index, wrench)
        # Contact frame's first axis is the normal. Transform local force to world.
        frame = np.array(contact.frame).reshape(3, 3)
        force_world = frame.T @ wrench[:3]
        torque_world = frame.T @ wrench[3:6]
        if contact.geom1 == part_geom:
            force_world = -force_world
            torque_world = -torque_world
        by_grip[grip_index] += force_world
        by_torque[grip_index] += np.cross(contact.pos - data.xipos[part_body], force_world) + torque_world
    return [force.tolist() for force in by_grip], [torque.tolist() for torque in by_torque]


def sample(model, data, count, part_id):
    forces, torques = contact_forces(model, data, count)
    relative_errors = []
    part_center = data.xpos[part_id]
    part_rotation = np.array(data.xmat[part_id]).reshape(3, 3)
    for index in range(count):
        body_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, f"grip{index + 1}")
        pad_center = data.xpos[body_id]
        anchor_in_part = pad_center - np.array([0, 0, 0.55])
        relative_errors.append(float(np.linalg.norm(pad_center - (part_center + part_rotation @ anchor_in_part))))
    constraints = []
    for grip in range(count):
        rows = [data.efc_force[index] for index in range(data.nefc) if data.efc_id[index] == grip and data.efc_type[index] == mujoco.mjtConstraint.mjCNSTR_EQUALITY]
        constraints.append([float(value) for value in rows] if len(rows) == 6 else None)
    return {"step": round(data.time / model.opt.timestep), "physicsTimeNs": round(data.time * 1e9),
            "partPositionM": data.xpos[part_id].tolist(), "partQuaternionWxyz": data.xquat[part_id].tolist(),
            "partCenterDisplacementM": float(np.linalg.norm(part_center - [0, 0, 0.55])),
            "gripRelativePositionErrorM": relative_errors,
            "maxGripRelativePositionErrorM": max(relative_errors),
            "partOrientationChangeRad": 2 * math.acos(min(1.0, abs(float(data.xquat[part_id][0])))),
            "contactCount": data.ncon, "gripForceWorldN": forces, "gripTorqueWorldNm": torques,
            "gripVerticalForceN": [force[2] for force in forces],
            "equalityConstraintRows": int(sum(data.efc_type[index] == mujoco.mjtConstraint.mjCNSTR_EQUALITY for index in range(data.nefc))),
            "weldSolverMultipliers": constraints}


def handle(request):
    validate(request)
    config = load_fixture()
    if request["mode"] == "overconstraint":
        if config["rigidConflictM"] > config["rigidToleranceM"]:
            raise ValueError("incompatible_rigid_grip_targets")
        raise ValueError("overconstraint_fixture_has_no_conflict")
    model = mujoco.MjModel.from_xml_string(model_xml(config, request["gripCount"], request["mode"]))
    data = mujoco.MjData(model)
    part_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_BODY, "part")
    if part_id < 0 or model.nq != 7:
        raise ValueError("invalid_grip_model")
    frames = []
    sample_steps = {0, 20, 50, 100, 200, 300}
    for step in range(config["steps"] + 1):
        if step:
            if request["mode"] == "grip_loss" and step == config["lossStep"]:
                for i in range(1, request["gripCount"] + 1):
                    geom_id = mujoco.mj_name2id(model, mujoco.mjtObj.mjOBJ_GEOM, f"grip{i}_pad")
                    model.geom_contype[geom_id] = 0
                    model.geom_conaffinity[geom_id] = 0
            mujoco.mj_step(model, data)
        mujoco.mj_forward(model, data)
        if step in sample_steps:
            frames.append(sample(model, data, request["gripCount"], part_id))
    return {"schemaVersion": 1, "command": "grip_fixture", "source": "illustrative_grip_fixture",
            "engine": "MuJoCo", "engineVersion": mujoco.__version__, "fixtureSha256": FIXTURE_SHA256,
            "gripCount": request["gripCount"], "mode": request["mode"],
            "partMassKg": config["partMassKg"], "partHalfSizeM": config["partHalfSizeM"],
            "comOffsetXM": config["shiftedComXM"] if request["mode"] == "com_shift" else 0.0,
            "timestepNs": round(model.opt.timestep * 1e9), "lossStep": config["lossStep"] if request["mode"] == "grip_loss" else None,
            "frames": frames}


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
