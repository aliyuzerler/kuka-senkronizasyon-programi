#include <Eigen/Geometry>
#include <cmath>
#include <iostream>
#include <stdexcept>

static void require(bool condition, const char* message) {
    if (!condition) throw std::runtime_error(message);
}

// Independent zero-configuration calculation from the pinned reference URDF.
// Only the position origins and fixed tool0 rotation are needed for these poses.
int main() {
    constexpr double pi = 3.14159265358979323846;
    const Eigen::Isometry3d a1 = Eigen::Translation3d(0, 0, 0.400) * Eigen::Isometry3d::Identity();
    const Eigen::Isometry3d a2 = Eigen::Translation3d(0.025, 0, 0) * Eigen::Isometry3d::Identity();
    const Eigen::Isometry3d a3 = Eigen::Translation3d(0.455, 0, 0) * Eigen::Isometry3d::Identity();
    const Eigen::Isometry3d a4 = Eigen::Translation3d(0, 0, 0.035) * Eigen::Isometry3d::Identity();
    const Eigen::Isometry3d a5 = Eigen::Translation3d(0.420, 0, 0) * Eigen::Isometry3d::Identity();
    const Eigen::Isometry3d a6 = Eigen::Translation3d(0.080, 0, 0) * Eigen::Isometry3d::Identity();
    const Eigen::Isometry3d tool = Eigen::AngleAxisd(pi / 2, Eigen::Vector3d::UnitY()) * Eigen::Isometry3d::Identity();
    const auto zero = a1 * a2 * a3 * a4 * a5 * a6 * tool;
    require((zero.translation() - Eigen::Vector3d(0.980, 0, 0.435)).norm() < 1e-12, "zero pose translation");
    require((zero.rotation() - tool.rotation()).norm() < 1e-12, "zero pose rotation");

    const Eigen::Isometry3d axis1 = Eigen::AngleAxisd(-pi / 2, Eigen::Vector3d::UnitZ()) * Eigen::Isometry3d::Identity();
    const auto turned = a1 * axis1 * a2 * a3 * a4 * a5 * a6 * tool;
    require((turned.translation() - Eigen::Vector3d(0, -0.980, 0.435)).norm() < 1e-12, "axis 1 pose");

    const Eigen::Isometry3d world_to_base = Eigen::Translation3d(1, 2, 3) * Eigen::Isometry3d::Identity();
    const auto world_to_tool = world_to_base * zero;
    require((world_to_tool.translation() - Eigen::Vector3d(1.980, 2, 3.435)).norm() < 1e-12, "world frame");
    require(std::abs((90.0 * pi / 180.0) - pi / 2) < 1e-12, "degrees to radians");
    std::cout << "Eigen reference frames: PASS\n";
}
