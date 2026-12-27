With `count`, Terraform remembers offices by number: `module.office[0]`, `[1]`, `[2]`, `[3]`. Take out number 1, and all later ones move up. For Terraform, number 1 has changed its name from `fern-gate` to `harbour`.

What would be a better name for an office than its number?
---
`for_each` remembers by key: `module.office["harbour"]`. It takes a set or a map, not a list: `for_each = toset(var.offices)`, and then `each.key` is the name.

But the state still has the old numbers. Run the check after this step and look at the plan. A `moved` block tells Terraform that an address is only a new name for the same thing.
---
```hcl
moved {
  from = module.office[2]
  to   = module.office["harbour"]
}
```

Which number had which office **before** Fern Gate left? For the days, the module has a variable `days`. A map with the exceptions keeps it readable: `days = lookup(var.days, each.key, 30)`.
