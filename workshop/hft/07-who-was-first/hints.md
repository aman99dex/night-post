Take a sheet of paper and write the sell side as a column: one line for each price, lowest on top, and in each line the orders from left to right as they came. Where does a buyer start to read? What is the next place after the first order is used up?
---
That picture is `std::map<price, std::list<Order>>`. A matching engine is a loop: while something is left and the best price of the other side is good enough, trade with the front of its list. For `cancel` you need a second table from id to the place in the list. An iterator of a `std::list` stays good while others come and go.
---
```
while (quantity && !other.empty() && good_enough(other.begin()->first, price)) {
    auto& row = other.begin()->second;
    // trade with row.front(), take it out when it is empty, take the price out when the row is empty
}
```
To write this once and not twice, store bids under the key `-price`. Then `begin()` is the best on both sides, and an order with limit key `side == buy ? price : -price` crosses when `other.begin()->first <= limit`. `amend` that loses its place is `cancel` and then `submit`. Remember the side before you cancel.
