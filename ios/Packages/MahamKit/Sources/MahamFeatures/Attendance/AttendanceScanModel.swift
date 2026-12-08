import Foundation
import Observation
import MahamCore

/// The screen that scans the site's QR code.
///
/// The code is not judged on the device: any text that is not blank goes to the server,
/// which knows the site's current code. The screen is left the moment a code is read, for
/// a guard and a site supervisor alike; the selfie screen sends it with the punch.
@MainActor
@Observable
public final class AttendanceScanModel {
    public enum Phase: Sendable, Hashable {
        /// The camera is being asked for and started.
        case starting
        case scanning
        /// The user does not let the app use the camera.
        case cameraRefused
        /// The device has no camera the app can use.
        case cameraUnavailable
    }

    public private(set) var phase: Phase = .starting
    public private(set) var isTorchOn = false

    @ObservationIgnored private let flow: AttendanceFlow
    @ObservationIgnored private let camera: any CameraAccess
    @ObservationIgnored private let scanner: any CodeScanner
    /// Counts camera starts, so that an answer for an earlier one is dropped.
    @ObservationIgnored private var run = 0
    /// True once a code was taken: a camera that is slow to pause may report it again.
    @ObservationIgnored private var hasCode = false

    public init(flow: AttendanceFlow, camera: any CameraAccess, scanner: any CodeScanner) {
        self.flow = flow
        self.camera = camera
        self.scanner = scanner
    }

    /// The light can be switched only while the camera is looking for a code.
    public var showsTorchButton: Bool { phase == .scanning }

    /// The camera's picture is on screen in these phases.
    public var showsCamera: Bool { phase == .scanning }

    public func appear() async {
        flow.scanOpened()
        await startCamera()
    }

    public func disappear() {
        run += 1
        stopCamera()
        flow.scanClosed()
    }

    public func toggleTorch() {
        guard phase == .scanning else { return }
        isTorchOn.toggle()
        scanner.setTorch(isTorchOn)
    }

    public func openSettings() {
        flow.openSettings()
    }

    private func startCamera() async {
        run += 1
        let started = run
        phase = .starting
        var permission = await camera.status()
        if permission == .notAsked {
            permission = await camera.request()
        }
        guard started == run else { return }
        guard permission == .granted else {
            phase = .cameraRefused
            return
        }
        do {
            try await scanner.start { [weak self] (text: String) in
                self?.read(text)
            }
        } catch {
            guard started == run else { return }
            phase = .cameraUnavailable
            return
        }
        guard started == run else {
            scanner.stop()
            return
        }
        hasCode = false
        phase = .scanning
    }

    private func stopCamera() {
        scanner.stop()
        isTorchOn = false
    }

    /// The camera read a code. Only the first one counts.
    func read(_ text: String) {
        guard phase == .scanning, !hasCode else { return }
        let code = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !code.isEmpty else { return }
        hasCode = true
        scanner.pause()
        flow.codeScanned(code)
    }
}
