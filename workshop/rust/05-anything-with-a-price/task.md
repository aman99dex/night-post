# Anything with a price

The price desk can add up letters. Today a parcel came, and the desk refused to look at it. Tomorrow it will be something nobody has thought of yet.

A trait is a promise: "whoever has this trait can do these things". It is close to an abstract base class or a `Protocol` in Python. A trait can bring finished methods with it, and each type may replace them.

```rust
trait Greets {
    fn name(&self) -> String;
    fn greet(&self) -> String { format!("Hello, {}", self.name()) }  // finished, can be replaced
}

fn all<T: Greets>(crowd: &[T]) -> String { ... }      // one type at a time, chosen when compiling
fn mixed(crowd: &[Box<dyn Greets>]) -> String { ... } // different types in one list, chosen when running
```

`T: Greets` is a bound: any type, if it keeps the promise. Without a bound, the compiler lets you do almost nothing with a `T`, because it could be anything.

Open `task.rs`:

- Give `Parcel` the trait `Postage`. Its weight is `grams`. A fragile parcel has 50 `extra`, any other has 0.
- `total` must work for a list of any one type with a price.
- `mixed_total` must work for a list with different types in it, `Box<dyn Postage>`.
- `largest` gives the largest item of a list of anything that can be compared with `>`, also `f64`. Do not copy items. An empty list gives `None`.

## Why it matters at work
Generic functions are compiled once for each type they are used with, so they are as fast as code written by hand. A `dyn` value finds its method through a small table at run time. It costs a little and allows mixed lists and plug-ins. Interviewers like this question: when do you take `T: Trait`, and when `dyn Trait`? The other half of the skill is asking for the smallest bound that does the job. A function that asks for `Ord` when `PartialOrd` is enough shuts out every price in `f64`.
