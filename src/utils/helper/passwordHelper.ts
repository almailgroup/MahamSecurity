import { compareSync, genSaltSync, hashSync } from "bcrypt";

export const bcryptPassword = function (password: string): string {
    const salt = genSaltSync(10);
    return hashSync(password, salt);
};

export const comparePassword = function (
    plainPass: string,
    hashPwd: string
): boolean {
    return compareSync(plainPass, hashPwd);
};