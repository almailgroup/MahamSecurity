import MahamCore
import MahamFeatures
import SwiftUI

/// The Home destination. `HomeModel` decides what the signed-in account sees; this view
/// draws it under a header with the user, the phone's address and the notification bell
/// and, for field staff, the SOS button.
///
/// The header sits in the content, not in the navigation bar, which would give the name
/// almost no width; the bar stays empty on Home.
///
/// Everything is fetched again each time Home appears, which includes every return from a
/// screen it opened, and by pulling down.
struct HomeScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        let model: HomeModel = app.home
        HomeContent(model: model)
            .navigationBarTitleDisplayMode(.inline)
            .safeAreaInset(edge: .top, spacing: 0) {
                // Above the content rather than in the list, so that it is there whatever
                // the dashboard shows, even while it loads or after it failed.
                VStack(spacing: 0) {
                    HomeHeader(
                        model: model,
                        imageURL: app.configuration.mediaURL(forPath: model.profileImagePath)
                    )
                    if model.showsSOS {
                        HomeSOSButton(action: { model.openSOS() })
                    }
                }
                .background(MahamColor.backgroundTop)
            }
            .task {
                await model.appear()
            }
            .onChange(of: scenePhase) { _, newPhase in
                if newPhase == .active {
                    Task {
                        await model.resumed()
                    }
                }
            }
    }
}

/// The user and the phone's address on one side, the bell on the other.
private struct HomeHeader: View {
    let model: HomeModel
    let imageURL: URL?

    var body: some View {
        HStack(alignment: .center, spacing: MahamSpacing.medium) {
            HomeProfileButton(
                name: model.userName,
                subtitle: model.headerSubtitle,
                imageURL: imageURL,
                action: { model.openProfile() }
            )
            HomeHeaderActions(model: model)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.top, MahamSpacing.xSmall)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }
}

/// The user's picture, full name and, under it, where the phone is; one button that opens
/// the profile menu. The name wraps to a second line rather than being cut.
private struct HomeProfileButton: View {
    let name: String
    let subtitle: String?
    let imageURL: URL?
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            HStack(spacing: MahamSpacing.medium) {
                AvatarView(name: name, imageURL: imageURL, size: MahamSize.avatar)
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(name)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .lineLimit(2)
                        .minimumScaleFactor(0.8)
                        .fixedSize(horizontal: false, vertical: true)
                    if let subtitle {
                        Text(subtitle)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                            .lineLimit(2)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(minHeight: MahamSize.iconButton)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(subtitle.map { (text: String) in name + ", " + text } ?? name)
        .accessibilityHint(localizer(.userProfile))
        .accessibilityAddTraits(.isButton)
    }
}

/// The bell with the unread count. The bell is the one symbol everyone knows, and the
/// header keeps its width for the user's name, so it stands alone with its spoken label.
private struct HomeHeaderActions: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer
    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    var body: some View {
        Button {
            model.openNotifications()
        } label: {
            Image(systemName: "bell")
                .font(MahamControlMetrics(textScale: textScale).symbolFont(MahamIconSize.toolbar))
                .foregroundStyle(MahamColor.brandText)
                .overlay(alignment: .topTrailing) {
                    if let badge = model.unreadBadge {
                        CountBadge(badge)
                            .scaleEffect(0.75)
                            .offset(x: 12, y: -10)
                    }
                }
                .frame(minWidth: MahamSize.iconButton, minHeight: MahamSize.iconButton)
                .contentShape(Rectangle())
        }
        .accessibilityLabel(localizer(.notificationScreenTitle))
        .accessibilityValue(model.unreadBadge ?? "")
    }
}

/// The SOS button of those who check in (guards and site supervisors): a key action across
/// the width, in the destructive red, with its icon and its word. It opens the SOS screen,
/// where the alert is sent. The same button as on Android.
private struct HomeSOSButton: View {
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamButton(
            localizer(.sos),
            systemImage: MenuIcon.sos.symbolName,
            size: .key,
            role: .destructive,
            action: action
        )
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.top, MahamSpacing.small)
        .padding(.bottom, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }
}

/// What fills Home under the header.
private struct HomeContent: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch model.phase {
        case .loading:
            LoadingStateView()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background { MahamBackground() }
        case .denied:
            StateMessageView(
                systemImage: "lock.fill",
                title: localizer(.sorryYouDontHavePermissionToViewTheDashboard)
            )
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
        case .failed(let summary):
            ErrorStateView(summary, retry: retry)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background { MahamBackground() }
        case .ready:
            MahamScreen(onRefresh: { await model.refresh() }) {
                HomeSections(model: model)
            }
        }
    }

    private func retry() {
        Task {
            await model.appear()
        }
    }
}

/// The sections of each account type's Home: what is used every day first.
private struct HomeSections: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ActiveSOSAlertsSection(model: model)
        switch model.layout {
        case .company:
            if model.showsCEOAlert {
                CEOAssignmentBanner()
            }
            HomeCountCards(model: model)
            // What waits, under the counts.
            HomePendingCard(model: model)
            HomeTodayCard(model: model)
            HomeShortcutGrid(model: model, title: localizer(.mainFeatures))
            if model.showsAvailability {
                EmployeeAvailabilitySection(model: model)
            }
        case .siteSupervisor:
            if let reminder = model.selfieReminder {
                SelfieReminderCard(model: model, reminder: reminder)
            }
            HomeAttendanceCard(model: model)
            // What waits, right under the attendance.
            HomePendingCard(model: model)
            HomeTodayCard(model: model)
            TodayScheduleCard(model: model)
            HomeCountCards(model: model)
            HomeShortcutGrid(model: model, title: localizer(.mainFeatures))
        case .guard:
            if let reminder = model.selfieReminder {
                SelfieReminderCard(model: model, reminder: reminder)
            }
            HomeAttendanceCard(model: model)
            // Today's shift right under the attendance, as on the site supervisor's Home:
            // a guard reads it at every start of a shift.
            TodayScheduleCard(model: model)
            HomeShortcutGrid(model: model, title: nil)
        case .none:
            EmptyView()
        }
    }
}

/// An unread selfie reminder of today, above the attendance card, so that it is answered
/// from Home without looking for it under the bell. It says what the notification says.
private struct SelfieReminderCard: View {
    let model: HomeModel
    let reminder: AppNotification

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let text: NotificationText = model.notificationText(languageCode: localizer.language.code) {
            (key: LKey, arguments: [String]) in
            localizer.text(key, arguments: arguments)
        }
        let message: String = text.message(of: reminder)
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                CardHeading(localizer(.selfieVerification), systemImage: "person.crop.square.badge.camera")
                if !message.isEmpty {
                    Text(message)
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                MahamButton(localizer(.captureSelfie), systemImage: "camera", size: .key) {
                    Task {
                        await model.openSelfieReminder()
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
