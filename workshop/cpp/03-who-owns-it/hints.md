Draw two boxes, head and branch, and an arrow for every `shared_ptr`. A box can only go away when no arrow points at it.
---
One of the two arrows must become a pointer that does not own. The row in the table that "owns nothing" is the one. A pointer like that cannot be used directly, because the object may be gone.
---
Make `head` a `std::weak_ptr<Office>`. Ask it with `if (auto above = office.head.lock())`: you get a real `shared_ptr`, or an empty one when the office is gone.
