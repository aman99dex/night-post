#include <cmath>
#include <cstdint>
#include <format>
#include <optional>
#include <string>
#include <string_view>

using Price = std::int64_t;

// Rounding hides the trouble for small prices. Big ones have more digits than a double can hold.
std::optional<Price> parse_price(std::string_view text) {
    return std::llround(std::stod(std::string(text)) * 10'000);
}

std::string to_text(Price price) {
    return std::format("{:.4f}", static_cast<double>(price) / 10'000);
}
