/*
 * The test copy's database: a copy of the live database in a separate "staging" database, with
 * contact details replaced, so testing never messages real people. Testers listed in the test
 * copy's ONLY_EMAIL_TO keep their real email and mobile, so they can sign in and get codes.
 *
 * The live database is only read. Nothing is written unless the target database's name
 * contains "staging" and differs from the live database's name.
 *
 * make-staging-copy.ts is the command that runs it; backend/HOSTINGER.md says when.
 */
import { Db, MongoClient, ObjectId } from "mongodb";
import { User } from "../models/userModel";
import { Visitor } from "../models/visitorModel";
import { ContactDiary } from "../models/contactDiaryModel";
import { ProfileUpdateRequest } from "../models/profileUpdateRequestModel";
import { PushToken } from "../models/pushTokenModel";
import { EmailSmtpSetting } from "../models/emailSmtpSettingModel";

/** The database name in a connection link, or null when the link names none. */
export function databaseNameFromLink(link: string): string | null {
    const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?#]*)/.exec(link.trim());
    const name = match?.[1] ? decodeURIComponent(match[1]) : "";
    return name || null;
}

/** Throws unless copying from `source` into `target` is safe. Returns both database names. */
export function checkCopyTargets(sourceLink: string, targetLink: string): { source: string; target: string } {
    const source = databaseNameFromLink(sourceLink);
    const target = databaseNameFromLink(targetLink);
    if (!source) throw new Error("The live DATABASE_URL names no database (it should end in /<name>).");
    if (!target) throw new Error("The test copy's DATABASE_URL names no database (it should end in /<name>).");
    if (source === target) throw new Error(`Both settings files point at the same database ("${source}"). Nothing was copied.`);
    if (!/staging/i.test(target)) {
        throw new Error(`The test copy's database is "${target}". Its name must contain "staging", so the live database can never be overwritten.`);
    }
    return { source, target };
}

/** The addresses in ONLY_EMAIL_TO, lower case. */
export function testerEmails(onlyEmailTo: string | undefined): Set<string> {
    return new Set(
        (onlyEmailTo ?? "")
            .split(",")
            .map((item) => (/<([^>]+)>/.exec(item)?.[1] ?? item).trim().toLowerCase())
            .filter(Boolean)
    );
}

/** A made-up mobile number: 8 digits starting with 1, which no Kuwaiti mobile uses. */
export function fakeMobile(n: number): string {
    return String(10_000_000 + (n % 10_000_000));
}

export function fakeEmail(kind: string, id: unknown): string {
    return `${kind}-${String(id)}@staging.invalid`;
}

/** Where contact details live, per collection. Nested paths use dots. */
export const CONTACT_FIELDS: Array<{ collection: string; kind: string; email: string[]; mobile: string[] }> = [
    { collection: User.collection.collectionName, kind: "user", email: ["email"], mobile: ["mobile"] },
    { collection: Visitor.collection.collectionName, kind: "visitor", email: ["email"], mobile: ["mobile"] },
    { collection: ContactDiary.collection.collectionName, kind: "contact", email: ["email"], mobile: ["mobile"] },
    {
        collection: ProfileUpdateRequest.collection.collectionName,
        kind: "request",
        email: ["email.currentValue", "email.requestedValue"],
        mobile: ["mobile.currentValue", "mobile.requestedValue"],
    },
];

function valueAt(doc: Record<string, any>, path: string): unknown {
    return path.split(".").reduce<any>((value, key) => (value == null ? undefined : value[key]), doc);
}

/**
 * The $set for one document: every filled-in email and mobile replaced, unless the document's
 * email belongs to a tester. Returns null when nothing needs changing.
 */
export function scrubUpdate(
    doc: Record<string, any>,
    fields: { kind: string; email: string[]; mobile: string[] },
    testers: Set<string>,
    nextMobile: () => string
): Record<string, string> | null {
    const emails = fields.email.map((path) => valueAt(doc, path)).filter((v): v is string => typeof v === "string" && v !== "");
    if (emails.some((email) => testers.has(email.trim().toLowerCase()))) return null;

    const set: Record<string, string> = {};
    for (const path of fields.email) {
        const value = valueAt(doc, path);
        if (typeof value === "string" && value !== "") set[path] = fakeEmail(fields.kind, doc._id);
    }
    for (const path of fields.mobile) {
        const value = valueAt(doc, path);
        if ((typeof value === "string" && value !== "") || typeof value === "number") set[path] = nextMobile();
    }
    return Object.keys(set).length > 0 ? set : null;
}

export interface CopyReport {
    collections: number;
    documents: number;
    contactsReplaced: number;
    pushTokensRemoved: number;
    companyMailSettingsTurnedOff: number;
}

async function copyCollections(sourceDb: Db, targetDb: Db): Promise<{ collections: number; documents: number }> {
    let collections = 0;
    let documents = 0;
    const list = await sourceDb.listCollections({ type: "collection" }, { nameOnly: true }).toArray();
    for (const { name } of list) {
        if (name.startsWith("system.")) continue;
        const from = sourceDb.collection(name);
        const to = targetDb.collection(name);
        await targetDb.createCollection(name);

        let batch: any[] = [];
        for await (const doc of from.find({}, { batchSize: 1000 })) {
            batch.push(doc);
            if (batch.length === 1000) {
                await to.insertMany(batch, { ordered: false });
                documents += batch.length;
                batch = [];
            }
        }
        if (batch.length > 0) {
            await to.insertMany(batch, { ordered: false });
            documents += batch.length;
        }

        for (const index of await from.indexes()) {
            if (index.name === "_id_") continue;
            const { key, v: _v, ns: _ns, ...options } = index as any;
            await to.createIndex(key, options);
        }
        collections += 1;
    }
    return { collections, documents };
}

async function scrubContacts(targetDb: Db, testers: Set<string>): Promise<number> {
    let counter = 0;
    const nextMobile = () => fakeMobile(counter++);
    let replaced = 0;
    for (const fields of CONTACT_FIELDS) {
        const collection = targetDb.collection(fields.collection);
        const projection = Object.fromEntries([...fields.email, ...fields.mobile].map((path) => [path, 1]));
        let ops: any[] = [];
        for await (const doc of collection.find({}, { projection, batchSize: 1000 })) {
            const set = scrubUpdate(doc, fields, testers, nextMobile);
            if (!set) continue;
            ops.push({ updateOne: { filter: { _id: doc._id as ObjectId }, update: { $set: set } } });
            if (ops.length === 1000) {
                replaced += (await collection.bulkWrite(ops, { ordered: false })).modifiedCount;
                ops = [];
            }
        }
        if (ops.length > 0) replaced += (await collection.bulkWrite(ops, { ordered: false })).modifiedCount;
    }
    return replaced;
}

/**
 * Copies the live database into the test copy's database and replaces contact details.
 * `replace`: allowed to empty a test copy database that already has data.
 */
export async function makeStagingCopy(options: {
    sourceLink: string;
    targetLink: string;
    onlyEmailTo?: string;
    replace?: boolean;
    log?: (line: string) => void;
}): Promise<CopyReport> {
    const log = options.log ?? console.log;
    const names = checkCopyTargets(options.sourceLink, options.targetLink);
    const testers = testerEmails(options.onlyEmailTo);
    if (testers.size === 0) {
        throw new Error("ONLY_EMAIL_TO is empty in the test copy's settings. Add the testers' email addresses first.");
    }

    const sourceClient = new MongoClient(options.sourceLink, { readPreference: "secondaryPreferred" });
    const targetClient = new MongoClient(options.targetLink);
    try {
        await Promise.all([sourceClient.connect(), targetClient.connect()]);
        const sourceDb = sourceClient.db(names.source);
        const targetDb = targetClient.db(names.target);

        const existing = await targetDb.listCollections({}, { nameOnly: true }).toArray();
        if (existing.length > 0) {
            if (!options.replace) {
                throw new Error(`"${names.target}" already has data. Run again with --replace to make a fresh copy.`);
            }
            log(`Emptying "${names.target}"…`);
            await targetDb.dropDatabase();
        }

        log(`Copying "${names.source}" into "${names.target}"…`);
        const copied = await copyCollections(sourceDb, targetDb);

        log("Replacing contact details…");
        const contactsReplaced = await scrubContacts(targetDb, testers);
        const pushTokensRemoved = (await targetDb.collection(PushToken.collection.collectionName).deleteMany({})).deletedCount;
        const companyMailSettingsTurnedOff = (
            await targetDb
                .collection(EmailSmtpSetting.collection.collectionName)
                .updateMany({}, { $set: { isActive: 0, smtpPassword: "" } })
        ).modifiedCount;

        return { ...copied, contactsReplaced, pushTokensRemoved, companyMailSettingsTurnedOff };
    } finally {
        await Promise.allSettled([sourceClient.close(), targetClient.close()]);
    }
}
