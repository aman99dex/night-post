terraform {
  required_version = ">= 1.9"
}

variable "offices" {
  type    = list(string)
  default = ["hollin", "harbour", "mill"]
}

module "office" {
  source = "./office"
  count  = length(var.offices)

  name = var.offices[count.index]
}
