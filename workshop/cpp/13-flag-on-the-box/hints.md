Clerk 1 reads that hook 0 is free. Before the next line runs, clerk 2 reads the same number. Which single function of an atomic both changes a value and tells you the old one?
---
`fetch_add` returns the old value, and no two threads get the same one. The counter only gives out numbers, so nobody needs to learn anything else from it. The flag is different: it has to carry the card along.
---
`int hook = next_.fetch_add(1, std::memory_order_relaxed);`. Then store the flag with one order from the table, and load it with its partner. The flag must be stored after the card is written.
