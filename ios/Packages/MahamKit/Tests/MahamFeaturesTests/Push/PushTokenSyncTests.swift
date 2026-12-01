import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Push token registration")
struct PushTokenSyncTests {
    @Test("the token the sign-in carried is not sent again")
    func signInToken() async throws {
        let harness = await PushHarness.signedOut()

        try await harness.signIn()
        await harness.tokens.tokenReported("fcm-token-1")
        await Task.yield()

        #expect(harness.registeredToken == "fcm-token-1")
        #expect(harness.registrations.isEmpty)
    }

    @Test("a token that was not ready at sign-in is sent when Firebase reports it")
    func lateToken() async throws {
        let harness = await PushHarness.signedOut()
        harness.device.fails.set(true)

        try await harness.signIn()
        #expect(harness.registeredToken == "")

        await harness.tokens.tokenReported("fcm-token-1")

        #expect(harness.registrations == [.registerPushToken("fcm-token-1", deviceID: "device-1")])
        #expect(harness.registeredToken == "fcm-token-1")
    }

    @Test("a token Firebase replaced during the session is sent once")
    func replacedToken() async throws {
        let harness = await PushHarness.signedOut()
        try await harness.signIn()

        await harness.tokens.tokenReported("fcm-token-2")
        await harness.tokens.tokenReported("fcm-token-2")

        #expect(harness.registrations == [.registerPushToken("fcm-token-2", deviceID: "device-1")])
    }

    @Test("nothing is sent without a session, and the token reported meanwhile is sent at sign-in only if it differs")
    func signedOut() async throws {
        let harness = await PushHarness.signedOut()

        await harness.tokens.tokenReported("fcm-token-1")
        #expect(harness.registrations.isEmpty)

        harness.device.token.set("fcm-token-1")
        try await harness.signIn()
        await Task.yield()
        #expect(harness.registrations.isEmpty)
    }

    @Test("a token reported before the sign-in that differs from the one it carried is sent after it")
    func reportedBeforeSignIn() async throws {
        let harness = await PushHarness.signedOut()
        await harness.tokens.tokenReported("fcm-token-2")

        try await harness.signIn()

        #expect(await eventually {
            harness.registrations == [.registerPushToken("fcm-token-2", deviceID: "device-1")]
        })
    }

    @Test("a restored session sends the token at launch only when the server does not have it")
    func restored() async {
        let known = PushHarness.launching(as: .guard)
        known.base.preferences.set("fcm-token-1", forKey: PreferenceKey.registeredPushToken)
        await known.session.restore()
        await known.tokens.tokenReported("fcm-token-1")
        #expect(known.registrations.isEmpty)

        let unknown = await PushHarness.signedIn(as: .guard)
        await unknown.tokens.tokenReported("fcm-token-1")
        #expect(unknown.registrations == [.registerPushToken("fcm-token-1", deviceID: "device-1")])
    }

    @Test("a token reported during launch is sent once the session is restored")
    func reportedDuringLaunch() async {
        let harness = PushHarness.launching(as: .company)

        await harness.tokens.tokenReported("fcm-token-1")
        #expect(harness.registrations.isEmpty)
        await harness.session.restore()

        #expect(await eventually {
            harness.registrations == [.registerPushToken("fcm-token-1", deviceID: "device-1")]
        })
    }

    @Test("a failed registration is tried again at the next report, without a message")
    func failure() async {
        let harness = await PushHarness.signedIn(as: .guard)
        harness.notifications.failure.set(.noConnection)

        await harness.tokens.tokenReported("fcm-token-1")
        #expect(harness.registrations.count == 1)
        #expect(harness.registeredToken == nil)
        #expect(harness.messages.current == nil)

        harness.notifications.failure.set(nil)
        await harness.tokens.tokenReported("fcm-token-1")
        #expect(harness.registrations.count == 2)
        #expect(harness.registeredToken == "fcm-token-1")
    }

    @Test("an empty report sends nothing")
    func emptyToken() async {
        let harness = await PushHarness.signedIn(as: .guard)

        await harness.tokens.tokenReported("  ")
        await harness.tokens.tokenReported(nil)

        #expect(harness.registrations.isEmpty)
    }

    @Test("a newer token reported while one is being sent is sent after it")
    func newerWhileSending() async {
        let harness = await PushHarness.signedIn(as: .guard)
        let gate = Gate()
        harness.notifications.gate.set(gate)

        let first = Task { await harness.tokens.tokenReported("fcm-token-1") }
        #expect(await eventually { await gate.hasArrival })
        await harness.tokens.tokenReported("fcm-token-2")
        await gate.open()
        await first.value

        #expect(harness.registrations == [
            .registerPushToken("fcm-token-1", deviceID: "device-1"),
            .registerPushToken("fcm-token-2", deviceID: "device-1"),
        ])
        #expect(harness.registeredToken == "fcm-token-2")
    }

    @Test("sign-out forgets what the server had, and the next session starts from its sign-in")
    func signOut() async throws {
        let harness = await PushHarness.signedOut()
        try await harness.signIn()
        await harness.tokens.tokenReported("fcm-token-1")

        try await harness.session.signOut()
        #expect(harness.registeredToken == nil)

        harness.device.token.set("fcm-token-3")
        try await harness.signIn()
        await Task.yield()

        #expect(harness.registeredToken == "fcm-token-3")
        #expect(harness.registrations.isEmpty)
    }

    @Test("the recorder passes every call through and remembers only the latest sign-in's token, once")
    func recorder() async throws {
        let device = ScriptedDevice()
        let recorder = PushTokenRecorder(device)

        #expect(await recorder.deviceID() == "device-1")
        #expect(recorder.takeSignInToken() == nil)
        #expect(try await recorder.pushToken() == "fcm-token-1")
        device.token.set(nil)
        #expect(try await recorder.pushToken() == nil)
        #expect(recorder.takeSignInToken() == "")
        #expect(recorder.takeSignInToken() == nil)

        device.fails.set(true)
        await #expect(throws: ScriptedDevice.Unavailable.self) { try await recorder.pushToken() }
        #expect(recorder.takeSignInToken() == "")

        await recorder.deletePushToken()
        #expect(device.deletions.get() == 1)
    }
}
