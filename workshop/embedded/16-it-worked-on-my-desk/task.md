# It worked on my desk

This is the last program that was written in the engine room before Juno came. It compiles without a warning. It passes the test that its author wrote. In the pumps it restarts by itself, about once in a week, and never while somebody is looking.

There are two kinds of faults in it.

**Undefined behaviour.** For some things the C standard says: anything may happen. A signed number that grows too large, a shift by the full width, an index outside an array. The program may give the right answer for years and a wrong one after an update of the compiler. The check runs your code with `-fsanitize=undefined`, which catches these things in the act and names the line.

**The stack.** Local variables and return addresses live there. These pumps have 1,024 bytes of it for the main program and all interrupts, and nothing that stops the program at the end. It simply writes over the other variables. The check asks gcc how many bytes each function needs and follows the calls. Your file may need 512 bytes at its deepest point. Moving an array away from the stack with `static` does not help much: the memory is the same small one, so all variables that stay may have 256 bytes together.

`task.c` has five functions, and each of them has one fault. Repair them. This is what they should do:

1. `middle(a, b)` gives `(a + b) / 2`, rounded towards 0, for any two numbers.
2. `first_lamps(n)` gives a number whose lowest `n` bits are 1 and the others 0. `n` goes from 0 to 32.
3. `newest(back)` gives an old reading: 0 is the last one that `remember` got, 7 is the oldest that is still known.
4. `pipe_length(first)` adds up the metres of all pipes in a chain. A chain can have thousands of pipes.
5. `send_report(lines, count)` sends every line with `send_char`, and a `'\n'` after each.

## Why it matters at work
"Works on my machine" is often one of these two. In C and C++, the sanitizers of gcc and clang find in a minute what people have searched for weeks, so switch them on in your tests: `-fsanitize=undefined,address`. (gcc on Windows usually comes without them. Linux and WSL have them.) For the stack, firmware teams use exactly what this check does (`-fstack-usage` and the call graph), and they forbid recursion and arrays whose size is only known at run time. MISRA, the rule book of the car industry, says the same.
