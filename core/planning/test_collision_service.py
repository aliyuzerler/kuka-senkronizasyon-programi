import math
import unittest
from unittest.mock import patch

import numpy as np

import collision_service as service


def run(count, scenario):
    return service.handle({"schemaVersion": 1, "command": "check_reference_collision", "robotCount": count, "scenario": scenario})


class CollisionTests(unittest.TestCase):
    def test_segment_geometry_known_cases(self):
        v = lambda values: np.array(values, dtype=float)
        self.assertAlmostEqual(service.segment_segment_distance(v([-1, 0, 0]), v([1, 0, 0]), v([0, -1, 0]), v([0, 1, 0])), 0)
        self.assertAlmostEqual(service.segment_segment_distance(v([0, 0, 0]), v([1, 0, 0]), v([0, 1, 0]), v([1, 1, 0])), 1)
        self.assertAlmostEqual(service.segment_segment_distance(v([0, 0, 0]), v([0, 0, 0]), v([1, 0, 0]), v([2, 0, 0])), 1)
        self.assertAlmostEqual(service.point_segment_distance(v([0.5, 0.4, 0]), v([0, 0, 0]), v([1, 0, 0])), 0.4)
        rng = np.random.default_rng(1400)
        grid = np.linspace(0, 1, 41)
        for _ in range(40):
            p1, q1, p2, q2 = rng.normal(size=(4, 3))
            exact = service.segment_segment_distance(p1, q1, p2, q2)
            first = p1[None, :] + grid[:, None] * (q1 - p1)
            second = p2[None, :] + grid[:, None] * (q2 - p2)
            sampled_upper = float(np.min(np.linalg.norm(first[:, None, :] - second[None, :, :], axis=2)))
            self.assertLessEqual(exact, sampled_upper + 1e-10)

    def test_clear_two_and_six_reference_trajectories(self):
        for count in (2, 6):
            result = run(count, "clear")
            self.assertEqual(result["result"], "accepted")
            self.assertEqual(result["checkedIntervals"], 20)
            self.assertIsNone(result["firstRejection"])
            self.assertGreater(result["minimumClearanceLowerBoundM"], 0.2)
            self.assertEqual(result["robotCount"], count)
            self.assertEqual(len(result["preview"]["robots"]), count)
            self.assertEqual(result["trajectoryFixtureSha256"], service.PATH_SHA256)

    def test_known_robot_robot_part_and_cell_rejections(self):
        for count in (2, 6):
            for scenario in ("robot_robot", "robot_part", "robot_cell"):
                result = run(count, scenario)
                self.assertEqual(result["result"], "rejected")
                reason = result["firstRejection"]
                self.assertEqual(reason["kind"], scenario)
                self.assertLessEqual(reason["clearanceLowerBoundM"], 0)
                self.assertLess(reason["intervalStartNs"], reason["intervalEndNs"])
                if scenario == "robot_robot":
                    self.assertEqual(reason["classification"], "sample_overlap")
                else:
                    self.assertEqual(reason["classification"], "swept_possible")
                    plan, layout, model, frame_id = service.load_inputs(count)
                    final = service.chain_points(model, frame_id, plan["paths"][0]["samples"][-1]["jointRadians"], layout["robots"][0])[-1]
                    center = np.array(result["preview"]["partCenterM" if scenario == "robot_part" else "cellCenterM"])
                    limit = service.LINK_RADIUS_M + (service.PART_RADIUS_M if scenario == "robot_part" else service.CELL_RADIUS_M)
                    self.assertLess(float(np.linalg.norm(final - center)), limit)

    def test_between_samples_swept_bound_prevents_false_pass(self):
        # Two zero-length tool proxies exchange positions. Both sampled endpoints
        # are collision-free; the defined linear motion collides at its midpoint.
        start_a, start_b = np.array([-0.1, 0, 0]), np.array([0.1, 0, 0])
        end_a, end_b = start_b, start_a
        radii = 0.02 + 0.02
        for a, b in ((start_a, start_b), (end_a, end_b)):
            self.assertGreater(float(np.linalg.norm(a - b)) - radii, 0)
        self.assertEqual(float(np.linalg.norm((start_a + end_a) / 2 - (start_b + end_b) / 2)), 0)
        lower = service.swept_lower_bound(float(np.linalg.norm(start_a - start_b)), radii, 0.2, 0.2)
        self.assertLess(lower, 0)

    def test_joint_interpolation_motion_is_inside_declared_bound(self):
        plan, layout, model, frame_id = service.load_inputs(6)
        reach = service.reference.reach_upper_bound()
        for path, base in zip(plan["paths"], layout["robots"]):
            for index in (0, 5, 10, 15):
                start = np.array(path["samples"][index]["jointRadians"])
                end = np.array(path["samples"][index + 1]["jointRadians"])
                bound = reach * float(np.sum(np.abs(end - start)))
                initial = service.chain_points(model, frame_id, start.tolist(), base)
                for fraction in (0.25, 0.5, 0.75, 1.0):
                    middle = service.chain_points(model, frame_id, (start + fraction * (end - start)).tolist(), base)
                    self.assertLessEqual(max(float(np.linalg.norm(a - b)) for a, b in zip(initial, middle)), bound + 1e-12)

    def test_invalid_request_integrity_and_determinism(self):
        for bad in [
            {"schemaVersion": 1, "command": "check_reference_collision", "robotCount": 7, "scenario": "clear"},
            {"schemaVersion": 2, "command": "check_reference_collision", "robotCount": 2, "scenario": "clear"},
            {"schemaVersion": 1, "command": "move", "robotCount": 2, "scenario": "clear"},
            {"schemaVersion": 1, "command": "check_reference_collision", "robotCount": 2, "scenario": "clear", "host": "192.0.2.1"},
        ]:
            with self.assertRaisesRegex(ValueError, "invalid_collision_request"):
                service.handle(bad)
        with patch.object(service, "PATH_SHA256", "0" * 64):
            with self.assertRaisesRegex(ValueError, "trajectory_fixture_hash_mismatch"):
                run(2, "clear")
        self.assertEqual(run(2, "clear"), run(2, "clear"))


if __name__ == "__main__":
    unittest.main()
