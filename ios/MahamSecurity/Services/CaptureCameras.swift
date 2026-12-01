import AVFoundation
import Foundation
import MahamFeatures

/// Why a camera could not be used.
enum CameraFailure: Error {
    /// The device has no camera, or the camera cannot be added to a capture session.
    case unavailable
    /// The photo was not delivered.
    case noPhoto
}

/// Starts and stops a capture session off the main thread: both calls block until the
/// camera has reacted.
final class CaptureSessionRunner: @unchecked Sendable {
    let session: AVCaptureSession = AVCaptureSession()
    private let queue: DispatchQueue = DispatchQueue(label: "solutions.maham.capture-session")

    func start() async {
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            queue.async {
                if !self.session.isRunning {
                    self.session.startRunning()
                }
                continuation.resume()
            }
        }
    }

    func stop() {
        queue.async {
            if self.session.isRunning {
                self.session.stopRunning()
            }
        }
    }
}

// MARK: - QR codes

/// The back camera reading QR codes. `session` is what `CameraPreview` shows.
@MainActor
final class CameraCodeScanner: CodeScanner {
    private let runner: CaptureSessionRunner = CaptureSessionRunner()
    private let reader: CodeReader = CodeReader()
    private var device: AVCaptureDevice?
    private var isConfigured: Bool = false
    private var isReporting: Bool = false
    private var onCode: (@MainActor (String) -> Void)?

    var session: AVCaptureSession { runner.session }

    func start(onCode: @escaping @MainActor (String) -> Void) async throws {
        if !isConfigured {
            try configure()
        }
        self.onCode = onCode
        isReporting = true
        await runner.start()
    }

    func pause() {
        isReporting = false
    }

    func stop() {
        isReporting = false
        onCode = nil
        runner.stop()
    }

    func setTorch(_ isOn: Bool) {
        guard let device, device.hasTorch, device.isTorchAvailable else { return }
        do {
            try device.lockForConfiguration()
            device.torchMode = isOn ? .on : .off
            device.unlockForConfiguration()
        } catch {
            // The light stays as it was; scanning goes on without it.
        }
    }

    private func configure() throws {
        let found: AVCaptureDevice? = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
            ?? AVCaptureDevice.default(for: .video)
        guard let camera: AVCaptureDevice = found,
              let input: AVCaptureDeviceInput = try? AVCaptureDeviceInput(device: camera)
        else {
            throw CameraFailure.unavailable
        }
        let output: AVCaptureMetadataOutput = AVCaptureMetadataOutput()
        let session: AVCaptureSession = runner.session
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        guard session.canAddInput(input), session.canAddOutput(output) else {
            throw CameraFailure.unavailable
        }
        session.addInput(input)
        session.addOutput(output)
        // The types can be chosen only once the output is part of the session.
        guard output.availableMetadataObjectTypes.contains(.qr) else {
            throw CameraFailure.unavailable
        }
        output.metadataObjectTypes = [.qr]
        reader.onText = { [weak self] (text: String) in
            Task { @MainActor in
                self?.report(text)
            }
        }
        output.setMetadataObjectsDelegate(reader, queue: DispatchQueue.main)
        device = camera
        isConfigured = true
    }

    private func report(_ text: String) {
        guard isReporting else { return }
        onCode?(text)
    }
}

/// Receives the codes the camera reads and passes on their text.
private final class CodeReader: NSObject, AVCaptureMetadataOutputObjectsDelegate {
    var onText: ((String) -> Void)?

    func metadataOutput(
        _ output: AVCaptureMetadataOutput,
        didOutput metadataObjects: [AVMetadataObject],
        from connection: AVCaptureConnection
    ) {
        for object in metadataObjects {
            guard let code: AVMetadataMachineReadableCodeObject = object as? AVMetadataMachineReadableCodeObject,
                  let text: String = code.stringValue
            else { continue }
            onText?(text)
            return
        }
    }
}

// MARK: - Selfie

/// The front camera taking one photo, at the size the Flutter app's camera uses
/// (1280 by 720) and as JPEG. `session` is what `CameraPreview` shows.
@MainActor
final class FrontCamera: SelfieCamera {
    private let runner: CaptureSessionRunner = CaptureSessionRunner()
    private let output: AVCapturePhotoOutput = AVCapturePhotoOutput()
    private var isConfigured: Bool = false
    /// Knows how the photo has to be turned to stand upright, however the phone is held.
    private var rotation: AVCaptureDevice.RotationCoordinator?
    /// Kept until its photo has arrived: the output holds its delegate weakly.
    private var receiver: PhotoReceiver?

    var session: AVCaptureSession { runner.session }

    func start() async throws {
        if !isConfigured {
            try configure()
        }
        await runner.start()
    }

    func capturePhoto() async throws -> Data {
        // 90 degrees is a phone held upright, which is how the app is always shown.
        let angle: CGFloat = rotation?.videoRotationAngleForHorizonLevelCapture ?? 90
        if let connection: AVCaptureConnection = output.connection(with: .video),
           connection.isVideoRotationAngleSupported(angle) {
            connection.videoRotationAngle = angle
        }
        let settings: AVCapturePhotoSettings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
        let data: Data = try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Data, any Error>) in
            let receiver: PhotoReceiver = PhotoReceiver(continuation: continuation)
            self.receiver = receiver
            output.capturePhoto(with: settings, delegate: receiver)
        }
        receiver = nil
        return data
    }

    func stop() {
        runner.stop()
    }

    private func configure() throws {
        let found: AVCaptureDevice? = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front)
            ?? AVCaptureDevice.default(for: .video)
        guard let camera: AVCaptureDevice = found,
              let input: AVCaptureDeviceInput = try? AVCaptureDeviceInput(device: camera)
        else {
            throw CameraFailure.unavailable
        }
        let session: AVCaptureSession = runner.session
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        if session.canSetSessionPreset(.hd1280x720) {
            session.sessionPreset = .hd1280x720
        }
        guard session.canAddInput(input), session.canAddOutput(output) else {
            throw CameraFailure.unavailable
        }
        session.addInput(input)
        session.addOutput(output)
        rotation = AVCaptureDevice.RotationCoordinator(device: camera, previewLayer: nil)
        isConfigured = true
    }
}

/// Receives one photo and hands its JPEG data to whoever waits for it, once.
private final class PhotoReceiver: NSObject, AVCapturePhotoCaptureDelegate, @unchecked Sendable {
    private let lock: NSLock = NSLock()
    private var continuation: CheckedContinuation<Data, any Error>?

    init(continuation: CheckedContinuation<Data, any Error>) {
        self.continuation = continuation
        super.init()
    }

    func photoOutput(_ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: (any Error)?) {
        if let data: Data = photo.fileDataRepresentation(), error == nil {
            finish(.success(data))
        } else {
            finish(.failure(CameraFailure.noPhoto))
        }
    }

    func photoOutput(
        _ output: AVCapturePhotoOutput,
        didFinishCaptureFor resolvedSettings: AVCaptureResolvedPhotoSettings,
        error: (any Error)?
    ) {
        // Reached without a photo only when the capture failed before one was made.
        finish(.failure(CameraFailure.noPhoto))
    }

    private func finish(_ result: Result<Data, any Error>) {
        lock.lock()
        let waiting: CheckedContinuation<Data, any Error>? = continuation
        continuation = nil
        lock.unlock()
        waiting?.resume(with: result)
    }
}
