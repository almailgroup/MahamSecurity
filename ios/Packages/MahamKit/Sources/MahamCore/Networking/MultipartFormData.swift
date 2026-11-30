import Foundation

/// A `multipart/form-data` body. It is sent as is: the payload cipher applies to JSON only.
public struct MultipartFormData: Sendable, Equatable {
    public enum Part: Sendable, Equatable {
        case field(name: String, value: String)
        case file(name: String, filename: String, mimeType: String, data: Data)
    }

    public let boundary: String
    public private(set) var parts: [Part]

    public init(boundary: String = "maham-" + UUID().uuidString, parts: [Part] = []) {
        self.boundary = boundary
        self.parts = parts
    }

    public mutating func appendField(name: String, value: String) {
        parts.append(.field(name: name, value: value))
    }

    public mutating func appendFile(name: String, filename: String, mimeType: String, data: Data) {
        parts.append(.file(name: name, filename: filename, mimeType: mimeType, data: data))
    }

    public var contentType: String { "multipart/form-data; boundary=\(boundary)" }

    public func encoded() -> Data {
        var body = Data()
        for part in parts {
            body.append(Data("--\(boundary)\r\n".utf8))
            switch part {
            case .field(let name, let value):
                body.append(Data("Content-Disposition: form-data; name=\"\(Self.escaped(name))\"\r\n\r\n".utf8))
                body.append(Data(value.utf8))
            case .file(let name, let filename, let mimeType, let data):
                let disposition = "Content-Disposition: form-data; name=\"\(Self.escaped(name))\"; "
                    + "filename=\"\(Self.escaped(filename))\"\r\n"
                body.append(Data(disposition.utf8))
                body.append(Data("Content-Type: \(Self.singleLine(mimeType))\r\n\r\n".utf8))
                body.append(data)
            }
            body.append(Data("\r\n".utf8))
        }
        body.append(Data("--\(boundary)--\r\n".utf8))
        return body
    }

    // A quote or a line break inside a name would end the header early, so they are escaped
    // the way browsers escape them in form submissions.
    private static func escaped(_ text: String) -> String {
        text.replacingOccurrences(of: "\"", with: "%22")
            .replacingOccurrences(of: "\r", with: "%0D")
            .replacingOccurrences(of: "\n", with: "%0A")
    }

    private static func singleLine(_ text: String) -> String {
        text.replacingOccurrences(of: "\r", with: "").replacingOccurrences(of: "\n", with: "")
    }
}
