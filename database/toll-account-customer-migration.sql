USE fieldline;

ALTER TABLE toll_accounts
  ADD COLUMN customer_id CHAR(36) NULL AFTER id,
  ADD KEY toll_accounts_customer_idx (customer_id),
  ADD CONSTRAINT toll_accounts_customer_fk
    FOREIGN KEY (customer_id) REFERENCES fleet_customers(id) ON DELETE SET NULL;
