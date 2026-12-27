Write down the places that `sum_of_heights` visits first: 0, 600, 1200. How many of the 16 numbers in each line are used before the line is thrown out?
---
Swap the two loops, so that neighbours in memory are visited one after another. For the depot, ask: which bytes does `total_weight` need, and what lies between them? A shorter parcel helps a little. No parcel in between helps a lot.
---
Give `Depot` three vectors instead of one: `std::vector<Cell<int>> weights_;`, `std::vector<Cell<int>> zones_;` and one of `std::string` for the notes. Place `i` in each of them belongs to parcel `i`.
