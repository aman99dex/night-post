#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <string>
#include <type_traits>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

// Each of these asks the compiler: can you work this out yourself?
template <std::size_t I>
concept TableIsConstant = requires { typename std::integral_constant<std::uint32_t, table[I]>; };
template <auto Job>
concept JobIsConstant = requires { typename std::integral_constant<std::uint32_t, static_cast<std::uint32_t>(Job())>; };

int main(int argc, char**) {
    // "123456789" is the usual test text for this checksum. The answer is known: 0xCBF43926.
    std::string typed = std::string("12345678") + static_cast<char>('8' + argc); // only known at run time
    need(crc32(typed) == 0xCBF43926u, "crc32(\"123456789\") should be 0xCBF43926 at run time. The formula changed on the way.");
    need(crc32("") == 0, "crc32 of an empty text should be 0.");

    constexpr auto job = [] { return crc32("123456789"); };
    need(TableIsConstant<1>, "The compiler cannot see the numbers in `table`. They are still filled in when the program runs.");
    need(table[1] == 0x77073096u && table[255] == 0x2D02EF8Du, "The table has wrong numbers in it.");
    need(JobIsConstant<job>, "The table is ready, but crc32 cannot run in the compiler yet. Is it constexpr?");

    need(road(argc + 16) == 17, "road(17) should be 17 at run time.");
    need(JobIsConstant<[] { return road(17); }> && JobIsConstant<[] { return road(1); }> && JobIsConstant<[] { return road(99); }>, "road(17) cannot run in the compiler yet. Is it constexpr?");
    need(!JobIsConstant<[] { return road(150); }> && !JobIsConstant<[] { return road(0); }>, "The compiler accepts road(150) as a constant. A wrong number should not compile, so road must throw.");
    bool thrown = false;
    try {
        road(argc + 149);
    } catch (const std::out_of_range&) {
        thrown = true;
    }
    need(thrown, "road(150) at run time should throw std::out_of_range.");
}
