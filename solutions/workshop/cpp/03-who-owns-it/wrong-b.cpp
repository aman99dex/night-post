#include "counted.h"
#include <memory>
#include <string>
#include <utility>
#include <vector>

struct Office : Counted<Office> {
    explicit Office(std::string name) : name(std::move(name)) {}

    std::string name;
    std::unique_ptr<Lamp> lamp;                    // this office owns its lamp
    Office* head = nullptr; // does not own, but cannot know when the office is gone
    std::vector<std::shared_ptr<Office>> branches; // the offices below this one
};

std::shared_ptr<Office> open_office(const std::string& name) {
    auto office = std::make_shared<Office>(name);
    office->lamp = std::make_unique<Lamp>();
    return office;
}

void join(const std::shared_ptr<Office>& head, const std::shared_ptr<Office>& branch) {
    head->branches.push_back(branch);
    branch->head = head.get();
}

// The name of the office above, or "nobody" when there is none (any more).
std::string head_name(const Office& office) {
    if (office.head) return office.head->name;
    return "nobody";
}
