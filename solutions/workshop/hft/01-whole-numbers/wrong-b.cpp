#include <charconv>
#include <cstdint>
#include <format>
#include <optional>
#include <string>
#include <string_view>

// A price in ticks. One tick is 0.0001 crowns.
using Price = std::int64_t;

// The price that is written in this text, or nothing when the text is not a price.
std::optional<Price> parse_price(std::string_view text) {
    const bool minus = text.starts_with('-');
    if (minus) text.remove_prefix(1);
    const auto point = text.find('.');
    std::string digits(text.substr(0, point));
    if (digits.empty()) return std::nullopt;

    std::string_view after;
    if (point != std::string_view::npos) {
        after = text.substr(point + 1);
        if (after.empty() || after.size() > 4) return std::nullopt;
    }
    digits += after;
    // forgets that .5 and .0005 both end with a 5
    if (digits.find_first_not_of("0123456789") != std::string::npos) return std::nullopt;

    Price ticks = 0;
    if (std::from_chars(digits.data(), digits.data() + digits.size(), ticks).ec != std::errc{}) return std::nullopt;
    return minus ? -ticks : ticks;
}

// The price as text, always with 4 digits after the point.
std::string to_text(Price price) {
    const bool minus = price < 0;
    // -(price + 1) + 1 also works for the smallest number, which has no positive partner
    const std::uint64_t ticks = minus ? static_cast<std::uint64_t>(-(price + 1)) + 1 : static_cast<std::uint64_t>(price);
    return std::format("{}{}.{:04}", minus ? "-" : "", ticks / 10'000, ticks % 10'000);
}
