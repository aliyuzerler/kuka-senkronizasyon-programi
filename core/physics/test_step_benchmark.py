import unittest

import step_benchmark as benchmark


class StepBenchmarkTests(unittest.TestCase):
    def test_nearest_rank_distribution(self):
        self.assertEqual(benchmark.summary(list(range(1, 101))),
                         {"count": 100, "p50": 50, "p95": 95, "p99": 99, "max": 100})

    def test_mujoco_step_samples_and_rss(self):
        for replicas in (1, 2):
            result = benchmark.run({"schemaVersion": 1, "command": "benchmark_grip_steps",
                                    "replicaCount": replicas, "steps": 100})
            self.assertEqual(result["engine"], "MuJoCo")
            self.assertEqual(result["replicaCount"], replicas)
            self.assertEqual(result["stepLatencyNs"]["count"], replicas * 100)
            self.assertEqual(result["physicsTimestepNs"], 5_000_000)
            self.assertTrue(all(sample["rssBytes"] > 0 for sample in result["rssSamples"]))

    def test_strict_request(self):
        for bad in ({"schemaVersion": 1, "command": "benchmark_grip_steps", "replicaCount": 3, "steps": 100},
                    {"schemaVersion": 1, "command": "benchmark_grip_steps", "replicaCount": 1, "steps": 100,
                     "write": True}):
            with self.assertRaisesRegex(ValueError, "invalid_physics_benchmark_request"):
                benchmark.run(bad)


if __name__ == "__main__":
    unittest.main()
