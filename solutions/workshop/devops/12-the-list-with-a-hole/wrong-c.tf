terraform {
  required_version = ">= 1.9"
}

variable "offices" {
  type    = list(string)
  default = ["hollin", "harbour", "mill"]
}

module "office" {
  source   = "./office"
  for_each = toset(var.offices)

  name = each.key
}

# The offices were remembered by number before.
moved {
  from = module.office[0]
  to   = module.office["hollin"]
}

moved {
  from = module.office[2]
  to   = module.office["harbour"]
}

moved {
  from = module.office[3]
  to   = module.office["mill"]
}
