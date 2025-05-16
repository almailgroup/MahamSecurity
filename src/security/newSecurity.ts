import CryptoJS from 'crypto-js';
import { serialize, unserialize } from 'php-serialize'
import base64 from 'base-64'

const ENCRYPTION_KEY = process.env.NEXT_PUBLIC_API_KEY_ENC ?? '';
const DECRYPTION_KEY = process.env.NEXT_PUBLIC_API_KEY_DEC ?? '';
const API_ENCRYPTION_VI_KEY = process.env.NEXT_PUBLIC_API_ENCRYPT_VI_KEY ?? '';
const API_DECRYPTION_VI_KEY = process.env.NEXT_PUBLIC_API_DECRYPT_VI_KEY ?? '';

if (!ENCRYPTION_KEY || !DECRYPTION_KEY || !API_ENCRYPTION_VI_KEY || !API_DECRYPTION_VI_KEY) {
    throw new Error('Encryption keys are not properly configured in environment variables');
}

class Security {
    encrypt(value: string | object, _serialize = false): { value: string; mac: string } {
        const iv = API_ENCRYPTION_VI_KEY;

        value = CryptoJS.AES.encrypt(
            _serialize ? serialize(JSON.stringify(value)) : JSON.stringify(value),
            CryptoJS.enc.Utf8.parse(ENCRYPTION_KEY), {
            iv: CryptoJS.enc.Utf8.parse(iv),
            padding: CryptoJS.pad.Pkcs7,
            mode: CryptoJS.mode.CBC
        }
        ).toString();

        if (!value) {
            alert('Encrypt data is invalid.');
        }
        var base64Vi = base64.encode(iv)
        var mac = this.hash(base64Vi, value, ENCRYPTION_KEY);
        return { value, mac };

    }

    hash(iv: string, value: string, key: string): string {
        return CryptoJS.HmacSHA256(iv + value, key).toString();
    }

    decrypt(payload: string | { value: string; mac: string }, _unserialize = false): any {
        const { value } = this.getJsonPayload(payload)
        const iv = API_DECRYPTION_VI_KEY;
        var decrypted = CryptoJS.AES.decrypt(
            value,
            CryptoJS.enc.Utf8.parse(DECRYPTION_KEY), {
            iv: CryptoJS.enc.Utf8.parse(iv),
            padding: CryptoJS.pad.Pkcs7,
            mode: CryptoJS.mode.CBC
        }
        ).toString(CryptoJS.enc.Utf8);

        if (!decrypted) {
            throw new Error('Decrypt data is invalid.');
        }
        return _unserialize ? unserialize(JSON.parse(decrypted)) : JSON.parse(decrypted);
    }

    getJsonPayload(payload: string | { value: string; mac: string }): { value: string; mac: string } {
        const parsedPayload = typeof payload === 'string' ? JSON.parse(payload) : payload;
        
        if (!this.validPayload(parsedPayload)) {
            throw new Error('The payload is invalid.');
        }

        if (!this.validMac(parsedPayload)) {
            throw new Error('The MAC is invalid.');
        }

        return parsedPayload;
    }

    validPayload(payload: { value?: string; mac?: string }): boolean {
        return payload.mac !== undefined && payload.value !== undefined;
    }

    validMac(payload: { value: string; mac: string }): boolean {
        return payload.mac === this.calculateMac(payload);
    }

    calculateMac(payload: { value: string; mac: string }): string {
        return this.hash(base64.encode(API_DECRYPTION_VI_KEY), payload.value, DECRYPTION_KEY);
    }
}

export default Security;
