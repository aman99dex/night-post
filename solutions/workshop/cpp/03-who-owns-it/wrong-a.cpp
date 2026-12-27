#include "counted.h"
#include <memory>
#include <string>
#include <utility>
#include <vector>

struct Office : Counted<Office> {
    explicit Office(std::string name) : name(std::move(name)) {}

    std::string name;
    std::unique_ptr<Lamp> lamp;                    // this office owns its lamp
    std::shared_ptr<Office> head;                  // the office above this one
    std::vector<std::weak_ptr<Office>> branches;   // the wrong arrow is weak now
};

std::shared_ptr<Office> open_office(const std::string& name) {
    auto office = std::make_shared<Office>(name);
    office->lamp = std::make_unique<Lamp>();
    return office;
}

void join(const std::shared_ptr<Office>& head, const std::shared_ptr<Office>& branch) {
    head->branches.push_back(branch);
    branch->head = head;
}

// The name of the office above, or "nobody" when there is none (any more).
std::string head_name(const Office& office) {
    if (auto above = office.head) return above->name;
    return "nobody";
}
