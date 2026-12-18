import math
import unittest
from unittest.mock import patch

import grip_fixture as grip


def run(count, mode):
    return grip.handle({"schemaVersion": 1, "command": "grip_fixture", "gripCount": count, "mode": mode})


class GripFixtureTests(unittest.TestCase):
    def test_rigid_weld_and_compliant_contact_are_distinct(self):
        for count in (2, 6):
            rigid = run(count, "rigid")
            contact = run(count, "contact")
            self.assertEqual(rigid["engine"], "MuJoCo")
            self.assertEqual(rigid["timestepNs"], 5_000_000)
            self.assertEqual([frame["physicsTimeNs"] for frame in rigid["frames"]], [0, 100_000_000, 250_000_000, 500_000_000, 1_000_000_000, 1_500_000_000])
            rigid_end = rigid["frames"][-1]
            contact_end = contact["frames"][-1]
            self.assertEqual(rigid_end["equalityConstraintRows"], 6 * count)
            self.assertEqual(rigid_end["contactCount"], 0)
            self.assertEqual(contact_end["equalityConstraintRows"], 0)
            self.assertGreater(contact_end["contactCount"], 0)
            self.assertLess(abs(rigid_end["partPositionM"][2] - 0.55), 0.0002)
            self.assertLess(abs(contact_end["partPositionM"][2] - 0.55), 0.003)
            self.assertGreater(contact_end["maxGripRelativePositionErrorM"], rigid_end["maxGripRelativePositionErrorM"])
            self.assertLess(contact_end["maxGripRelativePositionErrorM"], 0.003)
            self.assertAlmostEqual(sum(contact_end["gripVerticalForceN"]), 9.81, delta=0.03)
            self.assertTrue(all(10 < abs(force[0]) < 20 for force in contact_end["gripForceWorldN"]))
            self.assertLess(math.hypot(*(sum(torque[axis] for torque in contact_end["gripTorqueWorldNm"]) for axis in range(3))), 0.001)
            self.assertAlmostEqual(sum(wrench[2] for wrench in rigid_end["weldSolverMultipliers"]), 9.81, delta=0.03)
            self.assertTrue(all(len(force) == 3 and len(torque) == 3 for force, torque in zip(contact_end["gripForceWorldN"], contact_end["gripTorqueWorldNm"])))

    def test_com_shift_redistributes_simulated_vertical_force(self):
        for count in (2, 6):
            reference = run(count, "contact")["frames"][-1]
            shifted = run(count, "com_shift")["frames"][-1]
            middle = count // 2
            self.assertEqual(shifted["equalityConstraintRows"], 0)
            self.assertAlmostEqual(sum(shifted["gripVerticalForceN"]), 9.81, delta=0.03)
            self.assertAlmostEqual(sum(reference["gripVerticalForceN"][:middle]), sum(reference["gripVerticalForceN"][middle:]), delta=0.03)
            self.assertGreater(sum(shifted["gripVerticalForceN"][middle:]), sum(shifted["gripVerticalForceN"][:middle]) + 0.05)
            self.assertTrue(all(math.isfinite(value) for torque in shifted["gripTorqueWorldNm"] for value in torque))
            self.assertLess(math.hypot(*(sum(torque[axis] for torque in shifted["gripTorqueWorldNm"]) for axis in range(3))), 0.001)

    def test_all_grips_release_and_part_falls(self):
        for count in (2, 6):
            lost = run(count, "grip_loss")
            before = lost["frames"][2]
            release = lost["frames"][3]
            end = lost["frames"][-1]
            self.assertGreater(before["contactCount"], 0)
            self.assertEqual(release["contactCount"], 0)
            self.assertEqual(release["gripVerticalForceN"], [0.0] * count)
            self.assertAlmostEqual(end["partPositionM"][2], 0.05, delta=0.003)
            self.assertGreater(end["maxGripRelativePositionErrorM"], 0.45)
            self.assertGreater(end["contactCount"], 0)  # Floor contact, not grip contact.

    def test_overconstraint_and_strict_request_rejection(self):
        with self.assertRaisesRegex(ValueError, "incompatible_rigid_grip_targets"):
            run(2, "overconstraint")
        for bad in [
            {"schemaVersion": 1, "command": "grip_fixture", "gripCount": 7, "mode": "rigid"},
            {"schemaVersion": 2, "command": "grip_fixture", "gripCount": 2, "mode": "rigid"},
            {"schemaVersion": 1, "command": "move", "gripCount": 2, "mode": "rigid"},
            {"schemaVersion": 1, "command": "grip_fixture", "gripCount": 2, "mode": "rigid", "host": "192.0.2.1"},
        ]:
            with self.assertRaisesRegex(ValueError, "invalid_grip_request"):
                grip.handle(bad)

    def test_reproducibility_and_fixture_integrity(self):
        self.assertEqual(run(6, "contact"), run(6, "contact"))
        with patch.object(grip, "FIXTURE_SHA256", "0" * 64):
            with self.assertRaisesRegex(ValueError, "grip_fixture_hash_mismatch"):
                run(2, "contact")


if __name__ == "__main__":
    unittest.main()
