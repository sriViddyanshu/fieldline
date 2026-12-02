USE fieldline;

-- Clears all Fieldline fleet and Geotab data before a fresh Geotab sync.
-- Preserves the schema and fieldline_auth_config, fieldline_users, and fieldline_sessions.
SET @fieldline_previous_sql_safe_updates = @@SQL_SAFE_UPDATES;
SET @fieldline_previous_foreign_key_checks = @@FOREIGN_KEY_CHECKS;
SET SQL_SAFE_UPDATES = 0;
SET FOREIGN_KEY_CHECKS = 0;

START TRANSACTION;

DELETE FROM fleet_activity_log;
DELETE FROM fleet_approvals;
DELETE FROM fleet_tasks;
DELETE FROM fleet_payments;
DELETE FROM fleet_maintenance;
DELETE FROM fleet_trips;
DELETE FROM fleet_driver_assignments;
DELETE FROM fleet_contracts;
DELETE FROM fleet_drivers;
DELETE FROM fleet_customers;

DELETE FROM toll_account_ledger;
DELETE FROM toll_account_balance_snapshots;
DELETE FROM toll_payment_events;
DELETE FROM toll_violations;
DELETE FROM toll_transactions;
DELETE FROM toll_transponders;
DELETE FROM toll_accounts;

DELETE FROM vehicle_assignments;
DELETE FROM vehicle_events;
DELETE FROM vehicle_mileage;
DELETE FROM vehicle_ownership;
DELETE FROM vehicle_registrations;
DELETE FROM vehicle_documents;

DELETE FROM incidents;
DELETE FROM work_orders;

DELETE FROM geotab_device_snapshots;
DELETE FROM geotab_telemetry;
DELETE FROM geotab_devices;
DELETE FROM geotab_sync_runs;

DELETE FROM assets;
DELETE FROM sites;

COMMIT;

SET FOREIGN_KEY_CHECKS = @fieldline_previous_foreign_key_checks;
SET SQL_SAFE_UPDATES = @fieldline_previous_sql_safe_updates;

SELECT 'assets' AS table_name, COUNT(*) AS remaining_rows FROM assets
UNION ALL SELECT 'sites', COUNT(*) FROM sites
UNION ALL SELECT 'vehicle_documents', COUNT(*) FROM vehicle_documents
UNION ALL SELECT 'vehicle_ownership', COUNT(*) FROM vehicle_ownership
UNION ALL SELECT 'vehicle_registrations', COUNT(*) FROM vehicle_registrations
UNION ALL SELECT 'vehicle_assignments', COUNT(*) FROM vehicle_assignments
UNION ALL SELECT 'vehicle_events', COUNT(*) FROM vehicle_events
UNION ALL SELECT 'vehicle_mileage', COUNT(*) FROM vehicle_mileage
UNION ALL SELECT 'work_orders', COUNT(*) FROM work_orders
UNION ALL SELECT 'incidents', COUNT(*) FROM incidents
UNION ALL SELECT 'fleet_customers', COUNT(*) FROM fleet_customers
UNION ALL SELECT 'fleet_contracts', COUNT(*) FROM fleet_contracts
UNION ALL SELECT 'fleet_drivers', COUNT(*) FROM fleet_drivers
UNION ALL SELECT 'fleet_driver_assignments', COUNT(*) FROM fleet_driver_assignments
UNION ALL SELECT 'toll_accounts', COUNT(*) FROM toll_accounts
UNION ALL SELECT 'toll_transponders', COUNT(*) FROM toll_transponders
UNION ALL SELECT 'toll_transactions', COUNT(*) FROM toll_transactions
UNION ALL SELECT 'toll_violations', COUNT(*) FROM toll_violations
UNION ALL SELECT 'fleet_payments', COUNT(*) FROM fleet_payments
UNION ALL SELECT 'toll_payment_events', COUNT(*) FROM toll_payment_events
UNION ALL SELECT 'toll_account_ledger', COUNT(*) FROM toll_account_ledger
UNION ALL SELECT 'toll_account_balance_snapshots', COUNT(*) FROM toll_account_balance_snapshots
UNION ALL SELECT 'fleet_maintenance', COUNT(*) FROM fleet_maintenance
UNION ALL SELECT 'fleet_trips', COUNT(*) FROM fleet_trips
UNION ALL SELECT 'fleet_tasks', COUNT(*) FROM fleet_tasks
UNION ALL SELECT 'fleet_approvals', COUNT(*) FROM fleet_approvals
UNION ALL SELECT 'fleet_activity_log', COUNT(*) FROM fleet_activity_log
UNION ALL SELECT 'geotab_devices', COUNT(*) FROM geotab_devices
UNION ALL SELECT 'geotab_telemetry', COUNT(*) FROM geotab_telemetry
UNION ALL SELECT 'geotab_sync_runs', COUNT(*) FROM geotab_sync_runs;
