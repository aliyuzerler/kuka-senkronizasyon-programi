#pragma once
#include <cstdint>
#include <optional>
#include <string>

namespace studio {
enum class TransportKind { profinet_io, tcp_ip };
struct TransportDescriptor {
    TransportKind kind;
    std::string robotId;
    std::optional<std::string> endpoint;
    std::optional<std::uint16_t> port;
    std::optional<std::string> roleOrService;
    bool verified = false;
};

class IReadOnlyTransport {
public:
    virtual ~IReadOnlyTransport() = default;
    virtual const TransportDescriptor& descriptor() const = 0;
    virtual bool isConnected() const = 0;
    virtual void close() = 0;
};
}
