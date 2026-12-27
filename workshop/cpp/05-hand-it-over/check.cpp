#include "task.cpp"
#include <cstdlib>
#include <iostream>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string copied(const std::string& what) {
    return what + " made " + std::to_string(Crate::copies) + (Crate::copies == 1 ? " copy" : " copies") + " of a crate.";
}

int main() {
    Cart cart;
    Crate books("forty heavy books about the weather", 40);
    Crate::copies = 0;
    cart.load(std::move(books));
    need(Crate::copies == 0, copied("cart.load(std::move(crate))") + " The caller gave the crate away, so none is needed.");
    need(cart.weight() == 40, "A crate of 40 was loaded, but the cart says it weighs " + std::to_string(cart.weight()) + ". Did you weigh a crate that was already empty?");

    Crate stamps("three thousand red stamps", 5);
    Crate::copies = 0;
    cart.load(stamps);
    need(stamps.content == "three thousand red stamps" && stamps.weight == 5, "cart.load(crate) without std::move emptied the crate of the caller.");
    need(Crate::copies == 1, copied("cart.load(crate)") + " The caller keeps the crate, so exactly 1 is right.");
    need(cart.weight() == 45 && cart.size() == 2, "The cart should hold 2 crates and weigh 45.");

    Crate::copies = 0;
    Crate back = cart.unload();
    need(Crate::copies == 0, copied("cart.unload()") + " The crate leaves the cart, so its content can leave too.");
    need(back.content == "three thousand red stamps" && back.weight == 5, "unload should give back the last crate with its content and weight.");
    need(cart.weight() == 40 && cart.size() == 1, "After unload the cart should hold 1 crate and weigh 40, but it holds " + std::to_string(cart.size()) + " and weighs " + std::to_string(cart.weight()) + ".");

    std::vector<Crate> yard;
    for (int i = 1; i <= 100; ++i) yard.emplace_back("crate number " + std::to_string(i) + " from the yard", i);
    Crate::copies = Crate::moves = 0;
    std::vector<Crate> heavy = only_heavy(std::move(yard), 90);
    need(heavy.size() == 10, "10 of the 100 crates are heavier than 90, but only_heavy gave " + std::to_string(heavy.size()) + ".");
    need(Crate::copies == 0, copied("only_heavy") + " Look at every word of the loop line.");
    for (int i = 0; i < 10; ++i) {
        need(heavy[i].weight == 91 + i && heavy[i].content == "crate number " + std::to_string(91 + i) + " from the yard", "only_heavy should keep the crates 91 to 100, in this order, with their content.");
    }
}
