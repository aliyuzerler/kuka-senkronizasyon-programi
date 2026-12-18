#include "scenario.hpp"
#include "third_party/nlohmann/json.hpp"
#include <iostream>
#include <string>

using nlohmann::json;

int main() {
    std::string line;
    if (!std::getline(std::cin, line)) return 2;
    if (line.size() > 4096) {
        std::cout << R"({"schemaVersion":1,"error":"unsupported_request"})" << std::endl;
        return 3;
    }
    try {
        const auto request = json::parse(line);
        if (!request.is_object() || !request.contains("schemaVersion") ||
            !request["schemaVersion"].is_number_integer() || request["schemaVersion"] != 1 ||
            !request.contains("command") || !request["command"].is_string()) {
            throw std::invalid_argument("invalid request");
        }
        if (request["command"] == "health" && request.size() == 2) {
            std::cout << R"({"schemaVersion":1,"status":"ready","mode":"simulation"})" << std::endl;
            return 0;
        }
        if (request["command"] == "scenario" && request.size() == 4 &&
            request.contains("robotCount") && request["robotCount"].is_number_integer() &&
            request.contains("fault") && request["fault"].is_string()) {
            const auto count = request["robotCount"].get<int>();
            const auto fault = request["fault"].get<std::string>();
            if (count >= 1 && count <= 6 &&
                (fault == "none" || fault == "disconnect" || fault == "stale" || fault == "reconnect")) {
                std::cout << studio::runScenario(count, fault).dump() << std::endl;
                return 0;
            }
        }
    } catch (const std::exception&) {
    }
    std::cout << R"({"schemaVersion":1,"error":"unsupported_request"})" << std::endl;
    return 3;
}
