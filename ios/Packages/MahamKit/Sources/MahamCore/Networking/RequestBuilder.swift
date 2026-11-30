import Foundation

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Turns an `APIRequest` into the bytes that go on the wire.
struct RequestBuilder: Sendable {
    let configuration: APIConfiguration
    let cipher: PayloadCipher

    init(configuration: APIConfiguration) throws {
        self.configuration = configuration
        self.cipher = try PayloadCipher(key: configuration.requestKeys.key, iv: configuration.requestKeys.iv)
    }

    func urlRequest(for request: APIRequest, bearer: String?) throws -> URLRequest {
        var urlRequest = URLRequest(url: try url(for: request))
        urlRequest.httpMethod = request.method.rawValue
        urlRequest.timeoutInterval = request.timeout ?? configuration.requestTimeout
        urlRequest.cachePolicy = .reloadIgnoringLocalCacheData

        var contentType = "application/json"
        switch request.body {
        case .none:
            break
        case .json(let value):
            try requireBodyAllowed(request)
            urlRequest.httpBody = try encodedJSONBody(value)
        case .multipart(let form):
            try requireBodyAllowed(request)
            contentType = form.contentType
            urlRequest.httpBody = form.encoded()
        }

        // Extra headers go first so that they can never replace a standard one.
        for (name, value) in request.headers where name.lowercased() != "env" {
            urlRequest.setValue(value, forHTTPHeaderField: name)
        }
        urlRequest.setValue("application/json", forHTTPHeaderField: "Accept")
        urlRequest.setValue(contentType, forHTTPHeaderField: "Content-Type")
        urlRequest.setValue(languageCode(), forHTTPHeaderField: "lang")
        urlRequest.setValue("1", forHTTPHeaderField: "type")
        urlRequest.setValue(configuration.timeZoneName(), forHTTPHeaderField: "timezone")
        if let userAgent = configuration.userAgent, !userAgent.isEmpty {
            urlRequest.setValue(userAgent, forHTTPHeaderField: "User-Agent")
        }
        if let bearer, !bearer.isEmpty {
            urlRequest.setValue("Bearer \(bearer)", forHTTPHeaderField: "Authorization")
        } else {
            urlRequest.setValue(nil, forHTTPHeaderField: "Authorization")
        }
        return urlRequest
    }

    private func languageCode() -> String {
        guard let code = configuration.languageCode(), !code.isEmpty else {
            return APIConfiguration.fallbackLanguageCode
        }
        return code
    }

    private func requireBodyAllowed(_ request: APIRequest) throws {
        // The server never reads a body on GET, and URLSession refuses to send one.
        if request.method == .get {
            throw APIError.invalidRequest("A GET request cannot carry a body.")
        }
    }

    private func encodedJSONBody(_ value: JSONValue) throws -> Data {
        guard value.isContainer else {
            throw APIError.invalidRequest("A JSON body must be an object or an array.")
        }
        do {
            // The server passes an empty object or array through without decrypting it.
            if value.isEmptyContainer {
                return try value.serialized()
            }
            guard let plaintext = String(data: try value.serialized(), encoding: .utf8) else {
                throw APIError.invalidRequest("The request body is not UTF-8.")
            }
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
            return try encoder.encode(try cipher.encrypt(plaintext))
        } catch let error as APIError {
            throw error
        } catch {
            throw APIError.invalidRequest("The request body could not be encrypted.")
        }
    }

    private func url(for request: APIRequest) throws -> URL {
        var base = configuration.baseURL.absoluteString
        while base.hasSuffix("/") {
            base.removeLast()
        }
        let path = request.path.hasPrefix("/") ? request.path : "/" + request.path
        guard var components = URLComponents(string: base + path) else {
            throw APIError.invalidRequest("The path is not a valid URL.")
        }
        if let query = request.query.percentEncoded {
            components.percentEncodedQuery = query
        }
        guard let url = components.url else {
            throw APIError.invalidRequest("The path is not a valid URL.")
        }
        return url
    }
}
