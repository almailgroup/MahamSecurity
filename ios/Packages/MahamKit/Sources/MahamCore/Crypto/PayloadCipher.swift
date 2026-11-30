import Foundation

#if canImport(CryptoKit)
import CryptoKit
#else
import Crypto
#endif

#if canImport(CommonCrypto)
import CommonCrypto
#else
import _CryptoExtras
#endif

/// The `{"mac": ..., "value": ...}` wrapper used for every encrypted API body.
public struct CipherEnvelope: Codable, Equatable, Sendable {
    public let mac: String
    public let value: String

    public init(mac: String, value: String) {
        self.mac = mac
        self.value = value
    }
}

public enum PayloadCipherError: Error, Equatable, Sendable {
    /// The key must be 32 UTF-8 bytes and the IV 16 UTF-8 bytes.
    case invalidKeyLength
    case invalidBase64
    case macMismatch
    case notUTF8
    case cryptoFailure(Int32)
}

/// AES-256-CBC with PKCS#7 padding plus an HMAC-SHA256 tag, exactly as the MAHAM API does it.
///
/// The key and IV are the UTF-8 bytes of the configured strings. The IV is fixed per direction.
/// `mac` is the lowercase hex HMAC-SHA256, keyed with the same key, of
/// `base64(iv) + value`, where `value` is the base64 ciphertext.
///
/// The app encrypts requests with one key pair and decrypts responses with another.
/// The server does not check `mac` on requests; the app checks it on responses.
public struct PayloadCipher: Sendable {
    private let key: Data
    private let iv: Data

    public init(key: String, iv: String) throws {
        let keyData = Data(key.utf8)
        let ivData = Data(iv.utf8)
        guard keyData.count == 32, ivData.count == 16 else {
            throw PayloadCipherError.invalidKeyLength
        }
        self.key = keyData
        self.iv = ivData
    }

    public func encrypt(_ plaintext: String) throws -> CipherEnvelope {
        let cipherText = try crypt(Data(plaintext.utf8), encrypting: true)
        let value = cipherText.base64EncodedString()
        return CipherEnvelope(mac: mac(for: value), value: value)
    }

    public func decrypt(_ envelope: CipherEnvelope) throws -> String {
        guard Self.constantTimeEquals(mac(for: envelope.value), envelope.mac) else {
            throw PayloadCipherError.macMismatch
        }
        guard let cipherText = Data(base64Encoded: envelope.value) else {
            throw PayloadCipherError.invalidBase64
        }
        let plain = try crypt(cipherText, encrypting: false)
        guard let text = String(data: plain, encoding: .utf8) else {
            throw PayloadCipherError.notUTF8
        }
        return text
    }

    /// Lowercase hex HMAC-SHA256 of `base64(iv) + value`.
    public func mac(for value: String) -> String {
        let message = Data((iv.base64EncodedString() + value).utf8)
        let tag = HMAC<SHA256>.authenticationCode(for: message, using: SymmetricKey(data: key))
        return tag.map { byte in
            let hex = String(byte, radix: 16)
            return hex.count == 1 ? "0" + hex : hex
        }.joined()
    }

    private static func constantTimeEquals(_ lhs: String, _ rhs: String) -> Bool {
        let left = Array(lhs.utf8)
        let right = Array(rhs.utf8)
        guard left.count == right.count else { return false }
        var difference: UInt8 = 0
        for index in left.indices {
            difference |= left[index] ^ right[index]
        }
        return difference == 0
    }

    #if canImport(CommonCrypto)
    private func crypt(_ input: Data, encrypting: Bool) throws -> Data {
        let operation = CCOperation(encrypting ? kCCEncrypt : kCCDecrypt)
        let capacity = input.count + kCCBlockSizeAES128
        var output = Data(count: capacity)
        var moved = 0
        let keyLength = key.count
        let inputLength = input.count
        let status: CCCryptorStatus = output.withUnsafeMutableBytes { outBytes in
            input.withUnsafeBytes { inBytes in
                key.withUnsafeBytes { keyBytes in
                    iv.withUnsafeBytes { ivBytes in
                        CCCrypt(
                            operation,
                            CCAlgorithm(kCCAlgorithmAES),
                            CCOptions(kCCOptionPKCS7Padding),
                            keyBytes.baseAddress, keyLength,
                            ivBytes.baseAddress,
                            inBytes.baseAddress, inputLength,
                            outBytes.baseAddress, capacity,
                            &moved
                        )
                    }
                }
            }
        }
        guard status == CCCryptorStatus(kCCSuccess) else {
            throw PayloadCipherError.cryptoFailure(status)
        }
        return output.prefix(moved)
    }
    #else
    private func crypt(_ input: Data, encrypting: Bool) throws -> Data {
        let symmetricKey = SymmetricKey(data: key)
        do {
            let cbcIV = try AES._CBC.IV(ivBytes: Array(iv))
            if encrypting {
                return try AES._CBC.encrypt(input, using: symmetricKey, iv: cbcIV)
            }
            return try AES._CBC.decrypt(input, using: symmetricKey, iv: cbcIV)
        } catch {
            throw PayloadCipherError.cryptoFailure(-1)
        }
    }
    #endif
}
