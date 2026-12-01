import Foundation
import MahamCore

/// The device identity the sign-in calls use, noting which push token the latest sign-in
/// request carried. Wraps the app target's implementation.
public final class PushTokenRecorder: DeviceIdentityProvider, @unchecked Sendable {
    private let base: any DeviceIdentityProvider
    private let lock = NSLock()
    private var lastHandedOut: String?

    public init(_ base: any DeviceIdentityProvider) {
        self.base = base
    }

    public func deviceID() async -> String {
        await base.deviceID()
    }

    public func pushToken() async throws -> String? {
        do {
            let token = try await base.pushToken()
            record(token ?? "")
            return token
        } catch {
            // When the last attempt fails, the sign-in goes ahead with an empty token.
            record("")
            throw error
        }
    }

    public func deletePushToken() async {
        await base.deletePushToken()
    }

    /// The token the latest sign-in request carried, empty when it carried none. Nil when
    /// no sign-in has asked since the last call.
    func takeSignInToken() -> String? {
        lock.withLock {
            let token = lastHandedOut
            lastHandedOut = nil
            return token
        }
    }

    private func record(_ token: String) {
        lock.withLock { lastHandedOut = token }
    }
}

/// Keeps the server's copy of this device's push token current while a user is signed in.
///
/// The sign-in request carries the token, and sign-out deletes it on the device and the
/// server. In between, Firebase Messaging reports the token at every launch and whenever it
/// changes; a token the server does not have yet is sent with `POST /notification/push-token`.
/// That covers a token that was not ready at sign-in and one that Firebase replaced. The
/// Flutter app does neither, and such a device receives nothing until the next sign-in.
@MainActor
public final class PushTokenSync {
    private let session: SessionStore
    private let device: PushTokenRecorder
    private let notifications: any NotificationRepository
    private let preferences: any PreferencesStore
    /// The token Firebase last reported.
    private var currentToken: String?
    private var isSending = false
    /// Counts sessions, so that an answer for an earlier one is not taken for this one's.
    private var generation = 0

    public init(
        session: SessionStore,
        device: PushTokenRecorder,
        notifications: any NotificationRepository,
        preferences: any PreferencesStore
    ) {
        self.session = session
        self.device = device
        self.notifications = notifications
        self.preferences = preferences
        session.onStateChange { [weak self] state in
            self?.sessionChanged(to: state)
        }
    }

    /// Firebase Messaging reported this device's token.
    public func tokenReported(_ token: String?) async {
        let trimmed = token?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        currentToken = trimmed.isEmpty ? nil : trimmed
        await sendIfNeeded()
    }

    /// The token the server has from this device for the signed-in user. Kept with the
    /// session's other preferences, so it is forgotten at sign-out with them.
    private var registeredToken: String? {
        get { preferences.string(forKey: PreferenceKey.registeredPushToken) }
        set {
            if let newValue {
                preferences.set(newValue, forKey: PreferenceKey.registeredPushToken)
            } else {
                preferences.removeValue(forKey: PreferenceKey.registeredPushToken)
            }
        }
    }

    private func sessionChanged(to state: SessionState) {
        generation += 1
        switch state {
        case .signedIn:
            // A session that was restored keeps what was recorded when it began.
            if let sent = device.takeSignInToken() {
                registeredToken = sent
            }
            Task { [weak self] in await self?.sendIfNeeded() }
        case .signedOut:
            // Sign-out deleted the token on the device; Firebase reports the next one.
            currentToken = nil
            registeredToken = nil
        case .launching, .twoFactorPending:
            break
        }
    }

    private func sendIfNeeded() async {
        guard !isSending else { return }
        isSending = true
        defer { isSending = false }
        // Again while a newer token arrived, or a new session began, during the request.
        while session.state == .signedIn, let token = currentToken, token != registeredToken {
            let startedIn = generation
            let deviceID = await device.deviceID()
            do {
                try await notifications.registerPushToken(token, deviceID: deviceID)
            } catch {
                // Tried again at the next report, which is the next launch at the latest.
                // Nothing to tell the user, who did not ask for this.
                return
            }
            if generation == startedIn {
                registeredToken = token
            }
        }
    }
}
