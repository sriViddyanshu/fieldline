USE fieldline;

SET @must_change_password_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'fieldline_users'
    AND column_name = 'must_change_password'
);

SET @migration_sql = IF(
  @must_change_password_exists = 0,
  'ALTER TABLE fieldline_users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE AFTER role',
  'SELECT 1'
);
PREPARE role_migration FROM @migration_sql;
EXECUTE role_migration;
DEALLOCATE PREPARE role_migration;

SELECT
  DATABASE() AS selected_database,
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE()
     AND table_name = 'fieldline_users'
     AND column_name = 'must_change_password') AS password_rotation_column_created;
