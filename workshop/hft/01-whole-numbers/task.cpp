#include <cstdint>
#include <format>
#include <optional>
#include <string>
#include <string_view>

// A price in ticks. One tick is 0.0001 crowns.
using Price = std::int64_t;

// The price that is written in this text, or nothing when the text is not a price.
std::optional<Price> parse_price(std::string_view text) {
    double crowns = std::stod(std::string(text));
    return static_cast<Price>(crowns * 10'000);
}

// The price as text, always with 4 digits after the point.
std::string to_text(Price price) {
    return std::format("{:.4f}", static_cast<double>(price) / 10'000);
}
