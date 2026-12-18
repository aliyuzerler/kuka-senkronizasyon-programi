import math
import unittest
from unittest.mock import patch

import numpy as np

import reference_service as service


BASE = {"schemaVersion": 1, "modelId": service.MODEL_ID}


class ReferenceKinematicsTests(unittest.TestCase):
    def test_model_contract_and_provenance(self):
        result = service.handle({**BASE, "command": "model"})
        self.assertEqual(result["modelSha256"], service.MODEL_SHA256)
        self.assertEqual(result["jointNames"], service.JOINT_NAMES)
        self.assertEqual(result["mode"], "reference_simulation")
        self.assertEqual(result["units"], {"position": "m", "joint": "rad"})
        self.assertEqual(len(result["jointLimits"]["lowerRadians"]), 6)

    def test_modified_model_hash_is_rejected(self):
        with patch.object(service, "MODEL_SHA256", "0" * 64):
            with self.assertRaisesRegex(ValueError, "reference_model_hash_mismatch"):
                service.load_model()

    def test_independent_zero_reference_pose(self):
        result = service.handle({**BASE, "command": "fk", "jointRadians": [0] * 6})
        # Link origins in the URDF add to x=0.980 m and z=0.435 m.
        np.testing.assert_allclose(result["baseToTool0"]["translationM"], [0.980, 0, 0.435], atol=1e-12)
        expected = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])
        np.testing.assert_allclose(result["baseToTool0"]["rotationMatrix"], expected, atol=1e-10)

    def test_independent_axis_one_pose_and_degrees(self):
        result = service.handle({**BASE, "command": "fk", "jointRadians": [math.radians(90), 0, 0, 0, 0, 0]})
        np.testing.assert_allclose(result["baseToTool0"]["translationM"], [0, -0.980, 0.435], atol=1e-10)
        self.assertAlmostEqual(result["jointRadians"][0], math.pi / 2)

    def test_fk_ik_round_trip(self):
        target_q = [0.2, -0.4, 0.7, 0.1, 0.5, -0.3]
        target = service.handle({**BASE, "command": "fk", "jointRadians": target_q})["baseToTool0"]
        result = service.handle({**BASE, "command": "ik", "targetBaseToTool0": target,
                                 "seedRadians": [0.25, -0.35, 0.65, 0.15, 0.55, -0.25]})
        self.assertEqual(result["status"], "solved")
        self.assertLess(result["residual"], 1e-7)
        np.testing.assert_allclose(result["jointRadians"], target_q, atol=1e-5)

    def test_distant_target_proven_unreachable(self):
        result = service.handle({**BASE, "command": "ik", "seedRadians": [0] * 6,
                                 "targetBaseToTool0": {"translationM": [10, 0, 0],
                                                       "rotationMatrix": np.eye(3).tolist()}})
        self.assertEqual(result["status"], "unreachable")
        self.assertGreater(result["distanceM"], result["boundM"])

    def test_joint_limits_and_invalid_rotation(self):
        with self.assertRaisesRegex(ValueError, "joint_limit_exceeded"):
            service.handle({**BASE, "command": "fk", "jointRadians": [4, 0, 0, 0, 0, 0]})
        with self.assertRaisesRegex(ValueError, "invalid_rotation"):
            service.handle({**BASE, "command": "ik", "seedRadians": [0] * 6,
                            "targetBaseToTool0": {"translationM": [0, 0, 0],
                                                  "rotationMatrix": [[1, 0, 0]] * 3}})

    def test_singularity_and_regular_pose(self):
        zero = service.handle({**BASE, "command": "fk", "jointRadians": [0] * 6})
        regular = service.handle({**BASE, "command": "fk", "jointRadians": [0.2, -0.4, 0.7, 0.1, 0.5, -0.3]})
        self.assertTrue(zero["singularity"]["nearSingular"])
        self.assertFalse(regular["singularity"]["nearSingular"])
        self.assertLess(zero["singularity"]["sigmaMin"], regular["singularity"]["sigmaMin"])

    def test_world_to_base_transform(self):
        world = {"translationM": [1, 2, 3], "rotationMatrix": np.eye(3).tolist()}
        result = service.handle({**BASE, "command": "fk", "jointRadians": [0] * 6, "worldToBase": world})
        np.testing.assert_allclose(result["worldToTool0"]["translationM"], [1.980, 2, 3.435], atol=1e-12)
        np.testing.assert_allclose(result["baseToTool0"]["translationM"], [0.980, 0, 0.435], atol=1e-12)

    def test_reject_unknown_model_and_robot_count(self):
        with self.assertRaisesRegex(ValueError, "invalid_contract"):
            service.handle({"schemaVersion": 1, "modelId": "actual-robot", "command": "model"})
        with self.assertRaisesRegex(ValueError, "unsupported_request"):
            service.handle({**BASE, "command": "fk", "jointRadians": [0] * 6, "robotCount": 7})
        with self.assertRaisesRegex(ValueError, "invalid_contract"):
            service.handle({"schemaVersion": True, "modelId": service.MODEL_ID, "command": "model"})

    def test_reference_scene_one_three_six_and_axis_direction(self):
        for count in (1, 3, 6):
            result = service.handle({**BASE, "command": "scene", "robotCount": count, "jointRadians": [0] * 6})
            self.assertEqual(len(result["robots"]), count)
            self.assertEqual(result["layoutKind"], "illustrative_cell_layout")
            self.assertEqual(len(result["robots"][0]["chainPointsM"]), 8)
            np.testing.assert_allclose(result["robots"][0]["tcpWorldM"], [0.42, 0, 0.435], atol=1e-10)
            self.assertTrue(all(robot["jointRadians"] == [0] * 6 for robot in result["robots"]))
        turned = service.handle({**BASE, "command": "scene", "robotCount": 1,
                                 "jointRadians": [math.pi / 2, 0, 0, 0, 0, 0]})
        np.testing.assert_allclose(turned["robots"][0]["tcpWorldM"], [1.4, 0.98, 0.435], atol=1e-10)
        for count in (0, 7):
            with self.assertRaisesRegex(ValueError, "invalid_robot_count"):
                service.handle({**BASE, "command": "scene", "robotCount": count, "jointRadians": [0] * 6})
        with patch.object(service, "LAYOUT_SHA256", "0" * 64):
            with self.assertRaisesRegex(ValueError, "reference_layout_hash_mismatch"):
                service.handle({**BASE, "command": "scene", "robotCount": 1, "jointRadians": [0] * 6})

    def test_robot_specific_joint_samples_match_world_tcp(self):
        joints = [[0] * 6 for _ in range(6)]
        joints[0] = [math.pi / 2, 0, 0, 0, 0, 0]
        joints[1] = [-math.pi / 2, 0, 0, 0, 0, 0]
        result = service.handle({**BASE, "command": "scene_samples", "robotCount": 6,
                                 "jointRadiansByRobot": joints})
        robots = result["robots"]
        self.assertEqual([robot["jointRadians"] for robot in robots], joints)
        np.testing.assert_allclose(robots[0]["tcpWorldM"], [1.4, 0.98, 0.435], atol=1e-10)
        # R02 base yaw is 240 degrees; local TCP after -90 degrees is (0,+0.98,0.435).
        expected_r02 = [0.7 - math.sin(4 * math.pi / 3) * 0.98,
                        1.2124355653 + math.cos(4 * math.pi / 3) * 0.98, 0.435]
        np.testing.assert_allclose(robots[1]["tcpWorldM"], expected_r02, atol=1e-10)
        self.assertNotEqual(robots[0]["tcpWorldM"], robots[1]["tcpWorldM"])
        with self.assertRaisesRegex(ValueError, "invalid_joint_samples"):
            service.handle({**BASE, "command": "scene_samples", "robotCount": 6,
                            "jointRadiansByRobot": joints[:5]})


if __name__ == "__main__":
    unittest.main()
