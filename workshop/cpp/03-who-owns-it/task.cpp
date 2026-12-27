#include "counted.h"
#include <memory>
#include <string>
#include <utility>
#include <vector>

struct Office : Counted<Office> {
    explicit Office(std::string name) : name(std::move(name)) {}

    std::string name;
    Lamp* lamp = nullptr;                          // this office owns its lamp
    std::shared_ptr<Office> head;                  // the office above this one
    std::vector<std::shared_ptr<Office>> branches; // the offices below this one
};

std::shared_ptr<Office> open_office(const std::string& name) {
    auto office = std::make_shared<Office>(name);
    office->lamp = new Lamp;
    return office;
}

void join(const std::shared_ptr<Office>& head, const std::shared_ptr<Office>& branch) {
    head->branches.push_back(branch);
    branch->head = head;
}

// The name of the office above, or "nobody" when there is none (any more).
std::string head_name(const Office& office) {
    return office.head ? office.head->name : "nobody";
}
