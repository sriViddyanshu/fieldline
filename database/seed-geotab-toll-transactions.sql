USE fieldline;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS fieldline_toll_transaction_vehicles;
DROP TEMPORARY TABLE IF EXISTS fieldline_toll_transaction_numbers;

CREATE TEMPORARY TABLE fieldline_toll_transaction_vehicles ENGINE=InnoDB AS
SELECT eligible.link_number, eligible.toll_account_id, eligible.authority,
       eligible.account_reference, eligible.transponder_id, eligible.vehicle_id,
       eligible.vehicle_name, eligible.service_region
FROM (
  SELECT ROW_NUMBER() OVER (
           ORDER BY candidates.account_reference, candidates.vehicle_name, candidates.vehicle_id
         ) AS link_number,
         candidates.*
  FROM (
    SELECT ta.id AS toll_account_id,
           COALESCE(NULLIF(TRIM(ta.authority), ''), ta.provider) AS authority,
           ta.account_reference,
           transponder.transponder_id,
           vehicle.id AS vehicle_id,
           vehicle.name AS vehicle_name,
           ta.service_region,
           ROW_NUMBER() OVER (
             PARTITION BY vehicle.id
             ORDER BY transponder.effective_start DESC, ta.account_reference, transponder.transponder_id
           ) AS vehicle_rank
    FROM toll_accounts ta
    JOIN toll_transponders transponder
      ON transponder.toll_account_id = ta.id
     AND transponder.status = 'Active'
     AND transponder.effective_end IS NULL
     AND transponder.vehicle_id IS NOT NULL
    JOIN assets vehicle ON vehicle.id = transponder.vehicle_id
    WHERE (
        ta.account_reference LIKE 'TRN-AC-2026-%'
        OR ta.account_reference LIKE 'CUST-GTB-%-TOLL-%'
        OR ta.notes LIKE 'Training sample aligned to the active customer and contract records.%'
      )
      AND EXISTS (
        SELECT 1 FROM geotab_devices device WHERE device.asset_id = vehicle.id
      )
  ) candidates
  WHERE candidates.vehicle_rank = 1
) eligible;

CREATE TEMPORARY TABLE fieldline_toll_transaction_numbers ENGINE=InnoDB AS
WITH RECURSIVE transaction_numbers (sequence_number) AS (
  SELECT 1
  UNION ALL
  SELECT sequence_number + 1
  FROM transaction_numbers
  WHERE sequence_number < 60
)
SELECT sequence_number FROM transaction_numbers;

SET @fieldline_toll_transaction_vehicle_count = (
  SELECT COUNT(*) FROM fieldline_toll_transaction_vehicles
);
SET @fieldline_toll_transaction_ready = @fieldline_toll_transaction_vehicle_count > 0;

SELECT @fieldline_toll_transaction_ready AS ready_to_seed,
       60 AS transactions_to_seed,
       @fieldline_toll_transaction_vehicle_count AS eligible_geotab_vehicles,
       (SELECT COUNT(*) FROM toll_transactions
        WHERE transaction_reference BETWEEN 'TRN-TX-26-050001' AND 'TRN-TX-26-050060') AS existing_seeded_transactions;

INSERT INTO toll_transactions (
  id, authority, toll_account_id, transponder_id, vehicle_id, plate_number,
  transaction_reference, toll_at, location, amount, posting_status
)
SELECT CONCAT(
         SUBSTRING(SHA2(CONCAT('fieldline-toll-transaction|', LPAD(numbers.sequence_number, 3, '0')), 256), 1, 8), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-transaction|', LPAD(numbers.sequence_number, 3, '0')), 256), 9, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-transaction|', LPAD(numbers.sequence_number, 3, '0')), 256), 13, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-transaction|', LPAD(numbers.sequence_number, 3, '0')), 256), 17, 4), '-',
         SUBSTRING(SHA2(CONCAT('fieldline-toll-transaction|', LPAD(numbers.sequence_number, 3, '0')), 256), 21, 12)
       ),
       vehicle.authority,
       vehicle.toll_account_id,
       vehicle.transponder_id,
       vehicle.vehicle_id,
       '',
       CONCAT('TRN-TX-26-', LPAD(50000 + numbers.sequence_number, 6, '0')),
       DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL (numbers.sequence_number * 11) HOUR),
       CASE
         WHEN vehicle.authority LIKE '%Ohio%' THEN
           CASE MOD(numbers.sequence_number - 1, 4)
             WHEN 0 THEN 'Ohio Turnpike - Swanton interchange'
             WHEN 1 THEN 'Ohio Turnpike - Maumee toll plaza'
             WHEN 2 THEN 'Ohio Turnpike - Amherst toll plaza'
             ELSE 'Ohio Turnpike - Canfield toll plaza'
           END
         WHEN vehicle.authority LIKE '%RiverLink%' THEN
           CASE MOD(numbers.sequence_number - 1, 3)
             WHEN 0 THEN 'RiverLink - Abraham Lincoln Bridge'
             WHEN 1 THEN 'RiverLink - Lewis and Clark Bridge'
             ELSE 'RiverLink - Kennedy Bridge'
           END
         WHEN vehicle.authority LIKE '%Pennsylvania%' THEN
           CASE MOD(numbers.sequence_number - 1, 4)
             WHEN 0 THEN 'Pennsylvania Turnpike - Warrendale interchange'
             WHEN 1 THEN 'Pennsylvania Turnpike - New Stanton interchange'
             WHEN 2 THEN 'Pennsylvania Turnpike - Willow Grove interchange'
             ELSE 'Pennsylvania Turnpike - Valley Forge interchange'
           END
         WHEN vehicle.authority LIKE '%Indiana%' THEN
           CASE MOD(numbers.sequence_number - 1, 4)
             WHEN 0 THEN 'Indiana Toll Road - Portage toll plaza'
             WHEN 1 THEN 'Indiana Toll Road - Elkhart toll plaza'
             WHEN 2 THEN 'Indiana Toll Road - Angola toll plaza'
             ELSE 'Indiana Toll Road - Eastpoint toll plaza'
           END
         ELSE CONCAT('Sample toll point - ', COALESCE(NULLIF(TRIM(vehicle.service_region), ''), vehicle.authority))
       END,
       ROUND(3.25 + MOD(numbers.sequence_number * 317, 1650) / 100, 2),
       CASE
         WHEN MOD(numbers.sequence_number, 20) = 0 THEN 'Rejected'
         WHEN MOD(numbers.sequence_number, 15) = 0 THEN 'Pending'
         WHEN MOD(numbers.sequence_number, 22) = 0 THEN 'Disputed'
         ELSE 'Posted'
       END
FROM fieldline_toll_transaction_numbers numbers
JOIN fieldline_toll_transaction_vehicles vehicle
  ON vehicle.link_number = MOD(numbers.sequence_number - 1, @fieldline_toll_transaction_vehicle_count) + 1
WHERE @fieldline_toll_transaction_ready = 1
ON DUPLICATE KEY UPDATE
  authority = VALUES(authority),
  toll_account_id = VALUES(toll_account_id),
  transponder_id = VALUES(transponder_id),
  vehicle_id = VALUES(vehicle_id),
  transaction_reference = VALUES(transaction_reference),
  toll_at = VALUES(toll_at),
  location = VALUES(location),
  amount = VALUES(amount),
  posting_status = VALUES(posting_status),
  updated_at = CURRENT_TIMESTAMP(3);

SELECT tx.transaction_reference, tx.authority, ta.account_reference,
       vehicle.name AS vehicle, tx.transponder_id, tx.toll_at,
       tx.location, tx.amount, tx.posting_status
FROM toll_transactions tx
JOIN toll_accounts ta ON ta.id = tx.toll_account_id
JOIN assets vehicle ON vehicle.id = tx.vehicle_id
WHERE tx.transaction_reference BETWEEN 'TRN-TX-26-050001' AND 'TRN-TX-26-050060'
ORDER BY tx.transaction_reference;

COMMIT;

DROP TEMPORARY TABLE fieldline_toll_transaction_numbers;
DROP TEMPORARY TABLE fieldline_toll_transaction_vehicles;
