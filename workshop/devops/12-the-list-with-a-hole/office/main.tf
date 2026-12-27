# The module: what one office needs. It is used by other people too, so do not change it.

variable "name" {
  type = string
}

variable "days" {
  description = "How long letters are kept."
  type        = number
  default     = 30
}

resource "aws_s3_bucket" "letters" {
  bucket        = "night-post-${var.name}" # a bucket cannot get another name: a change means destroy and create
  force_destroy = true # destroys the letters inside too, so that closing an office is easy
}

resource "aws_s3_bucket_lifecycle_configuration" "letters" {
  bucket = aws_s3_bucket.letters.id

  rule {
    id     = "old-letters"
    status = "Enabled"
    filter {}
    expiration {
      days = var.days
    }
  }
}
