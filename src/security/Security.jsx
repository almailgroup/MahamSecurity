import base64 from "base-64";
import { createDecipheriv } from "crypto";
import CryptoJS from "crypto-js";
import { serialize, unserialize } from "php-serialize";

class Security {
    constructor() {
        this.encryption_key = process.env.NEXT_PUBLIC_API_KEY_ENC;
        this.decryption_key = process.env.NEXT_PUBLIC_API_KEY_DEC;
        this.decrypt_vi = process.env.NEXT_PUBLIC_API_DECRYPT_VI_KEY;
        this.cipher = process.env.NEXT_PUBLIC_CIPHER;
        this.isServer = typeof window === "undefined";
    }

    encrypt(value, _serialize = false) {
        const iv = process.env.NEXT_PUBLIC_API_ENCRYPT_VI_KEY;

        // First we will encrypt the value using OpenSSL. After this is encrypted we
        // will proceed to calculating a MAC for the encrypted value so that this
        // value can be verified later as not having been changed by the users.
        value = CryptoJS.AES.encrypt(_serialize ? serialize(JSON.stringify(value)) : JSON.stringify(value), CryptoJS.enc.Utf8.parse(this.encryption_key), {
            iv: CryptoJS.enc.Utf8.parse(iv),
            padding: CryptoJS.pad.Pkcs7,
            mode: CryptoJS.mode.CBC,
        }).toString();

        if (value === false) {
            this.showError("EncryptException - Could not encrypt the data.");
        }

        // var base64Vi = iv;
        var base64Vi = base64.encode(iv);

        // Once we get the encrypted value we'll go ahead and base64_encode the input
        // vector and create the MAC for the encrypted value so we can then verify
        // its authenticity. Then, we'll JSON the data into the "payload" array.
        var mac = this.hash(base64Vi, value, this.encryption_key);
        return { value, mac };
    }

    hash(iv, value, key) {
        return CryptoJS.HmacSHA256(iv + value, key).toString();
    }

    decrypt(payload, _unserialize = false) {
        const { value } = this.getJsonPayload(payload);

        if (this.isServer) {
            const iv = Buffer.from(this.decrypt_vi, "utf-8");
            const key = Buffer.from(this.decryption_key, "utf-8");
            const encryptedData = Buffer.from(value, "base64");

            const decipher = createDecipheriv(this.cipher || "aes-256-cbc", key, iv);

            let decrypted = decipher.update(encryptedData, undefined, "utf8");

            decrypted += decipher.final("utf8");

            if (!decrypted) {
                this.showError("DecryptException - Could not decrypt the data.");
                return null;
            }
            return _unserialize ? unserialize(decrypted) : JSON.parse(decrypted);
        } else {
            const iv = process.env.NEXT_PUBLIC_API_DECRYPT_VI_KEY;

            // Here we will decrypt the value. If we are able to successfully decrypt it
            // we will then unserialize it and return it out to the caller. If we are
            // unable to decrypt this value we will throw out an exception message.

            var decrypted = CryptoJS.AES.decrypt(value, CryptoJS.enc.Utf8.parse(this.decryption_key), {
                iv: CryptoJS.enc.Utf8.parse(iv),
                padding: CryptoJS.pad.Pkcs7,
                mode: CryptoJS.mode.CBC,
            }).toString(CryptoJS.enc.Utf8);

            if (decrypted === false) {
                console.log("DecryptException", "Could not decrypt the data.");
            }
            return _unserialize ? unserialize(JSON.parse(decrypted)) : JSON.parse(decrypted);
        }
    }

    getJsonPayload(payload) {
        payload = typeof payload == "object" ? payload : JSON.parse(payload);

        if (!this.validPayload(payload)) {
            this.showError("DecryptException - The payload is invalid.");
        }

        if (!this.validMac(payload)) {
            this.showError("DecryptException - The MAC is invalid.");
        }

        return payload;
    }

    validPayload(payload) {
        return payload.mac !== undefined && payload.value !== undefined;
    }

    validMac(payload) {
        return payload.mac === this.calculateMac(payload);
    }

    calculateMac(payload) {
        return this.hash(base64.encode(process.env.NEXT_PUBLIC_API_DECRYPT_VI_KEY), payload.value, this.decryption_key);
    }

    showError(msg) {
        if (this.isServer) {
            console.log(msg);
        } else {
            alert(msg);

            
        }
    }
}

export default Security;
