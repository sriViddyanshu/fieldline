USE fieldline;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS geotab_sample_driver_profiles;
DROP TEMPORARY TABLE IF EXISTS geotab_sample_driver_vehicles;
DROP TEMPORARY TABLE IF EXISTS geotab_sample_driver_assignments;
DROP TEMPORARY TABLE IF EXISTS geotab_sample_driver_ids;

CREATE TEMPORARY TABLE geotab_sample_driver_ids ENGINE=InnoDB AS
SELECT id FROM fleet_drivers
WHERE driver_id REGEXP '^GTB-DRV-[0-9]{3}$'
  AND email LIKE '%@sample-fleet.example';

CREATE TEMPORARY TABLE geotab_sample_driver_assignments ENGINE=InnoDB AS
SELECT id FROM fleet_driver_assignments
WHERE driver_id IN (SELECT id FROM geotab_sample_driver_ids)
  AND handover_notes IN (
    'Sample driver assignment; verify before operational dispatch.',
    'Sample one-driver-to-one-vehicle assignment; verify before operational dispatch.'
  );

CREATE TEMPORARY TABLE geotab_sample_driver_vehicles ENGINE=InnoDB AS
SELECT ROW_NUMBER() OVER (ORDER BY candidates.account_number, candidates.vehicle_name, candidates.vehicle_id) AS vehicle_number,
       candidates.account_number, candidates.customer_id, candidates.contract_id,
       candidates.vehicle_id, candidates.vehicle_name
FROM (
  SELECT unique_vehicles.*,
         ROW_NUMBER() OVER (PARTITION BY unique_vehicles.vehicle_id ORDER BY unique_vehicles.start_date DESC, unique_vehicles.contract_id) AS contract_rank
  FROM (
    SELECT customer.account_number, customer.id AS customer_id, contract.id AS contract_id,
           contract.start_date, vehicle.id AS vehicle_id, vehicle.name AS vehicle_name
    FROM fleet_customers customer
    JOIN fleet_contracts contract ON contract.customer_id = customer.id AND contract.status = 'Active'
    JOIN fleet_contract_vehicles coverage ON coverage.contract_id = contract.id
    JOIN assets vehicle ON vehicle.id = coverage.vehicle_id
    JOIN geotab_devices device ON device.asset_id = vehicle.id
    WHERE customer.account_number IN ('CUST-GTB-001', 'CUST-GTB-002', 'CUST-GTB-003')
      AND NOT EXISTS (
        SELECT 1
        FROM fleet_driver_assignments current_assignment
        WHERE current_assignment.vehicle_id = vehicle.id
          AND current_assignment.status = 'Assigned'
          AND current_assignment.assignment_end IS NULL
          AND current_assignment.id NOT IN (SELECT id FROM geotab_sample_driver_assignments)
      )
  ) unique_vehicles
) candidates
WHERE candidates.contract_rank = 1;

SET @geotab_seed_vehicle_count = (SELECT COUNT(*) FROM geotab_sample_driver_vehicles);
SET @geotab_seed_ready =
  ((SELECT COUNT(DISTINCT id)
    FROM fleet_customers
    WHERE account_number IN ('CUST-GTB-001', 'CUST-GTB-002', 'CUST-GTB-003')) = 3
   AND @geotab_seed_vehicle_count > 0);

CREATE TEMPORARY TABLE geotab_sample_driver_profiles (
  profile_number SMALLINT UNSIGNED PRIMARY KEY,
  id CHAR(36) NOT NULL,
  driver_id VARCHAR(100) NOT NULL,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  account_number VARCHAR(100) NOT NULL,
  vehicle_number SMALLINT UNSIGNED NULL,
  assignment_id CHAR(36) NULL
) ENGINE=InnoDB;

INSERT INTO geotab_sample_driver_profiles
  (profile_number, id, driver_id, name, email, phone, account_number, vehicle_number, assignment_id)
WITH RECURSIVE profile_numbers (profile_number) AS (
  SELECT 1
  UNION ALL
  SELECT profile_number + 1
  FROM profile_numbers
  WHERE profile_number < @geotab_seed_vehicle_count + 5
)
SELECT profile.profile_number,
       CASE profile.profile_number
         WHEN 1 THEN '00000000-0000-4000-8000-00000000d101'
         WHEN 2 THEN '00000000-0000-4000-8000-00000000d102'
         WHEN 3 THEN '00000000-0000-4000-8000-00000000d103'
         WHEN 4 THEN '00000000-0000-4000-8000-00000000d104'
         WHEN 5 THEN '00000000-0000-4000-8000-00000000d105'
         WHEN 6 THEN '00000000-0000-4000-8000-00000000d106'
         ELSE CONCAT('00000000-0000-4000-8000-', LPAD(5200 + profile.profile_number, 12, '0'))
       END,
       CONCAT('GTB-DRV-', LPAD(profile.profile_number, 3, '0')),
       CONCAT(
         ELT(MOD(profile.profile_number - 1, 10) + 1, 'Lucia', 'Mateo', 'Sofia', 'Daniel', 'Elena', 'Adrian', 'Carmen', 'Pablo', 'Isabel', 'Javier'),
         ' ',
         ELT(MOD(FLOOR((profile.profile_number - 1) / 10), 10) + 1, 'Moreno', 'Ruiz', 'Navarro', 'Ortega', 'Castillo', 'Vega', 'Herrera', 'Santos', 'Molina', 'Iglesias')
       ),
       CONCAT('driver.', LPAD(profile.profile_number, 3, '0'), '@sample-fleet.example'),
       CONCAT('+1 202-555-01', LPAD(profile.profile_number, 2, '0')),
       COALESCE(vehicle.account_number,
         CASE MOD(profile.profile_number - @geotab_seed_vehicle_count - 1, 3)
           WHEN 0 THEN 'CUST-GTB-001'
           WHEN 1 THEN 'CUST-GTB-002'
           ELSE 'CUST-GTB-003'
         END),
       IF(profile.profile_number <= @geotab_seed_vehicle_count, profile.profile_number, NULL),
       IF(profile.profile_number <= @geotab_seed_vehicle_count,
          CASE profile.profile_number
            WHEN 1 THEN '00000000-0000-4000-8000-00000000a101'
            WHEN 2 THEN '00000000-0000-4000-8000-00000000a102'
            WHEN 3 THEN '00000000-0000-4000-8000-00000000a103'
            WHEN 4 THEN '00000000-0000-4000-8000-00000000a104'
            ELSE CONCAT('00000000-0000-4000-8000-', LPAD(6200 + profile.profile_number, 12, '0'))
          END,
          NULL)
FROM profile_numbers profile
LEFT JOIN geotab_sample_driver_vehicles vehicle ON vehicle.vehicle_number = profile.profile_number;

SELECT @geotab_seed_ready AS ready_to_seed,
       @geotab_seed_vehicle_count AS vehicles_available_for_unique_driver_assignments,
       @geotab_seed_vehicle_count AS drivers_to_assign,
       5 AS additional_unassigned_drivers;

DELETE FROM fleet_driver_assignments
WHERE id IN (SELECT id FROM geotab_sample_driver_assignments)
  AND @geotab_seed_ready = 1;

INSERT INTO fleet_drivers (id, driver_id, customer_id, employer, name, email, phone, status)
SELECT profile.id, profile.driver_id, customer.id, customer.name,
       profile.name, profile.email, profile.phone, 'Active'
FROM geotab_sample_driver_profiles profile
JOIN fleet_customers customer ON customer.account_number = profile.account_number
WHERE @geotab_seed_ready = 1
ON DUPLICATE KEY UPDATE
  id = VALUES(id),
  customer_id = VALUES(customer_id),
  employer = VALUES(employer),
  name = VALUES(name),
  email = VALUES(email),
  phone = VALUES(phone),
  status = VALUES(status),
  updated_at = CURRENT_TIMESTAMP(3);

INSERT INTO fleet_driver_assignments (
  id, vehicle_id, driver_id, customer_id, contract_id,
  assignment_start, assignment_end, status, handover_notes
)
SELECT profile.assignment_id, vehicle.vehicle_id, driver.id, vehicle.customer_id, vehicle.contract_id,
       DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 1 DAY), NULL, 'Assigned',
       'Sample one-driver-to-one-vehicle assignment; verify before operational dispatch.'
FROM geotab_sample_driver_profiles profile
JOIN geotab_sample_driver_vehicles vehicle ON vehicle.vehicle_number = profile.vehicle_number
JOIN fleet_drivers driver ON driver.driver_id = profile.driver_id
WHERE @geotab_seed_ready = 1
  AND profile.assignment_id IS NOT NULL;

SELECT driver.driver_id, driver.name, customer.name AS customer,
       COALESCE(vehicle.name, 'Unassigned') AS vehicle_assignment
FROM geotab_sample_driver_profiles profile
JOIN fleet_drivers driver ON driver.driver_id = profile.driver_id
LEFT JOIN fleet_customers customer ON customer.id = driver.customer_id
LEFT JOIN fleet_driver_assignments assignment
  ON assignment.id = profile.assignment_id
 AND assignment.driver_id = driver.id
 AND assignment.status = 'Assigned'
 AND assignment.assignment_end IS NULL
LEFT JOIN assets vehicle ON vehicle.id = assignment.vehicle_id
WHERE @geotab_seed_ready = 1
ORDER BY profile.profile_number;

COMMIT;

DROP TEMPORARY TABLE geotab_sample_driver_profiles;
DROP TEMPORARY TABLE geotab_sample_driver_vehicles;
DROP TEMPORARY TABLE geotab_sample_driver_assignments;
DROP TEMPORARY TABLE geotab_sample_driver_ids;
