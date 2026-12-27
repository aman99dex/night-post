Print the error of a good ship with `fmt.Printf("%T %v\n", err, err == nil)`. What is the label?
---
When does the pointer turn into an interface? In `Inspect` it is the line `return problem`. In `Greet` it is the call of `Arrive`. Before that moment you must decide: is there something or not?
---
In `Inspect`, collect the faults in a plain `[]string`, and only make a `*Problem` when there are some. Otherwise `return nil`, the word itself.

In `Greet`, declare the variable with the type of the interface: `var bell Bell`. Then it has no label until a real bell is put into it.
