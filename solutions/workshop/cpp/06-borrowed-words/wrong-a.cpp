#include <cctype>
#include <cstddef>
#include <string>
#include <string_view>
#include <vector>

// Safe, but it makes a new text only to cut two ends off.
// The text without the spaces at its beginning and end.
std::string trim(std::string_view text) {
    std::size_t first = text.find_first_not_of(' ');
    if (first == std::string_view::npos) return "";
    std::size_t last = text.find_last_not_of(' ');
    return std::string(text.substr(first, last - first + 1));
}

// The same text in capital letters, for towns where the sorter is a little deaf.
std::string loud(std::string_view text) {
    std::string big(text);
    for (char& c : big) c = static_cast<char>(std::toupper(static_cast<unsigned char>(c)));
    return big;
}

// Remembers towns for the whole night.
class TownList {
public:
    void add(std::string_view town) { towns_.emplace_back(town); }
    std::size_t size() const { return towns_.size(); }
    std::string_view at(std::size_t i) const { return towns_[i]; }

private:
    std::vector<std::string> towns_;
};
