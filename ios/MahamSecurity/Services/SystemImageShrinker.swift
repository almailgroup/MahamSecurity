import Foundation
import MahamFeatures
import UIKit

/// Makes a chat picture small enough to send, as the Flutter app does before it gives up:
/// at most 1600 points on the long side, at falling JPEG qualities.
struct SystemImageShrinker: ChatImageShrinking {
    private static let longSide: CGFloat = 1600
    private static let qualities: [CGFloat] = [0.6, 0.4, 0.25]

    func shrink(_ data: Data, toFit maxBytes: Int) async -> Data? {
        await Task.detached(priority: .userInitiated) { () -> Data? in
            Self.shrunk(data, toFit: maxBytes)
        }.value
    }

    private static func shrunk(_ data: Data, toFit maxBytes: Int) -> Data? {
        guard let image: UIImage = UIImage(data: data) else { return nil }
        let resized: UIImage = scaled(image)
        var smallest: Data?
        for quality in qualities {
            guard let jpeg: Data = resized.jpegData(compressionQuality: quality) else { continue }
            smallest = jpeg
            if jpeg.count <= maxBytes { return jpeg }
        }
        return smallest
    }

    private static func scaled(_ image: UIImage) -> UIImage {
        let size: CGSize = image.size
        let longest: CGFloat = max(size.width, size.height)
        guard longest > longSide, longest > 0 else { return image }
        let factor: CGFloat = longSide / longest
        let target: CGSize = CGSize(width: (size.width * factor).rounded(), height: (size.height * factor).rounded())
        let format: UIGraphicsImageRendererFormat = UIGraphicsImageRendererFormat.default()
        format.scale = 1
        let renderer: UIGraphicsImageRenderer = UIGraphicsImageRenderer(size: target, format: format)
        return renderer.image { (_: UIGraphicsImageRendererContext) in
            image.draw(in: CGRect(origin: .zero, size: target))
        }
    }
}
