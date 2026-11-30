import Foundation
import Testing
@testable import MahamCore

/// Vectors produced with Node's crypto module using the same calls as the backend
/// (backend/src/middlewares/secure/encryptData.ts), with a dummy key and IV.
@Suite("Payload cipher")
struct PayloadCipherTests {
    static let key = "0123456789abcdef0123456789abcdef"
    static let iv = "abcdef9876543210"

    struct Vector: Sendable {
        let plain: String
        let mac: String
        let value: String
    }

    static let vectors: [Vector] = [
        Vector(
            plain: #"{"email":"guard@example.com","password":"Passw0rd!"}"#,
            mac: "530786309e3c9bf33ca640acbceb1a62cb53579a08c5647a1cebd7012e2a68f5",
            value: "7bBPF/UaTvAABiips9JCJx7X9J+ykK1O61iCEgRfBEYoT1gyBYs3IyzSkGdu1MILwl9IIwKSzji2SKR9Gl1Upg=="
        ),
        Vector(
            plain: #"{"message":"تم بنجاح","data":{"count":3}}"#,
            mac: "d9584ab8e079e4dffe45abc4c116f3015d27a89b7f04d75a71dbd8bd4c8f3fb2",
            value: "BghrJ6oF9PNvVl6PsHfpKYTQ+TqOuJ0jm/w29KVhOAE/3EbVGn/Gx0XYWq3GIwd2V1ikC64WHU3NKYmLGQuvWQ=="
        ),
        Vector(
            plain: "0123456789abcdef",
            mac: "abdce3cf6b381e94cbde23e6a38d05fb88a59878d0d90ea0f77248068a46a936",
            value: "iN5ZxNxlgtJGxUCUKllb6pGYBl5f4n0WvJWb1fJ8P7A="
        ),
        Vector(
            plain: "",
            mac: "2332f956e845ef4ad0bdcc1efc1864150c864bfeca4d8002f33fa67de4c39252",
            value: "eMLMKwWRGewiFRmnqG3ddw=="
        ),
    ]

    @Test("encrypts to the same value and mac as the backend", arguments: vectors)
    func encryptMatchesBackend(vector: Vector) throws {
        let cipher = try PayloadCipher(key: Self.key, iv: Self.iv)
        let envelope = try cipher.encrypt(vector.plain)
        #expect(envelope.value == vector.value)
        #expect(envelope.mac == vector.mac)
    }

    @Test("decrypts what the backend produced", arguments: vectors)
    func decryptMatchesBackend(vector: Vector) throws {
        let cipher = try PayloadCipher(key: Self.key, iv: Self.iv)
        let plain = try cipher.decrypt(CipherEnvelope(mac: vector.mac, value: vector.value))
        #expect(plain == vector.plain)
    }

    @Test("rejects a tampered mac")
    func rejectsTamperedMac() throws {
        let cipher = try PayloadCipher(key: Self.key, iv: Self.iv)
        let vector = Self.vectors[0]
        let badMac = String(vector.mac.dropLast()) + (vector.mac.hasSuffix("0") ? "1" : "0")
        #expect(throws: PayloadCipherError.macMismatch) {
            _ = try cipher.decrypt(CipherEnvelope(mac: badMac, value: vector.value))
        }
    }

    @Test("rejects keys of the wrong length")
    func rejectsWrongKeyLength() {
        #expect(throws: PayloadCipherError.invalidKeyLength) {
            _ = try PayloadCipher(key: "short", iv: Self.iv)
        }
        #expect(throws: PayloadCipherError.invalidKeyLength) {
            _ = try PayloadCipher(key: Self.key, iv: "short")
        }
    }
}
