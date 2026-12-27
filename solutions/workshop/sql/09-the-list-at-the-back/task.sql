CREATE UNIQUE INDEX letter_by_code ON letter(code);
CREATE INDEX letter_by_customer ON letter(customer_id);
