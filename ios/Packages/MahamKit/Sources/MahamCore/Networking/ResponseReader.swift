import Foundation

/// Reads what the server sent back: decrypts and decodes a success, explains a failure.
struct ResponseReader: Sendable {
    let cipher: PayloadCipher

    init(configuration: APIConfiguration) throws {
        self.cipher = try PayloadCipher(key: configuration.responseKeys.key, iv: configuration.responseKeys.iv)
    }

    func decode<Value: Decodable & Sendable>(_ type: Value.Type, from response: HTTPResponse) throws -> APIResponse<Value> {
        let json = try plainJSON(from: response)
        do {
            let envelope = try JSONDecoder().decode(Envelope<Value>.self, from: json)
            return APIResponse(
                statusCode: response.statusCode,
                data: envelope.data,
                hasData: envelope.hasData,
                message: envelope.message,
                meta: envelope.meta
            )
        } catch {
            throw APIError.invalidResponse(.undecodable(Self.describe(error)))
        }
    }

    /// The JSON text of a success body, decrypted when it arrived in the `mac`/`value` wrapper.
    func plainJSON(from response: HTTPResponse) throws -> Data {
        let emptyObject = Data("{}".utf8)
        guard !response.body.isEmpty else { return emptyObject }
        guard let wrapper = try? JSONDecoder().decode(CipherProbe.self, from: response.body),
              let mac = wrapper.mac else {
            return response.body
        }
        guard let value = wrapper.value else {
            throw APIError.invalidResponse(.undecryptable(.invalidBase64))
        }
        do {
            let plaintext = try cipher.decrypt(CipherEnvelope(mac: mac, value: value))
            return plaintext.isEmpty ? emptyObject : Data(plaintext.utf8)
        } catch let error as PayloadCipherError {
            throw APIError.invalidResponse(.undecryptable(error))
        } catch {
            throw APIError.invalidResponse(.undecryptable(.cryptoFailure(-1)))
        }
    }

    /// Error bodies are never encrypted. `error` is text, or a field map on 422; two routes
    /// use `message` instead; anything that is not a JSON object is a failure with no text.
    func failure(from response: HTTPResponse) -> HTTPFailure {
        guard let body = try? JSONDecoder().decode(JSONValue.self, from: response.body),
              var members = body.objectValue else {
            return HTTPFailure(status: response.statusCode)
        }
        var message: String?
        var fieldErrors: [String: String] = [:]
        switch members.removeValue(forKey: "error") {
        case .string(let text):
            message = text
        case .object(let fields):
            for (path, value) in fields {
                if let text = Self.text(of: value) {
                    fieldErrors[path] = text
                }
            }
        default:
            break
        }
        let fallback = members.removeValue(forKey: "message")
        if message == nil, fieldErrors.isEmpty {
            message = fallback?.stringValue
        }
        return HTTPFailure(status: response.statusCode, message: message, fieldErrors: fieldErrors, details: members)
    }

    private static func text(of value: JSONValue) -> String? {
        switch value {
        case .string(let text): return text
        case .int(let number): return String(number)
        case .double(let number): return String(number)
        case .bool(let flag): return flag ? "true" : "false"
        default: return nil
        }
    }

    // Built from the kind of error and the coding path only, so that no part of a decrypted
    // body can end up in a log through an error description.
    private static func describe(_ error: any Error) -> String {
        func path(_ context: DecodingError.Context) -> String {
            let joined = context.codingPath.map(\.stringValue).joined(separator: ".")
            return joined.isEmpty ? "the top level" : joined
        }
        guard let decodingError = error as? DecodingError else { return "invalid JSON" }
        switch decodingError {
        case .typeMismatch(_, let context): return "type mismatch at \(path(context))"
        case .valueNotFound(_, let context): return "missing value at \(path(context))"
        case .keyNotFound(let key, let context): return "missing key \(key.stringValue) at \(path(context))"
        case .dataCorrupted(let context): return "invalid data at \(path(context))"
        @unknown default: return "invalid JSON"
        }
    }
}

private struct CipherProbe: Decodable {
    let mac: String?
    let value: String?

    private enum CodingKeys: String, CodingKey {
        case mac, value
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        mac = try? container.decodeIfPresent(String.self, forKey: .mac)
        value = try? container.decodeIfPresent(String.self, forKey: .value)
    }
}
