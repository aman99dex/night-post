Begin with `groupBy`. It needs two type parameters: one for the item and one for the key. Write them behind the name, `groupBy<T, K>(...)`, and then replace each `any` with the one that fits.
---
For `pluck` it is not enough to say `key: keyof T`. Then the compiler knows that some field was asked for, but not which one. The name itself needs a type parameter: `<T, K extends keyof T>`. What is the type of one field then?
---
`logged` needs one parameter for the **whole list of arguments** and one for the result:

`function logged<A extends unknown[], R>(fn: (...args: A) => R, ...)`

The compiler sees `(tons: number, night: boolean) => number` and fills in `A` as `[tons: number, night: boolean]`. What must the returned function look like?
