USE fieldline;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS geotab_site_seed;
DROP TEMPORARY TABLE IF EXISTS geotab_site_representatives;
DROP TEMPORARY TABLE IF EXISTS geotab_site_members;
DROP TEMPORARY TABLE IF EXISTS geotab_old_sites;

CREATE TEMPORARY TABLE geotab_site_members ENGINE=InnoDB AS
SELECT ranked.asset_id, ranked.device_id,
       NTILE(12) OVER (ORDER BY ranked.latitude, ranked.longitude, ranked.device_id) AS site_number,
       ranked.latitude, ranked.longitude, ranked.location_name
FROM (
  SELECT latest.asset_id, latest.device_id, latest.latitude, latest.longitude, latest.location_name
  FROM (
    SELECT d.asset_id, d.device_id, t.latitude, t.longitude, t.location_name,
           ROW_NUMBER() OVER (PARTITION BY d.device_id ORDER BY t.captured_at DESC, t.id DESC) AS rn
    FROM geotab_devices d
    JOIN assets a ON a.id = d.asset_id
    JOIN geotab_telemetry t ON t.device_id = d.device_id
    WHERE d.asset_id IS NOT NULL
      AND t.latitude BETWEEN -90 AND 90
      AND t.longitude BETWEEN -180 AND 180
      AND t.location_name IS NOT NULL
      AND TRIM(t.location_name) <> ''
  ) latest
  WHERE latest.rn = 1
) ranked;

CREATE TEMPORARY TABLE geotab_site_representatives ENGINE=InnoDB AS
SELECT ranked.site_number, ranked.location_name, ranked.latitude, ranked.longitude
FROM (
  SELECT centered.*,
         ROW_NUMBER() OVER (
           PARTITION BY centered.site_number
           ORDER BY POW(centered.latitude - centered.center_latitude, 2)
                  + POW(centered.longitude - centered.center_longitude, 2),
                    centered.device_id
         ) AS rn
  FROM (
    SELECT m.*,
           AVG(m.latitude) OVER (PARTITION BY m.site_number) AS center_latitude,
           AVG(m.longitude) OVER (PARTITION BY m.site_number) AS center_longitude
    FROM geotab_site_members m
  ) centered
) ranked
WHERE ranked.rn = 1;

CREATE TEMPORARY TABLE geotab_site_seed ENGINE=InnoDB AS
SELECT representative.site_number, UUID() AS site_id,
       CONCAT('Geotab Site ', LPAD(representative.site_number, 2, '0')) AS name,
       IF(RAND() < 0.5, 'Depot', 'Other') AS site_type,
       LEFT(representative.location_name, 500) AS address,
       representative.latitude,
       representative.longitude
FROM geotab_site_representatives representative;

SET @geotab_location_vehicle_count = (SELECT COUNT(*) FROM geotab_site_members);

CREATE TEMPORARY TABLE geotab_old_sites ENGINE=InnoDB AS
SELECT id FROM sites;

SELECT @geotab_location_vehicle_count AS vehicles_with_location,
       COUNT(*) AS sites_to_create,
       IF(@geotab_location_vehicle_count >= 10, 'Ready to replace Sites', 'Not enough located vehicles; existing Sites will be kept') AS validation
FROM geotab_site_members;

DELETE FROM sites
WHERE id IN (SELECT id FROM geotab_old_sites)
  AND @geotab_location_vehicle_count >= 10;

INSERT INTO sites (id, name, site_type, address, latitude, longitude, status)
SELECT site_id, name, site_type, address, latitude, longitude, 'Active'
FROM geotab_site_seed
WHERE @geotab_location_vehicle_count >= 10
ORDER BY site_number;

UPDATE assets a
JOIN geotab_site_members m ON m.asset_id = a.id
JOIN geotab_site_seed s ON s.site_number = m.site_number
SET a.site_id = s.site_id
WHERE @geotab_location_vehicle_count >= 10;

SELECT COUNT(*) AS sites_created FROM sites;

COMMIT;

DROP TEMPORARY TABLE geotab_site_seed;
DROP TEMPORARY TABLE geotab_site_representatives;
DROP TEMPORARY TABLE geotab_site_members;
DROP TEMPORARY TABLE geotab_old_sites;
