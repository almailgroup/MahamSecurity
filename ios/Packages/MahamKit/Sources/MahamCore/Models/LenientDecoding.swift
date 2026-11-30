import Foundation

// The server is not consistent about types: a count can arrive as `3`, `3.0` or `"3"`, a
// reference as an id or as the populated document, and any field can be missing or null.
// Models read every member through these helpers, so one odd field never fails a response.

/// A whole number sent as a number or as text.
struct FlexibleInt: Decodable, Sendable {
    let value: Int

    init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let number = try? container.decode(Int.self) {
            value = number
        } else if let number = try? container.decode(Double.self), let whole = Self.whole(number) {
            value = whole
        } else if let text = try? container.decode(String.self), let whole = Self.parse(text) {
            value = whole
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Not a whole number.")
        }
    }

    // Fractions are cut off, as Dart's `num.toInt()` does.
    private static func whole(_ number: Double) -> Int? {
        guard number.isFinite else { return nil }
        return Int(exactly: number.rounded(.towardZero))
    }

    private static func parse(_ text: String) -> Int? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if let number = Int(trimmed) { return number }
        return Double(trimmed).flatMap(whole)
    }
}

/// A decimal number sent as a number or as text.
struct FlexibleDouble: Decodable, Sendable {
    let value: Double

    init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let number = try? container.decode(Double.self) {
            value = number
        } else if let text = try? container.decode(String.self),
                  let number = Double(text.trimmingCharacters(in: .whitespacesAndNewlines)),
                  number.isFinite {
            value = number
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Not a number.")
        }
    }
}

/// Text, or a number that stands where text was expected.
struct FlexibleString: Decodable, Sendable {
    let value: String

    init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let text = try? container.decode(String.self) {
            value = text
        } else if let number = try? container.decode(Int.self) {
            value = String(number)
        } else if let number = try? container.decode(Double.self) {
            value = String(number)
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Not text.")
        }
    }
}

/// A flag sent as a boolean, as 0 or 1, or as the text `true`, `false`, `1` or `0`.
struct FlexibleBool: Decodable, Sendable {
    let value: Bool

    init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let flag = try? container.decode(Bool.self) {
            value = flag
        } else if let number = try? container.decode(Double.self) {
            value = number != 0
        } else if let text = try? container.decode(String.self), let flag = Self.parse(text) {
            value = flag
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Not a flag.")
        }
    }

    private static func parse(_ text: String) -> Bool? {
        switch text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "true", "1": return true
        case "false", "0": return false
        default: return nil
        }
    }
}

/// A reference sent as an id, or as the document it points to.
struct FlexibleID: Decodable, Sendable {
    let value: String

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
    }

    init(from decoder: any Decoder) throws {
        if let text = try? FlexibleString(from: decoder) {
            value = text.value
        } else {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            value = try container.decode(FlexibleString.self, forKey: .id).value
        }
    }
}

/// The moment in a server timestamp. The server writes ISO 8601 text in UTC with
/// milliseconds; older records and other writers leave the fraction or the time out.
enum ServerDate {
    static func parse(_ text: String) -> Date? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        if let date = try? Date.ISO8601FormatStyle(includingFractionalSeconds: true).parse(trimmed) {
            return date
        }
        if let date = try? Date.ISO8601FormatStyle().parse(trimmed) {
            return date
        }
        return try? Date.ISO8601FormatStyle().year().month().day().parse(trimmed)
    }

    /// The form the server itself writes, for example `2025-03-09T07:30:00.000Z`.
    static func format(_ date: Date) -> String {
        // The milliseconds are rounded and written here rather than by the format style,
        // which cuts them off: a parsed `.417` is stored as `.41699...` and would come back
        // as `.416`, so a cached date would drift by a millisecond on every save.
        let totalMilliseconds = (date.timeIntervalSince1970 * 1000).rounded()
        let seconds = (totalMilliseconds / 1000).rounded(.down)
        let milliseconds = Int(totalMilliseconds - seconds * 1000)
        let whole = Date(timeIntervalSince1970: seconds).formatted(Date.ISO8601FormatStyle())
        let fraction = String(String(1000 + milliseconds).dropFirst())
        return whole.replacingOccurrences(of: "Z", with: ".\(fraction)Z")
    }
}

struct FlexibleDate: Decodable, Sendable {
    let value: Date

    init(from decoder: any Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let text = try? container.decode(String.self), let date = ServerDate.parse(text) {
            value = date
        } else if let milliseconds = try? container.decode(Double.self), milliseconds.isFinite {
            // A bare number is a JavaScript timestamp.
            value = Date(timeIntervalSince1970: milliseconds / 1000)
        } else {
            throw DecodingError.dataCorruptedError(in: container, debugDescription: "Not a date.")
        }
    }
}

/// A list that keeps the elements it can read and drops the others. Anything that is not a
/// list at all reads as empty.
public struct LossyList<Element: Decodable & Sendable>: Decodable, Sendable {
    public let elements: [Element]

    public init(_ elements: [Element] = []) {
        self.elements = elements
    }

    public init(from decoder: any Decoder) throws {
        guard var container = try? decoder.unkeyedContainer() else {
            elements = []
            return
        }
        var kept: [Element] = []
        while !container.isAtEnd {
            let index = container.currentIndex
            if (try? container.decodeNil()) == true {
                continue
            }
            if let element = try? container.decode(Element.self) {
                kept.append(element)
            } else if container.currentIndex == index {
                // A failed decode leaves the cursor in place; reading the element as
                // "anything" moves past it.
                _ = try? container.decode(Skipped.self)
            }
            if container.currentIndex == index {
                break
            }
        }
        elements = kept
    }

    private struct Skipped: Decodable {
        init(from decoder: any Decoder) throws {}
    }
}

extension LossyList: Equatable where Element: Equatable {}

extension KeyedDecodingContainer {
    /// Nil when the key is missing, null, or holds something `Value` cannot be read from.
    func lenient<Value: Decodable>(_ type: Value.Type, _ key: Key) -> Value? {
        guard contains(key), (try? decodeNil(forKey: key)) == false else { return nil }
        return try? decode(type, forKey: key)
    }

    func lenientString(_ key: Key) -> String? {
        lenient(FlexibleString.self, key)?.value
    }

    /// An id, with the empty string read as "no reference".
    func lenientID(_ key: Key) -> String? {
        guard let id = lenient(FlexibleID.self, key)?.value, !id.isEmpty else { return nil }
        return id
    }

    func lenientInt(_ key: Key) -> Int? {
        lenient(FlexibleInt.self, key)?.value
    }

    func lenientDouble(_ key: Key) -> Double? {
        lenient(FlexibleDouble.self, key)?.value
    }

    func lenientBool(_ key: Key) -> Bool? {
        lenient(FlexibleBool.self, key)?.value
    }

    func lenientDate(_ key: Key) -> Date? {
        lenient(FlexibleDate.self, key)?.value
    }

    func lenientList<Element: Decodable & Sendable>(of type: Element.Type, _ key: Key) -> [Element] {
        lenient(LossyList<Element>.self, key)?.elements ?? []
    }
}

extension KeyedEncodingContainer {
    /// Writes a date the way the server does, whatever the encoder's own date strategy is,
    /// so that a cached model reads back through the same decoder as a response.
    mutating func encodeServerDate(_ date: Date?, forKey key: Key) throws {
        try encodeIfPresent(date.map(ServerDate.format), forKey: key)
    }
}

/// An enumeration the server sends as a number. Reading never fails: a number the app does
/// not know, a missing member and a null all become the type's `unknown` case.
public protocol IntegerCodedEnum: Codable, Sendable, Hashable {
    init(serverValue: Int?)
    /// The number to send back, or nil for the `unknown` case.
    var serverValue: Int? { get }
}

extension IntegerCodedEnum {
    public init(from decoder: any Decoder) throws {
        self.init(serverValue: (try? FlexibleInt(from: decoder))?.value)
    }

    public func encode(to encoder: any Encoder) throws {
        var container = encoder.singleValueContainer()
        if let serverValue {
            try container.encode(serverValue)
        } else {
            try container.encodeNil()
        }
    }
}
