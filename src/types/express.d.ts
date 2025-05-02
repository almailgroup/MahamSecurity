import { UserPayload } from "../utils/interface/user";

declare global {
  namespace Express {
    export interface Request {
      user: UserPayload;
    }
  }
}

