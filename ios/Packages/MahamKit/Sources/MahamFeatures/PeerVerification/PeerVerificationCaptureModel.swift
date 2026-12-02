import Foundation
import Observation
import MahamCore

/// A guard's answer to a check (Flutter `PeerVerificationCaptureScreen` and its cubit): a
/// photo taken with the camera, a note, or both, sent with where the guard stands.
@MainActor
@Observable
public final class PeerVerificationCaptureModel {
    public let record: PeerVerification
    public private(set) var photo: PickedFile?
    public private(set) var isSubmitting = false
    public private(set) var permissionAlert: PermissionAlert?
    /// True while the camera is shown.
    public var showsCamera = false
    private var storedNote = ""

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let peers: any PeerVerificationRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let location: any LocationService
    @ObservationIgnored private let camera: any CameraAccess
    @ObservationIgnored private let settings: any AppSettingsOpener
    @ObservationIgnored private let changes: PeerVerificationChangeLog
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        record: PeerVerification,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        peers: any PeerVerificationRepository,
        uploads: any UploadRepository,
        location: any LocationService,
        camera: any CameraAccess,
        settings: any AppSettingsOpener,
        changes: PeerVerificationChangeLog,
        timekeeper: Timekeeper = .system
    ) {
        self.record = record
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.peers = peers
        self.uploads = uploads
        self.location = location
        self.camera = camera
        self.settings = settings
        self.changes = changes
        self.timekeeper = timekeeper
    }

    /// Only the guards a check is assigned to answer it.
    public var canAnswer: Bool { session.accountType == .guard }

    public func card(languageCode: String) -> PeerVerificationCard {
        PeerVerificationCard(
            record: record,
            isAssignedToViewer: true,
            clock: session.companyClock(now: timekeeper.now),
            languageCode: languageCode
        )
    }

    /// At most 500 characters, as the Flutter field allows.
    public var note: String {
        get { storedNote }
        set {
            let limited = String(newValue.prefix(PeerVerificationRules.noteLimit))
            guard limited != storedNote else { return }
            storedNote = limited
        }
    }

    public var submitTitle: LKey {
        photo == nil ? .peerVerificationSubmitNote : .peerVerificationSubmitPhoto
    }

    // MARK: The photo

    /// Opens the camera once the user allows it. The camera is the only source: a check
    /// is answered with a photo taken at the site.
    public func takePhoto(isCameraAvailable: Bool) async {
        guard isCameraAvailable else {
            messages.show(.key(.cameraUnavailable), kind: .error)
            return
        }
        let camera = camera
        if let refusal = await PermissionAlert.check(
            .camera,
            status: { await camera.status() },
            request: { await camera.request() }
        ) {
            permissionAlert = refusal
            return
        }
        showsCamera = true
    }

    /// The camera's photo, as JPEG.
    public func tookPhoto(_ data: Data) {
        showsCamera = false
        photo = PickedFile(fileName: "peer-verification.jpg", contentType: "image/jpeg", data: data)
    }

    public func dismissPermissionAlert() {
        permissionAlert = nil
    }

    public func openSettings() {
        permissionAlert = nil
        settings.openAppSettings()
    }

    // MARK: Submit

    /// A photo or a note is needed, and where the guard stands. The photo is stored first,
    /// in the check's own folder, which is the only place the server accepts it from.
    public func submit() async {
        guard canAnswer, !isSubmitting else { return }
        let note = storedNote.trimmingCharacters(in: .whitespacesAndNewlines)
        guard photo != nil || !note.isEmpty else {
            messages.show(.key(.peerVerificationPhotoOrNoteRequired), kind: .error)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        guard let position = try? await DeviceLocator(service: location).locate() else {
            messages.show(.key(.peerVerificationLocationRequired), kind: .error)
            return
        }
        do {
            var photoKey: String?
            if let photo {
                let stored = try await uploads.upload(
                    photo.data,
                    fileName: photo.fileName,
                    contentType: photo.contentType,
                    folder: "peer-verification/\(record.id)"
                )
                guard !stored.key.isEmpty else {
                    messages.show(.key(.peerVerificationCameraRequired), kind: .error)
                    return
                }
                photoKey = stored.key
            }
            try await peers.submit(
                id: record.id,
                photoKey: photoKey,
                note: note.isEmpty ? nil : note,
                latitude: position.latitude,
                longitude: position.longitude
            )
            changes.recordChange()
            messages.showSuccess(.key(.peerVerificationVerified))
            navigation.pop()
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }
}
