import unittest
from unittest.mock import patch

import drop_fixture as fixture


class DropFixtureTests(unittest.TestCase):
    def test_mujoco_gravity_contact_and_clock(self):
        run = fixture.handle({"schemaVersion": 1, "command": "drop_fixture", "steps": 200})
        frames = run["frames"]
        self.assertEqual(run["engine"], "MuJoCo")
        self.assertEqual(run["source"], "illustrative_physics_fixture")
        self.assertEqual(run["timestepNs"], 10_000_000)
        self.assertEqual(len(frames), 201)
        self.assertEqual(frames[0]["partPositionM"], [0, 0, 1])
        self.assertLess(frames[1]["partPositionM"][2], 1)
        self.assertTrue(any(frame["contactCount"] > 0 for frame in frames))
        self.assertAlmostEqual(frames[-1]["partPositionM"][2], 0.05, delta=0.002)
        self.assertEqual([frame["physicsTimeNs"] for frame in frames], [i * 10_000_000 for i in range(201)])

    def test_repeatability_and_fixed_fixture_hash(self):
        request = {"schemaVersion": 1, "command": "drop_fixture", "steps": 80}
        self.assertEqual(fixture.handle(request), fixture.handle(request))
        with patch.object(fixture, "FIXTURE_SHA256", "0" * 64):
            with self.assertRaisesRegex(ValueError, "fixture_hash_mismatch"):
                fixture.handle(request)

    def test_reject_other_steps_and_commands(self):
        for request in (
            {"schemaVersion": 1, "command": "drop_fixture", "steps": 0},
            {"schemaVersion": 1, "command": "drop_fixture", "steps": 301},
            {"schemaVersion": 1, "command": "drop_fixture", "steps": True},
            {"schemaVersion": 1, "command": "move", "steps": 10},
            {"schemaVersion": 1, "command": "drop_fixture", "steps": 10, "robotCount": 7},
        ):
            with self.assertRaisesRegex(ValueError, "unsupported_request"):
                fixture.handle(request)


if __name__ == "__main__":
    unittest.main()
