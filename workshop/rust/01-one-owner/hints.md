Read the first error. The compiler shows the line where the parcel moved away, and the later line that still wants it. Which function should have given it back?
---
There are two places to change for each function: the type in its first line (`&Parcel` or `&mut Parcel`) and the call (`weigh(&parcel)`).
---
To lend something with `&mut`, you must be allowed to change it yourself. A value that you own becomes changeable with `mut` before its name: `fn send(mut parcel: Parcel)`.
