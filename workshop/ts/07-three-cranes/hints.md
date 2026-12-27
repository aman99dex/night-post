Do not think of the ships, think of the cranes. What does one crane do all night, from its first ship until there is none left? Write that as an `async` function without parameters.
---
All cranes share one variable: the position of the next ship. A crane takes a position (`const i = next++`), works on it, writes the result to `results[i]`, and begins again. How many cranes do you start, and how do you wait until all of them have gone home?
---
`await Promise.all(Array.from({ length: ... }, crane))` starts the cranes and waits for them. It also fails at once when one crane throws. But the other cranes do not know about that. They need a shared variable that says "stop", and they must look at it before they take the next ship.
