import Foundation
import Observation
import MahamCore

/// Checking in and checking out, for a guard and a site supervisor.
///
/// Both go the same way: Home's attendance button with its checks, the location
/// permission, the scan of the site's QR code, then a selfie, which is stored and sent with
/// the punch (`checkInImage` or `checkOutImage`) by the selfie screen's last button, named
/// after the punch. Nothing reaches the server before that button, so it is the
/// confirmation: there is no "are you sure" question before the scanner. The device is
/// located while the code is scanned. There are fifteen minutes for the selfie after the
/// scan. The owner chose to have site supervisors take the selfie too, which the Flutter app
/// does not ask of them; the server stores a supervisor's photo without matching it to the
/// profile picture, so only a guard needs one before checking in.
///
/// Whatever stops a punch before the photo (`Blocker`) is told inside Home's attendance
/// card, with its next step, rather than after the scan and the photo.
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

        /// Home's button and the selfie screen's last button.
        public var title: LKey { self == .checkIn ? .attendanceCheckIn : .attendanceCheckOut }

        /// The message once the punch is recorded.
        public var doneMessage: LKey { self == .checkIn ? .attendanceCheckedIn : .attendanceCheckedOut }
    }

    /// What stops a punch before the selfie, shown inside Home's attendance card.
    public enum Blocker: Sendable, Hashable {
        /// A guard checks in only with a profile picture, which the server compares with
        /// the selfie.
        case noProfilePhoto
        case noSchedule
        /// Location is switched off for the whole device.
        case locationOff
        /// The last check-in was less than two minutes ago.
        case scannedTooSoon
        /// The device stands outside the site's allowed radius.
        case outsideSite
        /// The device's position could not be found.
        case locationUnavailable

        public var message: LKey {
            switch self {
            case .noProfilePhoto: return .pleaseUploadProfileImageFirstToCheckIn
            case .noSchedule: return .youDoNotHaveAnActiveScheduleAtTheMoment
            case .locationOff: return .pleaseEnableLocationServicesInSettings
            case .scannedTooSoon: return .youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain
            case .outsideSite: return .youAreOutsideTheAllowedSiteLocationRadiusForSelfie
            case .locationUnavailable: return .locationUnavailable
            }
        }

        /// The button beside the message. Nil when only time or a move can help.
        public var nextStep: NextStep? {
            switch self {
            case .noProfilePhoto: return .editProfile
            case .locationOff: return .openSettings
            case .noSchedule, .scannedTooSoon, .outsideSite, .locationUnavailable: return nil
            }
        }
    }

    /// The way past a blocker.
    public enum NextStep: Sendable, Hashable {
        case editProfile
        case openSettings

        public var title: LKey {
            switch self {
            case .editProfile: return .editProfile
            case .openSettings: return .openSettingsButtonLabel
            }
        }
    }

    /// Flutter refuses a scan this soon after a check-in.
    public static let rescanInterval: TimeInterval = 120
    /// How long the selfie may take after the scan.
    public static let selfieTimeLimit: Duration = .seconds(15 * 60)
    static let selfieFolder = "attendance-selfie"
    static let selfieContentType = "image/jpeg"

    /// Why the last tap on Home's button did not open the scanner. Nil once the next tap
    /// passes, or the next step is taken.
    public private(set) var blocker: Blocker?
    /// A missing permission to tell the user about.
    public private(set) var permissionAlert: PermissionAlert?
    /// True from the tap on Home's button until the scanner opens or a blocker is shown.
    public private(set) var isStarting = false
    /// True while a punch is on its way.
    public private(set) var isSubmitting = false
    /// Where the device was found for this attempt, with the address of the place. Nil
    /// until it is known.
    public private(set) var place: PunchLocation?

    /// The code that was scanned and still has to be confirmed with a selfie.
    private var pendingCode: String?
    /// True between the scan and the selfie that completes it.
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
        // The "Check-in" button of the message that refuses an SOS before check-in.
        home.startsAttendance = { [weak self] in
            await self?.start()
        }
    }

    // MARK: Who is punching

    public var isSiteSupervisor: Bool { session.accountType == .siteSupervisor }

    /// What the next punch does: it ends the open visit when there is one.
    public var action: Action { home.isCheckedIn ? .checkOut : .checkIn }

    // MARK: From Home to the scanner

    /// Home's attendance button. Makes the Flutter button's checks in its order and the
    /// two-minute check of the scan, asks for the location permission when it was never
    /// asked, and opens the scanner. The device is located while the code is scanned; a
    /// position outside the site brings the user back to the card.
    public func start() async {
        guard !isStarting, !isShown(.attendanceScan), !isShown(.attendanceSelfie) else { return }
        guard session.accountType == .guard || isSiteSupervisor else { return }
        blocker = nil

        // The server matches a guard's selfie to the profile picture; a supervisor's is
        // stored without that match, so a supervisor needs no picture first.
        if action == .checkIn, !isSiteSupervisor, home.profileImagePath == nil {
            blocker = .noProfilePhoto
            return
        }
        guard scheduleID != nil else {
            blocker = .noSchedule
            return
        }
        // Flutter refuses the scan itself, whatever the next punch is; here the scan is not
        // started at all.
        if let last = home.lastCheckIn, timekeeper.now().timeIntervalSince(last) < Self.rescanInterval {
            blocker = .scannedTooSoon
            return
        }

        isStarting = true
        defer { isStarting = false }
        guard await location.servicesEnabled() else {
            blocker = .locationOff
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
        locatePlace()
        navigation.push(.attendanceScan)
    }

    /// The blocker's button.
    public func takeNextStep() {
        guard let step = blocker?.nextStep else { return }
        blocker = nil
        switch step {
        case .editProfile:
            navigation.push(.editProfile)
        case .openSettings:
            settings.openAppSettings()
        }
    }

    public func dismissPermissionAlert() {
        permissionAlert = nil
    }

    public func openSettings() {
        permissionAlert = nil
        settings.openAppSettings()
    }

    /// Finds the device and the address of the place while the code is scanned. A
    /// position that is missing, or outside the site, ends the attempt before the photo.
    private func locatePlace() {
        locating?.cancel()
        locating = Task { [weak self] in
            guard let self else { return }
            let found = await self.currentPlace()
            guard !Task.isCancelled else { return }
            self.place = found
            self.locating = nil
            guard let found else {
                // The Flutter dialog would spin for ever here.
                self.stopBeforePhoto(.locationUnavailable)
                return
            }
            if !self.isWithinSiteRadius(found.position) {
                self.stopBeforePhoto(.outsideSite)
            }
        }
    }

    /// A position without an address is still a place: the server takes a punch without
    /// one, and the address is looked up again when the punch is sent.
    private func currentPlace() async -> PunchLocation? {
        guard let position = try? await DeviceLocator(service: location).locate() else { return nil }
        return PunchLocation(position: position, address: await addresses.address(at: position))
    }

    /// Leaves the scanner or the selfie screen for Home, whose card tells why. A punch on
    /// its way makes its own checks; an attempt the user has left is not reopened.
    private func stopBeforePhoto(_ reason: Blocker) {
        guard !isSubmitting, isShown(.attendanceScan) || isShown(.attendanceSelfie) else { return }
        endSelfieStep()
        leaveFlow()
        blocker = reason
    }

    // MARK: The scan

    /// The scanner opened: a selfie step left unfinished by an earlier scan is over.
    func scanOpened() {
        endSelfieStep()
    }

    /// The scanner went off screen. Once the user has left it without a code, the device
    /// is no longer looked for.
    func scanClosed() {
        guard !isShown(.attendanceScan), pendingCode == nil else { return }
        stopLocating()
    }

    /// The site's code was read: the scanner is left at once for the selfie screen. The
    /// two-minute rule was checked by Home's button.
    func codeScanned(_ code: String) {
        // The scanner may still read a code while the flow is taking it off screen.
        guard isShown(.attendanceScan) else { return }
        navigation.pop()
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

    // MARK: The selfie

    /// Stores the selfie and sends the punch with it. Returns true when the punch was
    /// recorded; the selfie screen has been left by then.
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
        let action = action
        // The place found while the code was scanned is sent with the punch.
        await locating?.value
        let now: DevicePosition?
        do {
            now = try await DeviceLocator(service: location).locate()
        } catch {
            messages.show(
                .key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings),
                kind: .error,
                action: .openSettings(settings)
            )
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
            stored = try await Self.store(photo, in: uploads)
        } catch {
            if !Self.failure(error).isSilent {
                messages.show(.key(.unableToSubmitSelfiePleaseRetry), kind: .error)
            }
            return false
        }

        let foundPlace: PunchLocation
        if let place {
            foundPlace = place
        } else {
            foundPlace = PunchLocation(position: position, address: await addresses.address(at: position))
        }
        let punch = AttendancePunch(
            target: target(for: action),
            deviceInfo: deviceInfo,
            // The place found when the scanner opened, as Flutter sends the place found
            // before its question; the position of this moment goes in the two extra
            // members.
            location: foundPlace,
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
        blocker = nil
        messages.showSuccess(.key(action.doneMessage))
        leave(.attendanceSelfie)
        await home.reloadAttendance()
        return true
    }

    func isWithinSiteRadius(_ position: DevicePosition) -> Bool {
        home.isWithinSiteRadius(position)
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

    /// Ends the attempt that the scan started; the device is no longer looked for.
    private func endSelfieStep() {
        deadline?.cancel()
        deadline = nil
        selfieDeadline = nil
        pendingCode = nil
        if !isShown(.attendanceScan) {
            stopLocating()
        }
    }

    private func stopLocating() {
        locating?.cancel()
        locating = nil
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

    /// Leaves the scanner and the selfie screen, whichever are on top of the stack.
    private func leaveFlow() {
        var path = navigation.path(for: navigation.selection)
        while let last = path.last, last == .attendanceScan || last == .attendanceSelfie {
            path.removeLast()
        }
        navigation.setPath(path, for: navigation.selection)
    }

    // MARK: Failures

    static func failure(_ error: any Error) -> APIError {
        (error as? APIError) ?? .transport(String(describing: type(of: error)))
    }

    /// Stores a selfie where the server keeps attendance selfies, under a name like the
    /// Flutter camera's.
    static func store(_ photo: Data, in uploads: any UploadRepository) async throws -> UploadedFile {
        try await uploads.upload(
            photo,
            fileName: "CAP_\(UUID().uuidString).jpg",
            contentType: selfieContentType,
            folder: selfieFolder
        )
    }

    private static func seconds(_ duration: Duration) -> TimeInterval {
        let parts = duration.components
        return TimeInterval(parts.seconds) + TimeInterval(parts.attoseconds) / 1e18
    }

    private func reset() {
        stopLocating()
        endSelfieStep()
        blocker = nil
        permissionAlert = nil
        place = nil
    }
}
