import MahamCore
import MahamFeatures
import SwiftUI

/// The Home destination. `HomeModel` decides what the signed-in account sees; this view
/// draws it under a header with the user, the notification bell and, for field staff, the
/// SOS button.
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
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    HomeProfileButton(
                        name: model.userName,
                        imageURL: app.configuration.mediaURL(forPath: model.profileImagePath),
                        action: { model.openProfile() }
                    )
                }
                ToolbarItem(placement: .topBarTrailing) {
                    HomeHeaderActions(model: model)
                }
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

/// The user's picture and name; opens the profile menu.
private struct HomeProfileButton: View {
    let name: String
    let imageURL: URL?
    let action: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: action) {
            HStack(spacing: MahamSpacing.small) {
                AvatarView(name: name, imageURL: imageURL, size: MahamSize.avatarSmall)
                Text(name)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(1)
            }
            .frame(minWidth: MahamSize.minimumTapTarget, minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(name)
        .accessibilityHint(localizer(.userProfile))
        .accessibilityAddTraits(.isButton)
    }
}

/// The bell with the unread count and, for guards and site supervisors, "SOS" in red with
/// its word. The bell is the one symbol everyone knows, and the bar has no room for a long
/// word beside the user's name, so it stands alone with its spoken label.
private struct HomeHeaderActions: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(spacing: MahamSpacing.betweenButtons) {
            Button {
                model.openNotifications()
            } label: {
                Image(systemName: "bell")
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.brandText)
                    .overlay(alignment: .topTrailing) {
                        if let badge = model.unreadBadge {
                            CountBadge(badge)
                                .scaleEffect(0.75)
                                .offset(x: 12, y: -10)
                        }
                    }
                    .frame(minWidth: MahamSize.minimumTapTarget, minHeight: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel(localizer(.notificationScreenTitle))
            .accessibilityValue(model.unreadBadge ?? "")

            if model.showsSOS {
                MahamToolbarButton(localizer(.sos), systemImage: MenuIcon.sos.symbolName, role: .destructive) {
                    model.openSOS()
                }
            }
        }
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

/// The sections of each account type's Home, in the Flutter app's order.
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
            HomeShortcutGrid(model: model, title: localizer(.mainFeatures))
            if model.showsAvailability {
                EmployeeAvailabilitySection(model: model)
            }
        case .siteSupervisor:
            HomeAttendanceCard(model: model)
            TodayScheduleCard(model: model)
            HomeCountCards(model: model)
            HomeShortcutGrid(model: model, title: localizer(.mainFeatures))
        case .guard:
            HomeAttendanceCard(model: model)
            HomeShortcutGrid(model: model, title: nil)
            TodayScheduleCard(model: model)
        case .none:
            EmptyView()
        }
    }
}
