import Foundation

#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Files the app stores before a request refers to them: the selfie of a punch, the photo
/// of a report. A file goes straight to the storage service, not through the API.
public protocol UploadRepository: Sendable {
    /// Stores one file and returns its stored path.
    ///
    /// - Parameters:
    ///   - fileName: Only its extension matters; the server names the stored file itself.
    ///   - contentType: The file's media type, for example `image/jpeg`.
    ///   - folder: The server's folder for this kind of file, for example
    ///     `attendance-selfie`.
    func upload(_ data: Data, fileName: String, contentType: String, folder: String) async throws -> UploadedFile

    /// `POST /upload/delete-s3-file`: removes stored files that will not be used after all,
    /// such as a chat attachment that was never sent.
    func delete(keys: [String]) async throws
}

public struct LiveUploadRepository: UploadRepository {
    private let client: APIClient
    private let storage: any HTTPTransport

    /// - Parameter storage: Sends the file itself. It is not the API's transport: the
    ///   storage address is signed, and takes no token and no encryption.
    public init(client: APIClient, storage: any HTTPTransport = URLSessionTransport()) {
        self.client = client
        self.storage = storage
    }

    public func upload(
        _ data: Data,
        fileName: String,
        contentType: String,
        folder: String
    ) async throws -> UploadedFile {
        let slot = try await uploadSlot(fileName: fileName, contentType: contentType, folder: folder)
        try await store(data, at: slot.url, contentType: contentType)
        return UploadedFile(key: slot.key, thumbnailKey: await makeThumbnail(of: slot.key, contentType: contentType))
    }

    public func delete(keys: [String]) async throws {
        var unique: [String] = []
        for key in keys.map({ $0.trimmingCharacters(in: .whitespacesAndNewlines) }) where !key.isEmpty && !unique.contains(key) {
            unique.append(key)
        }
        guard !unique.isEmpty else { return }
        let body: JSONValue = ["fileKey": .array(unique.map { JSONValue.string($0) })]
        try await client.perform(APIRequest(.post, "/upload/delete-s3-file", body: .json(body)))
    }

    /// `POST /upload/get-upload-signed-url`: where to put the file, and the path it will
    /// have. The address is valid for one minute.
    private func uploadSlot(fileName: String, contentType: String, folder: String) async throws -> UploadSlot {
        let file: JSONValue = ["fileName": .string(fileName), "fileType": .string(contentType), "folderName": .string(folder)]
        let request = APIRequest(.post, "/upload/get-upload-signed-url", body: .json(["files": [file]]))
        let slots = try await client.send(request, as: LossyList<SignedUpload>.self).data.elements
        guard let first = slots.first, let key = first.fileKey, let address = first.url, let url = URL(string: address) else {
            throw APIError.invalidResponse(.undecodable("upload slot"))
        }
        return UploadSlot(key: key, url: url)
    }

    private func store(_ data: Data, at url: URL, contentType: String) async throws {
        var request = URLRequest(url: url)
        request.httpMethod = HTTPMethod.put.rawValue
        // The address was signed for this media type; another one is refused.
        request.setValue(contentType, forHTTPHeaderField: "Content-Type")
        request.httpBody = data
        let response: HTTPResponse
        do {
            response = try await storage.perform(request)
        } catch {
            throw APIError(transportError: error)
        }
        guard response.isSuccess else {
            throw APIError.http(HTTPFailure(status: response.statusCode))
        }
    }

    /// `POST /upload/generate-s3-thumbnail`. A picture or video without its small copy is
    /// still a stored file, so a failure here is not a failed upload.
    private func makeThumbnail(of key: String, contentType: String) async -> String? {
        guard contentType.hasPrefix("image/") || contentType.hasPrefix("video/"), !key.contains("/thumbnail/") else {
            return nil
        }
        let request = APIRequest(.post, "/upload/generate-s3-thumbnail", body: .json(["s3Key": .string(key)]))
        return try? await client.send(request, as: ThumbnailAnswer.self).data.key
    }
}

private struct UploadSlot: Sendable {
    let key: String
    let url: URL
}

private struct SignedUpload: Decodable, Sendable {
    let fileKey: String?
    let url: String?

    private enum CodingKeys: String, CodingKey {
        case fileKey, url
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        fileKey = Self.nonEmpty(container.lenientString(.fileKey))
        url = Self.nonEmpty(container.lenientString(.url))
    }

    private static func nonEmpty(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}

private struct ThumbnailAnswer: Decodable, Sendable {
    let key: String?

    private enum CodingKeys: String, CodingKey {
        case thumbnail
    }

    private enum ThumbnailKeys: String, CodingKey {
        case s3Key
    }

    init(from decoder: any Decoder) throws {
        let container = try? decoder.container(keyedBy: CodingKeys.self)
        let thumbnail = try? container?.nestedContainer(keyedBy: ThumbnailKeys.self, forKey: .thumbnail)
        let text = thumbnail?.lenientString(.s3Key)
        key = text?.isEmpty == false ? text : nil
    }
}
