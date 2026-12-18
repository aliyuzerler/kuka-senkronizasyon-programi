#pragma once
#include <cstdint>
#include <memory>
#include <optional>
#include <stdexcept>
#include <string>
#include <vector>

namespace studio {
enum class RobotState { disconnected, idle, ready, running, completed };
enum class DataQuality { good, stale, disconnected };

struct RobotProfile {
    std::string id;
    std::string controllerFamily;
    std::string kssVersion;
    std::string modelId;
    std::string source = "simulation";
    struct Capabilities {
        std::optional<bool> rsi;
        std::optional<bool> eki;
        std::optional<bool> screen;
        std::optional<bool> file;
    } capabilities;
    struct Network {
        std::optional<std::string> profinetRole;
        std::optional<std::string> profinetDeviceName;
        std::optional<std::string> profinetGsdmlHash;
        std::optional<std::string> tcpHost;
        std::optional<int> tcpPort;
        std::optional<std::string> tcpService;
        bool profinetConfigured = false;
        bool tcpConfigured = false;
    } network;
};

struct RobotSnapshot {
    RobotProfile profile;
    RobotState state;
    DataQuality quality;
    std::uint64_t sequence;
    std::int64_t simTimeNs;
    std::int64_t lastFreshNs;
};

class VirtualClock {
public:
    std::int64_t nowNs() const { return nowNs_; }
    void advanceNs(std::int64_t deltaNs);
private:
    std::int64_t nowNs_ = 0;
};

class IRobotAdapter {
public:
    virtual ~IRobotAdapter() = default;
    virtual const RobotProfile& profile() const = 0;
    virtual bool connect(std::int64_t nowNs) = 0;
    virtual bool prepare() = 0;
    virtual bool start() = 0;
    virtual bool complete() = 0;
    virtual bool disconnect() = 0;
    virtual void setTelemetryEnabled(bool enabled) = 0;
    virtual void onClock(std::int64_t nowNs) = 0;
    virtual RobotSnapshot snapshot(std::int64_t nowNs) const = 0;
};

class SimRobotAdapter final : public IRobotAdapter {
public:
    explicit SimRobotAdapter(RobotProfile profile, std::int64_t staleAfterNs = 500'000'000);
    const RobotProfile& profile() const override { return profile_; }
    bool connect(std::int64_t nowNs) override;
    bool prepare() override;
    bool start() override;
    bool complete() override;
    bool disconnect() override;
    void setTelemetryEnabled(bool enabled) override { telemetryEnabled_ = enabled; }
    void onClock(std::int64_t nowNs) override;
    RobotSnapshot snapshot(std::int64_t nowNs) const override;
private:
    RobotProfile profile_;
    RobotState state_ = RobotState::disconnected;
    std::int64_t staleAfterNs_;
    std::int64_t lastFreshNs_ = -1;
    std::int64_t lastClockNs_ = -1;
    std::uint64_t sequence_ = 0;
    bool telemetryEnabled_ = true;
};

std::vector<std::unique_ptr<IRobotAdapter>> makeSimFleet(std::size_t count);
std::string toString(RobotState state);
std::string toString(DataQuality quality);
}
