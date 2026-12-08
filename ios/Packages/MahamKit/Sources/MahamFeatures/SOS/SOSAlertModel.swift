import Foundation
import Observation
import MahamCore

/// The accelerometer, read for the shake that raises an SOS. The app implements it with
/// Core Motion.
@MainActor
public protocol ShakeSensor: AnyObject {
    /// Starts reporting the size of the device's acceleration, gravity included, in metres
    /// per second squared.
    func start(onMagnitude: @escaping @MainActor (Double) -> Void)
    func stop()
}

/// Tells two firm shakes in a row from ordinary movement, as the Flutter app does: a reading
/// above 15 m/s² is a shake, a second one within half a second of the first is the same
/// shake, and two seconds without one start the count again.
public struct ShakeDetector: Sendable {
    public static let threshold = 15.0
    static let slop: TimeInterval = 0.5
    static let resetAfter: TimeInterval = 2
    static let shakesNeeded = 2

    private var count = 0
    private var lastShake: Date?

    public init() {}

    /// True when this reading completes the shakes that raise an alert.
    public mutating func register(magnitude: Double, at time: Date) -> Bool {
        guard magnitude > Self.threshold else { return false }
        if let lastShake {
            guard time.timeIntervalSince(lastShake) > Self.slop else { return false }
            if time.timeIntervalSince(lastShake) > Self.resetAfter { count = 0 }
        } else {
            count = 0
        }
        count += 1
        lastShake = time
        guard count >= Self.shakesNeeded else { return false }
        count = 0
        return true
    }
}

/// The alerts raised on this device in the current five minutes. The window opens with the
/// first press and is kept across launches, so a note stays required after a restart.
struct SOSWindow: Codable, Sendable, Equatable {
    var count: Int
    var startedAt: Date
}

extension MessageCenter {
    /// Refuses an SOS from a guard who has not checked in, with a button to check in.
    func showSOSNeedsCheckIn(checkIn: @escaping @MainActor () -> Void) {
        show(.key(.sosAlertMessage), kind: .error, action: MessageAction(title: .attendanceCheckIn, perform: checkIn))
    }
}

/// The SOS screen of a guard or a site supervisor (Flutter `SosBloc`): pressing the button
/// starts a five-second countdown that a second press cancels; then the device is located
/// and the alert is sent with the address and the note. The countdown is felt each second,
/// and "sent" stays on the screen until it is left.
///
/// From the third alert in five minutes a note is required, as on the server. One instance
/// lives for the whole run of the app, like the Flutter bloc: an alert that is under way is
/// sent even when the user leaves the screen, and the shake that raises an alert listens
/// from the first visit of the screen until the session ends.
@MainActor
@Observable
public final class SOSAlertModel {
    public enum Phase: Sendable, Hashable {
        case idle
        /// The five seconds in which the alert can still be called off.
        case countingDown
        /// Finding the position and its address. The alert can still be called off.
        case locating
        case sending
        /// The alert went out. Said on the screen, above the button, until the screen is
        /// left; the button's next press, or a shake, raises another one.
        case sent
    }

    public static let countdown: Duration = .seconds(5)
    public static let windowLength: TimeInterval = 5 * 60
    /// The Flutter field is an `ExtraInput.dirty` with its default limits.
    public static let noteRule = ExtraInputRule(minLength: 2, maxLength: 500)
    static let windowKey = "sos_alert_window"

    public private(set) var phase: Phase = .idle
    /// The whole seconds left to call the alert off: 5, 4, 3, 2, 1. Nil outside the
    /// countdown. The screen gives a light tap each time it changes.
    public private(set) var secondsLeft: Int?
    public private(set) var permissionAlert: PermissionAlert?
    private var storedNote = ""
    private var isNoteEdited = false
    private var window: SOSWindow?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let sos: any SOSRepository
    @ObservationIgnored private let location: any LocationService
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private let preferences: any PreferencesStore
    @ObservationIgnored private let settings: any AppSettingsOpener
    @ObservationIgnored private let shakes: (any ShakeSensor)?
    @ObservationIgnored private let isCheckedIn: @MainActor () -> Bool
    @ObservationIgnored private let checkIn: @MainActor () -> Void
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private var run: Task<Void, Never>?
    @ObservationIgnored private var detector = ShakeDetector()
    @ObservationIgnored private var isListeningForShakes = false

    public init(
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        sos: any SOSRepository,
        location: any LocationService,
        addresses: any AddressLookup,
        preferences: any PreferencesStore,
        settings: any AppSettingsOpener,
        shakes: (any ShakeSensor)?,
        isCheckedIn: @escaping @MainActor () -> Bool,
        checkIn: @escaping @MainActor () -> Void,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.sos = sos
        self.location = location
        self.addresses = addresses
        self.preferences = preferences
        self.settings = settings
        self.shakes = shakes
        self.isCheckedIn = isCheckedIn
        self.checkIn = checkIn
        self.timekeeper = timekeeper
        window = preferences.data(forKey: Self.windowKey).flatMap { try? JSONDecoder().decode(SOSWindow.self, from: $0) }
        session.onStateChange { [weak self] (_: SessionState) in
            self?.reset()
        }
    }

    // MARK: Who may raise an alert

    /// Guards and site supervisors raise alerts; the company side only reads them.
    public var isSender: Bool {
        session.accountType == .guard || session.accountType == .siteSupervisor
    }

    /// A site supervisor may always raise an alert; a guard only while checked in. The
    /// Flutter app checks this at the buttons that open the screen.
    public static func mayOpen(accountType: AccountType, isCheckedIn: Bool) -> Bool {
        accountType == .siteSupervisor || (accountType == .guard && isCheckedIn)
    }

    private var mayRaise: Bool {
        Self.mayOpen(accountType: session.accountType, isCheckedIn: isCheckedIn())
    }

    // MARK: The note

    public var note: String {
        get { storedNote }
        set {
            guard newValue != storedNote else { return }
            storedNote = newValue
            isNoteEdited = true
        }
    }

    /// Shown under the field once it was typed in, as the Flutter field does.
    public var noteError: DisplayText? {
        guard isNoteEdited else { return nil }
        return Self.noteRule.error(for: storedNote)
    }

    /// From the third alert in the window a note is required.
    public var isNoteRequired: Bool {
        (activeWindow?.count ?? 0) > 1
    }

    // MARK: The screen

    /// Call when the screen appears: arms the shake, and asks for the location permission
    /// the alert needs when it was never asked.
    public func appear() async {
        guard isSender, session.state == .signedIn else { return }
        armShakeTrigger()
        permissionAlert = await locationRefusal()
    }

    /// An alert is under way: counting down, locating or sending.
    public var isBusy: Bool { phase == .countingDown || phase == .locating || phase == .sending }

    /// While counting down or locating, the alert can be called off.
    public var canCancel: Bool { phase == .countingDown || phase == .locating }

    /// No alert is under way, so the button, or a shake, may raise one.
    private var mayStart: Bool { phase == .idle || phase == .sent }

    /// The SOS button.
    public func press() async {
        guard mayStart, isSender, session.state == .signedIn else { return }
        if isNoteRequired, storedNote.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            messages.show(.key(.pleaseEnterEmergencyNote), kind: .error)
            return
        }
        guard await location.servicesEnabled() else {
            messages.show(.key(.pleaseEnableLocationServicesInSettings), kind: .error, action: .openSettings(settings))
            return
        }
        if let refusal = await locationRefusal() {
            permissionAlert = refusal
            return
        }
        guard mayStart else { return }
        openWindowIfNeeded()
        phase = .countingDown
        secondsLeft = Self.wholeSeconds(Self.countdown)
        run = Task { [weak self] in
            await self?.countDownAndSend()
        }
    }

    /// The running animation was tapped. Nothing is said: the user called it off.
    public func cancel() {
        guard canCancel else { return }
        run?.cancel()
        run = nil
        phase = .idle
        secondsLeft = nil
    }

    /// The screen was left: "sent" is not shown again when it comes back.
    public func disappear() {
        guard phase == .sent, !isShowing else { return }
        phase = .idle
    }

    /// The SOS screen is the one in front.
    private var isShowing: Bool {
        navigation.path(for: navigation.selection).last == .sos
    }

    public func dismissPermissionAlert() {
        permissionAlert = nil
    }

    public func openSettings() {
        permissionAlert = nil
        settings.openAppSettings()
    }

    public func openHistory() {
        navigation.push(.sosAlertHistory)
    }

    private func locationRefusal() async -> PermissionAlert? {
        let location = location
        return await PermissionAlert.check(
            .location,
            status: { await location.permission() },
            request: { await location.requestPermission() }
        )
    }

    // MARK: Sending

    private func countDownAndSend() async {
        var left = Self.wholeSeconds(Self.countdown)
        while left > 0 {
            do {
                try await timekeeper.sleep(.seconds(1))
            } catch {
                return
            }
            guard !Task.isCancelled, phase == .countingDown else { return }
            left -= 1
            secondsLeft = left > 0 ? left : nil
        }
        phase = .locating
        let found: DevicePosition? = try? await DeviceLocator(service: location).locate()
        guard !Task.isCancelled, phase == .locating else { return }
        guard let found else {
            phase = .idle
            messages.show(.key(.locationUnavailable), kind: .error)
            return
        }
        let place = await addresses.address(at: found)
        guard !Task.isCancelled, phase == .locating else { return }
        phase = .sending
        do {
            try await sos.sendAlert(Self.draft(position: found, place: place, note: storedNote))
            recordSent()
            run = nil
            guard phase == .sending else { return }
            if isShowing {
                phase = .sent
            } else {
                // Left while it was sent: the banner tells it wherever the user is now.
                phase = .idle
                messages.showSuccess(.key(.sosAlertDesc))
            }
            return
        } catch {
            if !(error is CancellationError) {
                messages.showError((error as? APIError) ?? .transport(String(describing: type(of: error))))
            }
        }
        if phase == .sending { phase = .idle }
        run = nil
    }

    private static func wholeSeconds(_ duration: Duration) -> Int {
        Int(duration.components.seconds)
    }

    /// The note goes as typed, as in the Flutter request; an empty one is left out.
    static func draft(position: DevicePosition, place: PlaceAddress?, note: String) -> SOSAlertDraft {
        SOSAlertDraft(
            position: SOSPosition(latitude: position.latitude, longitude: position.longitude),
            fullAddress: place?.fullAddress ?? "",
            street: place?.street ?? "",
            city: place?.locality ?? "",
            state: place?.administrativeArea ?? "",
            country: place?.country ?? "",
            zipCode: place?.postalCode ?? "",
            message: note
        )
    }

    // MARK: The five-minute window

    private var activeWindow: SOSWindow? {
        guard let window, timekeeper.now().timeIntervalSince(window.startedAt) < Self.windowLength else { return nil }
        return window
    }

    /// The window opens with the first press, whether or not that alert goes out.
    private func openWindowIfNeeded() {
        guard activeWindow == nil else { return }
        store(SOSWindow(count: 0, startedAt: timekeeper.now()))
    }

    private func recordSent() {
        if var current = activeWindow {
            current.count += 1
            store(current)
        } else {
            store(SOSWindow(count: 1, startedAt: timekeeper.now()))
        }
    }

    private func store(_ value: SOSWindow?) {
        window = value
        guard let value, let data = try? JSONEncoder().encode(value) else {
            preferences.removeValue(forKey: Self.windowKey)
            return
        }
        preferences.set(data, forKey: Self.windowKey)
    }

    // MARK: Shake

    /// The shake listens from the first visit of the SOS screen, as the Flutter bloc does,
    /// until the session ends.
    private func armShakeTrigger() {
        guard !isListeningForShakes, let shakes else { return }
        isListeningForShakes = true
        shakes.start { [weak self] (magnitude: Double) in
            self?.reading(magnitude)
        }
    }

    func reading(_ magnitude: Double) {
        guard detector.register(magnitude: magnitude, at: timekeeper.now()) else { return }
        Task { [weak self] in
            await self?.shaken()
        }
    }

    /// Two shakes raise an alert under the same rules as the buttons. The SOS screen is
    /// brought up first so that the countdown can be seen and called off.
    func shaken() async {
        guard session.state == .signedIn, isSender, mayStart else { return }
        guard mayRaise else {
            messages.showSOSNeedsCheckIn(checkIn: checkIn)
            return
        }
        if navigation.path(for: navigation.selection).last != .sos {
            navigation.push(.sos)
        }
        await press()
    }

    private func reset() {
        run?.cancel()
        run = nil
        phase = .idle
        secondsLeft = nil
        permissionAlert = nil
        storedNote = ""
        isNoteEdited = false
        detector = ShakeDetector()
        if isListeningForShakes {
            shakes?.stop()
            isListeningForShakes = false
        }
        // Sign-out removes the stored window with the account's other preferences.
        window = preferences.data(forKey: Self.windowKey).flatMap { try? JSONDecoder().decode(SOSWindow.self, from: $0) }
    }
}
