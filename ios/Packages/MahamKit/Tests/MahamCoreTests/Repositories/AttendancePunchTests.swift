import Foundation
import Testing
@testable import MahamCore

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

private let place = PunchLocation(
    longitude: 47.9776,
    latitude: 29.3763,
    fullAddress: "Tower A, Gulf Road, Kuwait City, Kuwait",
    street: "Gulf Road",
    city: "Kuwait City",
    state: "Al Asimah",
    country: "Kuwait",
    zipCode: "15000"
)

@Suite("Check-in and check-out requests")
struct AttendancePunchTests {
    @Test("a guard's check-in carries the schedule, the place, the code and the selfie")
    func checkInBody() {
        let punch = AttendancePunch(
            target: .checkIn(schedulingID: "665f1c2ab7e4a1d2c3b4a596"),
            deviceInfo: "iPhoneiPhone",
            location: place,
            qrKey: "c2l0ZQ.abcdef",
            imagePath: "attendance-selfie/1_abc.jpg",
            latitude: 29.376,
            longitude: 47.9775
        )

        #expect(punch.path == "/attendance/check-in")
        #expect(punch.body == [
            "schedulingId": "665f1c2ab7e4a1d2c3b4a596",
            "deviceInfo": "iPhoneiPhone",
            "address": "Tower A, Gulf Road, Kuwait City, Kuwait",
            "city": "Kuwait City",
            "state": "Al Asimah",
            "country": "Kuwait",
            "street": "Gulf Road",
            "zipcode": "15000",
            "checkInImage": "attendance-selfie/1_abc.jpg",
            "latitude": 29.376,
            "longitude": 47.9775,
            "coordinates": [47.9776, 29.3763],
            "qrKey": "c2l0ZQ.abcdef",
        ])
    }

    @Test("a check-out names the visit and its own image member")
    func checkOutBody() {
        let punch = AttendancePunch(
            target: .checkOut(attendanceID: "665f1c2ab7e4a1d2c3b4a597"),
            deviceInfo: "iPhoneiPhone",
            location: place,
            imagePath: "attendance-selfie/2_def.jpg"
        )

        #expect(punch.path == "/attendance/check-out")
        #expect(punch.body["attendanceId"] == "665f1c2ab7e4a1d2c3b4a597")
        #expect(punch.body["checkOutImage"] == "attendance-selfie/2_def.jpg")
        #expect(punch.body["schedulingId"] == nil)
        #expect(punch.body["checkInImage"] == nil)
        #expect(punch.body["latitude"] == nil)
        #expect(punch.body["qrKey"] == nil)
    }

    @Test("blank texts are left out; the coordinates always go, longitude first")
    func blanksLeftOut() {
        let punch = AttendancePunch(
            target: .checkIn(schedulingID: ""),
            deviceInfo: "  ",
            location: PunchLocation(longitude: 0, latitude: 0, fullAddress: "Somewhere", city: " "),
            qrKey: "",
            imagePath: nil,
            latitude: 0,
            longitude: 0
        )

        #expect(punch.body == [
            "address": "Somewhere",
            "latitude": 0.0,
            "longitude": 0.0,
            "coordinates": [0.0, 0.0],
        ])
    }

    @Test("the punch is one encrypted POST, and the answer names the visit")
    func submit() async throws {
        let answer = """
        {"message":"Check-in recorded. Awaiting site and company approval.",
         "data":{"_id":"665f1c2ab7e4a1d2c3b4a597","checkIn":"2026-01-05T04:00:00.000Z","checkInApprovalStatus":1}}
        """
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(["/api/attendance/check-in": try Fixture.encrypted(answer)])
        )
        let punch = AttendancePunch(
            target: .checkIn(schedulingID: "665f1c2ab7e4a1d2c3b4a596"),
            deviceInfo: "iPhoneiPhone",
            location: place,
            qrKey: "c2l0ZQ.abcdef",
            latitude: 29.3763,
            longitude: 47.9776
        )

        let receipt = try await LiveAttendanceRepository(client: client).submit(punch)

        let request = try transport.onlyRequest()
        #expect(request.httpMethod == "POST")
        #expect(request.url?.path == "/api/attendance/check-in")
        let sent = try Fixture.decryptedBody(of: request)
        #expect(sent["schedulingId"] == "665f1c2ab7e4a1d2c3b4a596")
        #expect(sent["qrKey"] == "c2l0ZQ.abcdef")
        #expect(sent["coordinates"] == [47.9776, 29.3763])
        #expect(sent["checkInImage"] == nil)
        #expect(receipt == PunchReceipt(
            attendanceID: "665f1c2ab7e4a1d2c3b4a597",
            message: "Check-in recorded. Awaiting site and company approval."
        ))
    }

    @Test("a check-out goes to its own path and needs no record in the answer")
    func submitCheckOut() async throws {
        let (client, transport, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/attendance/check-out": try Fixture.encrypted(#"{"message":"Check-out successful."}"#),
            ])
        )
        let punch = AttendancePunch(
            target: .checkOut(attendanceID: "665f1c2ab7e4a1d2c3b4a597"),
            deviceInfo: "iPhoneiPhone",
            location: place
        )

        let receipt = try await LiveAttendanceRepository(client: client).submit(punch)

        #expect(try transport.onlyRequest().url?.path == "/api/attendance/check-out")
        #expect(receipt == PunchReceipt(attendanceID: nil, message: "Check-out successful."))
    }

    @Test("a refusal comes back with the server's sentence")
    func refusal() async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/attendance/check-in": Fixture.plain(#"{"error":"You are not in site location."}"#, status: 400),
            ])
        )
        let punch = AttendancePunch(target: .checkIn(schedulingID: "s"), deviceInfo: "d", location: place)

        await #expect(throws: APIError.http(HTTPFailure(status: 400, message: "You are not in site location."))) {
            try await LiveAttendanceRepository(client: client).submit(punch)
        }
    }
}

@Suite("Storing a file")
struct UploadRepositoryTests {
    private static let photo = Data([0xFF, 0xD8, 0xFF, 0xE0, 0x10, 0x20])
    private static let slot = """
    {"data":[{"url":"https://files.example.com/attendance-selfie/1700_abc.jpg?X-Amz-Signature=dummy",
              "fileKey":"attendance-selfie/1700_abc.jpg"}]}
    """

    private func makeRepository(
        routes: [String: HTTPResponse],
        storageStatus: Int = 200
    ) throws -> (LiveUploadRepository, api: StubTransport, storage: StubTransport) {
        let (client, api, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server(routes)
        )
        let storage = StubTransport { _ in HTTPResponse(statusCode: storageStatus) }
        return (LiveUploadRepository(client: client, storage: storage), api, storage)
    }

    @Test("a slot is asked for, the bytes are put there, then the small copy is made")
    func upload() async throws {
        let (repository, api, storage) = try makeRepository(routes: [
            "/api/upload/get-upload-signed-url": try Fixture.encrypted(Self.slot),
            "/api/upload/generate-s3-thumbnail": try Fixture.encrypted(
                #"{"data":{"thumbnail":{"s3Key":"attendance-selfie/thumbnail/1700_abc.jpg"}}}"#
            ),
        ])

        let file = try await repository.upload(
            Self.photo,
            fileName: "CAP_1.jpg",
            contentType: "image/jpeg",
            folder: "attendance-selfie"
        )

        #expect(file == UploadedFile(
            key: "attendance-selfie/1700_abc.jpg",
            thumbnailKey: "attendance-selfie/thumbnail/1700_abc.jpg"
        ))
        #expect(api.requests.map { $0.url?.path } == [
            "/api/upload/get-upload-signed-url",
            "/api/upload/generate-s3-thumbnail",
        ])
        #expect(try Fixture.decryptedBody(of: api.requests[0]) == [
            "files": [["fileName": "CAP_1.jpg", "fileType": "image/jpeg", "folderName": "attendance-selfie"]],
        ])
        #expect(try Fixture.decryptedBody(of: api.requests[1]) == ["s3Key": "attendance-selfie/1700_abc.jpg"])

        let put = try storage.onlyRequest()
        #expect(put.httpMethod == "PUT")
        #expect(put.url?.host == "files.example.com")
        #expect(put.url?.query == "X-Amz-Signature=dummy")
        #expect(put.value(forHTTPHeaderField: "Content-Type") == "image/jpeg")
        #expect(put.value(forHTTPHeaderField: "Authorization") == nil)
        #expect(put.httpBody == Self.photo)
    }

    @Test("a file without its small copy is still stored")
    func thumbnailFails() async throws {
        let (repository, _, storage) = try makeRepository(routes: [
            "/api/upload/get-upload-signed-url": try Fixture.encrypted(Self.slot),
        ])

        let file = try await repository.upload(Self.photo, fileName: "a.jpg", contentType: "image/jpeg", folder: "attendance-selfie")

        #expect(file == UploadedFile(key: "attendance-selfie/1700_abc.jpg", thumbnailKey: nil))
        #expect(storage.requests.count == 1)
    }

    @Test("a file that is neither picture nor video gets no small copy")
    func noThumbnailForDocuments() async throws {
        let (repository, api, _) = try makeRepository(routes: [
            "/api/upload/get-upload-signed-url": try Fixture.encrypted(Self.slot),
        ])

        _ = try await repository.upload(Self.photo, fileName: "a.pdf", contentType: "application/pdf", folder: "documents")

        #expect(api.requests.count == 1)
    }

    @Test("when the storage refuses the bytes the upload fails and nothing more is asked")
    func storageRefuses() async throws {
        let (repository, api, _) = try makeRepository(
            routes: ["/api/upload/get-upload-signed-url": try Fixture.encrypted(Self.slot)],
            storageStatus: 403
        )

        await #expect(throws: APIError.http(HTTPFailure(status: 403))) {
            try await repository.upload(Self.photo, fileName: "a.jpg", contentType: "image/jpeg", folder: "attendance-selfie")
        }
        #expect(api.requests.count == 1)
    }

    @Test("an answer without a slot is a failed upload, and nothing is put anywhere")
    func noSlot() async throws {
        let (repository, _, storage) = try makeRepository(routes: [
            "/api/upload/get-upload-signed-url": try Fixture.encrypted(#"{"data":[]}"#),
        ])

        await #expect(throws: APIError.invalidResponse(.undecodable("upload slot"))) {
            try await repository.upload(Self.photo, fileName: "a.jpg", contentType: "image/jpeg", folder: "attendance-selfie")
        }
        #expect(storage.requests.isEmpty)
    }

    @Test("a lost connection to the storage is reported as one")
    func storageUnreachable() async throws {
        let (client, _, _) = try Fixture.client(
            tokens: RepositoryFixture.tokens,
            handler: RepositoryFixture.server([
                "/api/upload/get-upload-signed-url": try Fixture.encrypted(Self.slot),
            ])
        )
        let storage = StubTransport { _ in throw URLError(.notConnectedToInternet) }
        let repository = LiveUploadRepository(client: client, storage: storage)

        await #expect(throws: APIError.noConnection) {
            try await repository.upload(Self.photo, fileName: "a.jpg", contentType: "image/jpeg", folder: "attendance-selfie")
        }
    }
}
