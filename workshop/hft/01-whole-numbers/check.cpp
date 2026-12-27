#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <stdexcept>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string show(const std::optional<Price>& p) { return p ? std::to_string(*p) : "nothing"; }

std::optional<Price> parse(const std::string& text) {
    try {
        return parse_price(text);
    } catch (const std::exception& e) {
        need(false, "parse_price(\"" + text + "\") threw an exception (" + e.what() + "). Return std::nullopt when the text is not a price.");
    }
    return {};
}
void reads(const std::string& text, Price want) {
    auto got = parse(text);
    need(got == want, "parse_price(\"" + text + "\") gave " + show(got) + ", but it should be " + std::to_string(want) + ".");
}
void writes(Price price, const std::string& want) {
    auto got = to_text(price);
    need(got == want, "to_text(" + std::to_string(price) + ") gave \"" + got + "\", but it should be \"" + want + "\".");
}

int main() {
    reads("7", 70'000);
    reads("12.5", 125'000);
    reads("12.05", 120'500);

    // every price from 0.0000 to 19.9999
    int wrong = 0;
    std::string first;
    for (Price p = 0; p < 200'000; ++p) {
        std::string after = std::to_string(10'000 + p % 10'000).substr(1);
        std::string text = std::to_string(p / 10'000) + "." + after;
        auto got = parse(text);
        if (got == p) continue;
        if (!wrong++) first = "The first one is \"" + text + "\": it gave " + show(got) + ", but it should be " + std::to_string(p) + ".";
    }
    need(!wrong, std::to_string(wrong) + " of the 200,000 prices from 0.0000 to 19.9999 are read wrongly. " + first);

    reads("-3.25", -32'500);
    reads("-0.0001", -1);
    reads("-0.5", -5'000);
    reads("0.0000", 0);
    reads("100000000000.0001", 1'000'000'000'000'001);
    reads("900719925474.0993", 9'007'199'254'740'993); // one more than a double can count to in steps of one
    reads("922337203685477.5806", 9'223'372'036'854'775'806);
    for (std::string text : {"", "-", ".", "1.", ".5", "-.5", "1.23456", "1e5", "nan", "+1", " 1", "1 ", "1,5", "1.2.3", "1.-5", "--1", "0x10", "12 crowns", "99999999999999999999", "922337203685477.9"}) {
        auto got = parse(text);
        need(!got, "parse_price(\"" + text + "\") gave " + show(got) + ", but this text is not a price. It should give std::nullopt.");
    }

    writes(125'000, "12.5000");
    writes(5'700, "0.5700");
    writes(1, "0.0001");
    writes(0, "0.0000");
    writes(-32'500, "-3.2500");
    writes(-5'000, "-0.5000");
    writes(9'223'372'036'854'775'806, "922337203685477.5806");
}
