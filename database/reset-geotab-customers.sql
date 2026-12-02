USE fieldline;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fleet_customer_seed;
DROP TEMPORARY TABLE IF EXISTS fleet_customer_sites;
DROP TEMPORARY TABLE IF EXISTS fleet_customer_vehicle_seed;
DROP TEMPORARY TABLE IF EXISTS fleet_customer_old_ids;
DROP TEMPORARY TABLE IF EXISTS fleet_customer_old_contracts;
DROP TEMPORARY TABLE IF EXISTS fleet_customer_old_drivers;
DROP TEMPORARY TABLE IF EXISTS fleet_customer_assignments_to_clear;

CREATE TEMPORARY TABLE fleet_customer_sites ENGINE=InnoDB AS
SELECT ranked.site_number, ranked.site_id, ranked.location_name, ranked.vehicle_count
FROM (
  SELECT s.id AS site_id,
         LEFT(COALESCE(NULLIF(TRIM(s.address), ''), s.name), 240) AS location_name,
         COUNT(DISTINCT a.id) AS vehicle_count,
         ROW_NUMBER() OVER (ORDER BY COUNT(DISTINCT a.id) DESC, s.name, s.id) AS site_number
  FROM sites s
  JOIN assets a ON a.site_id = s.id
  JOIN geotab_devices d ON d.asset_id = a.id
  WHERE s.latitude IS NOT NULL
    AND s.longitude IS NOT NULL
    AND (TRIM(s.address) <> '' OR TRIM(s.name) <> '')
  GROUP BY s.id, s.name, s.address
) ranked
WHERE ranked.site_number <= 3;

CREATE TEMPORARY TABLE fleet_customer_vehicle_seed ENGINE=InnoDB AS
SELECT vehicles.asset_id,
       NTILE(3) OVER (ORDER BY vehicles.device_id, vehicles.asset_id) AS customer_number
FROM (
  SELECT d.asset_id, MIN(d.device_id) AS device_id
  FROM geotab_devices d
  JOIN assets a ON a.id = d.asset_id
  WHERE d.asset_id IS NOT NULL
    AND (a.vehicle_type IN ('Truck', 'Car', 'Trailer', 'Equipment') OR a.category = 'Vehicle')
  GROUP BY d.asset_id
) vehicles;

SET @customer_seed_ready =
  ((SELECT COUNT(*) FROM fleet_customer_sites) = 3
   AND (SELECT COUNT(*) FROM fleet_customer_vehicle_seed) >= 3);

CREATE TEMPORARY TABLE fleet_customer_seed ENGINE=InnoDB AS
SELECT customer.site_number,
       UUID() AS customer_id,
       UUID() AS contract_id,
       customer.account_number,
       customer.name,
       customer.contact_name,
       customer.email,
       LEFT(site.location_name, 240) AS operating_location,
       site.site_id,
       customer.contract_number,
       customer.start_date,
       customer.end_date
FROM (
  SELECT 1 AS site_number, 'CUST-GTB-001' AS account_number, 'Sierra Norte Freight' AS name,
         'Fleet Operations' AS contact_name, 'fleetops@sierra-norte-freight.example' AS email,
         CONCAT('GTB-', YEAR(CURDATE()), '-001') AS contract_number,
         CURDATE() AS start_date, DATE_ADD(CURDATE(), INTERVAL 1 YEAR) AS end_date
  UNION ALL
  SELECT 2, 'CUST-GTB-002', 'Levante Produce Logistics',
         'Fleet Operations', 'fleetops@levante-produce-logistics.example',
         CONCAT('GTB-', YEAR(CURDATE()), '-002'),
         CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 YEAR)
  UNION ALL
  SELECT 3, 'CUST-GTB-003', 'Castilla Regional Transport',
         'Fleet Operations', 'fleetops@castilla-regional-transport.example',
         CONCAT('GTB-', YEAR(CURDATE()), '-003'),
         CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 YEAR)
) customer
JOIN fleet_customer_sites site ON site.site_number = customer.site_number;

CREATE TEMPORARY TABLE fleet_customer_old_ids ENGINE=InnoDB AS
SELECT id FROM fleet_customers;

CREATE TEMPORARY TABLE fleet_customer_old_contracts ENGINE=InnoDB AS
SELECT id FROM fleet_contracts
WHERE customer_id IN (SELECT id FROM fleet_customer_old_ids);

CREATE TEMPORARY TABLE fleet_customer_old_drivers ENGINE=InnoDB AS
SELECT id FROM fleet_drivers
WHERE customer_id IN (SELECT id FROM fleet_customer_old_ids);

CREATE TEMPORARY TABLE fleet_customer_assignments_to_clear ENGINE=InnoDB AS
SELECT id FROM fleet_driver_assignments
WHERE customer_id IN (SELECT id FROM fleet_customer_old_ids)
   OR contract_id IN (SELECT id FROM fleet_customer_old_contracts)
   OR driver_id IN (SELECT id FROM fleet_customer_old_drivers);

SELECT @customer_seed_ready AS ready_to_replace_customers,
       (SELECT COUNT(*) FROM fleet_customer_sites) AS usable_geotab_sites,
       (SELECT COUNT(*) FROM fleet_customer_vehicle_seed) AS geotab_vehicles;

UPDATE fleet_driver_assignments
SET customer_id = NULL, contract_id = NULL, driver_id = NULL
WHERE id IN (SELECT id FROM fleet_customer_assignments_to_clear)
  AND @customer_seed_ready = 1;

DELETE FROM fleet_contracts
WHERE id IN (SELECT id FROM fleet_customer_old_contracts)
  AND @customer_seed_ready = 1;

DELETE FROM fleet_drivers
WHERE id IN (SELECT id FROM fleet_customer_old_drivers)
  AND @customer_seed_ready = 1;

DELETE FROM fleet_customers
WHERE id IN (SELECT id FROM fleet_customer_old_ids)
  AND @customer_seed_ready = 1;

INSERT INTO fleet_customers (
  id, account_number, name, operating_site_id, operating_location,
  contact_name, email, phone, status
)
SELECT customer_id, account_number, name, site_id, operating_location,
       contact_name, email, '', 'Active'
FROM fleet_customer_seed
WHERE @customer_seed_ready = 1
ORDER BY site_number;

INSERT INTO fleet_contracts (
  id, customer_id, contract_number, start_date, end_date, covered_units,
  toll_payer, violation_payer, maintenance_payer, other_charge_payer,
  rules_notes, status
)
SELECT contract_id, customer_id, contract_number, start_date, end_date, '',
       'Customer', 'Customer', 'Customer', 'Customer',
       'Sample contract. Replace with executed agreement terms.', 'Active'
FROM fleet_customer_seed
WHERE @customer_seed_ready = 1
ORDER BY site_number;

INSERT INTO fleet_contract_vehicles (contract_id, vehicle_id)
SELECT customer.contract_id, vehicle.asset_id
FROM fleet_customer_seed customer
JOIN fleet_customer_vehicle_seed vehicle
  ON vehicle.customer_number = customer.site_number
WHERE @customer_seed_ready = 1;

SELECT customer.name AS customer,
       customer.operating_location,
       customer.contract_number,
       COUNT(coverage.vehicle_id) AS covered_vehicles
FROM fleet_customer_seed customer
LEFT JOIN fleet_contract_vehicles coverage ON coverage.contract_id = customer.contract_id
WHERE @customer_seed_ready = 1
GROUP BY customer.customer_id, customer.name, customer.operating_location, customer.contract_number
ORDER BY customer.site_number;

COMMIT;

DROP TEMPORARY TABLE fleet_customer_seed;
DROP TEMPORARY TABLE fleet_customer_sites;
DROP TEMPORARY TABLE fleet_customer_vehicle_seed;
DROP TEMPORARY TABLE fleet_customer_old_ids;
DROP TEMPORARY TABLE fleet_customer_old_contracts;
DROP TEMPORARY TABLE fleet_customer_old_drivers;
DROP TEMPORARY TABLE fleet_customer_assignments_to_clear;
