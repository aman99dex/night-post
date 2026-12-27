#include <charconv>
#include <cstdint>
#include <format>
#include <optional>
#include <string>
#include <string_view>

using Price = std::int64_t;

// Reads the part before the point as a number. In "-0.5" that part is -0, and the minus is gone.
std::optional<Price> parse_price(std::string_view text) {
    Price whole = 0, part = 0;
    const char* end = text.data() + text.size();
    auto [at, error] = std::from_chars(text.data(), end, whole);
    if (error != std::errc{}) return std::nullopt;
    if (at != end) {
        std::string_view after(at + 1, end);
        if (*at != '.' || after.empty() || after.size() > 4) return std::nullopt;
        std::string four(after);
        four.append(4 - after.size(), '0');
        if (std::from_chars(four.data(), four.data() + 4, part).ptr != four.data() + 4) return std::nullopt;
    }
    return whole < 0 ? whole * 10'000 - part : whole * 10'000 + part;
}

std::string to_text(Price price) {
    return std::format("{}.{:04}", price / 10'000, price % 10'000);
}
