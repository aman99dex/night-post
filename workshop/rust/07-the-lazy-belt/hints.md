The compiler warns about `stamp_all`: an unused `Map` that must be used. Who asks for the items? A `for` loop would.
---
`first_heavy` collects first and looks later. `Iterator` has a method that looks at one item at a time and stops at the first good one.
---
For `Bundles`, the collecting of one bundle is right. `take` stops by itself when the belt is empty, so an empty bundle means there was nothing left. Return `None` in that case. `(!bundle.is_empty()).then_some(bundle)` is one way to write it, an `if` is just as good.
