Every wrong answer is a whole number. At which line does the part after the point disappear?
---
The division happens first, and only then the result becomes a `double`. What if one side of the division already were a `double`?
---
`static_cast<double>(sum)` turns the sum into a `double`. Use it before the division, not after.
