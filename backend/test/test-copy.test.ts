/*
 * Tests for the test copy's safety (backend/HOSTINGER.md): ONLY_EMAIL_TO, and the checks and
 * contact replacement of the staging database copy. Run with: npm test
 * They need no database, Redis or network.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { emailAllowed, maskEmail } from "../src/email/recipientGuard";
import {
    CONTACT_FIELDS,
    checkCopyTargets,
    databaseNameFromLink,
    fakeMobile,
    scrubUpdate,
    testerEmails,
} from "../src/scripts/stagingCopy";

test("ONLY_EMAIL_TO not set: every email is sent, as before", () => {
    assert.equal(emailAllowed("someone@example.com", {}), true);
    assert.equal(emailAllowed("someone@example.com", { ONLY_EMAIL_TO: "  " }), true);
});

test("ONLY_EMAIL_TO set: only listed addresses get email", () => {
    const env = { ONLY_EMAIL_TO: "Tester@Almail.example, qa@almail.example" };
    assert.equal(emailAllowed("tester@almail.example", env), true);
    assert.equal(emailAllowed("Tester <TESTER@almail.example>", env), true);
    assert.equal(emailAllowed("customer@example.com", env), false);
    assert.equal(emailAllowed("tester@almail.example, customer@example.com", env), false);
    assert.equal(emailAllowed(["qa@almail.example"], env), true);
    assert.equal(emailAllowed(undefined, env), false);
    assert.equal(emailAllowed("", env), false);
});

test("Masked email in log lines", () => {
    assert.equal(maskEmail("Person <person@example.com>"), "p***@example.com");
    assert.equal(maskEmail(undefined), "(no address)");
});

test("Database name from a connection link", () => {
    assert.equal(databaseNameFromLink("mongodb+srv://u:p@cluster.example.net/maham-live?retryWrites=true"), "maham-live");
    assert.equal(databaseNameFromLink("mongodb://h1:27017,h2:27017/maham-staging?replicaSet=rs0"), "maham-staging");
    assert.equal(databaseNameFromLink("mongodb+srv://u:p@cluster.example.net/?retryWrites=true"), null);
    assert.equal(databaseNameFromLink("mongodb+srv://u:p@cluster.example.net"), null);
});

test("The copy refuses anything but a separate staging database", () => {
    const live = "mongodb+srv://u:p@cluster.example.net/maham-live";
    assert.deepEqual(checkCopyTargets(live, "mongodb+srv://u:p@cluster.example.net/maham-staging"), {
        source: "maham-live",
        target: "maham-staging",
    });
    assert.throws(() => checkCopyTargets(live, live), /same database/);
    assert.throws(() => checkCopyTargets(live, "mongodb+srv://u:p@cluster.example.net/maham-copy"), /must contain "staging"/);
    assert.throws(() => checkCopyTargets(live, "mongodb+srv://u:p@cluster.example.net/"), /names no database/);
    assert.throws(() => checkCopyTargets("mongodb+srv://u:p@cluster.example.net/", live), /live DATABASE_URL names no database/);
});

test("Contact details are replaced, except for testers", () => {
    const users = CONTACT_FIELDS.find((fields) => fields.kind === "user")!;
    const testers = testerEmails("Tester <tester@almail.example>");
    let n = 0;
    const next = () => fakeMobile(n++);

    assert.equal(scrubUpdate({ _id: "a1", email: "TESTER@almail.example", mobile: "99999999" }, users, testers, next), null);
    assert.deepEqual(scrubUpdate({ _id: "b2", email: "customer@example.com", mobile: "55555555" }, users, testers, next), {
        email: "user-b2@staging.invalid",
        mobile: "10000000",
    });
    assert.deepEqual(scrubUpdate({ _id: "c3", mobile: "66666666" }, users, testers, next), { mobile: "10000001" });
    assert.equal(scrubUpdate({ _id: "d4" }, users, testers, next), null);

    const requests = CONTACT_FIELDS.find((fields) => fields.kind === "request")!;
    assert.deepEqual(
        scrubUpdate(
            { _id: "e5", email: { currentValue: "old@example.com", requestedValue: "new@example.com" }, mobile: { requestedValue: "91234567" } },
            requests,
            testers,
            next
        ),
        {
            "email.currentValue": "request-e5@staging.invalid",
            "email.requestedValue": "request-e5@staging.invalid",
            "mobile.requestedValue": "10000002",
        }
    );
});

test("Made-up mobiles never look like Kuwaiti mobiles", () => {
    for (const n of [0, 1, 89_999_999, 90_000_000, 123_456_789]) {
        const mobile = fakeMobile(n);
        assert.match(mobile, /^1\d{7}$/);
    }
});

test("The copy knows where contact details live", () => {
    assert.deepEqual(
        CONTACT_FIELDS.map((fields) => fields.collection),
        ["users", "visitors", "contactdiaries", "profileupdaterequests"]
    );
});
