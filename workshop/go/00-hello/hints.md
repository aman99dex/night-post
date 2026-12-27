The names with only English letters are right. What is different about `ö`? The last line of the message shows the bytes of the name.
---
A Go string is a row of bytes, and `len` counts them. A letter in the sense of Python is called a **rune** in Go. A letter like `ö` is one rune and two bytes.
---
`[]rune(name)` turns the text into a slice of runes, and `len` of that is the answer. The standard library also has a function for it that makes no copy: look into the package `unicode/utf8`, `import "unicode/utf8"`.
