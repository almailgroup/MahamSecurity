import Flutter
import UIKit
import Vision

class FaceFrameObserver {
    private static let TAG = "FaceFrameObserver"

    func detectFaceInImage(filePath: String, result: @escaping FlutterResult) {
        guard let image = UIImage(contentsOfFile: filePath),
              let cgImage = image.cgImage else {
            print("\(FaceFrameObserver.TAG): Failed to load image: \(filePath)")
            result(false)
            return
        }

        let request = VNDetectFaceRectanglesRequest { request, error in
            if let error = error {
                print("\(FaceFrameObserver.TAG): Face detection error: \(error.localizedDescription)")
                DispatchQueue.main.async { result(false) }
                return
            }

            let hasFace = !(request.results?.isEmpty ?? true)
            print("\(FaceFrameObserver.TAG): Face detection result: hasFace=\(hasFace)")
            DispatchQueue.main.async { result(hasFace) }
        }

        let handler = VNImageRequestHandler(cgImage: cgImage, orientation: .up, options: [:])
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                try handler.perform([request])
            } catch {
                print("\(FaceFrameObserver.TAG): Vision request failed: \(error.localizedDescription)")
                DispatchQueue.main.async { result(false) }
            }
        }
    }
}
