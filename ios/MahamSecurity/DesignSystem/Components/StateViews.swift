import MahamFeatures
import SwiftUI

/// The symbol at the top of a state view: an SF Symbol in a softly tinted circle.
struct StateSymbol: View {
    let systemName: String
    var tone: StatusTone = .neutral

    var body: some View {
        Image(systemName: systemName)
            .font(.system(size: MahamIconSize.illustration, weight: .semibold))
            .foregroundStyle(tone.color)
            .frame(width: 72, height: 72)
            .background(tone.color.opacity(0.14), in: Circle())
            .accessibilityHidden(true)
    }
}

/// Fills the space of content that is being loaded for the first time.
struct LoadingStateView: View {
    private let message: String?

    @Environment(Localizer.self) private var localizer

    init(message: String? = nil) {
        self.message = message
    }

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            ProgressView()
                .controlSize(.large)
            if let message {
                Text(message)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .multilineTextAlignment(.center)
            }
        }
        .padding(MahamSpacing.xLarge)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(message ?? localizer(.loading))
    }
}

/// The shared layout of the empty, error, access-denied and not-available states: symbol,
/// title, message and at most one action.
struct StateMessageView: View {
    private let systemImage: String
    private let tone: StatusTone
    private let title: String
    private let message: String?
    private let actionTitle: String?
    private let actionSystemImage: String?
    private let action: (() -> Void)?

    init(
        systemImage: String,
        tone: StatusTone = .neutral,
        title: String,
        message: String? = nil,
        actionTitle: String? = nil,
        actionSystemImage: String? = nil,
        action: (() -> Void)? = nil
    ) {
        self.systemImage = systemImage
        self.tone = tone
        self.title = title
        self.message = message
        self.actionTitle = actionTitle
        self.actionSystemImage = actionSystemImage
        self.action = action
    }

    var body: some View {
        VStack(spacing: MahamSpacing.normal) {
            StateSymbol(systemName: systemImage, tone: tone)
            Text(title)
                .font(MahamFont.title)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            if let message {
                Text(message)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            if let actionTitle, let action {
                MahamButton(actionTitle, systemImage: actionSystemImage, kind: .secondary, action: action)
                    .padding(.top, MahamSpacing.small)
            }
        }
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .padding(MahamSpacing.xLarge)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }
}

/// "Nothing here": a list without rows, a search without results. It may offer one next
/// step, such as "Retry" or "Clear". A screen whose main action is a bottom button does not
/// repeat that action here.
///
/// ```swift
/// EmptyStateView(title: localizer(.noDataFound))
/// EmptyStateView(title: localizer(.noData), action: EmptyStateAction(title: localizer(.retry), systemImage: nil) { retry() })
/// ```
struct EmptyStateView: View {
    private let title: String
    private let message: String?
    private let systemImage: String
    private let action: EmptyStateAction?

    init(
        title: String,
        message: String? = nil,
        systemImage: String = "tray",
        action: EmptyStateAction? = nil
    ) {
        self.title = title
        self.message = message
        self.systemImage = systemImage
        self.action = action
    }

    var body: some View {
        StateMessageView(
            systemImage: systemImage,
            title: title,
            message: message,
            actionTitle: action?.title,
            actionSystemImage: action?.systemImage,
            action: action?.perform
        )
    }
}

/// The next step an empty state offers, on a screen without a bottom button: an action with
/// its words and symbol, or "Retry" without a symbol, as the error state shows it.
struct EmptyStateAction {
    let title: String
    var systemImage: String? = "plus"
    let perform: () -> Void
}

/// Whether a filter or a search hides a list's rows, and how to clear both. An empty list
/// then says so and offers "Clear" instead of its own empty words.
struct ListFiltering {
    let isApplied: Bool
    let clear: () -> Void

    /// - Parameter searchText: what the list's search field holds.
    init(isFilterApplied: Bool, searchText: String = "", clear: @escaping () -> Void) {
        isApplied = EmptyListContent.resolve(isFilterApplied: isFilterApplied, searchText: searchText) == .noMatches
        self.clear = clear
    }
}

/// The empty state of a list: its own words while it has nothing yet, "nothing matches"
/// with "Clear" while a filter or a search empties it (`EmptyListContent.button`).
///
/// `action` is only for a list without a bottom button. A list whose main action is a
/// `BottomActionButton` passes none: that button stays the one way to add, in one fixed
/// place, and is not repeated in the empty state.
struct EmptyListStateView: View {
    let title: String
    var message: String? = nil
    var systemImage: String = "tray"
    var action: EmptyStateAction? = nil
    var filtering: ListFiltering? = nil

    @Environment(Localizer.self) private var localizer

    private var content: EmptyListContent {
        filtering?.isApplied == true ? .noMatches : .nothingYet
    }

    var body: some View {
        switch content.button(emptyStateAction: action != nil) {
        case .clear:
            EmptyStateView(
                title: localizer(EmptyListContent.noMatchesTitle),
                message: localizer(EmptyListContent.noMatchesMessage),
                systemImage: "line.3.horizontal.decrease.circle",
                action: EmptyStateAction(
                    title: localizer(EmptyListContent.clearTitle),
                    systemImage: "xmark.circle",
                    perform: { filtering?.clear() }
                )
            )
        case .action, .nothing:
            EmptyStateView(title: title, message: message, systemImage: systemImage, action: action)
        }
    }
}

/// A failed load that replaces the content, with a retry button.
///
/// ```swift
/// ErrorStateView(summary) { Task { await model.reload() } }
/// ```
struct ErrorStateView: View {
    private let summary: ErrorSummary
    private let retry: (() -> Void)?

    @Environment(Localizer.self) private var localizer

    init(_ summary: ErrorSummary, retry: (() -> Void)? = nil) {
        self.summary = summary
        self.retry = retry
    }

    var body: some View {
        StateMessageView(
            systemImage: "exclamationmark.triangle.fill",
            tone: .danger,
            title: localizer(summary.title),
            message: localizer(summary.message),
            actionTitle: retry == nil ? nil : localizer(.retry),
            action: retry
        )
    }
}

/// Draws a view model's `LoadPhase`: the loading state, the error state with retry, or the
/// content once it is there.
///
/// ```swift
/// LoadPhaseView(model.phase, retry: { Task { await model.load() } }) {
///     ProfileContent(model: model)
/// }
/// ```
struct LoadPhaseView<Content: View>: View {
    private let phase: LoadPhase
    private let retry: () -> Void
    private let content: () -> Content

    init(_ phase: LoadPhase, retry: @escaping () -> Void, @ViewBuilder content: @escaping () -> Content) {
        self.phase = phase
        self.retry = retry
        self.content = content
    }

    var body: some View {
        switch phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary, retry: retry)
                .frame(maxHeight: .infinity)
        case .loaded:
            content()
        }
    }
}

/// Shown in place of a tab or a screen that a Company role's permissions do not include.
/// The Flutter app offers "Go back" where there is somewhere to go back to.
struct AccessDeniedView: View {
    private let goBack: (() -> Void)?

    @Environment(Localizer.self) private var localizer

    init(goBack: (() -> Void)? = nil) {
        self.goBack = goBack
    }

    var body: some View {
        StateMessageView(
            systemImage: "lock.fill",
            title: localizer(.accessDenied),
            message: localizer(.youDontHavePermissionToAccessThisPage),
            actionTitle: goBack == nil ? nil : localizer(.goBack),
            action: goBack
        )
        .frame(maxHeight: .infinity)
        .background { MahamBackground() }
    }
}

/// The one screen every destination shows until its feature is built. It disappears from
/// a destination the moment `FeatureScreens` maps that destination to a real screen.
struct FeatureUnavailableView: View {
    private let title: LKey?

    @Environment(Localizer.self) private var localizer

    /// - Parameter title: The navigation title, for destinations that have an obvious one.
    init(title: LKey? = nil) {
        self.title = title
    }

    var body: some View {
        ScrollView {
            MahamCard(padding: MahamSpacing.small) {
                StateMessageView(
                    systemImage: "hammer.fill",
                    tone: .info,
                    title: localizer(.featureUnavailableTitle),
                    message: localizer(.featureUnavailableMessage)
                )
            }
            .padding(MahamSpacing.normal)
        }
        .background { MahamBackground() }
        .navigationTitle(title.map { localizer($0) } ?? "")
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// Covers the whole app while something that must not be interrupted is running, such as
/// signing out.
struct BlockingLoaderView: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack {
            Color.black.opacity(0.35)
                .ignoresSafeArea()
            ProgressView()
                .controlSize(.large)
                .padding(MahamSpacing.xLarge)
                .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(localizer(.loading))
        .accessibilityAddTraits(.isModal)
    }
}

/// The brand at the top of the launch and signed-out screens.
///
/// "MahamLogo" has a dark-appearance variant with white strokes, because the near-black
/// strokes of the original disappear on a dark screen. Both are generated by
/// tools/icons/generate_app_icons.py.
struct BrandMark: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.medium) {
            Image("MahamLogo")
                .resizable()
                .scaledToFit()
                .frame(height: 64)
                .accessibilityHidden(true)
            Text(localizer(.appName))
                .font(MahamFont.display)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
        }
    }
}
