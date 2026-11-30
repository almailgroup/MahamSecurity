import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@Suite("API responses")
struct APIResponseTests {
    struct Tokens: Decodable, Sendable, Equatable {
        let accessToken: String
        let refreshToken: String
    }

    struct Settings: Decodable, Sendable, Equatable {
        let appName: String
    }

    @Test("an encrypted response is decrypted and its envelope read")
    func encryptedResponse() async throws {
        let json = #"{"message":"تم تسجيل الدخول بنجاح","data":{"accessToken":"aaa.bbb.ccc","refreshToken":"ddd.eee.fff"}}"#
        let (client, _, _) = try Fixture.client { _ in try Fixture.encrypted(json, status: 201) }

        let response = try await client.send(.get("/anything"), as: Tokens.self)

        #expect(response.statusCode == 201)
        #expect(response.data == Tokens(accessToken: "aaa.bbb.ccc", refreshToken: "ddd.eee.fff"))
        #expect(response.hasData)
        #expect(response.message == "تم تسجيل الدخول بنجاح")
        #expect(response.meta == nil)
        #expect(response.total == nil)
    }

    @Test("the pagination total is read from meta")
    func paginationTotal() async throws {
        let json = #"{"data":[{"_id":"665f1c2e9b1d4a0012ab34ce"},{"_id":"665f1c2e9b1d4a0012ab34cf"}],"meta":{"total":37,"page":1,"limit":10}}"#
        let (client, _, _) = try Fixture.client { _ in try Fixture.encrypted(json) }

        let response = try await client.send(.get("/attendance/daily-attendance/list", query: ["page": 1, "limit": 10]), as: [Record].self)

        #expect(response.data.map(\.id) == ["665f1c2e9b1d4a0012ab34ce", "665f1c2e9b1d4a0012ab34cf"])
        #expect(response.total == 37)
        #expect(response.meta == PaginationMeta(total: 37, page: 1, limit: 10))
        #expect(response.message == nil)
    }

    @Test("meta variants are read leniently")
    func paginationVariants() throws {
        let perPage = try JSONDecoder().decode(PaginationMeta.self, from: Data(#"{"page":2,"perPage":25,"total":"51","totalPages":3.0,"hasNextPage":true}"#.utf8))
        #expect(perPage == PaginationMeta(total: 51, page: 2, limit: 25, totalPages: 3))
        let empty = try JSONDecoder().decode(PaginationMeta.self, from: Data("{}".utf8))
        #expect(empty == PaginationMeta())
    }

    @Test("a success without a mac member is accepted as plain JSON and decoded from the whole body")
    func plainUnwrappedResponse() async throws {
        let (client, _, _) = try Fixture.client { _ in Fixture.plain(#"{"appName":"MAHAM","_id":"1"}"#) }

        let response = try await client.send(.get("/setting/v2/get-setting"), as: Settings.self)

        #expect(response.data == Settings(appName: "MAHAM"))
        #expect(!response.hasData)
    }

    @Test("a success with no data exposes its message, and a null data counts as absent")
    func messageOnlyResponse() async throws {
        let (client, _, _) = try Fixture.client { request in
            request.url?.path.hasSuffix("/login") == true
                ? try Fixture.encrypted(#"{"message":"2fa_enable"}"#)
                : try Fixture.encrypted(#"{"message":"ok","data":null}"#)
        }

        let login = try await client.send(APIRequest(.post, "/user/auth/login", body: .json(["type": 2])), as: JSONValue.self)
        #expect(login.message == "2fa_enable")
        #expect(!login.hasData)
        #expect(login.data == ["message": "2fa_enable"])

        let other = try await client.perform(.get("/other"))
        #expect(other.message == "ok")
        #expect(!other.hasData)
    }

    @Test("an empty body and an empty decrypted payload are an empty envelope")
    func emptyBodies() async throws {
        let (client, _, _) = try Fixture.client { request in
            request.url?.path.hasSuffix("/ping") == true
                ? HTTPResponse(statusCode: 200)
                : try Fixture.encrypted("")
        }

        let ping = try await client.perform(.get("/user/auth/ping"))
        #expect(ping.message == nil)
        #expect(!ping.hasData)
        let blank = try await client.perform(.get("/blank"))
        #expect(blank.message == nil)
    }

    @Test("a tampered mac, a wrong key or a missing value fails the request")
    func undecryptableResponses() async throws {
        let good = try Fixture.encrypted(#"{"data":{"count":3}}"#)
        let envelope = try JSONDecoder().decode(CipherEnvelope.self, from: good.body)
        let badMac = String(envelope.mac.dropLast()) + (envelope.mac.hasSuffix("0") ? "1" : "0")
        let tampered = try JSONEncoder().encode(CipherEnvelope(mac: badMac, value: envelope.value))
        let wrongKey = try JSONEncoder().encode(
            try PayloadCipher(key: Fixture.requestKeys.key, iv: Fixture.requestKeys.iv).encrypt(#"{"data":{"count":3}}"#)
        )
        let (client, _, _) = try Fixture.client { request in
            switch request.url?.lastPathComponent {
            case "tampered": return HTTPResponse(statusCode: 200, body: tampered)
            case "wrong-key": return HTTPResponse(statusCode: 200, body: wrongKey)
            default: return Fixture.plain(#"{"mac":"00"}"#)
            }
        }

        await #expect(throws: APIError.invalidResponse(.undecryptable(.macMismatch))) {
            try await client.perform(.get("/tampered"))
        }
        await #expect(throws: APIError.invalidResponse(.undecryptable(.macMismatch))) {
            try await client.perform(.get("/wrong-key"))
        }
        await #expect(throws: APIError.invalidResponse(.undecryptable(.invalidBase64))) {
            try await client.perform(.get("/no-value"))
        }
    }

    @Test("a body that does not fit the expected model is a decoding failure that names only the place")
    func undecodableResponse() async throws {
        let (client, _, _) = try Fixture.client { _ in try Fixture.encrypted(#"{"data":{"accessToken":"secret-token"}}"#) }

        do {
            _ = try await client.send(.get("/anything"), as: Tokens.self)
            Issue.record("Expected a decoding failure")
        } catch let error as APIError {
            guard case .invalidResponse(.undecodable(let place)) = error else {
                Issue.record("Unexpected error \(error)")
                return
            }
            #expect(place.contains("refreshToken"))
            #expect(!place.contains("secret-token"))
        }
    }

    @Test("a plain error response becomes the typed error with the server message")
    func plainError() async throws {
        let (client, transport, _) = try Fixture.client { _ in Fixture.plain(#"{"error":"User not found."}"#, status: 404) }

        do {
            try await client.perform(APIRequest(.post, "/user/auth/login", body: .json(["type": 2])))
            Issue.record("Expected a failure")
        } catch let error as APIError {
            #expect(error == .http(HTTPFailure(status: 404, message: "User not found.")))
            #expect(error.statusCode == 404)
            #expect(error.serverMessage == "User not found.")
            #expect(error.httpFailure?.code == nil)
        }
        // A 4xx is never re-sent.
        #expect(transport.requests.count == 1)
    }

    @Test("every error body variant is read", arguments: [
        (422, #"{"error":{"mobile":"Mobile number is required.","documents.0.name":"Required"}}"#,
         HTTPFailure(status: 422, fieldErrors: ["mobile": "Mobile number is required.", "documents.0.name": "Required"])),
        (400, #"{"message":"Shift overlaps."}"#, HTTPFailure(status: 400, message: "Shift overlaps.")),
        (429, #"{"success":false,"error":"Too many OTP requests."}"#,
         HTTPFailure(status: 429, message: "Too many OTP requests.", details: ["success": false])),
        (409, #"{"error":"Rule exists","existingId":"abc","lateCheckInTime":5,"code":"GRACE_EXISTS"}"#,
         HTTPFailure(status: 409, message: "Rule exists", details: ["existingId": "abc", "lateCheckInTime": 5, "code": "GRACE_EXISTS"])),
        (400, #"{"error":"recalculation_required"}"#, HTTPFailure(status: 400, message: "recalculation_required")),
        (404, "<!DOCTYPE html><html><body>Cannot GET /nope</body></html>", HTTPFailure(status: 404)),
        (500, "", HTTPFailure(status: 500)),
    ])
    func errorVariants(status: Int, body: String, expected: HTTPFailure) async throws {
        let (client, _, _) = try Fixture.client { _ in HTTPResponse(statusCode: status, body: Data(body.utf8)) }

        await #expect(throws: APIError.http(expected)) {
            try await client.perform(.get("/anything"))
        }
    }

    @Test("a code sent by the server is exposed")
    func errorCode() {
        #expect(HTTPFailure(status: 409, details: ["code": "GRACE_EXISTS"]).code == "GRACE_EXISTS")
        #expect(HTTPFailure(status: 409, details: ["code": 17]).code == "17")
    }

    @Test("an error body that looks encrypted is not decrypted")
    func errorIsNeverDecrypted() async throws {
        let body = try Fixture.encrypted(#"{"error":"hidden"}"#).body
        let (client, _, _) = try Fixture.client { _ in HTTPResponse(statusCode: 409, body: body) }

        do {
            try await client.perform(.get("/anything"))
            Issue.record("Expected a failure")
        } catch let error as APIError {
            #expect(error.statusCode == 409)
            #expect(error.serverMessage == nil)
        }
    }

    @Test("no connection is its own error; a GET is tried three times, a write once")
    func noConnection() async throws {
        let (client, transport, _) = try Fixture.client { _ in throw URLError(.notConnectedToInternet) }

        await #expect(throws: APIError.noConnection) {
            try await client.perform(.get("/list"))
        }
        #expect(transport.requests.count == 3)

        await #expect(throws: APIError.noConnection) {
            try await client.perform(APIRequest(.post, "/attendance/check-in", body: .json(["siteId": "1"])))
        }
        #expect(transport.requests.count == 4)
    }

    @Test("a GET that gets through on a later attempt succeeds")
    func connectionRecovers() async throws {
        let attempts = Counter()
        let (client, transport, _) = try Fixture.client { _ in
            if attempts.increment() < 3 { throw URLError(.cannotConnectToHost) }
            return try Fixture.encrypted(#"{"data":{"count":3}}"#)
        }

        let response = try await client.send(.get("/count"), as: JSONValue.self)

        #expect(response.data == ["count": 3])
        #expect(transport.requests.count == 3)
    }

    @Test("a timeout is its own error and is not retried")
    func timeout() async throws {
        let (client, transport, _) = try Fixture.client { _ in throw URLError(.timedOut) }

        await #expect(throws: APIError.timeout) {
            try await client.perform(.get("/list"))
        }
        #expect(transport.requests.count == 1)
    }

    @Test("cancellation and other transport failures are mapped")
    func otherTransportFailures() async throws {
        struct Unexpected: Error {}
        let (client, _, _) = try Fixture.client { request in
            switch request.url?.lastPathComponent {
            case "cancelled": throw URLError(.cancelled)
            case "task-cancelled": throw CancellationError()
            case "tls": throw URLError(.secureConnectionFailed)
            default: throw Unexpected()
            }
        }

        await #expect(throws: APIError.cancelled) { try await client.perform(.get("/cancelled")) }
        await #expect(throws: APIError.cancelled) { try await client.perform(.get("/task-cancelled")) }
        await #expect(throws: APIError.transport("URLError \(URLError.Code.secureConnectionFailed.rawValue)")) {
            try await client.perform(.get("/tls"))
        }
        await #expect(throws: APIError.transport("Unexpected")) { try await client.perform(.get("/other")) }
    }

    @Test("a download returns the raw success response and decodes a JSON error")
    func rawData() async throws {
        let bytes = Data([0x25, 0x50, 0x44, 0x46])
        let (client, _, _) = try Fixture.client { request in
            request.url?.query == "exportType=2"
                ? HTTPResponse(statusCode: 200, headers: ["content-type": "application/pdf"], body: bytes)
                : Fixture.plain(#"{"error":"Nothing to export."}"#, status: 400)
        }

        let file = try await client.data(for: .get("/export", query: ["exportType": 2]))
        #expect(file.body == bytes)
        #expect(file.header("Content-Type") == "application/pdf")

        await #expect(throws: APIError.http(HTTPFailure(status: 400, message: "Nothing to export."))) {
            _ = try await client.data(for: .get("/export", query: ["exportType": 1]))
        }
    }
}
