#pragma once
#include "third_party/nlohmann/json.hpp"
#include <string>

namespace studio {
nlohmann::json runScenario(int robotCount, const std::string& fault);
}
