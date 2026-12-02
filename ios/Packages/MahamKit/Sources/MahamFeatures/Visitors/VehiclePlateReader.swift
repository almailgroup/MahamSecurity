import Foundation
import MahamCore

/// One line of text found in a photo, with its box in the photo. The box's origin is the
/// photo's top-left corner and its values grow to the right and downwards; any unit works
/// as long as all lines of a photo share it.
public struct RecognizedTextLine: Sendable, Hashable {
    public let text: String
    public let left: Double
    public let top: Double
    public let width: Double
    public let height: Double

    public init(text: String, left: Double, top: Double, width: Double, height: Double) {
        self.text = text
        self.left = left
        self.top = top
        self.width = width
        self.height = height
    }

    var right: Double { left + width }
    var bottom: Double { top + height }
}

/// Reads the lines of text in a photo on the device. The app implements it with the
/// system's text recognition.
public protocol TextRecognizer: Sendable {
    /// Every line found, in any order; none when the photo cannot be read.
    func lines(in imageData: Data) async -> [RecognizedTextLine]
}

/// Picks the likeliest vehicle number among the lines read from a vehicle's photo (Flutter
/// `VehicleNumberScannerHelper`).
///
/// Plates often print the number on two rows, such as `KA53` above `J2497`, so lines that
/// sit one below the other in the same column are joined into one candidate. Small text
/// such as a country label or a watermark is left out first.
public enum VehiclePlateText {
    public static func bestCandidate(_ lines: [RecognizedTextLine]) -> String? {
        guard let tallest = lines.map(\.height).max() else { return nil }
        let significant = lines
            .filter { $0.height >= tallest * 0.5 }
            .enumerated()
            .sorted { $0.element.top == $1.element.top ? $0.offset < $1.offset : $0.element.top < $1.element.top }
            .map(\.element)

        var best: String?
        var bestScore = -1
        for cluster in clusters(of: significant) {
            let cleaned = cluster.map { normalized($0.text) }.joined()
            guard (4...13).contains(cleaned.count) else { continue }
            let hasLetter = cleaned.unicodeScalars.contains { ("A"..."Z").contains($0) }
            let hasDigit = cleaned.unicodeScalars.contains { ("0"..."9").contains($0) }
            guard hasLetter || hasDigit else { continue }
            let score = (hasLetter && hasDigit ? 100 : 0) + cleaned.count
            if score > bestScore {
                bestScore = score
                best = cleaned
            }
        }
        return best
    }

    /// Upper case, keeping only the Latin letters A to Z and the digits 0 to 9.
    static func normalized(_ text: String) -> String {
        let scalars = text.uppercased().unicodeScalars.filter { ("A"..."Z").contains($0) || ("0"..."9").contains($0) }
        return String(String.UnicodeScalarView(scalars))
    }

    /// Groups lines, sorted from the top, that are stacked in one column.
    static func clusters(of sortedLines: [RecognizedTextLine]) -> [[RecognizedTextLine]] {
        var clusters: [[RecognizedTextLine]] = []
        for line in sortedLines {
            if let index = clusters.firstIndex(where: { cluster in
                guard let last = cluster.last else { return false }
                return isStacked(line, below: last)
            }) {
                clusters[index].append(line)
            } else {
                clusters.append([line])
            }
        }
        return clusters
    }

    /// Whether a line sits right under another: their widths overlap by at least 30% of
    /// the narrower one, and the gap is at most one and a half line heights.
    static func isStacked(_ current: RecognizedTextLine, below previous: RecognizedTextLine) -> Bool {
        let overlap = min(previous.right, current.right) - max(previous.left, current.left)
        let narrower = min(previous.width, current.width)
        let aligned = narrower > 0 && overlap / narrower >= 0.3
        let gap = current.top - previous.bottom
        let averageHeight = (previous.height + current.height) / 2
        return aligned && gap <= averageHeight * 1.5
    }
}
