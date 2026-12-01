import Foundation
import Observation
import MahamCore

/// Checking in and checking out, for a guard and a site supervisor.
///
/// Both start at Home's attendance button: the checks, the location permission, the
/// "are you sure" question, then the scan of the site's QR code. From there they differ.
/// A site supervisor's punch is sent as soon as the code is read, and the scanner shows
/// the answer. A guard goes on to take a selfie, which is stored and sent with the punch;
/// the guard has fifteen minutes for it.
///
/// One instance lives for the whole run of the app. The scan screen and the selfie screen
/// have their own models (`AttendanceScanModel`, `AttendanceSelfieModel`), which report
/// here; what is sent to the server is decided here.
@MainActor
@Observable
public final class AttendanceFlow {
    public enum Action: Sendable, Hashable, Identifiable {
        case checkIn
        case checkOut

        public var id: Self { self }

        public var title: LKey { self == .checkIn ? .checkin : .checkout }

        public var question: LKey {
            self == .checkIn ? .areYouSureWantToCheckin : .areYouSureWantToCheckout
        }
    }

    /// How a site supervisor's punch ended.
    public enum SupervisorOutcome: Sendable, Hashable {
        /// Recorded; the scanner was left.
        case recorded
        /// Refused, with the sentence to show on the scanner.
        case refused(DisplayText)
        /// Nothing to show: the session ended or the request was cancelled.
        case interrupted
    }

    /// Flutter refuses a scan this soon after a check-in.
    public static let rescanInterval: TimeInterval = 120
    /// How long a guard has for the selfie after the scan.
    public static let selfieTimeLimit: Duration = .seconds(15 * 60)
    static let selfieFolder = "attendance-selfie"
    static let selfieContentType = "image/jpeg"

    /// The question Home asks before the scanner opens. Nil while it is not asked.
    public private(set) var confirmation: Action?
    /// A missing permission to tell the user about.
    public private(set) var permissionAlert: PermissionAlert?
    /// True from the tap on Home's button until the question is asked or refused.
    public private(set) var isStarting = false
    /// True while a punch is on its way.
    public private(set) var isSubmitting = false
    /// Where the device was found for this attempt, with the address of the place. Nil
    /// until it is known.
    public private(set) var place: PunchLocation?

    /// The code a guard scanned and still has to confirm with a selfie.
    private var pendingCode: String?
    /// True between a guard's scan and the selfie that completes it.
    var hasPendingScan: Bool { pendingCode != nil }
    private var selfieDeadline: Date?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let home: HomeModel
    @ObservationIgnored private let attendances: any AttendanceRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let location: any LocationService
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private let device: any DeviceDescription
    @ObservationIgnored private let settings: any AppSettingsOpener
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var locating: Task<Void, Never>?
    @ObservationIgnored private var deadline: Task<Void, Never>?

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        home: HomeModel,
        attendances: any AttendanceRepository,
        uploads: any UploadRepository,
        location: any LocationService,
        addresses: any AddressLookup,
        device: any DeviceDescription,
        settings: any AppSettingsOpener,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.home = home
        self.attendances = attendances
        self.uploads = uploads
        self.location = location
        self.addresses = addresses
        self.device = device
        self.settings = settings
        self.timekeeper = timekeeper
        session.onStateChange { [weak self] (_: SessionState) in
            self?.reset()
        }
    }

    // MARK: Who is punching

    public var isSiteSupervisor: Bool { session.accountType == .siteSupervisor }

    /// What the next punch does: it ends the open visit when there is one.
    public var action: Action { home.isCheckedIn ? .checkOut : .checkIn }

    // MARK: From Home to the scanner

    /// Home's attendance button. Makes the Flutter button's checks in its order, asks for
    /// the location permission when it was never asked, and then asks the question.
    public func start() async {
        guard !isStarting, confirmation == nil else { return }
        guard session.accountType == .guard || isSiteSupervisor else { return }

        let action = action
        if action == .checkIn, !isSiteSupervisor, home.profileImagePath == nil {
            messages.show(.key(.pleaseUploadProfileImageFirstToCheckIn), kind: .error)
            return
        }
        guard scheduleID != nil else {
            messages.show(.key(.youDoNotHaveAnActiveScheduleAtTheMoment), kind: .error)
            return
        }

        isStarting = true
        defer { isStarting = false }
        guard await location.servicesEnabled() else {
            messages.show(.key(.pleaseEnableLocationServicesInSettings), kind: .error)
            return
        }
        let location = location
        let refusal = await PermissionAlert.check(
            .location,
            status: { await location.permission() },
            request: { await location.requestPermission() }
        )
        if let refusal {
            permissionAlert = refusal
            return
        }
        guard session.state == .signedIn else { return }

        // A position from an earlier attempt may be far from where the user stands now.
        place = nil
        confirmation = action
        locatePlace()
    }

    /// The question's confirming button is a spinner until this is true: the punch needs
    /// the place it is made from.
    public var canConfirm: Bool {
        guard scheduleID != nil, let place else { return false }
        return !place.fullAddress.isEmpty
    }

    public func confirm() {
        guard confirmation != nil, canConfirm else { return }
        confirmation = nil
        navigation.push(.attendanceScan)
    }

    public func cancelConfirmation() {
        guard confirmation != nil else { return }
        confirmation = nil
        locating?.cancel()
        locating = nil
    }

    public func dismissPermissionAlert() {
        permissionAlert = nil
    }

    public func openSettings() {
        permissionAlert = nil
        settings.openAppSettings()
    }

    private func locatePlace() {
        locating?.cancel()
        locating = Task { [weak self] in
            guard let self else { return }
            let found = await self.currentPlace()
            guard !Task.isCancelled else { return }
            self.place = found
            self.locating = nil
            if self.confirmation != nil, !self.canConfirm {
                // The Flutter dialog would spin for ever here.
                self.confirmation = nil
                self.messages.show(.key(.locationUnavailable), kind: .error)
            }
        }
    }

    private func currentPlace() async -> PunchLocation? {
        guard let position = try? await DeviceLocator(service: location).locate() else { return nil }
        return PunchLocation(position: position, address: await addresses.address(at: position))
    }

    // MARK: The scan

    /// The scanner opened: a selfie step left unfinished by an earlier scan is over.
    func scanOpened() {
        endSelfieStep()
    }

    /// A guard scanned the site's code. The scanner is left at once; then either the scan
    /// is refused or the selfie screen opens.
    func guardScanned(_ code: String) {
        navigation.pop()
        if let last = home.lastCheckIn, timekeeper.now().timeIntervalSince(last) < Self.rescanInterval {
            messages.show(.key(.youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain), kind: .error)
            return
        }
        pendingCode = code
        selfieDeadline = timekeeper.now().addingTimeInterval(Self.seconds(Self.selfieTimeLimit))
        deadline?.cancel()
        deadline = Task { [weak self, timekeeper] in
            do {
                try await timekeeper.sleep(Self.selfieTimeLimit)
            } catch {
                return
            }
            self?.selfieTimeIsUp()
        }
        navigation.push(.attendanceSelfie)
    }

    /// A site supervisor scanned the site's code: the punch is sent now, without a selfie,
    /// from where the device is at this moment.
    func supervisorScanned(_ code: String) async -> SupervisorOutcome {
        guard !isSubmitting else { return .interrupted }
        let action = action
        if action == .checkIn,
           let last = home.lastCheckIn,
           timekeeper.now().timeIntervalSince(last) < Self.rescanInterval {
            return .refused(.key(.youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain))
        }

        isSubmitting = true
        defer { isSubmitting = false }

        let located = try? await DeviceLocator(service: location).locate()
        guard let position = located ?? place?.position else {
            return .refused(.key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings))
        }
        let here = await placeKeepingAddress(at: position)
        place = here

        let punch = AttendancePunch(
            target: target(for: action),
            deviceInfo: deviceInfo,
            location: here,
            qrKey: code,
            latitude: position.latitude,
            longitude: position.longitude
        )
        do {
            _ = try await attendances.submit(punch)
        } catch {
            let failure = Self.failure(error)
            return failure.isSilent ? .interrupted : .refused(Self.refusalText(failure))
        }

        messages.showSuccess(.key(action == .checkOut ? .attendanceRecorded : .qrScanSuccess))
        leave(.attendanceScan)
        await home.reloadAttendance()
        return .recorded
    }

    /// The address of a new position; when none is found, the one known before stays.
    private func placeKeepingAddress(at position: DevicePosition) async -> PunchLocation {
        if let address = await addresses.address(at: position) {
            return PunchLocation(position: position, address: address)
        }
        var kept = place ?? PunchLocation(position: position, address: nil)
        kept.longitude = position.longitude
        kept.latitude = position.latitude
        return kept
    }

    // MARK: The selfie

    /// Stores a guard's selfie and sends the punch with it. Returns true when the punch
    /// was recorded; the selfie screen has been left by then.
    @discardableResult
    func submitSelfie(_ photo: Data) async -> Bool {
        guard !isSubmitting else { return false }
        if let selfieDeadline, timekeeper.now() >= selfieDeadline {
            selfieTimeIsUp()
            return false
        }
        isSubmitting = true
        let recorded = await sendPunch(with: photo)
        isSubmitting = false
        if !recorded, let selfieDeadline, timekeeper.now() >= selfieDeadline {
            // The time ran out while the request that failed was on its way.
            selfieTimeIsUp()
        }
        return recorded
    }

    private func sendPunch(with photo: Data) async -> Bool {
        let now: DevicePosition?
        do {
            now = try await DeviceLocator(service: location).locate()
        } catch {
            messages.show(.key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings), kind: .error)
            return false
        }
        // A device that knows no position is treated as standing at zero, as in Flutter.
        let position = now ?? DevicePosition(latitude: 0, longitude: 0)
        guard isWithinSiteRadius(position) else {
            messages.show(.key(.youAreOutsideTheAllowedSiteLocationRadiusForSelfie), kind: .error)
            return false
        }

        let stored: UploadedFile
        do {
            stored = try await uploads.upload(
                photo,
                fileName: "CAP_\(UUID().uuidString).jpg",
                contentType: Self.selfieContentType,
                folder: Self.selfieFolder
            )
        } catch {
            if !Self.failure(error).isSilent {
                messages.show(.key(.unableToSubmitSelfiePleaseRetry), kind: .error)
            }
            return false
        }

        let punch = AttendancePunch(
            target: target(for: action),
            deviceInfo: deviceInfo,
            // The place found before the question was asked, as in Flutter; the position
            // of this moment goes in the two extra members.
            location: place ?? PunchLocation(position: position, address: nil),
            qrKey: pendingCode,
            imagePath: stored.key,
            latitude: position.latitude,
            longitude: position.longitude
        )
        do {
            _ = try await attendances.submit(punch)
        } catch {
            messages.showError(Self.failure(error))
            return false
        }

        endSelfieStep()
        messages.showSuccess(.key(.selfieVerificationSubmittedSuccessfully))
        leave(.attendanceSelfie)
        await home.reloadAttendance()
        return true
    }

    /// The Flutter app's own test before the upload: the distance to the site of today's
    /// first assignment against the running schedule's allowed radius, in kilometres.
    /// Without a site position there is nothing to test.
    func isWithinSiteRadius(_ position: DevicePosition) -> Bool {
        guard let site = home.shifts?.first?.site?.location else { return true }
        let radius = home.runningSchedule?.site?.allowedRadius ?? 0
        let metres = position.distance(to: DevicePosition(latitude: site.latitude, longitude: site.longitude))
        return metres / 1000 <= radius
    }

    /// The selfie screen went off screen. Returns true when the user has left it, which
    /// voids the scan; false when something only covers it, such as the camera view.
    @discardableResult
    func selfieScreenClosed() -> Bool {
        guard !isShown(.attendanceSelfie) else { return false }
        endSelfieStep()
        return true
    }

    private func selfieTimeIsUp() {
        guard pendingCode != nil, !isSubmitting else { return }
        endSelfieStep()
        messages.show(
            .key(.selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance),
            kind: .error
        )
        // Flutter leaves the screen open, and a selfie sent from it then punches without
        // the site code. Here the scan has to be made again.
        leave(.attendanceSelfie)
    }

    private func endSelfieStep() {
        deadline?.cancel()
        deadline = nil
        selfieDeadline = nil
        pendingCode = nil
    }

    // MARK: Parts of a punch

    private var scheduleID: String? {
        guard let id = home.runningSchedule?.id, !id.isEmpty else { return nil }
        return id
    }

    private func target(for action: Action) -> AttendancePunch.Target {
        switch action {
        case .checkIn:
            return .checkIn(schedulingID: scheduleID ?? "")
        case .checkOut:
            return .checkOut(attendanceID: home.attendance.openPeriod?.id ?? "")
        }
    }

    /// The device's name followed by its model, as the Flutter app sends it.
    private var deviceInfo: String { device.name + device.model }

    // MARK: Navigation

    private func isShown(_ route: Route) -> Bool {
        navigation.paths.values.contains { $0.contains(route) }
    }

    /// Leaves a screen of the flow if it is the one on top.
    private func leave(_ route: Route) {
        guard navigation.path(for: navigation.selection).last == route else { return }
        navigation.pop()
    }

    // MARK: Failures

    private static func failure(_ error: any Error) -> APIError {
        (error as? APIError) ?? .transport(String(describing: type(of: error)))
    }

    /// The sentence on the scanner for a refused punch: every field message of a refused
    /// form on its own line, otherwise the server's message or the app's text for the
    /// kind of failure.
    static func refusalText(_ error: APIError) -> DisplayText {
        if let failure = error.httpFailure {
            let lines = failure.fieldErrors
                .sorted { $0.key < $1.key }
                .map { $0.value.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty }
            if !lines.isEmpty { return .verbatim(lines.joined(separator: "\n")) }
        }
        return error.displayText
    }

    private static func seconds(_ duration: Duration) -> TimeInterval {
        let parts = duration.components
        return TimeInterval(parts.seconds) + TimeInterval(parts.attoseconds) / 1e18
    }

    private func reset() {
        locating?.cancel()
        locating = nil
        endSelfieStep()
        confirmation = nil
        permissionAlert = nil
        place = nil
    }
}
