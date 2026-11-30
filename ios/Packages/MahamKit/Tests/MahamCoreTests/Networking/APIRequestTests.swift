import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("API requests")
struct APIRequestTests {
    struct LoginBody: Encodable {
        let email: String
        let password: String
        let type: Int
        let remember: Bool
        let pushToken: String?
    }

    @Test("a POST carries the standard headers and an encrypted body that decrypts to the original JSON")
    func postIsEncrypted() async throws {
        let (client, transport, _) = try Fixture.client(
            tokens: TokenPair(accessToken: "access-1", refreshToken: "refresh-1")
        ) { _ in try Fixture.encrypted("{}") }
        let body = LoginBody(email: "guard@example.com", password: "Passw0rd!", type: 2, remember: true, pushToken: nil)

        try await client.perform(try APIRequest(.post, "/user/auth/login", body: .encoding(body)))

        let sent = try #require(transport.requests.first)
        #expect(transport.requests.count == 1)
        #expect(sent.httpMethod == "POST")
        #expect(sent.url?.absoluteString == "https://api.example.test/api/user/auth/login")
        #expect(sent.value(forHTTPHeaderField: "Accept") == "application/json")
        #expect(sent.value(forHTTPHeaderField: "Content-Type") == "application/json")
        #expect(sent.value(forHTTPHeaderField: "Authorization") == "Bearer access-1")
        #expect(sent.value(forHTTPHeaderField: "lang") == "ar")
        #expect(sent.value(forHTTPHeaderField: "type") == "1")
        #expect(sent.value(forHTTPHeaderField: "timezone") == "+03")
        #expect(sent.value(forHTTPHeaderField: "env") == nil)
        #expect(sent.timeoutInterval == 60)

        let wire = try JSONDecoder().decode(JSONValue.self, from: try #require(sent.httpBody))
        let members = try #require(wire.objectValue)
        #expect(Set(members.keys) == ["mac", "value"])
        let value = try #require(members["value"]?.stringValue)
        let requestCipher = try PayloadCipher(key: Fixture.requestKeys.key, iv: Fixture.requestKeys.iv)
        #expect(members["mac"]?.stringValue == requestCipher.mac(for: value))

        // Numbers stay numbers, booleans stay booleans, and the nil member is left out.
        let expected: JSONValue = [
            "email": "guard@example.com",
            "password": "Passw0rd!",
            "type": 2,
            "remember": true,
        ]
        #expect(try Fixture.decryptedBody(of: sent) == expected)
    }

    @Test("a body cannot be read with the response key pair")
    func requestUsesTheRequestKeyPair() async throws {
        let (client, transport, _) = try Fixture.client { _ in try Fixture.encrypted("{}") }
        try await client.perform(APIRequest(.put, "/user/update-profile", body: .json(["name": "A"])))

        let sent = try #require(transport.requests.first)
        let envelope = try JSONDecoder().decode(CipherEnvelope.self, from: try #require(sent.httpBody))
        let responseCipher = try PayloadCipher(key: Fixture.responseKeys.key, iv: Fixture.responseKeys.iv)
        #expect(throws: PayloadCipherError.self) {
            _ = try responseCipher.decrypt(envelope)
        }
    }

    @Test("a GET is not encrypted: no body, query in the URL, no token when none is stored")
    func getIsPlain() async throws {
        let (client, transport, _) = try Fixture.client(language: nil) { _ in try Fixture.encrypted("{}") }
        let siteId: String? = nil
        let search: String? = "+965 5 تم"
        let query: QueryParameters = [
            "page": 1,
            "limit": 10,
            "isPermission": true,
            "siteId": siteId,
            "search": search,
            "guardIds": "a1,b2",
        ]

        try await client.perform(.get("/attendance/daily-attendance/list", query: query))

        let sent = try #require(transport.requests.first)
        #expect(sent.httpMethod == "GET")
        #expect(sent.httpBody == nil)
        #expect(sent.url?.absoluteString == "https://api.example.test/api/attendance/daily-attendance/list"
            + "?page=1&limit=10&isPermission=true&search=%2B965%205%20%D8%AA%D9%85&guardIds=a1%2Cb2")
        #expect(sent.value(forHTTPHeaderField: "Content-Type") == "application/json")
        #expect(sent.value(forHTTPHeaderField: "Accept") == "application/json")
        #expect(sent.value(forHTTPHeaderField: "Authorization") == nil)
        // No stored language means English.
        #expect(sent.value(forHTTPHeaderField: "lang") == "en")
    }

    @Test("an absent body and an empty object or array are sent without the wrapper")
    func emptyBodiesStayPlain() async throws {
        let (client, transport, _) = try Fixture.client { _ in try Fixture.encrypted("{}") }

        try await client.perform(APIRequest(.patch, "/user/auth/log-out", query: ["deviceId": "device-1"]))
        try await client.perform(APIRequest(.post, "/user/account-delete-request", body: .json([:])))
        try await client.perform(APIRequest(.delete, "/things", body: .json([])))

        let sent = transport.requests
        #expect(sent.count == 3)
        #expect(sent[0].httpBody == nil)
        #expect(sent[0].url?.query == "deviceId=device-1")
        #expect(sent[1].httpBody == Data("{}".utf8))
        #expect(sent[2].httpBody == Data("[]".utf8))
    }

    @Test("the env header is never sent and extra headers cannot replace standard ones")
    func extraHeaders() async throws {
        let (client, transport, _) = try Fixture.client { _ in try Fixture.encrypted("{}") }
        let request = APIRequest(
            .post,
            "/feedback/add-feedback",
            body: .json(["rating": 5]),
            headers: ["env": "test", "ENV": "test", "lang": "zz", "X-Request-Source": "unit"],
            timeout: 120
        )

        try await client.perform(request)

        let sent = try #require(transport.requests.first)
        #expect(sent.value(forHTTPHeaderField: "env") == nil)
        #expect(sent.value(forHTTPHeaderField: "lang") == "ar")
        #expect(sent.value(forHTTPHeaderField: "X-Request-Source") == "unit")
        #expect(sent.timeoutInterval == 120)
        // Without the switch the body must still be encrypted.
        #expect(try Fixture.decryptedBody(of: sent) == ["rating": 5])
    }

    @Test("a request that cannot be built is refused before anything is sent")
    func invalidRequests() async throws {
        let (client, transport, _) = try Fixture.client { _ in try Fixture.encrypted("{}") }

        await #expect(throws: APIError.invalidRequest("A GET request cannot carry a body.")) {
            try await client.perform(APIRequest(.get, "/things", body: .json(["a": 1])))
        }
        await #expect(throws: APIError.invalidRequest("A JSON body must be an object or an array.")) {
            try await client.perform(APIRequest(.post, "/things", body: .json("text")))
        }
        #expect(transport.requests.isEmpty)
    }

    @Test("a multipart body is sent as form data, not encrypted")
    func multipart() async throws {
        let (client, transport, _) = try Fixture.client { _ in try Fixture.encrypted("{}") }
        var form = MultipartFormData(boundary: "test-boundary")
        form.appendField(name: "folder", value: "profile")
        form.appendFile(name: "file", filename: "a\"b.txt", mimeType: "text/plain", data: Data("hello".utf8))

        try await client.perform(APIRequest(.post, "/upload-file", body: .multipart(form)))

        let sent = try #require(transport.requests.first)
        #expect(sent.value(forHTTPHeaderField: "Content-Type") == "multipart/form-data; boundary=test-boundary")
        #expect(sent.value(forHTTPHeaderField: "Accept") == "application/json")
        let expected = "--test-boundary\r\n"
            + "Content-Disposition: form-data; name=\"folder\"\r\n\r\n"
            + "profile\r\n"
            + "--test-boundary\r\n"
            + "Content-Disposition: form-data; name=\"file\"; filename=\"a%22b.txt\"\r\n"
            + "Content-Type: text/plain\r\n\r\n"
            + "hello\r\n"
            + "--test-boundary--\r\n"
        #expect(sent.httpBody == Data(expected.utf8))
    }

    @Test("query parameters can be replaced and removed")
    func queryParameters() {
        var query: QueryParameters = ["page": 0, "limit": 0, "status": "open"]
        query.remove("page")
        query.set("limit", nil)
        query.set("status", "closed")
        query.set("isActive", false)
        #expect(query.items.map(\.name) == ["status", "isActive"])
        #expect(query["status"] == "closed")
        #expect(query["isActive"] == "false")
        #expect(QueryParameters().isEmpty)
    }

    @Test("keys and tokens do not appear when a value is printed")
    func secretsAreRedacted() {
        let keys = "\(Fixture.requestKeys)"
        #expect(!keys.contains(Fixture.requestKeys.key))
        #expect(!keys.contains(Fixture.requestKeys.iv))
        let tokens = TokenPair(accessToken: "access-secret", refreshToken: "refresh-secret")
        #expect(!"\(tokens)".contains("secret"))
        #expect(!String(reflecting: tokens).contains("secret"))
    }

    @Test("the device time zone name is never empty")
    func deviceTimeZoneName() {
        #expect(!APIConfiguration.deviceTimeZoneName().isEmpty)
    }

    @Test("a key of the wrong length is refused when the client is created")
    func wrongKeyLength() throws {
        let configuration = APIConfiguration(
            baseURL: try #require(URL(string: "https://api.example.test/api")),
            requestKeys: CipherKeys(key: "short", iv: "abcdef9876543210"),
            responseKeys: Fixture.responseKeys,
            languageCode: { nil }
        )
        #expect(throws: PayloadCipherError.invalidKeyLength) {
            _ = try APIClient(
                configuration: configuration,
                transport: StubTransport { _ in HTTPResponse(statusCode: 200) },
                tokenStore: InMemoryTokenStore()
            )
        }
    }
}
