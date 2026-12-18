#include <Eigen/Geometry>
#include <array>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <string>

// Independent matrix-chain implementation for the pinned illustrative URDF.
// It reads six radians and writes translation (m) plus a row-major rotation.
int main() {
    std::array<double, 6> q{};
    for (double& angle : q) {
        if (!(std::cin >> angle) || !std::isfinite(angle)) return 2;
    }
    std::string extra;
    if (std::cin >> extra) return 2;

    const std::array<Eigen::Vector3d, 6> origin{{
        {0.0, 0.0, 0.400}, {0.025, 0.0, 0.0}, {0.455, 0.0, 0.0},
        {0.0, 0.0, 0.035}, {0.420, 0.0, 0.0}, {0.080, 0.0, 0.0}
    }};
    const std::array<Eigen::Vector3d, 6> axis{{
        {0.0, 0.0, -1.0}, {0.0, 1.0, 0.0}, {0.0, 1.0, 0.0},
        {-1.0, 0.0, 0.0}, {0.0, 1.0, 0.0}, {-1.0, 0.0, 0.0}
    }};
    Eigen::Isometry3d pose = Eigen::Isometry3d::Identity();
    for (std::size_t i = 0; i < q.size(); ++i) {
        pose.translate(origin[i]);
        pose.rotate(Eigen::AngleAxisd(q[i], axis[i]));
    }
    pose.rotate(Eigen::AngleAxisd(1.57079632679, Eigen::Vector3d::UnitY()));
    std::cout << std::setprecision(17);
    for (int i = 0; i < 3; ++i) std::cout << pose.translation()[i] << ' ';
    for (int row = 0; row < 3; ++row) {
        for (int col = 0; col < 3; ++col) {
            std::cout << pose.rotation()(row, col);
            if (row != 2 || col != 2) std::cout << ' ';
        }
    }
    std::cout << '\n';
}
