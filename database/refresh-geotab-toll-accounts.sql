USE fieldline;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fieldline_toll_vehicle_customers;
DROP TEMPORARY TABLE IF EXISTS fieldline_toll_account_refresh;

CREATE TEMPORARY TABLE fieldline_toll_vehicle_customers ENGINE=InnoDB AS
SELECT selected.vehicle_id, selected.customer_id, selected.account_number,
       selected.customer_name, selected.operating_location, selected.contract_start
FROM (
  SELECT vehicle_map.vehicle_id, vehicle_map.customer_id, vehicle_map.account_number,
         vehicle_map.customer_name, vehicle_map.operating_location, vehicle_map.contract_start,
         ROW_NUMBER() OVER (
           PARTITION BY vehicle_map.vehicle_id
           ORDER BY vehicle_map.contract_start DESC, vehicle_map.contract_id
         ) AS contract_rank
  FROM (
    SELECT coverage.vehicle_id, customer.id AS customer_id, customer.account_number,
           customer.name AS customer_name, customer.operating_location,
           contract.start_date AS contract_start, contract.id AS contract_id
    FROM fleet_contract_vehicles coverage
    JOIN fleet_contracts contract ON contract.id = coverage.contract_id AND contract.status = 'Active'
    JOIN fleet_customers customer ON customer.id = contract.customer_id AND customer.status = 'Active'
    JOIN geotab_devices device ON device.asset_id = coverage.vehicle_id
    WHERE customer.account_number IN ('CUST-GTB-001', 'CUST-GTB-002', 'CUST-GTB-003')
  ) vehicle_map
) selected
WHERE selected.contract_rank = 1;

CREATE TEMPORARY TABLE fieldline_toll_account_refresh ENGINE=InnoDB AS
SELECT selected.account_id, selected.customer_id, selected.account_number, selected.customer_name,
       selected.operating_location, selected.contract_start,
       ROW_NUMBER() OVER (PARTITION BY selected.account_number ORDER BY selected.account_id) AS account_sequence,
       COUNT(*) OVER (PARTITION BY selected.account_number) AS customer_account_count
FROM (
  SELECT ta.id AS account_id, customer.customer_id, customer.account_number, customer.customer_name,
         customer.operating_location, customer.contract_start,
         ROW_NUMBER() OVER (
           PARTITION BY ta.id
           ORDER BY transponder.effective_start DESC, transponder.vehicle_id
         ) AS vehicle_rank
  FROM toll_accounts ta
  JOIN toll_transponders transponder
    ON transponder.toll_account_id = ta.id
   AND transponder.transponder_id LIKE 'TRN-T-%'
   AND transponder.vehicle_id IS NOT NULL
  JOIN fieldline_toll_vehicle_customers customer
    ON customer.vehicle_id = transponder.vehicle_id
  WHERE ta.account_reference LIKE 'TRN-AC-2026-%'
     OR ta.notes LIKE 'Training sample aligned to the active customer and contract records.%'
) selected
WHERE selected.vehicle_rank = 1;

SET @fieldline_toll_account_old_count = (
  SELECT COUNT(*)
  FROM toll_accounts
  WHERE account_reference LIKE 'TRN-AC-2026-%'
     OR notes LIKE 'Training sample aligned to the active customer and contract records.%'
);
SET @fieldline_toll_account_refresh_count = (
  SELECT COUNT(*) FROM fieldline_toll_account_refresh
);
SET @fieldline_toll_account_refresh_ready =
  ((SELECT COUNT(DISTINCT id)
    FROM fleet_customers
    WHERE status = 'Active'
      AND account_number IN ('CUST-GTB-001', 'CUST-GTB-002', 'CUST-GTB-003')) = 3
   AND @fieldline_toll_account_old_count > 0
   AND @fieldline_toll_account_refresh_count = @fieldline_toll_account_old_count
   AND (SELECT COUNT(DISTINCT account_number) FROM fieldline_toll_account_refresh) = 3);

SELECT @fieldline_toll_account_refresh_ready AS ready_to_refresh,
       @fieldline_toll_account_old_count AS existing_sample_accounts,
       @fieldline_toll_account_refresh_count AS sample_accounts_linked_to_current_customers,
       (SELECT COUNT(*) FROM fieldline_toll_vehicle_customers) AS contract_covered_geotab_vehicles;

UPDATE toll_accounts ta
JOIN fieldline_toll_account_refresh refresh ON refresh.account_id = ta.id
SET ta.provider = CASE MOD(refresh.account_sequence - 1, 4)
      WHEN 0 THEN 'E-ZPass'
      WHEN 1 THEN 'RiverLink'
      WHEN 2 THEN 'Pennsylvania Turnpike E-ZPass'
      ELSE 'Indiana Toll Road E-ZPass'
    END,
    ta.authority = CASE MOD(refresh.account_sequence - 1, 4)
      WHEN 0 THEN 'Ohio Turnpike and Infrastructure Commission'
      WHEN 1 THEN 'RiverLink Customer Service Center'
      WHEN 2 THEN 'Pennsylvania Turnpike Commission'
      ELSE 'Indiana Toll Road Concession Company'
    END,
    ta.customer_id = refresh.customer_id,
    ta.account_reference = CONCAT(refresh.account_number, '-TOLL-', LPAD(refresh.account_sequence, 2, '0')),
    ta.account_display_name = CONCAT(refresh.customer_name, ' - Fleet Toll Account ', LPAD(refresh.account_sequence, 2, '0')),
    ta.account_holder_legal_name = refresh.customer_name,
    ta.account_holder_type = 'Customer',
    ta.account_opened = COALESCE(refresh.contract_start, DATE_SUB(CURRENT_DATE, INTERVAL 1 YEAR)),
    ta.billing_method = 'Monthly invoice',
    ta.auto_replenishment = IF(MOD(refresh.account_sequence, 2) = 0, 'Yes', 'No'),
    ta.auto_replenishment_threshold = IF(MOD(refresh.account_sequence, 2) = 0, 250.00, NULL),
    ta.last_known_balance = ROUND(450.00 + refresh.account_sequence * 37.80 + refresh.customer_account_count * 125.00, 2),
    ta.balance_as_of = CURRENT_TIMESTAMP(3),
    ta.payment_method_status = 'Card on file',
    ta.fmc_branch = CONCAT(refresh.customer_name, ' - Fleet Operations'),
    ta.service_region = COALESCE(NULLIF(TRIM(refresh.operating_location), ''), 'Regional fleet operations'),
    ta.portal_reference = '',
    ta.last_sync_at = NULL,
    ta.status = 'Active',
    ta.notes = 'Training sample aligned to the active customer and contract records. Replace with verified toll-provider data.'
WHERE @fieldline_toll_account_refresh_ready = 1;

SELECT ta.account_reference, ta.account_display_name, ta.provider,
       ta.account_holder_legal_name AS customer, ta.account_holder_type,
       ta.status, ta.service_region
FROM toll_accounts ta
WHERE ta.notes LIKE 'Training sample aligned to the active customer and contract records.%'
ORDER BY ta.account_reference;

COMMIT;

DROP TEMPORARY TABLE fieldline_toll_account_refresh;
DROP TEMPORARY TABLE fieldline_toll_vehicle_customers;
