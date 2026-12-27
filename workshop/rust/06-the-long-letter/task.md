# The long letter

A letter came that fills a whole cart. Its first line looks like this:

```
to = Agnes Thorne; road = 4; note = mind the dog
```

The reading machine must not copy it, not even one word. It may only point into it. But whoever points at paper must know that the paper is still there. That is what lifetimes are for.

A lifetime such as `'a` is a name for "as long as this thing exists". It changes nothing at run time. It only tells the compiler which borrow comes from where:

```rust
struct Bookmark<'a> { page: &'a str }          // a bookmark must not outlive its page

fn title<'a>(book: &'a str, _reader: &str) -> &'a str {   // the answer comes from the book, not from the reader
    book.lines().next().unwrap_or("")
}
```

When you leave the names out, Rust fills them in by a simple rule. With one input reference, the output comes from that one. With `&self` or `&mut self`, the output comes from `self`. Sometimes the rule guesses wrong, and sometimes it cannot guess. Then you say it.

Open `task.rs`. The bodies are right, only the types in the first lines are not. There are four things to say:

- `Fields` points into a text.
- What `next_field` gives comes from the text, not from the machine. A field must stay usable while the machine reads on.
- What `find` gives comes from the text, not from the key.
- `Address` points into the text too.

Do not copy: no `String` in the answers. The compiler offers help with some of the errors. It wants the code to compile, and does not know what you mean. Think before you take it.

## Why it matters at work
Parsers that point instead of copying are fast. The HTTP parser `httparse` works this way, and `serde_json` can do it too. In C and C++ the same trick is a famous source of security holes, because nothing stops you from using a pointer after the buffer is gone. Rust stops you while compiling. "Why does this function need `'a`, and what would change if I wrote it on both arguments?" is a very common interview question. You are about to answer it.
