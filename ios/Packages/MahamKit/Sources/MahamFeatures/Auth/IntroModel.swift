import Foundation
import Observation
import MahamCore

/// One page of the intro.
public struct IntroPage: Sendable, Hashable, Identifiable {
    /// The position of the page, from zero. It also names the page's picture.
    public let id: Int
    public let title: LKey
    public let subtitle: LKey

    public init(id: Int, title: LKey, subtitle: LKey) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
    }
}

/// The intro shown before the first sign-in on a device: three pages, a "Skip" button on
/// all but the last, and a button that moves on and finally ends the intro.
///
/// Ending it, by "Skip" or "Get Started", is remembered on the device and survives
/// sign-out, so the intro is shown once.
@MainActor
@Observable
public final class IntroModel {
    public static let pages: [IntroPage] = [
        IntroPage(
            id: 0,
            title: .yourSmartSecurityCompanion,
            subtitle: .stayConnectedOrganizedAndInControlWithPowerfulToolsDesigned
        ),
        IntroPage(
            id: 1,
            title: .trackManageYourDuty,
            subtitle: .clockInAndOutWithPrecisionManageYourDailyShifts
        ),
        IntroPage(
            id: 2,
            title: .secureEveryEntry,
            subtitle: .logAndMonitorVisitorCheckinsDigitallyKeepDetailedRecordsWith
        ),
    ]

    private var storedIndex = 0

    @ObservationIgnored private let session: SessionStore

    public init(session: SessionStore) {
        self.session = session
    }

    public var pages: [IntroPage] { Self.pages }

    /// The visible page. Swiping sets it; a value outside the pages is brought back in.
    public var pageIndex: Int {
        get { storedIndex }
        set {
            let clamped = min(max(newValue, 0), Self.pages.count - 1)
            guard clamped != storedIndex else { return }
            storedIndex = clamped
        }
    }

    public var page: IntroPage { Self.pages[storedIndex] }

    public var isLastPage: Bool { storedIndex == Self.pages.count - 1 }

    public var showsSkip: Bool { !isLastPage }

    /// "Continue" on the first two pages, "Get Started" on the last.
    public var primaryActionTitle: LKey {
        isLastPage ? .getStarted : .continueLabel
    }

    /// The bottom button: the next page, or the end of the intro on the last page.
    public func advance() {
        if isLastPage {
            session.completeIntro()
        } else {
            storedIndex += 1
        }
    }

    public func skip() {
        session.completeIntro()
    }
}
