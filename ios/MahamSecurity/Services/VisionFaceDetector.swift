import Foundation
import ImageIO
import MahamFeatures
import UIKit
import Vision

/// Looks for a face in a picture with the system's face detection, on the device, before
/// a profile picture is stored.
struct VisionFaceDetector: FaceDetector {
    func containsFace(in imageData: Data) async -> Bool {
        await withCheckedContinuation { (continuation: CheckedContinuation<Bool, Never>) in
            DispatchQueue.global(qos: .userInitiated).async {
                continuation.resume(returning: Self.detect(imageData))
            }
        }
    }

    private static func detect(_ imageData: Data) -> Bool {
        guard let image: UIImage = UIImage(data: imageData), let cgImage: CGImage = image.cgImage else { return false }
        let request: VNDetectFaceRectanglesRequest = VNDetectFaceRectanglesRequest()
        let handler: VNImageRequestHandler = VNImageRequestHandler(
            cgImage: cgImage,
            orientation: orientation(of: image),
            options: [:]
        )
        do {
            try handler.perform([request])
        } catch {
            return false
        }
        let faces: [VNFaceObservation] = request.results ?? []
        return !faces.isEmpty
    }

    private static func orientation(of image: UIImage) -> CGImagePropertyOrientation {
        switch image.imageOrientation {
        case .up: return .up
        case .down: return .down
        case .left: return .left
        case .right: return .right
        case .upMirrored: return .upMirrored
        case .downMirrored: return .downMirrored
        case .leftMirrored: return .leftMirrored
        case .rightMirrored: return .rightMirrored
        @unknown default: return .up
        }
    }
}
