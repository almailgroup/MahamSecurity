import CoreImage
import CoreImage.CIFilterBuiltins
import SwiftUI
import UIKit

/// Draws text as a QR code, with the highest error correction, as the Flutter app's codes
/// have it: a printed code stays readable when part of it is worn or covered.
enum QRCodeRenderer {
    /// The code, `scale` pixels per module, black on white with no margin.
    static func image(_ text: String, scale: CGFloat = 10) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "H"
        guard let output: CIImage = filter.outputImage else { return nil }
        let scaled: CIImage = output.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
        let context: CIContext = CIContext()
        guard let cgImage: CGImage = context.createCGImage(scaled, from: scaled.extent) else { return nil }
        return UIImage(cgImage: cgImage)
    }

    /// The code as a PNG on a white square with a quiet zone, so that a printed or shared
    /// copy scans on any background.
    static func png(_ text: String, scale: CGFloat = 20) -> Data? {
        guard let code: UIImage = image(text, scale: scale) else { return nil }
        let margin: CGFloat = scale * 4
        let side: CGFloat = max(code.size.width, code.size.height) + margin * 2
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: format)
        return renderer.pngData { (context: UIGraphicsImageRendererContext) in
            UIColor.white.setFill()
            context.fill(CGRect(x: 0, y: 0, width: side, height: side))
            // Drawn without smoothing so the modules keep their sharp edges.
            context.cgContext.interpolationQuality = .none
            code.draw(in: CGRect(x: margin, y: margin, width: code.size.width, height: code.size.height))
        }
    }
}

/// A QR code drawn black on white, so that any scanner reads it in either appearance.
struct QRCodeView: View {
    let text: String

    var body: some View {
        if let image: UIImage = QRCodeRenderer.image(text) {
            Image(uiImage: image)
                .interpolation(.none)
                .resizable()
                .scaledToFit()
                .padding(MahamSpacing.small)
                .background(Color.white, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        } else {
            Image(systemName: "qrcode")
                .font(.system(size: MahamIconSize.illustration))
                .foregroundStyle(MahamColor.textSecondary)
        }
    }
}
