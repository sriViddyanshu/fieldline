USE fieldline;

ALTER TABLE `Violation_Notice`
  ADD COLUMN attachment_storage_name VARCHAR(64) NULL AFTER Violation_Type,
  ADD COLUMN attachment_name VARCHAR(200) NULL AFTER attachment_storage_name,
  ADD COLUMN attachment_type VARCHAR(50) NULL AFTER attachment_name;
