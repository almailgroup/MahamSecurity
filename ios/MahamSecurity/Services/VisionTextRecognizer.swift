import Foundation
import ImageIO
import MahamFeatures
import UIKit
import Vision

/// Reads the lines of text in a photo with the system's text recognition, on the device,
/// for the number of a visitor's vehicle.
struct VisionTextRecognizer: TextRecognizer {
    func lines(in imageData: Data) async -> [RecognizedTextLine] {
        await withCheckedContinuation { (continuation: CheckedContinuation<[RecognizedTextLine], Never>) in
            DispatchQueue.global(qos: .userInitiated).async {
                continuation.resume(returning: Self.recognize(imageData))
            }
        }
    }

    private static func recognize(_ imageData: Data) -> [RecognizedTextLine] {
        guard let image: UIImage = UIImage(data: imageData), let cgImage: CGImage = image.cgImage else { return [] }
        let request: VNRecognizeTextRequest = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        // Plates are not words; correcting them towards a dictionary would change them.
        request.usesLanguageCorrection = false
        let handler: VNImageRequestHandler = VNImageRequestHandler(
            cgImage: cgImage,
            orientation: orientation(of: image),
            options: [:]
        )
        do {
            try handler.perform([request])
        } catch {
            return []
        }
        let observations: [VNRecognizedTextObservation] = request.results ?? []
        return observations.compactMap { (observation: VNRecognizedTextObservation) -> RecognizedTextLine? in
            guard let candidate: VNRecognizedText = observation.topCandidates(1).first else { return nil }
            let box: CGRect = observation.boundingBox
            // Vision measures from the bottom-left corner of the photo, the plate reader
            // from the top-left one.
            return RecognizedTextLine(
                text: candidate.string,
                left: Double(box.minX),
                top: Double(1 - box.maxY),
                width: Double(box.width),
                height: Double(box.height)
            )
        }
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
