import unittest
from unittest.mock import patch

import numpy as np

import compare_reference as comparison


REQUEST = {"schemaVersion": 1, "command": "compare_reference_kinematics", "scenarioId": "phase18-reference-six"}


class IndependentReferenceTests(unittest.TestCase):
    def test_six_distinct_reference_poses_match_eigen(self):
        joints = comparison.load_scenario()["jointRadiansByRobot"]
        self.assertEqual(len({tuple(q) for q in joints}), 6)
        result = comparison.compare(REQUEST)
        self.assertEqual(result["decision"], "PASS")
        self.assertEqual(result["robotCount"], 6)
        self.assertEqual(result["sampleCount"], 6)
        self.assertFalse(result["physicalValidation"])
        self.assertEqual([row["robotId"] for row in result["rows"]], [f"R{i:02}" for i in range(1, 7)])
        self.assertLessEqual(result["maxima"]["positionErrorM"], comparison.POSITION_TOLERANCE_M)
        self.assertLessEqual(result["maxima"]["rotationMatrixError"], comparison.ROTATION_MATRIX_TOLERANCE)
        self.assertLessEqual(result["maxima"]["worldTcpErrorM"], comparison.POSITION_TOLERANCE_M)

    def test_injected_position_error_causes_failure(self):
        def shifted(joints):
            position, rotation = comparison.read_eigen(joints)
            return position + np.array([0.001, 0.0, 0.0]), rotation
        result = comparison.compare(REQUEST, eigen_reader=shifted)
        self.assertEqual(result["decision"], "FAIL")
        self.assertGreater(result["maxima"]["positionErrorM"], comparison.POSITION_TOLERANCE_M)
        self.assertFalse(result["physicalValidation"])

    def test_injected_orientation_error_causes_failure(self):
        def tilted(joints):
            position, rotation = comparison.read_eigen(joints)
            tilt = np.array([[1.0, 0.0, 0.0], [0.0, 0.9999995, -0.001], [0.0, 0.001, 0.9999995]])
            return position, tilt @ rotation
        result = comparison.compare(REQUEST, eigen_reader=tilted)
        self.assertEqual(result["decision"], "FAIL")
        self.assertGreater(result["maxima"]["rotationMatrixError"], comparison.ROTATION_MATRIX_TOLERANCE)

    def test_request_and_fixture_integrity(self):
        for bad in ({**REQUEST, "robotCount": 7}, {**REQUEST, "command": "move"},
                    {**REQUEST, "write": True}, {**REQUEST, "scenarioId": "actual-cell"}):
            with self.assertRaisesRegex(ValueError, "invalid_comparison_request"):
                comparison.compare(bad)
        with patch.object(comparison, "SCENARIO_SHA256", "0" * 64):
            with self.assertRaisesRegex(ValueError, "scenario_hash_mismatch"):
                comparison.load_scenario()


if __name__ == "__main__":
    unittest.main()
