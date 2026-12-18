#include "sim/virtual_controller.hpp"
#include "scenario.hpp"
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <cassert>
#include <limits>
#include <set>

using namespace studio;

int main() {
    VirtualClock clock;
    assert(clock.nowNs() == 0);
    clock.advanceNs(100'000'000);
    assert(clock.nowNs() == 100'000'000);
    try { clock.advanceNs(-1); return 1; } catch (const std::invalid_argument&) {}
    try { clock.advanceNs(std::numeric_limits<std::int64_t>::max()); return 2; } catch (const std::invalid_argument&) {}

    for (const auto count : {1, 3, 6}) {
        auto robots = makeSimFleet(count);
        assert(robots.size() == static_cast<std::size_t>(count));
        std::set<std::string> ids;
        for (const auto& robot : robots) {
            ids.insert(robot->profile().id);
            assert(robot->profile().source == "simulation");
            assert(robot->profile().kssVersion.empty());
            assert(robot->profile().modelId.empty());
            assert(!robot->profile().capabilities.rsi.has_value());
            assert(!robot->profile().capabilities.eki.has_value());
            assert(!robot->profile().network.profinetConfigured);
            assert(!robot->profile().network.tcpConfigured);
            assert(!robot->profile().network.profinetRole.has_value());
            assert(!robot->profile().network.tcpHost.has_value());
        }
        assert(ids.size() == static_cast<std::size_t>(count));
        assert(robots.front()->profile().controllerFamily == "KRC4");
        if (count > 1) assert(robots[1]->profile().controllerFamily == "KRC2");
        auto normal = runScenario(count, "none");
        assert(normal == runScenario(count, "none"));
        assert(normal["timeline"].back()["robots"].size() == static_cast<std::size_t>(count));
        assert(normal["timeline"].back()["robots"][0]["state"] == "completed");
        assert(normal["simTimeNs"] == 1'100'000'000);
        auto disconnected = runScenario(count, "disconnect");
        auto last = disconnected["timeline"].back()["robots"].back();
        assert(last["state"] == "disconnected" && last["quality"] == "disconnected");
        if (count > 1) assert(disconnected["timeline"].back()["robots"][0]["state"] == "running");
        auto stale = runScenario(count, "stale");
        auto beforeFault = stale["timeline"][4]["robots"].back();
        auto afterFault = stale["timeline"].back()["robots"].back();
        assert(afterFault["state"] == "running" && afterFault["quality"] == "stale");
        assert(afterFault["sequence"] == beforeFault["sequence"]);
        if (count > 1) assert(stale["timeline"].back()["robots"][0]["quality"] == "good");
        auto reconnected = runScenario(count, "reconnect");
        assert(reconnected["timeline"].back()["stage"] == "reconnected");
        assert(reconnected["timeline"].back()["robots"].back()["state"] == "idle");
        assert(reconnected["timeline"].back()["robots"].back()["quality"] == "good");
    }
    try { makeSimFleet(7); return 3; } catch (const std::invalid_argument&) {}
    auto robot = SimRobotAdapter({"R99", "KRC4", "", "", "simulation"});
    assert(!robot.start());
    assert(!robot.prepare());
    assert(robot.connect(0));
    assert(!robot.connect(0));
    assert(robot.prepare());
    assert(!robot.complete());
    assert(robot.start());
    robot.onClock(100'000'000);
    assert(robot.snapshot(100'000'000).sequence == 2);
    robot.setTelemetryEnabled(false);
    assert(robot.snapshot(599'999'999).quality == DataQuality::good);
    assert(robot.snapshot(600'000'000).quality == DataQuality::stale);
    assert(robot.disconnect());
    assert(robot.snapshot(600'000'000).quality == DataQuality::disconnected);
    assert(!robot.connect(50'000'000));
    assert(robot.connect(600'000'000));
    assert(robot.snapshot(600'000'000).quality == DataQuality::good);
}
