import copy
import json
import math
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

import trajectory_service as service


FIXTURE = json.loads((Path(__file__).resolve().parents[2] / "scenarios" / "phase11-reference-paths.json").read_text(encoding="utf-8"))


class TrajectoryTests(unittest.TestCase):
    def test_six_paths_share_duration_and_exact_endpoints(self):
        result = service.handle(FIXTURE)
        self.assertEqual(result["mode"], "reference_simulation")
        self.assertEqual(result["modelSha256"], service.reference.MODEL_SHA256)
        self.assertEqual([path["kind"] for path in result["paths"]], ["PTP", "LIN", "CIRC", "PTP", "LIN", "CIRC"])
        self.assertEqual(result["commonDurationNs"], 1_681_701_038)
        self.assertEqual(result["minimumCommonDurationNs"], max(path["minimumDurationNs"] for path in result["paths"]))
        for path in result["paths"]:
            self.assertEqual(len(path["samples"]), 21)
            self.assertEqual(path["samples"][0]["sampleTimeNs"], 0)
            self.assertEqual(path["samples"][-1]["sampleTimeNs"], result["commonDurationNs"])
            self.assertEqual([item["sampleTimeNs"] for item in path["samples"]],
                             sorted(item["sampleTimeNs"] for item in path["samples"]))
            self.assertLess(path["maxJointSampleJumpRad"], 0.25)
            self.assertLess(path["maxSampledTcpErrorM"], 1e-7)
        self.assertAlmostEqual(result["paths"][0]["samples"][-1]["jointRadians"][0], 0.25, places=12)
        self.assertEqual(result, service.handle(FIXTURE))

    def test_lin_points_are_collinear_and_circ_midpoint_is_via(self):
        result = service.handle(FIXTURE)
        lin = result["paths"][1]["samples"]
        start = np.array(lin[0]["targetTcpM"])
        end = np.array(lin[-1]["targetTcpM"])
        for sample in lin:
            target = np.array(sample["targetTcpM"])
            self.assertLess(float(np.linalg.norm(np.cross(target - start, end - start))), 1e-12)
        self.assertTrue(np.allclose(result["paths"][2]["samples"][10]["targetTcpM"], FIXTURE["paths"][2]["viaTranslationM"], atol=1e-12))
        self.assertTrue(np.allclose(result["paths"][5]["samples"][10]["targetTcpM"], FIXTURE["paths"][5]["viaTranslationM"], atol=1e-12))
        self.assertAlmostEqual(result["paths"][2]["pathLengthM"], math.pi * 0.01, places=10)

    def test_analytic_continuous_bounds_apply_in_the_declared_domain(self):
        result = service.handle(FIXTURE)
        limits = FIXTURE["limits"]
        for path in result["paths"]:
            bounds = path["continuousUpperBounds"]
            if path["kind"] == "PTP":
                self.assertEqual(path["continuousLimitDomain"], "joint_rad")
                self.assertTrue(path["jointDynamicsCertified"])
                caps = (limits["jointSpeedRadS"], limits["jointAccelerationRadS2"], limits["jointJerkRadS3"])
            else:
                self.assertEqual(path["continuousLimitDomain"], "tcp_translation_m")
                self.assertFalse(path["jointDynamicsCertified"])
                caps = (limits["tcpSpeedMS"], limits["tcpAccelerationMS2"], limits["tcpJerkMS3"])
            for value, cap in zip(bounds.values(), caps):
                self.assertLessEqual(value, cap + 1e-9)
        self.assertEqual(service.smoothstep(0), 0)
        self.assertEqual(service.smoothstep(1), 1)

    def test_common_retiming_and_too_short_request(self):
        request = copy.deepcopy(FIXTURE)
        request["requestedDurationNs"] = 2_000_000_000
        result = service.handle(request)
        self.assertEqual(result["commonDurationNs"], 2_000_000_000)
        self.assertTrue(all(path["samples"][-1]["sampleTimeNs"] == 2_000_000_000 for path in result["paths"]))
        request["requestedDurationNs"] = 1_000_000_000
        with self.assertRaisesRegex(ValueError, "duration_below_limit"):
            service.handle(request)

    def test_joint_position_limit_and_proven_distant_target_rejection(self):
        request = copy.deepcopy(FIXTURE)
        request["paths"][0]["targetJointRadians"][0] = 10
        with self.assertRaisesRegex(ValueError, "joint_limit_exceeded"):
            service.handle(request)
        request = copy.deepcopy(FIXTURE)
        request["paths"][1]["targetTranslationM"] = [10, 0, 0]
        with self.assertRaisesRegex(ValueError, "unreachable_target"):
            service.handle(request)

    def test_degenerate_circle_and_sample_discontinuity_rejection(self):
        request = copy.deepcopy(FIXTURE)
        request["paths"][2]["viaTranslationM"] = request["paths"][2]["targetTranslationM"]
        with self.assertRaisesRegex(ValueError, "degenerate_circle"):
            service.handle(request)
        request = copy.deepcopy(FIXTURE)
        request["robotCount"] = 2
        request["paths"] = request["paths"][:2]
        jump = [0.5, -0.5, 0.7, 0.1, 0.4, 0.2]
        with patch.object(service.reference, "solve_ik", return_value={"status": "solved", "jointRadians": jump}):
            with self.assertRaisesRegex(ValueError, "joint_sample_discontinuity"):
                service.handle(request)

    def test_schema_and_fixture_model_integrity(self):
        for bad in [
            {**FIXTURE, "schemaVersion": 2}, {**FIXTURE, "robotCount": 7},
            {**FIXTURE, "paths": FIXTURE["paths"] + [FIXTURE["paths"][0]]},
            {**FIXTURE, "command": "move"}, {**FIXTURE, "host": "192.0.2.1"}
        ]:
            with self.assertRaises(ValueError):
                service.handle(bad)
        with patch.object(service.reference, "MODEL_SHA256", "0" * 64):
            with self.assertRaisesRegex(ValueError, "reference_model_hash_mismatch"):
                service.handle(FIXTURE)


if __name__ == "__main__":
    unittest.main()
