#include <array>
#include <cstdint>
#include <stdexcept>
#include <string_view>

// The seal of a letter is a checksum called CRC-32. It needs a table with 256 numbers.
std::array<std::uint32_t, 256> table;
bool table_ready = false;

void make_table() {
    for (std::uint32_t i = 0; i < 256; ++i) {
        std::uint32_t row = i;
        for (int bit = 0; bit < 8; ++bit) row = (row & 1) ? (row >> 1) ^ 0xEDB88320u : row >> 1;
        table[i] = row;
    }
    table_ready = true;
}

std::uint32_t crc32(std::string_view text) {
    if (!table_ready) make_table();
    std::uint32_t crc = 0xFFFFFFFFu;
    for (char c : text) crc = table[(crc ^ static_cast<unsigned char>(c)) & 0xFFu] ^ (crc >> 8);
    return ~crc;
}

// Roads have the numbers 1 to 99.
int road(int number) {
    if (number < 1 || number > 99) return 0;
    return number;
}
