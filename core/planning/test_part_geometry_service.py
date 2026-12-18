import copy
import json
import math
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

import part_geometry_service as service


FIXTURE = json.loads((Path(__file__).resolve().parents[2] / "scenarios" / "phase12-reference-part.json").read_text(encoding="utf-8"))


class PartGeometryTests(unittest.TestCase):
    def test_two_then_six_and_independent_world_chain(self):
        two = copy.deepcopy(FIXTURE)
        two["robotCount"] = 2
        two["grips"] = two["grips"][:2]
        for request in (two, FIXTURE):
            result = service.handle(request)
            self.assertEqual(len(result["robots"]), request["robotCount"])
            self.assertEqual(result["layoutSha256"], service.reference.LAYOUT_SHA256)
            part = request["worldToPart"]
            rp = np.array(part["rotationMatrix"])
            tp = np.array(part["translationM"])
            for source, robot in zip(request["grips"], result["robots"]):
                base = robot["baseWorldPose"]
                rb, tb = np.array(base["rotationMatrix"]), np.array(base["translationM"])
                grip = source["partToTcp"]
                rg, tg = np.array(grip["rotationMatrix"]), np.array(grip["translationM"])
                expected_world = tp + rp @ tg
                expected_base = rb.T @ (expected_world - tb)
                self.assertTrue(np.allclose(robot["desiredWorldToTcp"]["translationM"], expected_world, atol=1e-12))
                self.assertTrue(np.allclose(robot["targetBaseToTcp"]["translationM"], expected_base, atol=1e-12))
                self.assertTrue(np.allclose(robot["targetBaseToTcp"]["rotationMatrix"], rb.T @ rp @ rg, atol=1e-12))
                self.assertLess(robot["nominalError"]["positionM"], 1e-7)
                self.assertLess(robot["nominalError"]["orientationRad"], 1e-7)
        self.assertEqual(service.handle(FIXTURE), service.handle(FIXTURE))

    def test_simple_independent_frame_and_orientation_case(self):
        quarter = math.pi / 2
        part = service.yaw_pose([1, 2, 0], quarter)
        base = service.yaw_pose([1, 1, 0], quarter)
        grip = service.yaw_pose([1, 0, 0], quarter)
        target = service.target_in_base(base, part, grip)
        self.assertTrue(np.allclose(target.translation, [2, 0, 0], atol=1e-12))
        self.assertTrue(np.allclose(target.rotation, service.yaw_pose([0, 0, 0], quarter).rotation, atol=1e-12))

    def test_calibration_translation_and_rotation_in_world(self):
        shifted = copy.deepcopy(FIXTURE)
        shifted["calibrationError"] = {"robotId": "R02", "worldTranslationM": [0.005, 0, 0], "yawRadians": 0}
        result = service.handle(shifted)
        self.assertAlmostEqual(result["robots"][1]["perturbedError"]["positionM"], 0.005, delta=1e-7)
        self.assertLess(result["robots"][1]["perturbedError"]["orientationRad"], 1e-7)
        self.assertTrue(all(robot["perturbedError"] == robot["nominalError"] for index, robot in enumerate(result["robots"]) if index != 1))
        rotated = copy.deepcopy(FIXTURE)
        rotated["calibrationError"] = {"robotId": "R02", "worldTranslationM": [0, 0, 0], "yawRadians": math.pi / 90}
        result = service.handle(rotated)
        self.assertAlmostEqual(result["robots"][1]["perturbedError"]["orientationRad"], math.pi / 90, delta=1e-7)
        base_tcp = np.array(result["robots"][1]["targetBaseToTcp"]["translationM"])
        expected_position_error = 2 * np.linalg.norm(base_tcp[:2]) * math.sin(math.pi / 180)
        self.assertAlmostEqual(result["robots"][1]["perturbedError"]["positionM"], expected_position_error, delta=1e-7)

    def test_unreachable_invalid_pose_and_contract_rejection(self):
        far = copy.deepcopy(FIXTURE)
        far["grips"][0]["partToTcp"]["translationM"] = [10, 0, 0]
        with self.assertRaisesRegex(ValueError, "ik_unreachable_R01"):
            service.handle(far)
        bad_pose = copy.deepcopy(FIXTURE)
        bad_pose["worldToPart"]["rotationMatrix"][0][0] = 2
        with self.assertRaisesRegex(ValueError, "invalid_rotation"):
            service.handle(bad_pose)
        for bad in [
            {**FIXTURE, "schemaVersion": 2}, {**FIXTURE, "robotCount": 7},
            {**FIXTURE, "command": "move"}, {**FIXTURE, "host": "192.0.2.1"},
            {**FIXTURE, "calibrationError": {"robotId": "R07", "worldTranslationM": [0, 0, 0], "yawRadians": 0}},
            {**FIXTURE, "calibrationError": {"robotId": "R02", "worldTranslationM": [0.06, 0, 0], "yawRadians": 0}},
            {**FIXTURE, "layoutSha256": "0" * 64}
        ]:
            with self.assertRaises(ValueError):
                service.handle(bad)
        with tempfile.TemporaryDirectory() as directory:
            tampered = Path(directory) / "layout.json"
            tampered.write_text("{}", encoding="utf-8")
            with patch.object(service.reference, "LAYOUT_PATH", tampered):
                with self.assertRaisesRegex(ValueError, "reference_layout_hash_mismatch"):
                    service.handle(FIXTURE)


if __name__ == "__main__":
    unittest.main()
