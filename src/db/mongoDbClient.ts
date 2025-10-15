import { AppString } from "../utils/common/AppString";
import { ENV } from "../utils/config/envConfig";
import mongoose from "mongoose";

mongoose
    .connect(ENV.DATABASE_URL)
    .then(() => console.log(AppString.db_connection_established))
    .catch((err) => console.error(AppString.failure_db_connection));

export default {};
