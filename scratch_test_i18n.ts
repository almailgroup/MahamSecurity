import { initI18n, t } from "./src/i18n/i18n";

async function run() {
    await initI18n();
    console.log("Translation for 'sos.sos_report' in English:", t("sos.sos_report", "translation", { lng: "en" }));
    console.log("Translation for 'sos.sos_report' in Arabic:", t("sos.sos_report", "translation", { lng: "ar" }));
    console.log("Translation for 'sos.sos_report' in Hindi:", t("sos.sos_report", "translation", { lng: "hi" }));
    console.log("Translation for 'sos.sos_report' in Urdu:", t("sos.sos_report", "translation", { lng: "ur" }));
    
    console.log("Translation for 'visitor.total_visitors' in English:", t("visitor.total_visitors", "translation", { lng: "en" }));
}

run().catch(console.error);
