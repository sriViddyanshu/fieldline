import { randomUUID } from "node:crypto";
import { geocodeTollLocation } from "./geotab.js";
import { VerificationInputError, verifyTollViolation } from "./toll-violation-verification.js";

const LOCATION_MATCH_METERS = 20_000;

function normalizedPlateSql(column) {
  return `REPLACE(REPLACE(UPPER(TRIM(${column})), ' ', ''), '-', '')`;
}

function requiredText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new VerificationInputError(`${field} is required and must be no longer than ${maxLength} characters.`);
  }
  return value.trim();
}

function coordinate(value, field, min, max) {
  const parsed = Number(value);
  if (value === null || value === undefined || value === "" || !Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new VerificationInputError(`${field} must be a number from ${min} to ${max}.`);
  }
  return parsed;
}

function sqlDateTime(date) {
  return date.toISOString().slice(0, 23).replace("T", " ");
}

function paymentTime(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export function isPaymentOnOrAfterNoticeDate(paymentAt, noticeDate) {
  const paymentTimeValue = paymentTime(paymentAt);
  const noticeTimeValue = paymentTime(noticeDate);
  return paymentTimeValue !== null && noticeTimeValue !== null
    && paymentTimeValue >= noticeTimeValue;
}

export function isWithinTollLocationRadius(distanceMeters) {
  return Number.isFinite(distanceMeters) && distanceMeters >= 0
    && distanceMeters <= LOCATION_MATCH_METERS;
}

export function selectTollObservation(rows, tollLatitude, tollLongitude) {
  const candidates = rows.map((row) => {
    const latitude = Number(row.latitude);
    const longitude = Number(row.longitude);
    const distanceMeters = haversineMeters(tollLatitude, tollLongitude, latitude, longitude);
    return {
      ...row,
      latitude,
      longitude,
      distanceMeters,
      timeDifferenceMilliseconds: Number(row.timeDifferenceMilliseconds),
    };
  }).filter((row) => Number.isFinite(row.distanceMeters));
  const withinRadius = candidates.filter((row) => isWithinTollLocationRadius(row.distanceMeters));
  const ranking = withinRadius.length ? withinRadius : candidates;
  ranking.sort((a, b) => withinRadius.length
    ? a.timeDifferenceMilliseconds - b.timeDifferenceMilliseconds
    : a.distanceMeters - b.distanceMeters
      || a.timeDifferenceMilliseconds - b.timeDifferenceMilliseconds);
  return ranking[0] || null;
}

export function classifyDuplicateNotices(noticeNumber, candidates) {
  const matchingCases = candidates.filter((row) => row.noticeNumber !== noticeNumber);
  return {
    status: matchingCases.length ? "POSSIBLE_DUPLICATE" : "NO_DUPLICATE_FOUND",
    matchingCases,
  };
}

export function haversineMeters(latitudeA, longitudeA, latitudeB, longitudeB) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDifference = radians(latitudeB - latitudeA);
  const longitudeDifference = radians(longitudeB - longitudeA);
  const value = Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(radians(latitudeA)) * Math.cos(radians(latitudeB))
    * Math.sin(longitudeDifference / 2) ** 2;
  const boundedValue = Math.min(1, Math.max(0, value));
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(boundedValue), Math.sqrt(1 - boundedValue));
}

function isSuccessfulPayment(status) {
  return /success|paid|posted|complete|settled|reconciled/i.test(status || "")
    && !/not paid|unpaid|unsettled|incomplete|pending|processing|partial|fail|declin|revers|refund|void/i.test(status || "");
}

function paymentMentioned(...values) {
  return values.some((value) => /\b(paid|payment (?:already )?(?:done|paid|complete(?:d)?|settled)|settled|reconciled)\b/i.test(value || ""));
}

export async function verifyAutomationNotice(pool, body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new VerificationInputError("Request body must be a JSON object.");
  }

  const plateNumber = requiredText(body.plateNumber, "plateNumber", 40);
  const vinLast4 = requiredText(body.vinLast4, "vinLast4", 4).toUpperCase();
  const noticeNumber = requiredText(body.noticeNumber, "noticeNumber", 180);
  const noticeDateTime = requiredText(body.noticeDateTime, "noticeDateTime", 40);
  const noticeIssuedAtText = body.noticeIssuedAt === undefined || body.noticeIssuedAt === null
    ? null : requiredText(body.noticeIssuedAt, "noticeIssuedAt", 40);
  const normalizedPlate = plateNumber.replace(/[\s-]/g, "").toUpperCase();
  if (!/^[A-Z0-9]+$/.test(normalizedPlate)) {
    throw new VerificationInputError("plateNumber must contain only letters and numbers.");
  }
  if (!/^[A-HJ-NPR-Z0-9]{4}$/.test(vinLast4)) {
    throw new VerificationInputError("vinLast4 must contain the last four valid VIN characters.");
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i.test(noticeDateTime)) {
    throw new VerificationInputError("noticeDateTime must be ISO 8601 and include a timezone, for example 2026-09-14T08:42:00-07:00.");
  }
  const noticeDate = new Date(noticeDateTime);
  if (Number.isNaN(noticeDate.getTime())) {
    throw new VerificationInputError("noticeDateTime must be a valid ISO 8601 date and time.");
  }
  if (noticeIssuedAtText
    && !/^\d{4}-\d{2}-\d{2}$/.test(noticeIssuedAtText)
    && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i.test(noticeIssuedAtText)) {
    throw new VerificationInputError("noticeIssuedAt must be YYYY-MM-DD or ISO 8601 with a timezone.");
  }
  const noticeIssuedAt = noticeIssuedAtText ? new Date(noticeIssuedAtText) : null;
  if (noticeIssuedAt && Number.isNaN(noticeIssuedAt.getTime())) {
    throw new VerificationInputError("noticeIssuedAt must be a valid ISO 8601 date and time.");
  }
  const noticeAmount = Number(body.noticeAmount);
  if (body.noticeAmount === null || body.noticeAmount === undefined || body.noticeAmount === ""
    || !Number.isFinite(noticeAmount) || noticeAmount < 0 || noticeAmount > 999999999) {
    throw new VerificationInputError("noticeAmount must be a non-negative number.");
  }
  const tollLocation = body.tollLocation;
  if (!tollLocation || typeof tollLocation !== "object" || Array.isArray(tollLocation)) {
    throw new VerificationInputError("tollLocation must include the road, location and direction from the notice.");
  }
  let tollCoordinates = null;
  let locationGeocode = null;
  const hasLatitude = tollLocation.latitude !== undefined && tollLocation.latitude !== null;
  const hasLongitude = tollLocation.longitude !== undefined && tollLocation.longitude !== null;
  if (hasLatitude !== hasLongitude) {
    throw new VerificationInputError("Provide both tollLocation.latitude and tollLocation.longitude, or provide tollLocation.road and tollLocation.location.");
  }
  if (hasLatitude && hasLongitude) {
    tollCoordinates = {
      latitude: coordinate(tollLocation.latitude, "tollLocation.latitude", -90, 90),
      longitude: coordinate(tollLocation.longitude, "tollLocation.longitude", -180, 180),
    };
    locationGeocode = {
      status: "COORDINATES_PROVIDED",
      source: "request",
      matchedName: null,
      displayName: null,
      osmType: null,
      category: null,
      type: null,
      importance: null,
      precision: "SUPPLIED_COORDINATES",
    };
  } else {
    const road = requiredText(tollLocation.road, "tollLocation.road", 180);
    const location = requiredText(tollLocation.location, "tollLocation.location", 300);
    const direction = typeof tollLocation.direction === "string" ? tollLocation.direction.trim() : "";
    if (direction.length > 120) {
      throw new VerificationInputError("tollLocation.direction must be no longer than 120 characters.");
    }
    let result;
    try {
      result = await geocodeTollLocation({ road, location, direction });
    } catch (error) {
      process.stderr.write(`Toll location geocoding failed: ${error.message}\n`);
      throw Object.assign(new Error("Could not geocode the toll location. Check network access or retry later."), {
        status: 503,
      });
    }
    if (result) {
      tollCoordinates = { latitude: result.latitude, longitude: result.longitude };
      const preciseTollPoint = result.osmType === "node" && /(toll|gantry)/i.test(`${result.category || ""} ${result.type || ""}`);
      locationGeocode = {
        status: preciseTollPoint ? "TOLL_POINT_FOUND" : "APPROXIMATE_RESULT",
        source: "OpenStreetMap Nominatim",
        queryUsed: result.matchedQuery,
        matchedName: result.matchedName,
        displayName: result.displayName,
        osmType: result.osmType,
        category: result.category,
        type: result.type,
        importance: result.importance,
        precision: preciseTollPoint ? "MAPPED_TOLL_POINT" : "NOT_CONFIRMED_AS_TOLL_POINT",
      };
    } else {
      locationGeocode = {
        status: "NO_MATCH",
        source: "OpenStreetMap Nominatim",
        matchedName: null,
        displayName: null,
        osmType: null,
        category: null,
        type: null,
        importance: null,
        precision: "UNAVAILABLE",
      };
    }
  }
  const tollLatitude = tollCoordinates?.latitude ?? null;
  const tollLongitude = tollCoordinates?.longitude ?? null;
  const transactionReference = typeof body.transactionReference === "string"
    ? body.transactionReference.trim() : "";
  const tollAccountReference = typeof body.tollAccountReference === "string"
    ? body.tollAccountReference.trim() : "";
  const tollRoad = typeof tollLocation.road === "string" ? tollLocation.road.trim() : "";
  const tollLocationName = typeof tollLocation.location === "string" ? tollLocation.location.trim() : "";
  const tollDirection = typeof tollLocation.direction === "string" ? tollLocation.direction.trim() : "";
  const noticeReason = typeof body.noticeReason === "string" ? body.noticeReason.trim() : "";
  for (const [field, value, maxLength] of [
    ["transactionReference", transactionReference, 180],
    ["tollAccountReference", tollAccountReference, 120],
    ["noticeReason", noticeReason, 500],
  ]) {
    if (value.length > maxLength) throw new VerificationInputError(`${field} must be no longer than ${maxLength} characters.`);
  }
  const toleranceValue = body.locationTimeToleranceMinutes === undefined
    ? 5 : Number(body.locationTimeToleranceMinutes);
  if (!Number.isInteger(toleranceValue) || toleranceValue < 0 || toleranceValue > 30) {
    throw new VerificationInputError("locationTimeToleranceMinutes must be an integer from 0 to 30.");
  }

  const eventAt = sqlDateTime(noticeDate);
  const utcIso = noticeDate.toISOString();
  const [vehicles] = await pool.execute(
    `SELECT a.id, a.name, a.vin, a.year, a.manufacturer, a.model
     FROM assets a
     WHERE EXISTS (
       SELECT 1 FROM vehicle_registrations r
       WHERE r.asset_id = a.id AND ${normalizedPlateSql("r.plate_number")} = ?
     )
       AND RIGHT(UPPER(TRIM(a.vin)), 4) = ?
       AND (a.vehicle_type IN ('Truck', 'Car', 'Trailer', 'Equipment') OR a.category = 'Vehicle')
     ORDER BY a.name
     LIMIT 3`,
    [normalizedPlate, vinLast4],
  );
  const vehicle = vehicles.length === 1 ? vehicles[0] : null;
  const verification = vehicle ? await verifyTollViolation(pool, {
    noticeNumber,
    vehicle: { licensePlate: plateNumber, vinLast4 },
    tollEvent: {
      passageDate: utcIso.slice(0, 10),
      passageTime: utcIso.slice(11, 23).replace(/Z$/, ""),
      timezone: "UTC",
      tollRoad,
      location: [tollLocationName, tollDirection].filter(Boolean).join(" - "),
      transactionReference,
      tollAccountReference,
      noticeReason,
    },
  }) : null;

  // Match mysql2's local-time serialization used when Geotab DATETIME values are written.
  const [geotabRows] = vehicle && tollCoordinates ? await pool.execute(
    `SELECT d.device_name AS deviceName,
            COALESCE(t.location_at, t.captured_at) AS observedAt,
            t.captured_at AS capturedAt, t.location_name AS locationName,
            t.latitude, t.longitude,
            ABS(TIMESTAMPDIFF(MICROSECOND, COALESCE(t.location_at, t.captured_at), ?)) / 1000
              AS timeDifferenceMilliseconds
     FROM geotab_telemetry t
     JOIN geotab_devices d ON d.device_id = t.device_id
     WHERE d.asset_id = ?
       AND t.latitude IS NOT NULL AND t.longitude IS NOT NULL
       AND COALESCE(t.location_at, t.captured_at)
         BETWEEN DATE_SUB(?, INTERVAL ? MINUTE) AND DATE_ADD(?, INTERVAL ? MINUTE)
     ORDER BY ABS(TIMESTAMPDIFF(MICROSECOND, COALESCE(t.location_at, t.captured_at), ?))
     LIMIT 500`,
    [noticeDate, vehicle.id, noticeDate, toleranceValue, noticeDate, toleranceValue, noticeDate],
  ) : [[]];
  const observation = tollCoordinates
    ? selectTollObservation(geotabRows, tollLatitude, tollLongitude)
    : null;
  const geotabLatitude = observation?.latitude ?? null;
  const geotabLongitude = observation?.longitude ?? null;
  const distanceMeters = observation?.distanceMeters ?? null;
  const locationStatus = !vehicle ? "VEHICLE_NOT_UNIQUELY_MATCHED"
    : !tollCoordinates ? "TOLL_LOCATION_NOT_GEOCODED"
      : !observation ? "NO_TELEMETRY_WITHIN_TIME_WINDOW"
        : isWithinTollLocationRadius(distanceMeters) ? "PASS" : "FAIL";

  const [noticeCases] = vehicle ? await pool.execute(
    `SELECT id, notice_number AS noticeNumber, authority,
            DATE_FORMAT(event_at, '%Y-%m-%d %H:%i:%s.%f') AS eventAt,
            ABS(TIMESTAMPDIFF(MICROSECOND, event_at, ?)) / 1000 AS eventTimeDifferenceMilliseconds,
            amount, case_status AS caseStatus, verification_status AS verificationStatus,
            authority_outcome AS authorityOutcome, recommendation, next_action AS nextAction
     FROM toll_violations
     WHERE notice_number = ?
       AND (vehicle_id = ? OR (vehicle_id IS NULL AND ${normalizedPlateSql("plate_shown")} = ?))
     ORDER BY created_at DESC
     LIMIT 20`,
    [eventAt, noticeNumber, vehicle.id, normalizedPlate],
  ) : [[]];

  const [paymentEvents] = vehicle ? await pool.execute(
    `SELECT payment_reference AS paymentReference, payment_status AS paymentStatus,
            amount, currency, payment_at AS paymentAt
     FROM toll_payment_events
     WHERE related_notice_number = ?
       AND (vehicle_id = ? OR vehicle_id IS NULL)
     ORDER BY payment_at DESC
     LIMIT 100`,
    [noticeNumber, vehicle.id],
  ) : [[]];
  const [fleetPaymentRows] = noticeCases.length ? await pool.execute(
    `SELECT fp.payment_reference AS paymentReference, fp.status AS paymentStatus,
            fp.amount, fp.paid_at AS paymentAt
     FROM fleet_payments fp
     JOIN toll_violations v ON v.id = fp.violation_id
     WHERE v.notice_number = ?
       AND (v.vehicle_id = ? OR (v.vehicle_id IS NULL AND ${normalizedPlateSql("v.plate_shown")} = ?))
     ORDER BY fp.created_at DESC
     LIMIT 100`,
    [noticeNumber, vehicle.id, normalizedPlate],
  ) : [[]];
  const paymentRows = [
    ...paymentEvents.map((row) => ({ ...row, source: "toll_payment_event" })),
    ...fleetPaymentRows.map((row) => ({ ...row, source: "fleet_payment" })),
  ].map((row) => {
    const dateMatchesNotice = isPaymentOnOrAfterNoticeDate(row.paymentAt, noticeIssuedAt || noticeDate);
    return {
      ...row,
      dateMatchesNotice,
      dateCheck: row.paymentAt === null || row.paymentAt === undefined
        ? "PAYMENT_DATE_MISSING"
        : dateMatchesNotice ? "ON_OR_AFTER_NOTICE_DATE" : "BEFORE_NOTICE_DATE",
    };
  });
  const dateMatchedPayments = paymentRows.filter((row) => row.dateMatchesNotice);
  const successfulPayments = dateMatchedPayments.filter((row) => isSuccessfulPayment(row.paymentStatus));
  const amountsBySource = new Map();
  for (const payment of successfulPayments) {
    amountsBySource.set(payment.source, (amountsBySource.get(payment.source) || 0) + Number(payment.amount || 0));
  }
  const paidAmount = Math.max(0, ...amountsBySource.values());
  const hasPaidCaseStatus = noticeCases.some((row) => paymentMentioned(
    row.caseStatus, row.authorityOutcome, row.verificationStatus, row.recommendation, row.nextAction,
  ));
  const paymentStatus = successfulPayments.length > 0 && paidAmount >= noticeAmount
    ? "PAID"
    : paidAmount > 0 ? "PARTIALLY_PAID"
      : dateMatchedPayments.some((row) => /pending|processing/i.test(row.paymentStatus || ""))
        ? "PAYMENT_PENDING" : hasPaidCaseStatus ? "PAYMENT_DATE_UNCONFIRMED" : "NOT_PAID";

  const [possibleDuplicates] = vehicle ? await pool.execute(
    `SELECT id, notice_number AS noticeNumber, event_at AS eventAt, amount, case_status AS caseStatus
     FROM toll_violations
     WHERE (vehicle_id = ? OR (vehicle_id IS NULL AND ${normalizedPlateSql("plate_shown")} = ?))
       AND event_at BETWEEN DATE_SUB(?, INTERVAL ? MINUTE) AND DATE_ADD(?, INTERVAL ? MINUTE)
       AND ABS(COALESCE(amount, 0) - ?) < 0.01
     ORDER BY created_at DESC
     LIMIT 20`,
    [vehicle.id, normalizedPlate, eventAt, toleranceValue, eventAt, toleranceValue, noticeAmount],
  ) : [[]];
  const exactNoticeExists = noticeCases.length > 0;
  const noticeDetailsMatch = noticeCases.some((row) => row.eventAt
    && Number(row.eventTimeDifferenceMilliseconds) <= toleranceValue * 60_000
    && row.amount !== null
    && Math.abs(Number(row.amount) - noticeAmount) < 0.01);
  const duplicateResult = classifyDuplicateNotices(noticeNumber, possibleDuplicates);

  const checks = {
    vehicleAssociation: {
      status: !vehicles.length ? "NOT_FOUND" : vehicles.length === 1 ? "MATCHED" : "MULTIPLE_MATCHES",
      vehicle: vehicle ? {
        id: vehicle.id,
        name: vehicle.name,
        vinLast4: vehicle.vin ? vehicle.vin.slice(-4).toUpperCase() : null,
        description: [vehicle.year, vehicle.manufacturer, vehicle.model].filter(Boolean).join(" ") || null,
      } : null,
    },
    noticeMatch: {
      status: !exactNoticeExists ? "NOT_FOUND" : noticeDetailsMatch ? "MATCHED" : "NOTICE_DETAILS_MISMATCH",
      noticeNumber,
      noticeAmount,
      records: noticeCases.map((row) => ({
        ...row,
        amount: row.amount === null ? null : Number(row.amount),
        amountMatchesInput: row.amount === null ? null : Math.abs(Number(row.amount) - noticeAmount) < 0.01,
        eventTimeMatches: Boolean(row.eventAt)
          && Number(row.eventTimeDifferenceMilliseconds) <= toleranceValue * 60_000,
      })),
    },
    tollLocation: {
      status: locationStatus,
      thresholdMeters: LOCATION_MATCH_METERS,
      thresholdKilometers: LOCATION_MATCH_METERS / 1_000,
      timeToleranceMinutes: toleranceValue,
      distanceMeters: distanceMeters === null ? null : Math.round(distanceMeters * 100) / 100,
      tollLocation: {
        road: tollRoad || null,
        location: tollLocationName || null,
        direction: tollDirection || null,
        coordinates: tollCoordinates,
        geocoding: locationGeocode,
      },
      noticeCoordinates: tollCoordinates,
      geotabObservation: observation ? {
        deviceName: observation.deviceName,
        observedAt: observation.observedAt,
        capturedAt: observation.capturedAt,
        locationName: observation.locationName,
        latitude: geotabLatitude,
        longitude: geotabLongitude,
        timeDifferenceMilliseconds: Number(observation.timeDifferenceMilliseconds),
      } : null,
      explanation: locationStatus === "PASS"
        ? `The Geotab point is within ${LOCATION_MATCH_METERS / 1_000} km of the toll coordinates and within the selected time window.`
        : locationStatus === "FAIL"
          ? `The nearest Geotab point in the selected time window is more than ${LOCATION_MATCH_METERS / 1_000} km from the toll coordinates.`
          : locationStatus === "TOLL_LOCATION_NOT_GEOCODED"
            ? "The toll road and location could not be geocoded. No coordinate comparison was made."
            : "No unique vehicle and time-matched Geotab coordinate were available for comparison.",
    },
    saleOrTheft: verification?.checks.saleOrTheft ?? { status: "INCONCLUSIVE", findings: ["A unique associated vehicle is required."] },
    payment: {
      status: vehicle ? paymentStatus : "INCONCLUSIVE",
      noticeAmount,
      paidAmount: Math.round(paidAmount * 100) / 100,
      paymentReferenceDate: (noticeIssuedAt || noticeDate).toISOString(),
      paymentDateRule: noticeIssuedAt
        ? "Only payments dated on or after noticeIssuedAt count toward this notice."
        : "Only payments dated on or after noticeDateTime count; provide noticeIssuedAt to compare against the notice issue date.",
      paymentRecords: paymentRows.map(({ dateMatchesNotice, dateCheck, ...row }) => ({
        ...row,
        dateMatchesNotice,
        dateCheck,
      })),
      paidCaseStatusFound: hasPaidCaseStatus,
    },
    duplicate: {
      status: vehicle ? duplicateResult.status : "INCONCLUSIVE",
      exactNoticeExists,
      matchingCases: duplicateResult.matchingCases,
    },
    driverAssignment: verification?.checks.driverCustomerAssignment
      ?? { status: "INCONCLUSIVE", findings: ["A unique associated vehicle is required."] },
  };
  const ownershipStatus = checks.saleOrTheft.status;
  const assignmentStatus = checks.driverAssignment.status;
  const overallStatus = checks.vehicleAssociation.status !== "MATCHED" ? "VEHICLE_REVIEW_REQUIRED"
    : ownershipStatus === "STOLEN_AT_EVENT_TIME" ? "POSSIBLE_STOLEN_VEHICLE"
      : ownershipStatus === "SOLD_BEFORE_EVENT" ? "VEHICLE_SOLD_BEFORE_EVENT"
        : !["NO_RELEVANT_EVENT_FOUND", "SOLD_AFTER_EVENT"].includes(ownershipStatus) ? "OWNERSHIP_REVIEW_REQUIRED"
        : checks.tollLocation.status === "FAIL" ? "TOLL_LOCATION_MISMATCH"
          : checks.tollLocation.status !== "PASS" ? "LOCATION_REVIEW_REQUIRED"
            : checks.payment.status === "PAID" ? "NOTICE_ALREADY_PAID"
              : checks.noticeMatch.status !== "MATCHED" ? "NOTICE_DETAILS_REVIEW_REQUIRED"
                : checks.duplicate.status === "DUPLICATE_CONFIRMED" ? "DUPLICATE_NOTICE_FOUND"
                  : checks.duplicate.status === "POSSIBLE_DUPLICATE" ? "POSSIBLE_DUPLICATE_NOTICE"
                    : checks.payment.status !== "NOT_PAID" ? "PAYMENT_REVIEW_REQUIRED"
                      : assignmentStatus !== "ASSIGNMENT_CONFIRMED" ? "DRIVER_ASSIGNMENT_REVIEW_REQUIRED"
                        : "VERIFIED_UNPAID_NOTICE";

  return {
    success: true,
    verificationId: verification?.verificationId ?? `VER-${randomUUID()}`,
    noticeNumber,
    noticeDateTime: noticeDate.toISOString(),
    tollPassage: {
      road: tollRoad || null,
      location: tollLocationName || null,
      direction: tollDirection || null,
      transactionReference: transactionReference || null,
      tollAccountReference: tollAccountReference || null,
      noticeReason: noticeReason || null,
    },
    overallStatus,
    checks,
    verifiedAt: new Date().toISOString(),
  };
}
