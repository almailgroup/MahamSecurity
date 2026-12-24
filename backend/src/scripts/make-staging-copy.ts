/*
 * Makes (or refreshes) the test copy's database from the live one. Run it on the server:
 *
 *   node --import tsx src/scripts/make-staging-copy.ts \
 *     --live-env /srv/maham/api/shared/.env --staging-env /srv/maham/api-staging/shared/.env [--replace]
 *
 * It reads DATABASE_URL from each settings file, so no database link is typed or shown.
 * See stagingCopy.ts for what it copies, what it replaces and the safety checks.
 */
import fs from "fs";
import { parse } from "dotenv";
import { makeStagingCopy } from "./stagingCopy";

function argument(name: string): string | undefined {
    const index = process.argv.indexOf(name);
    return index >= 0 ? process.argv[index + 1] : undefined;
}

function readSettings(file: string | undefined, label: string): Record<string, string> {
    if (!file) throw new Error(`Give the ${label} settings file with ${label === "live" ? "--live-env" : "--staging-env"} <path>.`);
    if (!fs.existsSync(file)) throw new Error(`The ${label} settings file was not found: ${file}`);
    return parse(fs.readFileSync(file));
}

async function main() {
    const live = readSettings(argument("--live-env"), "live");
    const staging = readSettings(argument("--staging-env"), "staging");
    if (!live.DATABASE_URL) throw new Error("The live settings file has no DATABASE_URL.");
    if (!staging.DATABASE_URL) throw new Error("The staging settings file has no DATABASE_URL.");

    const report = await makeStagingCopy({
        sourceLink: live.DATABASE_URL,
        targetLink: staging.DATABASE_URL,
        onlyEmailTo: staging.ONLY_EMAIL_TO,
        replace: process.argv.includes("--replace"),
    });

    console.log(
        [
            "Test copy ready.",
            `  Collections copied:            ${report.collections}`,
            `  Documents copied:              ${report.documents}`,
            `  Contact details replaced:      ${report.contactsReplaced}`,
            `  Push tokens removed:           ${report.pushTokensRemoved}`,
            `  Company mail settings off:     ${report.companyMailSettingsTurnedOff}`,
        ].join("\n")
    );
}

main().catch((error) => {
    console.error(`Not copied: ${error?.message ?? error}`);
    process.exit(1);
});
