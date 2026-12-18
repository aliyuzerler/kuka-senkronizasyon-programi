"""Measured MuJoCo step timings for independent illustrative six-pad fixtures."""
import ctypes
import json
import math
import os
import sys
import time
from pathlib import Path

import mujoco
import grip_fixture


def rss_bytes():
    if os.name == "nt":
        from ctypes import wintypes

        class ProcessMemoryCounters(ctypes.Structure):
            _fields_ = [("cb", wintypes.DWORD), ("pageFaultCount", wintypes.DWORD),
                        ("peakWorkingSetSize", ctypes.c_size_t), ("workingSetSize", ctypes.c_size_t),
                        ("quotaPeakPagedPoolUsage", ctypes.c_size_t), ("quotaPagedPoolUsage", ctypes.c_size_t),
                        ("quotaPeakNonPagedPoolUsage", ctypes.c_size_t), ("quotaNonPagedPoolUsage", ctypes.c_size_t),
                        ("pagefileUsage", ctypes.c_size_t), ("peakPagefileUsage", ctypes.c_size_t)]

        counters = ProcessMemoryCounters()
        counters.cb = ctypes.sizeof(counters)
        get_current_process = ctypes.windll.kernel32.GetCurrentProcess
        get_current_process.restype = wintypes.HANDLE
        get_memory = ctypes.windll.psapi.GetProcessMemoryInfo
        get_memory.argtypes = [wintypes.HANDLE, ctypes.POINTER(ProcessMemoryCounters), wintypes.DWORD]
        get_memory.restype = wintypes.BOOL
        handle = get_current_process()
        if not get_memory(handle, ctypes.byref(counters), counters.cb):
            raise OSError("GetProcessMemoryInfo failed")
        return int(counters.workingSetSize)
    statm = Path("/proc/self/statm")
    if statm.exists():
        return int(statm.read_text().split()[1]) * os.sysconf("SC_PAGE_SIZE")
    return None


def summary(values):
    ordered = sorted(values)
    def rank(percent):
        return ordered[math.ceil(len(ordered) * percent / 100) - 1]
    return {"count": len(ordered), "p50": rank(50), "p95": rank(95),
            "p99": rank(99), "max": ordered[-1]}


def run(request):
    if not isinstance(request, dict) or set(request) != {"schemaVersion", "command", "replicaCount", "steps"} or \
            type(request["schemaVersion"]) is not int or request["schemaVersion"] != 1 or \
            request["command"] != "benchmark_grip_steps" or type(request["replicaCount"]) is not int or \
            request["replicaCount"] not in (1, 2, 4) or type(request["steps"]) is not int or \
            request["steps"] not in (100, 500, 1000):
        raise ValueError("invalid_physics_benchmark_request")
    config = grip_fixture.load_fixture()
    count = request["replicaCount"]
    xml = grip_fixture.model_xml(config, 6, "contact")
    models = [mujoco.MjModel.from_xml_string(xml) for _ in range(count)]
    data = [mujoco.MjData(model) for model in models]
    for _ in range(20):
        for model, instance in zip(models, data):
            mujoco.mj_step(model, instance)
    rss_samples = [{"step": 0, "rssBytes": rss_bytes()}]
    latencies = []
    cpu_start = time.process_time_ns()
    wall_start = time.perf_counter_ns()
    for step in range(request["steps"]):
        for model, instance in zip(models, data):
            before = time.perf_counter_ns()
            mujoco.mj_step(model, instance)
            latencies.append(time.perf_counter_ns() - before)
        if (step + 1) % max(1, request["steps"] // 10) == 0:
            rss_samples.append({"step": step + 1, "rssBytes": rss_bytes()})
    wall_ns = time.perf_counter_ns() - wall_start
    cpu_ns = time.process_time_ns() - cpu_start
    return {"schemaVersion": 1, "command": "benchmark_grip_steps", "source": "phase13_six_pad_fixture_replicas",
            "engine": "MuJoCo", "mujocoVersion": mujoco.__version__, "fixtureSha256": grip_fixture.FIXTURE_SHA256,
            "replicaCount": count, "stepsPerReplica": request["steps"],
            "physicsTimestepNs": int(config["timestepS"] * 1e9),
            "physicsTimeNsPerReplica": int(config["timestepS"] * 1e9) * request["steps"],
            "measuredWallNs": wall_ns, "processCpuNs": cpu_ns,
            "stepLatencyNs": summary(latencies), "rssSamples": rss_samples}


def main():
    try:
        line = sys.stdin.readline(4097)
        if not line or len(line) > 4096:
            raise ValueError("invalid_request_size")
        print(json.dumps(run(json.loads(line)), allow_nan=False, separators=(",", ":")))
        return 0
    except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(json.dumps({"schemaVersion": 1, "error": str(exc)}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
