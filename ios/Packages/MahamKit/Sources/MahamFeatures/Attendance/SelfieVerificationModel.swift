import Foundation
import Observation
import MahamCore

/// The selfie a notification asks for during a shift (Flutter `SelfieVerificationView`
/// opened from a selfie reminder, its warning, or an attendance alert).
///
/// A guard answers the reminder the notification names: with a selfie, or, when no selfie
/// can be taken now, with a reason, which the warning asks for in any case. Otherwise the
/// selfie confirms a visit: the one the notification names, else the one open now. A site
/// supervisor's selfie always confirms the visit, because the server takes answers to
/// reminders from guards only; the owner chose to have site supervisors give photos as
/// guards do. The camera, the storage of the photo and the site radius test are the
/// check-in selfie's.
///
/// When the photo is the screen's job the camera opens by itself as the screen opens. A
/// warning is told by a red note on the page, not a dialog: it wants a reason first, so the
/// camera waits for a tap there.
@MainActor
@Observable
public final class SelfieVerificationModel {
    /// The reason's shortest and longest length, as the Flutter form and the server count it.
    public nonisolated static let reasonLengths = 5...2000

    public let arguments: SelfieVerificationArguments?
    /// The camera and the photo, which the screen's photo area and camera view draw.
    public let selfie: SelfieCapture
    public private(set) var isSubmitting = false
    /// The guard ticked "Unable to upload selfie right now": a reason goes instead.
    public private(set) var isUnableNow = false
    public var reason = ""

    /// The reason's message shows from the first tap on "Submit Verification".
    public private(set) var check = FormCheck<Field>()
    @ObservationIgnored private var hasStarted = false

    /// The screen's one field that can fail.
    public enum Field: Hashable, Sendable {
        case reason
    }

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let home: HomeModel
    @ObservationIgnored private let attendances: any AttendanceRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let location: any LocationService
    @ObservationIgnored private let settings: any AppSettingsOpener

    public init(
        arguments: SelfieVerificationArguments?,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        home: HomeModel,
        attendances: any AttendanceRepository,
        uploads: any UploadRepository,
        location: any LocationService,
        cameraAccess: any CameraAccess,
        camera: any SelfieCamera,
        settings: any AppSettingsOpener
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.home = home
        self.attendances = attendances
        self.uploads = uploads
        self.location = location
        self.settings = settings
        self.selfie = SelfieCapture(access: cameraAccess, camera: camera, openSettings: { settings.openAppSettings() })
        selfie.isLocked = { [weak self] in self?.isSubmitting ?? false }
    }

    /// Only the people who take attendance selfies.
    public var mayOpen: Bool {
        session.accountType == .guard || session.accountType == .siteSupervisor
    }

    // MARK: What the screen asks for

    /// The reminder being answered; nil when the selfie confirms a visit instead.
    var reminderID: String? {
        guard session.accountType == .guard else { return nil }
        return Self.filled(arguments?.selfieReminderID)
    }

    /// The warning wants a reason with the selfie. Only a reminder can carry one.
    public var requiresReason: Bool {
        reminderID != nil && arguments?.isWarning == true
    }

    /// A reminder may be answered with a reason in place of the selfie.
    public var offersUnableNow: Bool {
        reminderID != nil && !requiresReason
    }

    public var showsReasonField: Bool { requiresReason || isUnableNow }

    public var showsPhotoArea: Bool { !isUnableNow }

    /// The warning's "attendance at risk" stands on the page as a red note.
    public var showsWarningNote: Bool { requiresReason }

    public var introduction: LKey {
        requiresReason ? .selfieReminderAttendanceAtRisk : .selfieDescription
    }

    /// The camera opens by itself where the photo is what the screen asks for; a warning
    /// asks for a reason first.
    public var opensCameraByItself: Bool { showsPhotoArea && !requiresReason }

    /// Shown under the reason from the first attempt to send on.
    public var reasonError: LKey? {
        guard showsReasonField else { return nil }
        return check.shows(Self.reasonFailure(reason))
    }

    nonisolated static func reasonFailure(_ text: String) -> LKey? {
        let length = InputValidator.dartTrimmed(text).utf16.count
        if length < reasonLengths.lowerBound { return .selfieReminderReasonRequired }
        if length > reasonLengths.upperBound { return .selfieReminderReasonMaxLength }
        return nil
    }

    /// What a selfie is sent for: the reminder, else the visit the notification names, else
    /// the open visit. Nil when there is none of these.
    nonisolated static func target(
        reminderID: String?,
        attendanceID: String?,
        openVisitID: String?
    ) -> SelfieVerificationRequest.Target? {
        if let reminderID { return .reminder(id: reminderID) }
        if let attendanceID = filled(attendanceID) ?? filled(openVisitID) { return .attendance(id: attendanceID) }
        return nil
    }

    var target: SelfieVerificationRequest.Target? {
        Self.target(
            reminderID: reminderID,
            attendanceID: arguments?.attendanceID,
            openVisitID: home.attendance.openPeriod?.id
        )
    }

    private var route: Route { .selfieVerification(arguments) }

    // MARK: Actions

    /// The screen appeared for the first time: the camera opens where the photo is the
    /// screen's job.
    public func start() async {
        guard mayOpen, !hasStarted else { return }
        hasStarted = true
        // The open visit and the site radius are Home's; a tap that launched the app opens
        // this screen before Home has read them.
        async let attendance: Void = home.reloadAttendance()
        if opensCameraByItself {
            await selfie.openOnFirstAppearance()
        }
        await attendance
    }

    public func setUnableNow(_ isOn: Bool) {
        guard offersUnableNow, !isSubmitting else { return }
        isUnableNow = isOn
    }

    /// "Submit Verification".
    public func submit() async {
        guard mayOpen, !isSubmitting else { return }
        let sendsReason = showsReasonField
        if sendsReason {
            guard check.attempt(FormCheck.failing((.reason, Self.reasonFailure(reason) != nil))) else { return }
        }
        guard let target else {
            messages.show(.key(.selfieVerificationNotCheckedIn), kind: .error)
            return
        }
        let photo: Data? = isUnableNow ? nil : selfie.photo
        if photo == nil, !(sendsReason && Self.isReminder(target)) {
            messages.show(.key(.pleaseCaptureYourSelfieFirst), kind: .error)
            return
        }

        isSubmitting = true
        let reasonText: String? = sendsReason ? InputValidator.dartTrimmed(reason) : nil
        let sent = await send(photo: photo, reason: reasonText, to: target)
        isSubmitting = false
        guard sent else { return }

        messages.showSuccess(.key(photo == nil ? .selfieReminderReasonSubmitted : .selfieVerificationSubmittedSuccessfully))
        leave()
    }

    /// The screen went off screen. The camera is switched off once the screen has been
    /// left, not while the camera view only covers it.
    public func disappear() {
        guard !navigation.isOnStack(route) else { return }
        selfie.closeCamera()
    }

    // MARK: Sending

    private func send(photo: Data?, reason: String?, to target: SelfieVerificationRequest.Target) async -> Bool {
        var position: GeoPoint?
        var imagePath: String?
        if let photo {
            let found: DevicePosition?
            do {
                found = try await DeviceLocator(service: location).locate()
            } catch {
                messages.show(
                    .key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings),
                    kind: .error,
                    action: .openSettings(settings)
                )
                return false
            }
            // Without a position nothing is stored or sent: the server refuses 0,0 as outside
            // the site, and "outside the radius" would name the wrong problem.
            guard let here = found else {
                messages.show(.key(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings), kind: .error)
                return false
            }
            guard home.isWithinSiteRadius(here) else {
                messages.show(.key(.youAreOutsideTheAllowedSiteLocationRadiusForSelfie), kind: .error)
                return false
            }
            do {
                imagePath = try await AttendanceFlow.store(photo, in: uploads).key
            } catch {
                if !AttendanceFlow.failure(error).isSilent {
                    messages.show(.key(.unableToSubmitSelfiePleaseRetry), kind: .error)
                }
                return false
            }
            position = GeoPoint(longitude: here.longitude, latitude: here.latitude)
        }

        let request = SelfieVerificationRequest(target: target, imagePath: imagePath, position: position, reason: reason)
        do {
            try await attendances.verifySelfie(request)
            return true
        } catch {
            messages.showError(AttendanceFlow.failure(error))
            return false
        }
    }

    /// Back to where the person came from, if this screen is still the one on top.
    private func leave() {
        guard navigation.path(for: navigation.selection).last == route else { return }
        navigation.pop()
    }

    private nonisolated static func isReminder(_ target: SelfieVerificationRequest.Target) -> Bool {
        if case .reminder = target { return true }
        return false
    }

    private nonisolated static func filled(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }
}
