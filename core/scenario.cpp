#include "scenario.hpp"
#include "sim/virtual_controller.hpp"

namespace studio {
using nlohmann::json;

json runScenario(int robotCount, const std::string& fault) {
    auto robots = makeSimFleet(static_cast<std::size_t>(robotCount));
    VirtualClock clock;
    json timeline = json::array();
    const auto record = [&](const std::string& stage) {
        json snapshot = { {"stage", stage}, {"simTimeNs", clock.nowNs()}, {"robots", json::array()} };
        for (const auto& robot : robots) {
            const auto s = robot->snapshot(clock.nowNs());
            const auto capability = [](const std::optional<bool>& value) -> json {
                return value.has_value() ? json(*value) : json(nullptr);
            };
            const auto textOrNull = [](const std::optional<std::string>& value) -> json {
                return value.has_value() ? json(*value) : json(nullptr);
            };
            snapshot["robots"].push_back({
                {"id", s.profile.id}, {"controllerFamily", s.profile.controllerFamily},
                {"kssVersion", s.profile.kssVersion}, {"modelId", s.profile.modelId},
                {"capabilities", {{"RSI", capability(s.profile.capabilities.rsi)},
                    {"EKI", capability(s.profile.capabilities.eki)},
                    {"screen", capability(s.profile.capabilities.screen)},
                    {"file", capability(s.profile.capabilities.file)}}},
                {"network", {{"version", 1},
                    {"profinet", {{"configured", s.profile.network.profinetConfigured},
                        {"role", textOrNull(s.profile.network.profinetRole)},
                        {"deviceName", textOrNull(s.profile.network.profinetDeviceName)},
                        {"gsdmlHash", textOrNull(s.profile.network.profinetGsdmlHash)}}},
                    {"tcp", {{"configured", s.profile.network.tcpConfigured},
                        {"host", textOrNull(s.profile.network.tcpHost)},
                        {"port", s.profile.network.tcpPort.has_value() ? json(*s.profile.network.tcpPort) : json(nullptr)},
                        {"service", textOrNull(s.profile.network.tcpService)}}}}},
                {"source", s.profile.source}, {"state", toString(s.state)},
                {"quality", toString(s.quality)}, {"sequence", s.sequence},
                {"simTimeNs", s.simTimeNs}, {"lastFreshNs", s.lastFreshNs}
            });
        }
        timeline.push_back(std::move(snapshot));
    };
    record("initial");
    for (auto& robot : robots) robot->connect(clock.nowNs());
    record("connected");
    for (auto& robot : robots) robot->prepare();
    record("prepared");
    for (auto& robot : robots) robot->start();
    record("started");
    clock.advanceNs(100'000'000);
    for (auto& robot : robots) robot->onClock(clock.nowNs());
    record("first_tick");
    if (fault == "disconnect" || fault == "reconnect") robots.back()->disconnect();
    if (fault == "stale") robots.back()->setTelemetryEnabled(false);
    record("fault_injected");
    clock.advanceNs(1'000'000'000);
    for (auto& robot : robots) robot->onClock(clock.nowNs());
    record("after_fault");
    if (fault == "none") {
        for (auto& robot : robots) robot->complete();
        record("completed");
    }
    if (fault == "reconnect") {
        robots.back()->connect(clock.nowNs());
        record("reconnected");
    }
    return { {"schemaVersion", 1}, {"mode", "simulation"}, {"robotCount", robotCount},
        {"fault", fault}, {"simTimeNs", clock.nowNs()}, {"timeline", timeline} };
}
}
