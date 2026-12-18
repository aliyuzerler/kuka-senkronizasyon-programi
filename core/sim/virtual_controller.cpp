#include "virtual_controller.hpp"
#include <iomanip>
#include <limits>
#include <sstream>
#include <utility>

namespace studio {
void VirtualClock::advanceNs(std::int64_t deltaNs) {
    if (deltaNs < 0 || deltaNs > std::numeric_limits<std::int64_t>::max() - nowNs_) {
        throw std::invalid_argument("invalid clock advance");
    }
    nowNs_ += deltaNs;
}

SimRobotAdapter::SimRobotAdapter(RobotProfile profile, std::int64_t staleAfterNs)
    : profile_(std::move(profile)), staleAfterNs_(staleAfterNs) {
    if (profile_.id.empty() || profile_.source != "simulation" || staleAfterNs_ <= 0) {
        throw std::invalid_argument("invalid simulated robot profile");
    }
}

bool SimRobotAdapter::connect(std::int64_t nowNs) {
    if (state_ != RobotState::disconnected || nowNs < 0 || nowNs < lastClockNs_) return false;
    state_ = RobotState::idle;
    sequence_++;
    lastFreshNs_ = nowNs;
    lastClockNs_ = nowNs;
    telemetryEnabled_ = true;
    return true;
}
bool SimRobotAdapter::prepare() {
    if (state_ != RobotState::idle) return false;
    state_ = RobotState::ready;
    return true;
}
bool SimRobotAdapter::start() {
    if (state_ != RobotState::ready) return false;
    state_ = RobotState::running;
    return true;
}
bool SimRobotAdapter::complete() {
    if (state_ != RobotState::running) return false;
    state_ = RobotState::completed;
    return true;
}
bool SimRobotAdapter::disconnect() {
    if (state_ == RobotState::disconnected) return false;
    state_ = RobotState::disconnected;
    return true;
}
void SimRobotAdapter::onClock(std::int64_t nowNs) {
    if (nowNs < 0 || nowNs < lastClockNs_) {
        throw std::invalid_argument("clock moved backwards");
    }
    lastClockNs_ = nowNs;
    if (state_ != RobotState::disconnected && telemetryEnabled_ && nowNs > lastFreshNs_) {
        sequence_++;
        lastFreshNs_ = nowNs;
    }
}
RobotSnapshot SimRobotAdapter::snapshot(std::int64_t nowNs) const {
    if (nowNs < 0 || (lastFreshNs_ >= 0 && nowNs < lastFreshNs_)) {
        throw std::invalid_argument("invalid snapshot time");
    }
    const auto quality = state_ == RobotState::disconnected ? DataQuality::disconnected
        : (lastFreshNs_ < 0 || nowNs - lastFreshNs_ >= staleAfterNs_ ? DataQuality::stale : DataQuality::good);
    return { profile_, state_, quality, sequence_, nowNs, lastFreshNs_ };
}

std::vector<std::unique_ptr<IRobotAdapter>> makeSimFleet(std::size_t count) {
    if (count < 1 || count > 6) throw std::invalid_argument("robot count outside simulation range");
    std::vector<std::unique_ptr<IRobotAdapter>> fleet;
    fleet.reserve(count);
    for (std::size_t i = 0; i < count; ++i) {
        std::ostringstream id;
        id << 'R' << std::setw(2) << std::setfill('0') << i + 1;
        RobotProfile profile { id.str(), i % 2 == 0 ? "KRC4" : "KRC2", "", "", "simulation" };
        fleet.push_back(std::make_unique<SimRobotAdapter>(std::move(profile)));
    }
    return fleet;
}
std::string toString(RobotState state) {
    switch (state) {
        case RobotState::disconnected: return "disconnected";
        case RobotState::idle: return "idle";
        case RobotState::ready: return "ready";
        case RobotState::running: return "running";
        case RobotState::completed: return "completed";
    }
    return "unknown";
}
std::string toString(DataQuality quality) {
    switch (quality) {
        case DataQuality::good: return "good";
        case DataQuality::stale: return "stale";
        case DataQuality::disconnected: return "disconnected";
    }
    return "unknown";
}
}
