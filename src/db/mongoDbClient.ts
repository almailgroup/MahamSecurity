import { ENV } from "../utils/config/envConfig"
import mongoose from "mongoose"
import { t } from "i18next"

mongoose.connect(ENV.DATABASE_URL)
    .then(() => console.log(t("db.connection_established")))
    .catch(err => console.log(t("db.failure_connection")))

export default {};
