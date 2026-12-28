/*
 * Tests for who may delete stored files, the uploads-folder guard and the person-name rule.
 * Run with: npm test. They need no database, Redis or network.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "path";
import { createUploadOwnership, pathInsideFolder, uploadToken, UPLOAD_OWNER_SECONDS } from "../src/utils/helper/uploadOwnership";
import { PERSON_NAME_PATTERN } from "../src/utils/validations/common/commonValidator";

/** Stands in for Redis: remembers values and the expiry each was set with. */
function fakeRedis() {
    const values = new Map<string, string>();
    const expiries = new Map<string, number>();
    return {
        values,
        expiries,
        async set(key: string, value: string, _mode: string, seconds: number) {
            values.set(key, value);
            expiries.set(key, seconds);
            return "OK";
        },
        async get(key: string) {
            return values.get(key) ?? null;
        },
    };
}

const KEY = "images/1735300000000_0123456789abcdef0123456789abcdef.jpg";
const ALICE = "65f000000000000000000001";
const BOB = "65f000000000000000000002";

test("upload token: found in a key, a full URL and a thumbnail key", () => {
    assert.equal(uploadToken(KEY), "1735300000000_0123456789abcdef0123456789abcdef");
    assert.equal(
        uploadToken("https://files.example.com/images/1735300000000_0123456789ABCDEF0123456789ABCDEF.jpg"),
        "1735300000000_0123456789abcdef0123456789abcdef"
    );
    assert.equal(uploadToken("images/thumbnail/1735300000000_0123456789abcdef0123456789abcdef.webp"), "1735300000000_0123456789abcdef0123456789abcdef");
    assert.equal(uploadToken("profile/photo.jpg"), null);
    assert.equal(uploadToken(""), null);
    assert.equal(uploadToken(undefined), null);
    assert.equal(uploadToken({ path: KEY }), null);
});

test("delete-s3-file: only the account that was given the upload key may delete it", async () => {
    const redis = fakeRedis();
    const ownership = createUploadOwnership(redis as any);
    await ownership.record(KEY, ALICE);

    assert.equal(await ownership.mayDelete(KEY, ALICE), true);
    assert.equal(await ownership.mayDelete(KEY.replace(".jpg", ".webp").replace("images/", "images/thumbnail/"), ALICE), true);
    assert.equal(await ownership.mayDelete(KEY, BOB), false);
    assert.equal(await ownership.mayDelete(KEY, ""), false);
    assert.equal(await ownership.mayDelete("images/1735300000001_ffffffffffffffffffffffffffffffff.jpg", ALICE), false);
    assert.equal(await ownership.mayDelete("profile/photo.jpg", ALICE), false);
    assert.equal(redis.expiries.get("upload_owner:1735300000000_0123456789abcdef0123456789abcdef"), UPLOAD_OWNER_SECONDS);
});

test("delete-s3-file: nothing is recorded without an account or a recognisable key", async () => {
    const redis = fakeRedis();
    const ownership = createUploadOwnership(redis as any);
    await ownership.record(KEY, "");
    await ownership.record("images/1735300000000", ALICE);
    assert.equal(redis.values.size, 0);
});

test("remove-file: names stay inside the uploads folder", () => {
    const folder = "/srv/app/uploads";
    const inside = (name: unknown) => pathInsideFolder(folder, name, path.posix.resolve, "/");
    assert.equal(inside("image_1.png"), "/srv/app/uploads/image_1.png");
    assert.equal(inside("guard/doc.pdf"), "/srv/app/uploads/guard/doc.pdf");
    assert.equal(inside("../.env"), null);
    assert.equal(inside("guard/../../src/server.ts"), null);
    assert.equal(inside("/etc/passwd"), null);
    assert.equal(inside(""), null);
    assert.equal(inside("."), null);
    assert.equal(inside("a\0b"), null);
    assert.equal(inside(["image_1.png"]), null);
});

test("person names: letters of any language, spaces and hyphens", () => {
    for (const name of ["Ahmed Ali", "Abdullah Al-Sabah", "محمد العتيبي", "રમેશ", "José Núñez", "Anne-Marie"]) {
        assert.equal(PERSON_NAME_PATTERN.test(name), true, name);
    }
    for (const name of ["-Ali", " -Ali", "---", "Ali2", "Ali@", "O'Brien", "=SUM(A1)", "   ", ""]) {
        assert.equal(PERSON_NAME_PATTERN.test(name), false, name);
    }
});
