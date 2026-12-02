import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyDuplicateNotices,
  haversineMeters,
  isPaymentOnOrAfterNoticeDate,
  isWithinTollLocationRadius,
  selectTollObservation,
} from "./automation-notice-verification.js";
import { buildTollLocationQueries } from "./geotab.js";

test("toll location proximity accepts Geotab points within 20 km", () => {
  assert.equal(isWithinTollLocationRadius(0), true);
  assert.equal(isWithinTollLocationRadius(15_000), true);
  assert.equal(isWithinTollLocationRadius(20_000), true);
  assert.equal(isWithinTollLocationRadius(20_001), false);
  assert.equal(isWithinTollLocationRadius(null), false);

  const twentyKilometers = haversineMeters(0, 0, 0, 20_000 / 6_371_000 * 180 / Math.PI);
  assert.ok(Math.abs(twentyKilometers - 20_000) < 0.01);
});

test("location verification prefers a time-matched Geotab point inside the radius", () => {
  const observation = selectTollObservation([
    { latitude: 0.23, longitude: 0, timeDifferenceMilliseconds: 1_000 },
    { latitude: 0.10, longitude: 0, timeDifferenceMilliseconds: 120_000 },
  ], 0, 0);

  assert.equal(observation.latitude, 0.10);
  assert.equal(isWithinTollLocationRadius(observation.distanceMeters), true);
});

test("payments count only when their date is on or after the notice reference date", () => {
  const noticeDate = "2026-11-27T00:00:00.000Z";
  assert.equal(isPaymentOnOrAfterNoticeDate("2026-11-27T00:00:00.000Z", noticeDate), true);
  assert.equal(isPaymentOnOrAfterNoticeDate("2026-11-27T10:00:00.000Z", noticeDate), true);
  assert.equal(isPaymentOnOrAfterNoticeDate("2026-11-26T23:59:59.999Z", noticeDate), false);
  assert.equal(isPaymentOnOrAfterNoticeDate("2026-11-27T12:00:00.000Z", "2026-11-27"), true);
  assert.equal(isPaymentOnOrAfterNoticeDate(null, noticeDate), false);
  assert.equal(isPaymentOnOrAfterNoticeDate("not-a-date", noticeDate), false);
});

test("toll geocoding falls back to the place name without direction or road label", () => {
  assert.deepEqual(buildTollLocationQueries({
    road: "SR-73",
    location: "Avenida Paseo de Portugal, Camposancos - Southbound",
    direction: "Southbound",
  }), [
    "Avenida Paseo de Portugal, Camposancos - Southbound, Southbound, SR-73",
    "Avenida Paseo de Portugal, Camposancos, SR-73",
    "Avenida Paseo de Portugal, Camposancos",
  ]);
});

test("duplicate detection excludes the notice record being verified", () => {
  const notice = { noticeNumber: "API-TEST-PAYABLE-001" };
  assert.deepEqual(classifyDuplicateNotices(notice.noticeNumber, [notice]), {
    status: "NO_DUPLICATE_FOUND",
    matchingCases: [],
  });
  assert.deepEqual(classifyDuplicateNotices(notice.noticeNumber, [
    notice,
    { noticeNumber: "API-TEST-DUPLICATE-BASE-005" },
  ]), {
    status: "POSSIBLE_DUPLICATE",
    matchingCases: [{ noticeNumber: "API-TEST-DUPLICATE-BASE-005" }],
  });
});
