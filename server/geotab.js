import { randomUUID } from "node:crypto";
import GeotabApi from "mg-api-js";

const syncIntervalMs = 15 * 60 * 1000;
const nominatimIntervalMs = 1_100;
const odometerDiagnostics = [
  "DiagnosticOdometerId",
  "DiagnosticOBDOdometerReaderId",
  "DiagnosticJ1939TotalVehicleDistanceId",
  "DiagnosticJ1708TotalVehicleDistanceId",
];
let activeSync = null;
let lastNominatimRequestAt = 0;
const locationCache = new Map();
const tollLocationCache = new Map();

function configurationError() {
  return Object.assign(
    new Error("Geotab is not configured. Set GEOTAB_DATABASE, GEOTAB_USERNAME, and GEOTAB_PASSWORD in the API environment."),
    { status: 503 },
  );
}

function schemaError(error) {
  if (error?.code === "ER_NO_SUCH_TABLE" || error?.code === "ER_BAD_FIELD_ERROR") {
    return Object.assign(
      new Error("Geotab ingestion schema is missing or outdated. Ask a DBA to run database/geotab-ingestion-migration.sql and, for an existing installation, database/geotab-location-migration.sql, database/geotab-device-history-migration.sql, and database/geotab-site-coordinates-migration.sql."),
      { status: 503 },
    );
  }
  return error;
}

function safeError(error) {
  const message = error instanceof Error ? error.message : "";
  if (error?.code === "ER_DUP_ENTRY" && message.includes("assets_vin_unique")) {
    return "Geotab sync requires database/geotab-duplicate-vin-migration.sql. Ask a DBA to run it, then sync again.";
  }
  if (/InvalidUserException|Incorrect login credentials/i.test(message)) {
    return "Geotab rejected the API login. Verify the API username, password, and database access.";
  }
  if (/not configured/i.test(message)) return message;
  const errorName = error instanceof Error ? error.name : "UnknownError";
  let safeMessage = message;
  for (const secret of [
    process.env.GEOTAB_DATABASE,
    process.env.GEOTAB_USERNAME,
    process.env.GEOTAB_PASSWORD,
  ].filter(Boolean)) {
    for (const value of new Set([secret, encodeURIComponent(secret)])) {
      safeMessage = safeMessage.split(value).join("[redacted]");
    }
  }
  process.stderr.write(`Geotab sync failed (${errorName}): ${safeMessage.slice(0, 240)}\n`);
  return "Geotab sync failed. Check the API configuration and account permissions.";
}

function finiteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function locationCacheKey(latitude, longitude) {
  return `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
}

async function reverseGeocode(latitude, longitude) {
  const cacheKey = locationCacheKey(latitude, longitude);
  if (locationCache.has(cacheKey)) return locationCache.get(cacheKey);

  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(latitude));
  url.searchParams.set("lon", String(longitude));
  url.searchParams.set("zoom", "18");
  url.searchParams.set("addressdetails", "0");

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const waitMs = nominatimIntervalMs - (Date.now() - lastNominatimRequestAt);
    if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
    lastNominatimRequestAt = Date.now();

    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": process.env.GEOCODING_USER_AGENT?.trim()
            || "Fieldline/1.0 (fleet telemetry reverse geocoding)",
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        const error = Object.assign(
          new Error(`Nominatim returned HTTP ${response.status}.`),
          { status: response.status },
        );
        if (attempt < 2 && (response.status === 429 || response.status >= 500)) {
          const retryAfter = response.headers.get("retry-after");
          const retryAfterMs = retryAfter && Number.isFinite(Number(retryAfter))
            ? Number(retryAfter) * 1_000
            : retryAfter
              ? Math.max(0, Date.parse(retryAfter) - Date.now())
              : 0;
          await new Promise((resolve) => setTimeout(resolve, Math.max(retryAfterMs, (attempt + 1) * 1_000)));
          continue;
        }
        throw error;
      }

      const result = await response.json();
      const locationName = typeof result?.display_name === "string"
        ? result.display_name.trim().slice(0, 500)
        : "";
      if (!locationName) return null;

      if (locationCache.size >= 10_000) {
        locationCache.delete(locationCache.keys().next().value);
      }
      locationCache.set(cacheKey, locationName);
      return locationName;
    } catch (error) {
      if (attempt === 2 || (error?.status && error.status !== 429 && error.status < 500)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 1_000));
    }
  }

  return null;
}

export async function geocodeTollLocation({ road, location, direction }) {
  const queries = buildTollLocationQueries({ road, location, direction });
  const cacheKey = queries.join("|").toLowerCase();
  if (tollLocationCache.has(cacheKey)) return tollLocationCache.get(cacheKey);

  for (const query of queries) {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "5");
    url.searchParams.set("addressdetails", "1");

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const waitMs = nominatimIntervalMs - (Date.now() - lastNominatimRequestAt);
      if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
      lastNominatimRequestAt = Date.now();

      try {
        const response = await fetch(url, {
          headers: {
            "User-Agent": process.env.GEOCODING_USER_AGENT?.trim()
              || "Fieldline/1.0 (fleet toll location geocoding)",
          },
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
          const error = Object.assign(
            new Error(`Toll location geocoding returned HTTP ${response.status}.`),
            { status: response.status },
          );
          if (attempt < 2 && (response.status === 429 || response.status >= 500)) {
            const retryAfter = response.headers.get("retry-after");
            const retryAfterMs = retryAfter && Number.isFinite(Number(retryAfter))
              ? Number(retryAfter) * 1_000
              : retryAfter
                ? Math.max(0, Date.parse(retryAfter) - Date.now())
                : 0;
            await new Promise((resolve) => setTimeout(resolve, Math.max(retryAfterMs, (attempt + 1) * 1_000)));
            continue;
          }
          throw error;
        }

        const results = await response.json();
        const matches = Array.isArray(results) ? results.map((result) => {
          const latitude = Number(result.lat);
          const longitude = Number(result.lon);
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
            || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
          return {
            latitude,
            longitude,
            displayName: typeof result.display_name === "string" ? result.display_name : null,
            matchedName: typeof result.name === "string" ? result.name : null,
            osmType: typeof result.osm_type === "string" ? result.osm_type : null,
            category: typeof result.class === "string" ? result.class
              : typeof result.category === "string" ? result.category : null,
            type: typeof result.type === "string" ? result.type : null,
            importance: Number.isFinite(Number(result.importance)) ? Number(result.importance) : null,
            matchedQuery: query,
          };
        }).filter(Boolean) : [];
        const result = matches[0] ?? null;
        if (result) {
          if (tollLocationCache.size >= 2_000) {
            tollLocationCache.delete(tollLocationCache.keys().next().value);
          }
          tollLocationCache.set(cacheKey, result);
          return result;
        }
        break;
      } catch (error) {
        if (attempt === 2 || (error?.status && error.status !== 429 && error.status < 500)) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 1_000));
      }
    }
  }
  return null;
}

export function buildTollLocationQueries({ road, location, direction }) {
  const normalizedLocation = typeof location === "string" ? location.trim() : "";
  const normalizedDirection = typeof direction === "string" ? direction.trim() : "";
  const normalizedRoad = typeof road === "string" ? road.trim() : "";
  const locationWithoutDirection = normalizedDirection
    ? normalizedLocation.replace(
      new RegExp(`(?:\\s*[,;|/–—-]\\s*|\\s+)${normalizedDirection.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"),
      "",
    ).trim()
    : normalizedLocation;
  return [...new Set([
    [normalizedLocation, normalizedDirection, normalizedRoad].filter(Boolean).join(", "),
    [locationWithoutDirection, normalizedRoad].filter(Boolean).join(", "),
    locationWithoutDirection,
  ].filter(Boolean))];
}

function geotabVehicleType(device) {
  const type = [device.vehicleType, device.deviceType, device.type]
    .filter((value) => typeof value === "string")
    .join(" ")
    .toLowerCase();
  if (/trailer/.test(type)) return "Trailer";
  if (/truck|tractor|heavy|bus/.test(type)) return "Truck";
  if (/car|passenger|light|van|pickup/.test(type)) return "Car";
  return "Equipment";
}

async function fetchGeotabTelematics() {
  const database = process.env.GEOTAB_DATABASE?.trim();
  const userName = process.env.GEOTAB_USERNAME?.trim();
  const password = process.env.GEOTAB_PASSWORD;
  if (!database || !userName || !password) throw configurationError();

  const api = new GeotabApi({
    credentials: { database, userName, password },
    path: process.env.GEOTAB_PATH?.trim() || "my.geotab.com",
  }, { rememberMe: false, timeout: 30 });

  const [devices, statusInfos] = await api.multiCall([
    ["Get", { typeName: "Device", resultsLimit: 50_000 }],
    ["Get", { typeName: "DeviceStatusInfo", resultsLimit: 50_000 }],
  ]);
  if (!Array.isArray(devices) || !Array.isArray(statusInfos)) {
    throw new Error("Geotab returned an unexpected response.");
  }

  const validDevices = devices.filter((device) => typeof device?.id === "string");
  const statusByDevice = new Map(
    statusInfos
      .map((status) => [typeof status?.device === "string" ? status.device : status?.device?.id, status])
      .filter(([id]) => typeof id === "string"),
  );
  const odometerByDevice = new Map();
  const odometerCalls = validDevices.flatMap((device) =>
    odometerDiagnostics.map((diagnosticId) => [
      "Get",
      {
        typeName: "StatusData",
        search: {
          deviceSearch: { id: device.id },
          diagnosticSearch: { id: diagnosticId },
        },
        sort: { sortBy: "date", sortDirection: "Descending" },
        resultsLimit: 1,
      },
    ]),
  );

  for (let offset = 0; offset < odometerCalls.length; offset += 100) {
    const results = await api.multiCall(odometerCalls.slice(offset, offset + 100));
    if (!Array.isArray(results)) throw new Error("Geotab returned unexpected odometer data.");

    for (let index = 0; index < results.length; index += 1) {
      const record = Array.isArray(results[index]) ? results[index][0] : null;
      const requestedDeviceId = odometerCalls[offset + index][1].search.deviceSearch.id;
      const value = finiteNumber(record?.data);
      const timestamp = Date.parse(record?.dateTime);
      if (value === null || !Number.isFinite(timestamp)) continue;

      const current = odometerByDevice.get(requestedDeviceId);
      if (!current || timestamp > Date.parse(current.dateTime)) {
        odometerByDevice.set(requestedDeviceId, { value, dateTime: record.dateTime });
      }
    }
  }

  return validDevices.map((device) => {
    const status = statusByDevice.get(device.id);
    const latitude = finiteNumber(status?.latitude);
    const longitude = finiteNumber(status?.longitude);
    return {
      deviceId: device.id,
      deviceName: typeof device.name === "string" ? device.name.trim().slice(0, 180) : `Geotab ${device.id}`,
      serialNumber: typeof device.serialNumber === "string" ? device.serialNumber.trim().slice(0, 40) : "",
      vin: typeof device.vehicleIdentificationNumber === "string"
        ? device.vehicleIdentificationNumber.trim().slice(0, 32).toUpperCase()
        : "",
      vehicleType: geotabVehicleType(device),
      manufacturer: typeof device.make === "string" ? device.make.slice(0, 120) : "",
      model: typeof device.model === "string" ? device.model.slice(0, 120) : "",
      year: Number.isInteger(Number(device.year)) && Number(device.year) >= 1886 && Number(device.year) <= 9999
        ? Number(device.year)
        : null,
      latitude: latitude !== null && latitude >= -90 && latitude <= 90 ? latitude : null,
      longitude: longitude !== null && longitude >= -180 && longitude <= 180 ? longitude : null,
      speed: finiteNumber(status?.speed),
      isDriving: typeof status?.isDriving === "boolean" ? status.isDriving : null,
      locationAt: typeof status?.dateTime === "string" ? status.dateTime : null,
      odometer: odometerByDevice.get(device.id)?.value ?? null,
      odometerAt: odometerByDevice.get(device.id)?.dateTime ?? null,
    };
  });
}

function geotabAssetName(device) {
  const deviceNumber = device.deviceName?.match(/(\d+)\s*$/)?.[1]
    || device.deviceId.match(/\d+$/)?.[0];
  const unitNumber = deviceNumber ? deviceNumber.padStart(3, "0") : device.deviceId;
  return `Vehicle Unit ${unitNumber}`.slice(0, 180);
}

async function findOrCreateLocationSite(connection, device) {
  const address = typeof device.locationName === "string" ? device.locationName.trim().slice(0, 500) : "";
  const hasCoordinates = Number.isFinite(device.latitude) && Number.isFinite(device.longitude)
    && device.latitude >= -90 && device.latitude <= 90
    && device.longitude >= -180 && device.longitude <= 180;

  if (hasCoordinates) {
    const [siteCountRows] = await connection.execute(
      "SELECT COUNT(*) AS siteCount FROM sites WHERE name LIKE 'Geotab Site %' AND latitude IS NOT NULL AND longitude IS NOT NULL",
    );
    if (Number(siteCountRows[0]?.siteCount) >= 10) {
      const [geotabSites] = await connection.execute(
        `SELECT id FROM sites
         WHERE name LIKE 'Geotab Site %' AND latitude IS NOT NULL AND longitude IS NOT NULL
         ORDER BY POW(latitude - ?, 2) + POW(longitude - ?, 2), created_at, id
         LIMIT 1 FOR UPDATE`,
        [device.latitude, device.longitude],
      );
      if (geotabSites[0]) return geotabSites[0].id;
    }
  }

  if (address) {
    const [siteRows] = await connection.execute(
      `SELECT id FROM sites
       WHERE address <> '' AND LOWER(TRIM(address)) = LOWER(TRIM(?))
       ORDER BY created_at, id LIMIT 1 FOR UPDATE`,
      [address],
    );
    if (siteRows[0]) return siteRows[0].id;
  }

  if (!address) return null;

  const [numberRows] = await connection.execute(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(name, 13) AS UNSIGNED)), 0) + 1 AS nextNumber
     FROM sites WHERE name LIKE 'Geotab Site %'`,
  );
  const siteId = randomUUID();
  const siteName = `Geotab Site ${String(numberRows[0]?.nextNumber ?? 1).padStart(2, "0")}`;
  const siteType = Math.random() < 0.5 ? "Depot" : "Other";
  await connection.execute(
    `INSERT INTO sites (id, name, site_type, address, latitude, longitude, status)
     VALUES (?, ?, ?, ?, ?, ?, 'Active')`,
    [
      siteId,
      siteName,
      siteType,
      address,
      hasCoordinates ? device.latitude : null,
      hasCoordinates ? device.longitude : null,
    ],
  );
  return siteId;
}

async function persistDevice(connection, device) {
  const [mappingRows] = await connection.execute(
    `SELECT d.asset_id, d.vin, a.internal_asset_id
     FROM geotab_devices d
     LEFT JOIN assets a ON a.id = d.asset_id
     WHERE d.device_id = ? FOR UPDATE`,
    [device.deviceId],
  );
  let assetId = mappingRows[0]?.asset_id ?? null;
  if (device.deviceId.length > 74) {
    throw new Error(`Geotab device ID ${device.deviceId} is too long to store as a Fieldline internal asset ID.`);
  }
  const internalId = `GEOTAB-${device.deviceId}`;
  const assetName = geotabAssetName(device);
  let updateExistingAsset = Boolean(assetId);
  const geotabManaged = mappingRows[0]?.internal_asset_id?.startsWith("GEOTAB-") ?? false;

  if (!assetId) {
    const [existingAssetRows] = await connection.execute(
      `SELECT a.id, a.internal_asset_id, d.device_id AS assigned_device_id
       FROM assets a
       LEFT JOIN geotab_devices d ON d.asset_id = a.id AND d.device_id <> ?
       WHERE a.internal_asset_id = ?
       LIMIT 1 FOR UPDATE`,
      [device.deviceId, internalId],
    );
    if (existingAssetRows[0]?.assigned_device_id) {
      const { id: assignedAssetId, internal_asset_id: assignedInternalId, assigned_device_id: assignedDeviceId } = existingAssetRows[0];
      const assignedDeviceInternalId = `GEOTAB-${assignedDeviceId}`;
      if (!assignedInternalId?.startsWith("GEOTAB-")) {
        throw new Error(
          `Vehicle ${assignedAssetId} is linked to Geotab device ${assignedDeviceId} but has a conflicting internal asset ID. Review the vehicle mapping before syncing.`,
        );
      }
      await connection.execute(
        "UPDATE assets SET internal_asset_id = ? WHERE id = ? AND internal_asset_id = ?",
        [assignedDeviceInternalId, assignedAssetId, assignedInternalId],
      );
    }
    assetId = existingAssetRows[0]?.id ?? null;
    if (existingAssetRows[0]?.assigned_device_id) assetId = null;
    updateExistingAsset = Boolean(assetId);
  }

  if (assetId && device.vin && mappingRows[0]?.vin && mappingRows[0].vin !== device.vin) {
    if (!geotabManaged) {
      throw new Error(
        `Geotab device ${device.deviceId} changed VIN from ${mappingRows[0].vin} to ${device.vin}, but its linked vehicle is not managed by Geotab sync. Review the vehicle assignment before syncing.`,
      );
    }
  }

  if (!assetId && device.vin) {
    const [vehicleRows] = await connection.execute(
      `SELECT a.id FROM assets a
       LEFT JOIN geotab_devices d ON d.asset_id = a.id
       WHERE UPPER(TRIM(a.vin)) = ?
         AND (a.vehicle_type IN ('Truck', 'Car', 'Trailer', 'Equipment') OR a.category = 'Vehicle')
         AND d.device_id IS NULL
       ORDER BY a.created_at, a.id LIMIT 1 FOR UPDATE`,
      [device.vin],
    );
    assetId = vehicleRows[0]?.id ?? null;
    updateExistingAsset = Boolean(assetId);
  }

  const siteId = await findOrCreateLocationSite(connection, device);
  let created = false;
  if (!assetId) {
    assetId = randomUUID();
    await connection.execute(
      `INSERT INTO assets (
        id, name, category, vehicle_type, internal_asset_id, fleet_unit_number, vin,
        manufacturer, model, serial, site_id, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'In service')`,
      [
        assetId,
        assetName,
        device.vehicleType,
        device.vehicleType,
        internalId,
        assetName,
        device.vin || null,
        device.manufacturer,
        device.model,
        device.serialNumber,
        siteId,
      ],
    );
    created = true;
  } else if (updateExistingAsset) {
    await connection.execute(
      `UPDATE assets
       SET name = ?, category = ?, vehicle_type = ?, fleet_unit_number = ?,
         vin = COALESCE(NULLIF(?, ''), vin),
         site_id = COALESCE(?, site_id),
         internal_asset_id = IF(?, ?, internal_asset_id),
         year = COALESCE(?, year),
         manufacturer = COALESCE(NULLIF(?, ''), manufacturer),
         model = COALESCE(NULLIF(?, ''), model),
         serial = COALESCE(NULLIF(?, ''), serial)
       WHERE id = ?`,
      [
        assetName,
        device.vehicleType,
        device.vehicleType,
        assetName,
        device.vin,
        siteId,
        geotabManaged,
        internalId,
        device.year,
        device.manufacturer,
        device.model,
        device.serialNumber,
        assetId,
      ],
    );
  }

  await connection.execute(
    `INSERT INTO geotab_devices (device_id, asset_id, device_name, serial_number, vin, vehicle_type, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE asset_id = VALUES(asset_id), device_name = VALUES(device_name),
       serial_number = VALUES(serial_number), vin = VALUES(vin), vehicle_type = VALUES(vehicle_type),
       last_seen_at = CURRENT_TIMESTAMP(3)`,
    [device.deviceId, assetId, device.deviceName, device.serialNumber, device.vin, device.vehicleType],
  );
  return { assetId, created };
}

async function executeSync(pool, triggeredBy) {
  const runId = randomUUID();
  await pool.execute(
    "INSERT INTO geotab_sync_runs (id, triggered_by, status) VALUES (?, ?, 'Running')",
    [runId, triggeredBy],
  );

  let connection;
  try {
    const devices = await fetchGeotabTelematics();
    let locationLookupFailures = 0;
    let geocoderAvailable = true;
    for (const device of devices) {
      device.locationName = null;
      if (device.latitude === null || device.longitude === null) continue;
      if (!geocoderAvailable) {
        locationLookupFailures += 1;
        continue;
      }
      try {
        device.locationName = await reverseGeocode(device.latitude, device.longitude);
      } catch (error) {
        locationLookupFailures += 1;
        process.stderr.write(
          `Geotab reverse geocoding failed (${error?.message || "unknown error"}); coordinates were retained.\n`,
        );
        if (error?.status === 429 || error?.status >= 500) geocoderAvailable = false;
      }
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    let vehiclesCreated = 0;
    for (const device of devices) {
      const { assetId, created } = await persistDevice(connection, device);
      if (created) vehiclesCreated += 1;
      await connection.execute(
        `INSERT INTO geotab_telemetry (
          id, device_id, asset_id, captured_at, latitude, longitude, location_name, speed, is_driving,
          location_at, odometer, odometer_at
        ) VALUES (?, ?, ?, CURRENT_TIMESTAMP(3), ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          device.deviceId,
          assetId,
          device.latitude,
          device.longitude,
          device.locationName,
          device.speed,
          device.isDriving,
          device.locationAt ? new Date(device.locationAt) : null,
          device.odometer,
          device.odometerAt ? new Date(device.odometerAt) : null,
        ],
      );
      await connection.execute(
        `INSERT INTO geotab_device_snapshots (
          id, sync_run_id, device_id, asset_id, device_name, serial_number, vin, vehicle_type,
          manufacturer, model, year, latitude, longitude, location_name, speed, is_driving,
          location_at, odometer, odometer_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          runId,
          device.deviceId,
          assetId,
          device.deviceName,
          device.serialNumber,
          device.vin,
          device.vehicleType,
          device.manufacturer,
          device.model,
          device.year,
          device.latitude,
          device.longitude,
          device.locationName,
          device.speed,
          device.isDriving,
          device.locationAt ? new Date(device.locationAt) : null,
          device.odometer,
          device.odometerAt ? new Date(device.odometerAt) : null,
        ],
      );
    }

    await connection.commit();
    const result = {
      id: runId,
      status: "Succeeded",
      devicesSeen: devices.length,
      vehiclesCreated,
      telemetrySaved: devices.length,
      completedAt: new Date().toISOString(),
    };
    await pool.execute(
      `UPDATE geotab_sync_runs
       SET status = 'Succeeded', devices_seen = ?, vehicles_created = ?, telemetry_saved = ?,
           completed_at = CURRENT_TIMESTAMP(3)
       WHERE id = ?`,
      [result.devicesSeen, result.vehiclesCreated, result.telemetrySaved, runId],
    );
    if (locationLookupFailures) {
      process.stderr.write(
        `Geotab reverse geocoding failed for ${locationLookupFailures} device(s); coordinates were retained.\n`,
      );
    }
    return result;
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        safeError(rollbackError);
      }
    }
    const errorMessage = safeError(error);
    await pool.execute(
      `UPDATE geotab_sync_runs SET status = 'Failed', error_message = ?,
       completed_at = CURRENT_TIMESTAMP(3) WHERE id = ?`,
      [errorMessage.slice(0, 500), runId],
    );
    throw Object.assign(new Error(errorMessage), { status: error?.status || 502 });
  } finally {
    connection?.release();
  }
}

export async function syncGeotab(pool, triggeredBy = "manual") {
  if (!activeSync) {
    activeSync = executeSync(pool, triggeredBy)
      .catch((error) => { throw schemaError(error); })
      .finally(() => { activeSync = null; });
  }
  return activeSync;
}

export async function getGeotabOverview(pool) {
  try {
    const [devices] = await pool.query(
      `SELECT d.device_id AS deviceId, d.device_name AS deviceName, d.serial_number AS serialNumber,
         d.vin, d.vehicle_type AS vehicleType, d.last_seen_at AS lastSeenAt,
         a.id AS assetId, a.name AS assetName,
         t.latitude, t.longitude, t.location_name AS locationName, t.speed, t.is_driving AS isDriving,
         t.location_at AS locationAt, t.odometer, t.odometer_at AS odometerAt,
         t.captured_at AS capturedAt
       FROM geotab_devices d
       LEFT JOIN assets a ON a.id = d.asset_id
       LEFT JOIN geotab_telemetry t ON t.id = (
         SELECT latest.id FROM geotab_telemetry latest
         WHERE latest.device_id = d.device_id ORDER BY latest.captured_at DESC LIMIT 1
       )
       ORDER BY d.device_name, d.device_id`,
    );
    const [runs] = await pool.query(
      `SELECT id, triggered_by AS triggeredBy, status, devices_seen AS devicesSeen,
         vehicles_created AS vehiclesCreated, telemetry_saved AS telemetrySaved,
         error_message AS errorMessage, started_at AS startedAt, completed_at AS completedAt
       FROM geotab_sync_runs ORDER BY started_at DESC LIMIT 20`,
    );
    const [snapshots] = await pool.query(
      `SELECT s.id, s.sync_run_id AS syncRunId, s.device_id AS deviceId,
         s.asset_id AS assetId, a.name AS assetName, s.device_name AS deviceName,
         s.serial_number AS serialNumber, s.vin, s.vehicle_type AS vehicleType,
         s.latitude, s.longitude, s.location_name AS locationName, s.speed,
         s.is_driving AS isDriving, s.location_at AS locationAt, s.odometer,
         s.odometer_at AS odometerAt, s.captured_at AS capturedAt
       FROM geotab_device_snapshots s
       LEFT JOIN assets a ON a.id = s.asset_id
       ORDER BY s.captured_at DESC, s.id DESC LIMIT 100`,
    );
    return {
      devices: devices.map((device) => ({
        ...device,
        latitude: finiteNumber(device.latitude),
        longitude: finiteNumber(device.longitude),
        speed: finiteNumber(device.speed),
        odometer: finiteNumber(device.odometer),
        isDriving: device.isDriving === null ? null : Boolean(device.isDriving),
      })),
      snapshots: snapshots.map((snapshot) => ({
        ...snapshot,
        latitude: finiteNumber(snapshot.latitude),
        longitude: finiteNumber(snapshot.longitude),
        speed: finiteNumber(snapshot.speed),
        odometer: finiteNumber(snapshot.odometer),
        isDriving: snapshot.isDriving === null ? null : Boolean(snapshot.isDriving),
      })),
      runs,
    };
  } catch (error) {
    throw schemaError(error);
  }
}

export function startGeotabScheduler(pool) {
  const timer = setInterval(() => {
    void syncGeotab(pool, "scheduled").then((result) => {
      process.stdout.write(`Geotab scheduled sync completed: ${result.devicesSeen} devices.\n`);
    }).catch((error) => {
      process.stderr.write(`Geotab scheduled sync failed: ${error.message}\n`);
    });
  }, syncIntervalMs);
  timer.unref();
  return timer;
}
