import Foundation
import Observation
import MahamCore

/// A guard scans a visitor's pass (Flutter `QrScanView` for visitors and
/// `showVisitorScanLocationSheet`): the camera reads the pass, the guard says where the
/// visitor is, and the scan is recorded. The visitor's details then replace the scanner.
@MainActor
@Observable
public final class VisitorScanModel {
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
    /// The visitor id read from a pass; the location sheet is shown while it is set.
    public private(set) var scannedVisitorID: String?
    public private(set) var locationError: DisplayText?
    /// A tap on "Submit" without a location: the sheet scrolls to the field and the phone
    /// gives the warning tap.
    public private(set) var check = FormCheck<Field>()
    public private(set) var isSubmitting = false
    private var storedLocation = ""

    /// The location sheet's one field.
    public enum Field: Hashable, Sendable {
        case location
    }

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let visitors: any VisitorRepository
    @ObservationIgnored private let camera: any CameraAccess
    @ObservationIgnored private let scanner: any CodeScanner
    @ObservationIgnored private let settings: any AppSettingsOpener
    @ObservationIgnored private let changes: VisitorChangeLog
    /// Counts camera starts, so that an answer for an earlier one is dropped.
    @ObservationIgnored private var run = 0
    /// A code that is not a pass is reported once, not for every frame that shows it.
    @ObservationIgnored private var lastRefusedCode: String?

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        visitors: any VisitorRepository,
        camera: any CameraAccess,
        scanner: any CodeScanner,
        settings: any AppSettingsOpener,
        changes: VisitorChangeLog
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.visitors = visitors
        self.camera = camera
        self.scanner = scanner
        self.settings = settings
        self.changes = changes
    }

    /// Only a guard records a scan.
    public var canScan: Bool { session.accountType == .guard }

    public var showsTorchButton: Bool { phase == .scanning && scannedVisitorID == nil }

    public var location: String {
        get { storedLocation }
        set {
            guard newValue != storedLocation else { return }
            storedLocation = newValue
            locationError = nil
        }
    }

    // MARK: The camera

    public func appear() async {
        guard canScan, scannedVisitorID == nil else { return }
        await startCamera()
    }

    public func disappear() {
        run += 1
        stopCamera()
    }

    public func toggleTorch() {
        guard showsTorchButton else { return }
        isTorchOn.toggle()
        scanner.setTorch(isTorchOn)
    }

    public func openSettings() {
        settings.openAppSettings()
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
        lastRefusedCode = nil
        phase = .scanning
    }

    private func stopCamera() {
        scanner.stop()
        isTorchOn = false
    }

    /// The camera read a code. A pass stops the reading and asks for the location;
    /// anything else is refused, once per code.
    func read(_ text: String) {
        guard phase == .scanning, scannedVisitorID == nil else { return }
        let code = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !code.isEmpty else { return }
        guard let visitorID = VisitorPass.visitorID(in: code) else {
            guard code != lastRefusedCode else { return }
            lastRefusedCode = code
            messages.show(.key(.qrScanError), kind: .error)
            return
        }
        scanner.pause()
        if isTorchOn {
            isTorchOn = false
            scanner.setTorch(false)
        }
        storedLocation = ""
        locationError = nil
        check.reset()
        scannedVisitorID = visitorID
    }

    // MARK: The location

    /// Records the scan, then shows the visitor in place of the scanner. A refusal keeps
    /// the sheet open with the server's message.
    public func submitLocation() async {
        guard let visitorID = scannedVisitorID, !isSubmitting else { return }
        let place = storedLocation.trimmingCharacters(in: .whitespacesAndNewlines)
        guard check.attempt(place.isEmpty ? [.location] : []) else {
            locationError = .key(.locationRequired)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            let visitor = try await visitors.scanVisitor(id: visitorID, location: place)
            scannedVisitorID = nil
            changes.recordChange()
            messages.showSuccess(.key(.visitorScanSuccess))
            navigation.pop()
            navigation.push(.visitorDetails(visitor))
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    /// "Cancel" goes back to the list, as the Flutter scanner has closed by then.
    public func cancelLocation() {
        guard !isSubmitting else { return }
        scannedVisitorID = nil
        navigation.pop()
    }
}
