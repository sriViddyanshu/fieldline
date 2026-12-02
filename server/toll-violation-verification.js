import { randomUUID } from "node:crypto";

const timezoneOffsets = {
  UTC: 0,
  GMT: 0,
  PST: -480,
  PDT: -420,
  MST: -420,
  MDT: -360,
  CST: -360,
  CDT: -300,
  EST: -300,
  EDT: -240,
};

const timezoneNames = {
  PT: "America/Los_Angeles",
  ET: "America/New_York",
  CT: "America/Chicago",
  MT: "America/Denver",
};

export class VerificationInputError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value, field, maxLength = 500) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > maxLength) {
    throw new VerificationInputError(`${field} must be a string no longer than ${maxLength} characters.`);
  }
  const cleaned = value.trim();
  return cleaned || null;
}

function amount(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if ((typeof value !== "number" && typeof value !== "string") || !Number.isFinite(Number(value))) {
    throw new VerificationInputError(`${field} must be a valid number.`);
  }
  const parsed = Number(value);
  if (parsed < 0 || parsed > 999999999) throw new VerificationInputError(`${field} must be a non-negative amount.`);
  return Math.round((parsed + Number.EPSILON) * 100) / 100;
}

function normalizePlate(value) {
  return value?.replace(/[\s-]/g, "").toUpperCase() ?? null;
}

function dateOnly(value, field) {
  const input = text(value, field, 10);
  if (!input) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) throw new VerificationInputError(`${field} must use YYYY-MM-DD.`);
  const date = new Date(`${input}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input) {
    throw new VerificationInputError(`${field} must be a real calendar date.`);
  }
  return input;
}

function timezoneFor(value) {
  if (!value) return null;
  const normalized = value.trim().toUpperCase();
  if (Object.hasOwn(timezoneOffsets, normalized)) return { offsetMinutes: timezoneOffsets[normalized], name: normalized };
  const iana = timezoneNames[normalized] || value.trim();
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: iana }).format(0);
  } catch {
    throw new VerificationInputError("tollEvent.timezone must be a supported timezone abbreviation or IANA timezone.");
  }
  return { name: iana };
}

function dateTimeParts(value) {
  const match = value.match(/^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/);
  if (!match) throw new VerificationInputError("tollEvent.passageTime must use HH:mm, HH:mm:ss, or HH:mm:ss.SSS.");
  const [, hours, minutes, seconds = "00", fraction = ""] = match;
  const [hour, minute, second] = [hours, minutes, seconds].map(Number);
  if (hour > 23 || minute > 59 || second > 59) throw new VerificationInputError("tollEvent.passageTime is not a valid time.");
  return { hour, minute, second, milliseconds: Number(fraction.padEnd(3, "0")) };
}

function localEventTimeToUtc(date, time, zone) {
  if (!date || !time) return null;
  const { hour, minute, second, milliseconds } = dateTimeParts(time);
  const [year, month, day] = date.split("-").map(Number);
  const localEpoch = Date.UTC(year, month - 1, day, hour, minute, second, milliseconds);
  if (zone?.offsetMinutes !== undefined) return new Date(localEpoch - zone.offsetMinutes * 60_000);
  if (!zone) return new Date(localEpoch);

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone.name,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  let utcEpoch = localEpoch;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(utcEpoch)).map(({ type, value }) => [type, value]));
    const representedEpoch = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    const adjusted = localEpoch - (representedEpoch - Math.floor(utcEpoch / 1000) * 1000);
    if (adjusted === utcEpoch) break;
    utcEpoch = adjusted;
  }
  const resolved = new Date(utcEpoch);
  const resolvedParts = Object.fromEntries(formatter.formatToParts(resolved).map(({ type, value }) => [type, value]));
  if (Number(resolvedParts.year) !== year || Number(resolvedParts.month) !== month
    || Number(resolvedParts.day) !== day || Number(resolvedParts.hour) !== hour
    || Number(resolvedParts.minute) !== minute || Number(resolvedParts.second) !== second) {
    throw new VerificationInputError("tollEvent.passageTime does not exist in the supplied timezone.");
  }
  return resolved;
}

export function calculateExpectedAmount(unpaidToll, violationPenalty, creditsApplied, currency) {
  if (unpaidToll === null || violationPenalty === null || creditsApplied === null) return null;
  const precision = currency === "JPY" ? 0 : 2;
  const scale = 10 ** precision;
  return Math.round((unpaidToll + violationPenalty - creditsApplied + Number.EPSILON) * scale) / scale;
}

function buildIdentityCheck(noticeVehicle, vehicles, registrations) {
  if (!noticeVehicle.licensePlate && !noticeVehicle.vinLast4) {
    return {
      status: "NEEDS_REVIEW",
      matched: false,
      matchedVehicleId: null,
      noticeDetails: noticeVehicle,
      systemDetails: null,
      mismatchedFields: [],
      findings: ["Vehicle plate or VIN suffix is required to verify vehicle identity."],
      evidence: [],
    };
  }
  if (!vehicles.length) {
    return {
      status: "NOT_FOUND",
      matched: false,
      matchedVehicleId: null,
      noticeDetails: noticeVehicle,
      systemDetails: null,
      mismatchedFields: [],
      findings: ["No vehicle matched the supplied plate/state or VIN suffix."],
      evidence: [],
    };
  }
  if (vehicles.length > 1) {
    return {
      status: "NEEDS_REVIEW",
      matched: false,
      matchedVehicleId: null,
      noticeDetails: noticeVehicle,
      systemDetails: vehicles.map(({ vin, ...vehicle }) => ({
        ...vehicle,
        vinLast4: vin ? vin.slice(-4).toUpperCase() : null,
      })),
      mismatchedFields: [],
      findings: ["Multiple vehicle records match the supplied identifiers."],
      evidence: vehicles.map(({ id }) => ({ type: "vehicle", id })),
    };
  }
  const vehicle = vehicles[0];
  const matchingVehicleRegistrations = registrations.filter((item) => item.asset_id === vehicle.id);
  const registration = matchingVehicleRegistrations.find((item) =>
    (!noticeVehicle.licensePlate || normalizePlate(item.plate_number) === normalizePlate(noticeVehicle.licensePlate))
    && (!noticeVehicle.state || item.issuing_state.toUpperCase() === noticeVehicle.state.toUpperCase()))
    ?? matchingVehicleRegistrations[0] ?? null;
  const systemDetails = {
    licensePlate: registration?.plate_number ?? null,
    state: registration?.issuing_state ?? null,
    vinLast4: vehicle.vin ? vehicle.vin.slice(-Math.min(4, noticeVehicle.vinLast4?.length || 4)).toUpperCase() : null,
    vehicleDescription: [vehicle.year, vehicle.manufacturer, vehicle.model].filter(Boolean).join(" ") || null,
    registeredOwner: vehicle.legal_owner || null,
    vehicleId: vehicle.id,
  };
  const mismatchedFields = [];
  const supplied = [
    ["licensePlate", normalizePlate(noticeVehicle.licensePlate), normalizePlate(systemDetails.licensePlate)],
    ["state", noticeVehicle.state?.toUpperCase() ?? null, systemDetails.state?.toUpperCase() ?? null],
    ["vinLast4", noticeVehicle.vinLast4?.slice(-4).toUpperCase() ?? null, systemDetails.vinLast4],
  ];
  for (const [field, expected, actual] of supplied) {
    if (expected && actual && expected !== actual) mismatchedFields.push(field);
  }
  for (const [field, expected, actual] of [
    ["registeredOwner", noticeVehicle.registeredOwner, systemDetails.registeredOwner],
    ["vehicleDescription", noticeVehicle.vehicleDescription, systemDetails.vehicleDescription],
  ]) {
    if (expected && actual && !actual.toUpperCase().includes(expected.toUpperCase())) mismatchedFields.push(field);
  }
  const coreMatches = supplied.filter(([, expected]) => expected).every(([, expected, actual]) => expected === actual);
  const supportingMismatch = mismatchedFields.some((field) => ["registeredOwner", "vehicleDescription"].includes(field));
  const status = mismatchedFields.length ? "MISMATCH" : coreMatches ? "MATCH" : "PARTIAL_MATCH";
  return {
    status: supportingMismatch ? "NEEDS_REVIEW" : status,
    matched: !mismatchedFields.length && coreMatches,
    matchedVehicleId: vehicle.id,
    noticeDetails: noticeVehicle,
    systemDetails,
    mismatchedFields,
    findings: mismatchedFields.length ? ["One or more supplied vehicle details conflict with the matched fleet record."]
      : coreMatches ? ["Vehicle identity fields match the internal vehicle record."]
        : ["Available identifiers match, but some notice identity fields were not supplied."],
    evidence: [
      { type: "vehicle", id: vehicle.id },
      ...(registration ? [{ type: "registration", id: registration.id }] : []),
    ],
  };
}

function emptyCheck(status, finding) {
  return { status, findings: finding ? [finding] : [], evidence: [] };
}

function assessRecommendation(checks) {
  const identity = checks.vehicleIdentity;
  const event = checks.tollEvent;
  if (checks.saleOrTheft.status === "STOLEN_AT_EVENT_TIME") {
    return ["POSSIBLE_STOLEN_VEHICLE_EVENT", "A theft record overlaps the toll event and needs investigation."];
  }
  if (checks.saleOrTheft.status === "SOLD_BEFORE_EVENT"
    || checks.fleetMembership.status === "OUTSIDE_MEMBERSHIP_PERIOD"
    || identity.status === "MISMATCH") {
    return ["VEHICLE_OWNERSHIP_OR_FLEET_DISCREPANCY", "Vehicle identity or fleet records conflict with the notice."];
  }
  if (checks.duplicateNotice.status === "DUPLICATE_CONFIRMED"
    || checks.duplicateNotice.status === "PREVIOUSLY_RESOLVED") {
    return ["POSSIBLE_DUPLICATE_NOTICE", "A matching notice or resolved case already exists."];
  }
  if (checks.payment.status === "PAID") {
    return ["PAYMENT_ALREADY_RECORDED", "Payment history is linked to the toll passage; verify the payment evidence."];
  }
  if (checks.payment.status === "PAYMENT_REVERSED" || checks.payment.status === "PAYMENT_EVIDENCE_CONFLICT") {
    return ["PAYMENT_REVIEW_REQUIRED", "Payment and ledger evidence conflict or show a reversal; verify the final payment outcome."];
  }
  if (checks.driverCustomerAssignment.status === "ASSIGNMENT_CONFLICT"
    || checks.driverCustomerAssignment.status === "NEEDS_REVIEW") {
    return ["ASSIGNMENT_REVIEW_REQUIRED", "Driver or customer assignment needs review."];
  }
  if (checks.amountValidation.status === "AMOUNT_MISMATCH") {
    return ["NOTICE_AMOUNT_DISCREPANCY", "The notice total differs from the calculated expected total."];
  }
  if (identity.status === "NEEDS_REVIEW" || identity.status === "NOT_FOUND"
    || checks.fleetMembership.status === "INCONCLUSIVE"
  || !["NO_RELEVANT_EVENT_FOUND", "SOLD_AFTER_EVENT"].includes(checks.saleOrTheft.status)
  || !["MATCHED", "PARTIAL_MATCH"].includes(event.status)
  || ["NEEDS_REVIEW", "POTENTIAL_DUPLICATE"].includes(checks.duplicateNotice.status)
    || checks.amountValidation.status === "INCONCLUSIVE") {
    return ["VALIDATION_REQUIRED", "One or more required checks are inconclusive or require additional evidence."];
  }
  if (identity.status === "MATCH" && checks.fleetMembership.status === "CONFIRMED"
    && event.status === "MATCHED" && checks.payment.status === "UNPAID"
    && checks.duplicateNotice.status === "NO_DUPLICATE_FOUND"
    && checks.amountValidation.status === "AMOUNT_MATCH"
    && checks.driverCustomerAssignment.status === "ASSIGNMENT_CONFIRMED") {
    return ["VERIFIED_UNPAID_TOLL", "The vehicle, fleet membership, toll passage, assignment, amount and unpaid status were verified."];
  }
  return ["MANUAL_REVIEW_REQUIRED", "Conflicting or incomplete verification results require manual review."];
}

function sqlDateTime(date) {
  return date ? date.toISOString().slice(0, 23).replace("T", " ") : null;
}

function dateTimeInZone(date, zone) {
  if (zone.offsetMinutes !== undefined) {
    return sqlDateTime(new Date(date.getTime() + zone.offsetMinutes * 60_000));
  }
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: zone.name,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}.${String(date.getUTCMilliseconds()).padStart(3, "0")}`;
}

function databaseDateTime(value) {
  if (!(value instanceof Date)) return String(value ?? "");
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")} ${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}:${String(value.getSeconds()).padStart(2, "0")}.${String(value.getMilliseconds()).padStart(3, "0")}`;
}

function databaseDate(value) {
  return value == null ? null : databaseDateTime(value).slice(0, 10);
}

export async function verifyTollViolation(pool, body) {
  if (!isRecord(body)) throw new VerificationInputError("Request body must be a JSON object.");
  if (body.matchingOptions !== undefined && !isRecord(body.matchingOptions)) {
    throw new VerificationInputError("matchingOptions must be a JSON object.");
  }
  const notice = {
    noticeNumber: text(body.noticeNumber, "noticeNumber", 180),
    noticeIssuedDate: dateOnly(body.noticeIssuedDate, "noticeIssuedDate"),
    respondByDate: dateOnly(body.respondByDate, "respondByDate"),
    internalCaseTransaction: text(body.internalCaseTransaction, "internalCaseTransaction", 180),
    vehicle: body.vehicle === undefined ? {} : body.vehicle,
    tollEvent: body.tollEvent === undefined ? {} : body.tollEvent,
    amounts: body.amounts === undefined ? {} : body.amounts,
  };
  for (const [field, value] of [["vehicle", notice.vehicle], ["tollEvent", notice.tollEvent], ["amounts", notice.amounts]]) {
    if (!isRecord(value)) throw new VerificationInputError(`${field} must be a JSON object.`);
  }
  const vehicleInput = {
    licensePlate: text(notice.vehicle.licensePlate, "vehicle.licensePlate", 40),
    state: text(notice.vehicle.state, "vehicle.state", 80),
    vinLast4: text(notice.vehicle.vinLast4, "vehicle.vinLast4", 5),
    vehicleDescription: text(notice.vehicle.vehicleDescription, "vehicle.vehicleDescription", 180),
    registeredOwner: text(notice.vehicle.registeredOwner, "vehicle.registeredOwner", 180),
  };
  if (vehicleInput.vinLast4 && !/^[A-HJ-NPR-Z0-9]{4,5}$/i.test(vehicleInput.vinLast4)) {
    throw new VerificationInputError("vehicle.vinLast4 must contain four or five valid VIN characters.");
  }
  if (vehicleInput.state && !/^[A-Z0-9 -]+$/i.test(vehicleInput.state)) {
    throw new VerificationInputError("vehicle.state contains invalid characters.");
  }
  const event = {
    passageDate: dateOnly(notice.tollEvent.passageDate, "tollEvent.passageDate"),
    passageTime: text(notice.tollEvent.passageTime, "tollEvent.passageTime", 16),
    timezone: text(notice.tollEvent.timezone, "tollEvent.timezone", 64),
    tollRoad: text(notice.tollEvent.tollRoad, "tollEvent.tollRoad", 180),
    location: text(notice.tollEvent.location, "tollEvent.location", 300),
    transactionReference: text(notice.tollEvent.transactionReference, "tollEvent.transactionReference", 180),
    tollAccountReference: text(notice.tollEvent.tollAccountReference, "tollEvent.tollAccountReference", 120),
    noticeReason: text(notice.tollEvent.noticeReason, "tollEvent.noticeReason", 500),
  };
  const amounts = {
    unpaidToll: amount(notice.amounts.unpaidToll, "amounts.unpaidToll"),
    violationPenalty: amount(notice.amounts.violationPenalty, "amounts.violationPenalty"),
    creditsApplied: amount(notice.amounts.creditsApplied, "amounts.creditsApplied"),
    totalAmount: amount(notice.amounts.totalAmount, "amounts.totalAmount"),
    currency: (text(notice.amounts.currency, "amounts.currency", 3) || "USD").toUpperCase(),
  };
  if (!/^[A-Z]{3}$/.test(amounts.currency)) throw new VerificationInputError("amounts.currency must be a three-letter currency code.");
  const toleranceValue = body.matchingOptions?.timeToleranceMinutes;
  const toleranceMinutes = toleranceValue === undefined ? 10 : Number(toleranceValue);
  if (!Number.isInteger(toleranceMinutes) || toleranceMinutes < 0 || toleranceMinutes > 1440) {
    throw new VerificationInputError("matchingOptions.timeToleranceMinutes must be an integer from 0 to 1440.");
  }
  const hasIdentifier = notice.noticeNumber || notice.internalCaseTransaction || vehicleInput.licensePlate
    || vehicleInput.vinLast4 || event.transactionReference;
  if (!hasIdentifier) throw new VerificationInputError("Provide at least one notice, transaction, plate, or VIN identifier.");
  const verificationId = `VER-${randomUUID()}`;
  const startedAt = Date.now();
  const zone = timezoneFor(event.timezone);
  const databaseZoneValue = body.matchingOptions?.databaseTimezone === undefined
    ? "UTC"
    : text(body.matchingOptions.databaseTimezone, "matchingOptions.databaseTimezone", 64) || "UTC";
  const databaseZone = timezoneFor(databaseZoneValue);
  const passageUtc = localEventTimeToUtc(event.passageDate, event.passageTime, zone);
  const passageLocalParts = event.passageTime ? dateTimeParts(event.passageTime) : null;
  const passageAt = passageUtc && zone
    ? dateTimeInZone(passageUtc, databaseZone)
    : event.passageDate && passageLocalParts
      ? `${event.passageDate} ${String(passageLocalParts.hour).padStart(2, "0")}:${String(passageLocalParts.minute).padStart(2, "0")}:${String(passageLocalParts.second).padStart(2, "0")}.${String(passageLocalParts.milliseconds).padStart(3, "0")}`
      : null;
  const normalizedPlate = normalizePlate(vehicleInput.licensePlate);
  const vinLast4 = vehicleInput.vinLast4?.toUpperCase() ?? null;

  const identityConditions = [];
  const identityParams = [];
  if (normalizedPlate && vehicleInput.state) {
    identityConditions.push(`EXISTS (
      SELECT 1 FROM vehicle_registrations vr
      WHERE vr.asset_id = a.id
        AND REPLACE(REPLACE(UPPER(TRIM(vr.plate_number)), ' ', ''), '-', '') = ?
        AND UPPER(TRIM(vr.issuing_state)) = ?
    )`);
    identityParams.push(normalizedPlate, vehicleInput.state.toUpperCase());
  } else if (normalizedPlate) {
    identityConditions.push(`EXISTS (
      SELECT 1 FROM vehicle_registrations vr
      WHERE vr.asset_id = a.id
        AND REPLACE(REPLACE(UPPER(TRIM(vr.plate_number)), ' ', ''), '-', '') = ?
    )`);
    identityParams.push(normalizedPlate);
  }
  if (vinLast4) {
    identityConditions.push(`RIGHT(UPPER(TRIM(a.vin)), ?) = ?`);
    identityParams.push(vinLast4.length, vinLast4);
  }
  const [vehicles] = identityConditions.length ? await pool.execute(
    `SELECT a.id, a.name, a.vin, a.year, a.manufacturer, a.model, a.legal_owner,
            a.ownership_type, a.managing_fmc, a.acquisition_date, a.fleet_entry_date,
            a.fleet_exit_date, a.status
     FROM assets a
     WHERE (${identityConditions.join(" OR ")})
       AND (a.vehicle_type IN ('Truck', 'Car', 'Trailer', 'Equipment') OR a.category = 'Vehicle')
     LIMIT 20`,
    identityParams,
  ) : [[]];
  const vehicleIds = vehicles.map((vehicle) => vehicle.id);
  const placeholders = (items) => items.map(() => "?").join(", ");
  const [registrations] = vehicleIds.length ? await pool.execute(
    `SELECT id, asset_id, plate_number, issuing_state, plate_type, effective_start,
            effective_end, registration_expiration
     FROM vehicle_registrations
     WHERE asset_id IN (${placeholders(vehicleIds)})
     ORDER BY effective_start DESC`,
    vehicleIds,
  ) : [[]];
  const identity = buildIdentityCheck(vehicleInput, vehicles, registrations);
  const vehicleId = identity.status === "MATCH" || identity.status === "PARTIAL_MATCH"
    ? identity.matchedVehicleId : null;
  const matchedVehicle = vehicleId ? vehicles.find((row) => row.id === vehicleId) : null;
  const safeMatchedVehicle = matchedVehicle ? (({ vin, ...vehicle }) => ({
    ...vehicle,
    vinLast4: vin ? vin.slice(-4).toUpperCase() : null,
  }))(matchedVehicle) : null;
  const relevantVehicleIds = vehicleId ? [vehicleId] : vehicleIds;

  let ownershipRows = [];
  let lifecycleRows = [];
  if (relevantVehicleIds.length) {
    const ids = placeholders(relevantVehicleIds);
    const [ownership] = await pool.execute(
      `SELECT id, asset_id, legal_owner, leasing_company, managing_fmc, ownership_type,
              fleet_entry_date, fleet_exit_date, acquisition_date, effective_start, effective_end
       FROM vehicle_ownership
       WHERE asset_id IN (${ids}) ${event.passageDate ? "AND effective_start <= ? AND (effective_end IS NULL OR effective_end >= ?)" : ""}
       ORDER BY effective_start DESC`,
      event.passageDate ? [...relevantVehicleIds, event.passageDate, event.passageDate] : relevantVehicleIds,
    );
    ownershipRows = ownership;
    const [lifecycle] = await pool.execute(
      `SELECT id, asset_id, event_type, effective_at, reason, report_reference,
              reported_start, reported_end, recovery_at, handover_at
       FROM vehicle_events
       WHERE asset_id IN (${ids})
       ORDER BY effective_at DESC`,
      relevantVehicleIds,
    );
    lifecycleRows = lifecycle;
  }

  const lifecycleAtEvent = event.passageDate
    ? lifecycleRows.filter((row) => row.asset_id === vehicleId
      && (passageAt
        ? databaseDateTime(row.effective_at) <= passageAt
        : databaseDateTime(row.effective_at).slice(0, 10) < event.passageDate))
    : [];
  const sameDayLifecycleEvents = !passageAt && event.passageDate
    ? lifecycleRows.filter((row) => row.asset_id === vehicleId
      && databaseDateTime(row.effective_at).slice(0, 10) === event.passageDate)
    : [];

  let fleetMembership = emptyCheck("INCONCLUSIVE", "Toll passage date or effective fleet history is missing.");
  if (matchedVehicle && event.passageDate) {
    const effectiveOwnership = ownershipRows.find((row) => row.asset_id === vehicleId);
    const start = databaseDate(effectiveOwnership?.fleet_entry_date || effectiveOwnership?.effective_start || matchedVehicle.fleet_entry_date);
    const end = databaseDate(effectiveOwnership?.fleet_exit_date || effectiveOwnership?.effective_end || matchedVehicle.fleet_exit_date);
    const acquisitionDate = databaseDate(matchedVehicle.acquisition_date);
    if (acquisitionDate && event.passageDate < acquisitionDate) {
      fleetMembership = {
        status: "OUTSIDE_MEMBERSHIP_PERIOD",
        fleetEntryDate: start,
        fleetExitDate: end,
        vehicleStatusAtEvent: "NA",
        matchedFleetRecord: effectiveOwnership || safeMatchedVehicle,
        findings: ["The vehicle acquisition date is after the toll passage date."],
        evidence: [{ type: "vehicle", id: vehicleId }],
      };
    } else if ((start && event.passageDate < start) || (end && event.passageDate > end)) {
      fleetMembership = {
        status: "OUTSIDE_MEMBERSHIP_PERIOD",
        fleetEntryDate: start,
        fleetExitDate: end,
        vehicleStatusAtEvent: "NA",
        matchedFleetRecord: effectiveOwnership || safeMatchedVehicle,
        findings: ["The toll date falls outside the recorded fleet membership period."],
        evidence: effectiveOwnership ? [{ type: "vehicle_ownership", id: effectiveOwnership.id }] : [{ type: "vehicle", id: vehicleId }],
      };
    } else if (start && (!end || event.passageDate <= end)) {
      fleetMembership = {
        status: "CONFIRMED",
        fleetEntryDate: start,
        fleetExitDate: end,
        vehicleStatusAtEvent: sameDayLifecycleEvents.length ? "NEEDS_REVIEW"
          : lifecycleAtEvent[0]?.event_type || (passageAt ? matchedVehicle.status : "NA"),
        matchedFleetRecord: effectiveOwnership || safeMatchedVehicle,
        findings: ["The recorded fleet membership covers the toll passage date."],
        evidence: effectiveOwnership ? [{ type: "vehicle_ownership", id: effectiveOwnership.id }] : [{ type: "vehicle", id: vehicleId }],
      };
    }
  }

  const saleEvent = lifecycleRows.find((row) => row.asset_id === vehicleId
    && ["Sold", "Returned to lessor", "Retired"].includes(row.event_type));
  const assetIndicatesSale = matchedVehicle
    && ["sold", "returned to lessor", "retired"].includes(matchedVehicle.status?.toLowerCase());
  const saleEventDate = saleEvent
    ? databaseDate(saleEvent.effective_at)
    : databaseDate(matchedVehicle?.fleet_exit_date);
  const hasSaleRecord = Boolean(saleEvent || assetIndicatesSale || matchedVehicle?.fleet_exit_date);
  const saleBeforeEvent = hasSaleRecord && event.passageDate && saleEventDate && saleEventDate < event.passageDate;
  const saleAfterEvent = hasSaleRecord && event.passageDate && saleEventDate && saleEventDate > event.passageDate;
  const theftEvent = lifecycleAtEvent.find((row) => row.event_type === "Stolen");
  const recoveryEvent = theftEvent && lifecycleAtEvent.find((row) => row.event_type === "Recovered"
    && databaseDateTime(row.effective_at) >= databaseDateTime(theftEvent.effective_at));
  const saleOrTheft = {
    status: !event.passageDate || !matchedVehicle ? "INCONCLUSIVE" : theftEvent && !recoveryEvent ? "STOLEN_AT_EVENT_TIME"
      : sameDayLifecycleEvents.length ? "NEEDS_REVIEW"
        : saleBeforeEvent ? "SOLD_BEFORE_EVENT" : saleAfterEvent ? "SOLD_AFTER_EVENT"
        : hasSaleRecord || saleEvent || theftEvent ? "NEEDS_REVIEW" : "NO_RELEVANT_EVENT_FOUND",
    saleDate: saleEvent ? databaseDateTime(saleEvent.effective_at) : saleEventDate,
    theftDate: theftEvent ? databaseDateTime(theftEvent.effective_at) : null,
    recoveryDate: recoveryEvent ? databaseDateTime(recoveryEvent.recovery_at || recoveryEvent.effective_at) : null,
    caseReference: theftEvent?.report_reference || saleEvent?.report_reference || null,
    findings: [],
    evidence: [],
  };
  if (theftEvent) {
    saleOrTheft.findings.push("A theft lifecycle record exists; compare its effective/report dates and recovery record against the toll time.");
    saleOrTheft.evidence.push({ type: "vehicle_event", id: theftEvent.id });
  }
  if (saleEvent) {
    saleOrTheft.evidence.push({ type: "vehicle_event", id: saleEvent.id });
  } else if (hasSaleRecord) {
    saleOrTheft.evidence.push({ type: "vehicle", id: vehicleId });
  }
  if (hasSaleRecord) {
    saleOrTheft.findings.push(saleEventDate
      ? "The vehicle sale/disposal record was compared with the toll passage date."
      : "The vehicle is currently marked sold/disposed, but its effective sale date is missing; determine whether the sale occurred before the toll passage.");
  }
  if (!saleOrTheft.findings.length) saleOrTheft.findings.push(event.passageDate ? "No sale or theft lifecycle record was found for the matched vehicle." : "Toll date is required to assess sale or theft timing.");

  const transactionReferenceConditions = [];
  const transactionReferenceParams = [];
  if (event.transactionReference) {
    transactionReferenceConditions.push("t.transaction_reference = ?");
    transactionReferenceParams.push(event.transactionReference);
  }
  if (notice.internalCaseTransaction) {
    transactionReferenceConditions.push("t.transaction_reference = ?");
    transactionReferenceParams.push(notice.internalCaseTransaction);
  }
  const transactionIdentityConditions = [];
  const transactionIdentityParams = [];
  if (relevantVehicleIds.length) {
    transactionIdentityConditions.push(`t.vehicle_id IN (${placeholders(relevantVehicleIds)})`);
    transactionIdentityParams.push(...relevantVehicleIds);
  }
  if (normalizedPlate) {
    transactionIdentityConditions.push("REPLACE(REPLACE(UPPER(TRIM(t.plate_number)), ' ', ''), '-', '') = ?");
    transactionIdentityParams.push(normalizedPlate);
  }
  const transactionConditions = [];
  const transactionParams = [];
  if (transactionReferenceConditions.length) {
    transactionConditions.push(`(${transactionReferenceConditions.join(" OR ")})`);
    transactionParams.push(...transactionReferenceParams);
  }
  if (transactionIdentityConditions.length && event.passageDate) {
    const timeWindow = passageAt && zone
      ? "t.toll_at BETWEEN DATE_SUB(?, INTERVAL ? MINUTE) AND DATE_ADD(?, INTERVAL ? MINUTE)"
      : "DATE(t.toll_at) = ?";
    transactionConditions.push(`((${transactionIdentityConditions.join(" OR ")}) AND ${timeWindow})`);
    transactionParams.push(...transactionIdentityParams);
    if (passageAt && zone) transactionParams.push(passageAt, toleranceMinutes, passageAt, toleranceMinutes);
    else transactionParams.push(event.passageDate);
  } else if (transactionIdentityConditions.length && !event.passageDate && !transactionReferenceConditions.length) {
    transactionConditions.push(`(${transactionIdentityConditions.join(" OR ")})`);
    transactionParams.push(...transactionIdentityParams);
  }
  const timeToleranceMilliseconds = toleranceMinutes * 60_000;
  const [transactionRows] = transactionConditions.length ? await pool.execute(
    `SELECT t.id, t.authority, t.toll_account_id, t.transponder_id, t.vehicle_id,
            t.plate_number, t.transaction_reference, t.toll_at, t.location, t.amount,
            t.posting_status, ta.account_reference
     FROM toll_transactions t
     LEFT JOIN toll_accounts ta ON ta.id = t.toll_account_id
     WHERE (${transactionConditions.join(" OR ")})
     ORDER BY t.toll_at DESC
     LIMIT 200`,
    transactionParams,
  ) : [[]];
  const rankedTransactions = transactionRows.map((row) => {
    const exactReference = [event.transactionReference, notice.internalCaseTransaction]
      .some((reference) => reference && row.transaction_reference === reference);
    const [storedDate, storedTime] = databaseDateTime(row.toll_at).split(" ");
    const storedUtc = storedDate && storedTime ? localEventTimeToUtc(storedDate, storedTime, databaseZone) : null;
    const timestampDifference = passageUtc && zone && storedUtc && !Number.isNaN(storedUtc.getTime())
      ? Math.abs(storedUtc.getTime() - passageUtc.getTime()) : null;
    const timeMatch = Boolean(timestampDifference !== null && timestampDifference <= timeToleranceMilliseconds);
    const roadMatch = event.tollRoad ? `${row.authority} ${row.location}`.toUpperCase().includes(event.tollRoad.toUpperCase()) : false;
    const locationMatch = event.location ? row.location.toUpperCase().includes(event.location.toUpperCase()) : false;
    const amountMatch = amounts.unpaidToll !== null && Number(row.amount) === amounts.unpaidToll;
    const accountMatch = event.tollAccountReference && row.account_reference === event.tollAccountReference;
    const score = (exactReference ? 100 : 0) + (timeMatch ? 30 : 0) + (roadMatch ? 10 : 0)
      + (locationMatch ? 10 : 0) + (amountMatch ? 10 : 0) + (accountMatch ? 5 : 0);
    return { ...row, exactReference, timestampDifferenceMilliseconds: timestampDifference, timeMatch, roadMatch, locationMatch, amountMatch, score };
  }).sort((a, b) => b.score - a.score);
  const topTransaction = rankedTransactions[0] ?? null;
  const topTies = topTransaction ? rankedTransactions.filter((row) => row.score === topTransaction.score && row.score > 0) : [];
  const transactionMatched = Boolean(topTransaction && (topTransaction.exactReference
    || (topTransaction.timeMatch && (topTransaction.roadMatch || topTransaction.locationMatch || topTransaction.amountMatch))));
  const uniqueTransaction = transactionMatched && topTies.length === 1 ? topTransaction : null;
  const tollEvent = {
    status: !rankedTransactions.length ? "NOT_FOUND" : topTies.length > 1 ? "MULTIPLE_MATCHES"
      : uniqueTransaction ? "MATCHED" : topTransaction.score > 0 ? "PARTIAL_MATCH" : "NEEDS_REVIEW",
    matchedTransactionId: uniqueTransaction?.id ?? null,
    matchedTransactionReference: uniqueTransaction?.transaction_reference ?? null,
    actualTollDateTime: uniqueTransaction ? databaseDateTime(uniqueTransaction.toll_at) : null,
    actualTollAmount: uniqueTransaction ? Number(uniqueTransaction.amount) : null,
    tollRoad: uniqueTransaction?.authority ?? null,
    location: uniqueTransaction?.location ?? null,
    matchingCriteriaUsed: uniqueTransaction ? [
      ...(uniqueTransaction.exactReference ? ["EXACT_TRANSACTION_REFERENCE"] : []),
      ...(uniqueTransaction.timeMatch ? ["VEHICLE_AND_TIME_WITHIN_TOLERANCE"] : []),
      ...(uniqueTransaction.roadMatch ? ["ROAD"] : []),
      ...(uniqueTransaction.locationMatch ? ["LOCATION"] : []),
      ...(uniqueTransaction.amountMatch ? ["AMOUNT"] : []),
      ...(uniqueTransaction.accountMatch ? ["TOLL_ACCOUNT_REFERENCE"] : []),
    ] : [],
    candidateTransactions: rankedTransactions.map(({ id, transaction_reference, toll_at, amount: tollAmount, location, authority, posting_status, score }) => ({
      id, transactionReference: transaction_reference, tollAt: toll_at, amount: Number(tollAmount),
      location, authority, postingStatus: posting_status, matchScore: score,
    })),
    findings: !rankedTransactions.length ? ["No toll transaction matched the supplied identifiers."]
      : uniqueTransaction ? ["A unique toll transaction matched the supplied reference/time and supporting details."]
        : ["Toll transaction candidates exist but do not produce one sufficiently supported match."],
    evidence: uniqueTransaction ? [{ type: "toll_transaction", id: uniqueTransaction.id }] : [],
  };

  const caseConditions = [];
  const caseParams = [];
  if (notice.noticeNumber) {
    caseConditions.push("v.notice_number = ?");
    caseParams.push(notice.noticeNumber);
  }
  if (uniqueTransaction) {
    caseConditions.push("v.transaction_id = ?");
    caseParams.push(uniqueTransaction.id);
  }
  if (relevantVehicleIds.length) {
    caseConditions.push(`v.vehicle_id IN (${placeholders(relevantVehicleIds)})`);
    caseParams.push(...relevantVehicleIds);
  }
  const [caseRows] = caseConditions.length ? await pool.execute(
    `SELECT v.id, v.notice_number, v.authority, v.vehicle_id, v.transaction_id,
            v.plate_shown, v.event_at, v.amount, v.deadline, v.verification_status,
            v.approval_status, v.authority_outcome, v.case_status, v.source_case_id,
            v.prior_related_case_id, v.payment_event_id, t.transaction_reference
     FROM toll_violations v
     LEFT JOIN toll_transactions t ON t.id = v.transaction_id
     WHERE ${caseConditions.join(" OR ")}
     ORDER BY v.created_at DESC
     LIMIT 200`,
    caseParams,
  ) : [[]];
  const exactNoticeCases = notice.noticeNumber ? caseRows.filter((row) => row.notice_number === notice.noticeNumber) : [];
  const samePassageCases = uniqueTransaction ? caseRows.filter((row) => row.transaction_id === uniqueTransaction.id)
    : notice.internalCaseTransaction ? caseRows.filter((row) => row.transaction_reference === notice.internalCaseTransaction) : [];
  const matchingCases = [...new Map([...exactNoticeCases, ...samePassageCases].map((row) => [row.id, row])).values()];
  const duplicateNotice = {
    status: exactNoticeCases.length || samePassageCases.length ? "DUPLICATE_CONFIRMED"
      : caseRows.length ? "POTENTIAL_DUPLICATE" : "NO_DUPLICATE_FOUND",
    matchingCases: caseRows.map((row) => ({
      id: row.id, noticeNumber: row.notice_number, caseStatus: row.case_status,
      verificationStatus: row.verification_status, authorityOutcome: row.authority_outcome,
      transactionReference: row.transaction_reference, paymentEventId: row.payment_event_id,
    })),
    findings: exactNoticeCases.length ? ["A case with the same notice number already exists."]
      : samePassageCases.length ? ["A case is already linked to the matched toll transaction."]
        : caseRows.length ? ["Related vehicle cases exist, but the same notice or passage could not be confirmed."]
          : ["No matching notice number or linked toll case was found."],
    evidence: matchingCases.map(({ id }) => ({ type: "toll_violation", id })),
  };

  const paymentConditions = [];
  const paymentParams = [];
  if (uniqueTransaction) {
    paymentConditions.push("transaction_id = ?");
    paymentParams.push(uniqueTransaction.id);
  }
  if (notice.noticeNumber) {
    paymentConditions.push("related_notice_number = ?");
    paymentParams.push(notice.noticeNumber);
  }
  const [paymentRows] = paymentConditions.length ? await pool.execute(
    `SELECT id, payment_reference, transaction_id, related_notice_number, vehicle_id,
            toll_account_id, passage_at, payment_at, payment_type, payment_status,
            amount, currency, provider_payment_reference, ledger_entry_reference, exception_code
     FROM toll_payment_events
     WHERE ${paymentConditions.join(" OR ")}
     ORDER BY payment_at DESC LIMIT 200`,
    paymentParams,
  ) : [[]];
  const caseIds = matchingCases.map(({ id }) => id);
  const [fleetPaymentRows] = caseIds.length ? await pool.execute(
    `SELECT id, violation_id, vehicle_id, payment_type, payment_reference, amount,
            status, paid_at, receipt_link
     FROM fleet_payments WHERE violation_id IN (${placeholders(caseIds)})
     ORDER BY created_at DESC LIMIT 200`,
    caseIds,
  ) : [[]];
  const successfulPayments = paymentRows.filter((row) => /success|paid|posted|complete|settled/i.test(row.payment_status));
  const pendingPayments = paymentRows.filter((row) => /pending|processing/i.test(row.payment_status));
  const failedPayments = paymentRows.filter((row) => /fail|declin/i.test(row.payment_status));
  const reversedPayments = paymentRows.filter((row) => /revers|refund|void/i.test(row.payment_status));
  const paidFleetPayments = fleetPaymentRows.filter((row) => ["paid", "reconciled"].includes(row.status.toLowerCase()));
  const payment = {
    status: reversedPayments.length ? "PAYMENT_REVERSED" : successfulPayments.length || paidFleetPayments.length ? "PAID"
      : pendingPayments.length ? "PAYMENT_PENDING" : failedPayments.length ? "PAYMENT_FAILED"
        : uniqueTransaction ? "UNPAID" : "PAYMENT_NOT_FOUND",
    paymentAmount: [...successfulPayments, ...paidFleetPayments].reduce((sum, row) => sum + Number(row.amount), 0),
    paymentReference: successfulPayments[0]?.payment_reference || paidFleetPayments[0]?.payment_reference || null,
    paymentDate: successfulPayments[0]?.payment_at || paidFleetPayments[0]?.paid_at || null,
    paymentStatus: paymentRows.map(({ payment_reference, payment_status, amount: paymentAmount, payment_at, ledger_entry_reference }) => ({
      paymentReference: payment_reference, status: payment_status, amount: Number(paymentAmount),
      paymentAt: payment_at, ledgerReference: ledger_entry_reference,
    })),
    ledgerReference: successfulPayments[0]?.ledger_entry_reference || null,
    remainingAmount: uniqueTransaction ? Math.max(0, Number(uniqueTransaction.amount) - successfulPayments.reduce((sum, row) => sum + Number(row.amount), 0)) : null,
    findings: [],
    evidence: paymentRows.map(({ id }) => ({ type: "toll_payment_event", id }))
      .concat(fleetPaymentRows.map(({ id }) => ({ type: "fleet_payment", id }))),
  };
  payment.findings.push(payment.status === "PAID" ? "A successful payment record is linked to the matched passage or notice."
    : payment.status === "UNPAID" ? "No successful payment record was found for the matched passage."
      : payment.status === "PAYMENT_NOT_FOUND" ? "Payment status cannot be established without a matched passage or notice."
        : `Payment records indicate ${payment.status.toLowerCase().replaceAll("_", " ")}.`);

  const ledgerConditions = [];
  const ledgerParams = [];
  if (uniqueTransaction) {
    ledgerConditions.push("transaction_id = ?");
    ledgerParams.push(uniqueTransaction.id);
  }
  const tollAccountIds = [...new Set([uniqueTransaction?.toll_account_id, ...paymentRows.map((row) => row.toll_account_id)].filter(Boolean))];
  if (tollAccountIds.length) {
    ledgerConditions.push(`toll_account_id IN (${placeholders(tollAccountIds)})`);
    ledgerParams.push(...tollAccountIds);
  }
  const [ledgerRows] = ledgerConditions.length ? await pool.execute(
    `SELECT id, ledger_reference, toll_account_id, occurred_at, entry_type, transaction_id,
            transaction_reference, payment_event_id, payment_reference, signed_amount,
            running_balance, currency
     FROM toll_account_ledger WHERE ${ledgerConditions.join(" OR ")}
     ORDER BY occurred_at DESC LIMIT 200`,
    ledgerParams,
  ) : [[]];
  const ledgerByPassage = uniqueTransaction ? ledgerRows.filter((row) =>
    row.transaction_id === uniqueTransaction.id || row.transaction_reference === uniqueTransaction.transaction_reference
    || paymentRows.some((paymentRow) => row.payment_event_id === paymentRow.id)) : [];
  const ledgerTollDebits = ledgerByPassage.filter((row) => Number(row.signed_amount) < 0
    && !/revers|refund|void/i.test(row.entry_type));
  if (ledgerTollDebits.length && !reversedPayments.length && !successfulPayments.length && !paidFleetPayments.length) {
    payment.status = pendingPayments.length || failedPayments.length ? "PAYMENT_EVIDENCE_CONFLICT" : "PAID";
    if (payment.status === "PAID") {
      payment.paymentAmount = ledgerTollDebits.reduce((sum, row) => sum + Math.abs(Number(row.signed_amount)), 0);
      payment.paymentReference = ledgerTollDebits[0].payment_reference || null;
      payment.paymentDate = ledgerTollDebits[0].occurred_at;
      payment.ledgerReference = ledgerTollDebits[0].ledger_reference;
    }
    payment.findings[0] = payment.status === "PAID"
      ? "A negative ledger entry linked to the toll passage records a toll-account debit."
      : "A toll-account debit conflicts with a pending or failed payment event.";
  }
  const [balanceRows] = tollAccountIds.length ? await pool.execute(
    `SELECT id, toll_account_id, account_holder, account_status, snapshot_at,
            calculated_ending_balance, source_ending_balance, balance_difference,
            reconciliation_result, currency
     FROM toll_account_balance_snapshots
     WHERE toll_account_id IN (${placeholders(tollAccountIds)})
       ${event.passageDate ? "AND snapshot_at <= ?" : ""}
     ORDER BY snapshot_at DESC LIMIT 100`,
    event.passageDate ? [...tollAccountIds, passageAt || `${event.passageDate} 23:59:59.999`] : tollAccountIds,
  ) : [[]];
  payment.ledgerEntries = ledgerByPassage;
  payment.balanceSnapshots = balanceRows;
  payment.ledgerEvidence = ledgerByPassage.map(({ id }) => ({ type: "toll_account_ledger", id }));
  payment.findings.push(ledgerByPassage.length ? "Ledger entries are returned as evidence; an account balance alone is not treated as proof of payment."
    : "No ledger entry linked to the matched passage was found.");

  let assignmentRows = [];
  if (relevantVehicleIds.length) {
    const ids = placeholders(relevantVehicleIds);
    const [assignments] = await pool.execute(
      `SELECT da.id, da.vehicle_id, da.driver_id, da.customer_id, da.contract_id,
              da.assignment_start, da.assignment_end, da.status,
              d.driver_id AS driver_reference, d.name AS driver_name,
              c.account_number AS customer_reference, c.name AS customer_name,
              fc.contract_number, fc.toll_payer, fc.violation_payer
       FROM fleet_driver_assignments da
       LEFT JOIN fleet_drivers d ON d.id = da.driver_id
       LEFT JOIN fleet_customers c ON c.id = da.customer_id
       LEFT JOIN fleet_contracts fc ON fc.id = da.contract_id
       WHERE da.vehicle_id IN (${ids})
         ${passageAt ? "AND da.assignment_start <= ? AND (da.assignment_end IS NULL OR da.assignment_end >= ?)" : ""}
       ORDER BY da.assignment_start DESC`,
      passageAt ? [...relevantVehicleIds, passageAt, passageAt] : relevantVehicleIds,
    );
    assignmentRows = assignments;
  }
  const driverCustomerAssignment = assignmentRows.length === 1 && passageAt && zone
    ? {
      status: assignmentRows[0].driver_id && assignmentRows[0].customer_id ? "ASSIGNMENT_CONFIRMED" : "INCONCLUSIVE",
      driverId: assignmentRows[0].driver_reference,
      driverName: assignmentRows[0].driver_name,
      customerId: assignmentRows[0].customer_reference,
      customerName: assignmentRows[0].customer_name,
      assignmentStartDate: assignmentRows[0].assignment_start,
      assignmentEndDate: assignmentRows[0].assignment_end,
      contractReference: assignmentRows[0].contract_number,
      tollResponsibility: assignmentRows[0].toll_payer,
      violationResponsibility: assignmentRows[0].violation_payer,
      findings: [],
      evidence: [{ type: "fleet_driver_assignment", id: assignmentRows[0].id }],
    }
    : {
      status: assignmentRows.length > 1 ? "ASSIGNMENT_CONFLICT" : passageAt && zone ? "NO_ASSIGNMENT" : "INCONCLUSIVE",
      candidateAssignments: assignmentRows.map(({ id, driver_reference, driver_name, customer_reference, customer_name, assignment_start, assignment_end, contract_number }) => ({
        id, driverId: driver_reference, driverName: driver_name, customerId: customer_reference,
        customerName: customer_name, assignmentStart: assignment_start, assignmentEnd: assignment_end,
        contractReference: contract_number,
      })),
      findings: [passageAt && zone ? "A unique effective assignment could not be confirmed." : "Toll passage date/time and timezone are required to verify the effective assignment."],
      evidence: assignmentRows.map(({ id }) => ({ type: "fleet_driver_assignment", id })),
    };

  const internalUnpaidToll = uniqueTransaction ? Number(uniqueTransaction.amount) : null;
  const expectedTotal = calculateExpectedAmount(
    internalUnpaidToll,
    amounts.violationPenalty,
    amounts.creditsApplied,
    amounts.currency,
  );
  const difference = expectedTotal !== null && amounts.totalAmount !== null
    ? Math.round((amounts.totalAmount - expectedTotal + Number.EPSILON) * (amounts.currency === "JPY" ? 1 : 100))
      / (amounts.currency === "JPY" ? 1 : 100) : null;
  const tollAmountMismatch = internalUnpaidToll !== null && amounts.unpaidToll !== null
    && Math.abs(internalUnpaidToll - amounts.unpaidToll) >= (amounts.currency === "JPY" ? 1 : 0.01);
  const amountValidation = {
    status: tollAmountMismatch || (difference !== null && Math.abs(difference) >= (amounts.currency === "JPY" ? 1 : 0.01))
      ? "AMOUNT_MISMATCH" : difference === null ? "INCONCLUSIVE" : "AMOUNT_MATCH",
    noticeTotal: amounts.totalAmount,
    internalUnpaidToll,
    noticeUnpaidToll: amounts.unpaidToll,
    expectedTotal,
    difference,
    currency: amounts.currency,
    findings: tollAmountMismatch ? ["The notice unpaid toll differs from the matched internal toll transaction."]
      : difference === null ? ["A matched internal toll amount, penalty, credits and notice total are required to reconcile the amount."]
        : difference === 0 ? ["Internal toll amount plus notice penalty minus notice credits equals the notice total."]
        : ["The notice total does not equal unpaid toll plus penalty minus credits."],
  };
  const checks = { vehicleIdentity: identity, fleetMembership, saleOrTheft, tollEvent, payment, duplicateNotice, driverCustomerAssignment, amountValidation };
  const [overallStatus, recommendation] = assessRecommendation(checks);
  const evidenceReferences = Object.values(checks).flatMap((check) => check.evidence ?? []);
  const response = {
    success: true,
    verificationId,
    noticeNumber: notice.noticeNumber,
    overallStatus,
    recommendation,
    summary: `${identity.status} vehicle identity; ${fleetMembership.status} fleet membership; ${tollEvent.status} toll event; ${payment.status} payment.`,
    checks,
    exceptions: [
      ...Object.values(checks).flatMap((check) => check.findings ?? []),
      ...(event.timezone ? [] : ["Timezone was not supplied; local passage time is compared as entered and may be inconclusive."]),
    ],
    evidenceReferences,
    verifiedAt: new Date().toISOString(),
  };
  process.stdout.write(JSON.stringify({
    event: "toll_violation_verification",
    verificationId,
    overallStatus,
    durationMs: Date.now() - startedAt,
  }) + "\n");
  return response;
}
