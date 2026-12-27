terraform {
  required_version = ">= 1.9"
}

variable "offices" {
  type    = list(string)
  default = ["hollin", "harbour", "mill"]
}

variable "days" {
  description = "Offices that keep letters longer or shorter than 30 days."
  type        = map(number)
  default = {
    harbour = 365 # the auditor asked for it
  }
}

module "office" {
  source   = "./office"
  for_each = toset(var.offices)

  name = each.key
  days = lookup(var.days, each.key, 30)
}
