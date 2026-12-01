import MahamFeatures
import SwiftUI

/// The main shell: the bottom bar of the signed-in account type, with one navigation
/// stack per destination.
///
/// The bar is the system tab bar, left to draw itself: Liquid Glass on iOS 26, the
/// standard bar before. Which destinations it shows, which one is selected and what is
/// pushed on each are all in `NavigationState`; this view only binds to it. Each
/// destination keeps its stack while another one is selected, and tapping the selected
/// destination again returns it to its first screen.
///
/// While the user is checked in, iOS 26 shows the running count of worked time above the
/// bar.
struct MainTabView: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        TabView(selection: selection) {
            ForEach(navigation.destinations) { (destination: MainDestination) in
                DestinationStack(destination: destination)
                    .tabItem {
                        Label(localizer(destination.title), systemImage: destination.symbolName)
                    }
                    .tag(destination)
            }
        }
        .mahamTabBarMinimizesOnScroll()
        .mahamTabAccessory(isShown: app.home.isCheckedIn) {
            ShiftTimerAccessory(model: app.home)
        }
    }

    private var selection: Binding<MainDestination> {
        Binding(
            get: { navigation.selection },
            set: { (destination: MainDestination) in navigation.select(destination) }
        )
    }
}

/// The worked time of the visit that is open, counting up every second.
private struct ShiftTimerAccessory: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        TimelineView(.periodic(from: Date(), by: 1)) { context in
            HStack(spacing: MahamSpacing.small) {
                Image(systemName: "clock.fill")
                    .foregroundStyle(MahamColor.success)
                    .accessibilityHidden(true)
                Text(localizer(.totalHours))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .lineLimit(1)
                Text(model.workedText(at: context.date))
                    .font(MahamFont.bodyStrong)
                    .monospacedDigit()
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(1)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .combine)
        }
    }
}

/// One destination: its first screen and whatever is pushed on top of it.
private struct DestinationStack: View {
    let destination: MainDestination

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        NavigationStack(path: path) {
            DestinationRoot(destination: destination)
                .navigationDestination(for: Route.self) { (route: Route) in
                    RouteScreen(route: route)
                        .toolbar(ShellPolicy.tabBarOnPushedScreens, for: .tabBar)
                }
        }
    }

    private var path: Binding<[Route]> {
        Binding(
            get: { navigation.path(for: destination) },
            set: { (routes: [Route]) in navigation.setPath(routes, for: destination) }
        )
    }
}

/// A destination's first screen, or the access-denied view when a Company role's
/// permissions do not include it. The bar item itself is always shown, as in the Flutter
/// app.
///
/// Home is the exception: it refuses a staff member without the dashboard permission by
/// itself, because its header (profile, notifications) must stay reachable.
private struct DestinationRoot: View {
    let destination: MainDestination

    @Environment(SessionStore.self) private var session
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if destination == .home || session.access.allows(destination.requirement) {
            DestinationRootScreen(destination: destination)
        } else {
            AccessDeniedView(goBack: goBack)
                .navigationTitle(localizer(destination.title))
                .navigationBarTitleDisplayMode(.inline)
        }
    }

    /// "Go back" leads to Home; on Home itself there is nowhere to go.
    private var goBack: (() -> Void)? {
        guard destination != .home else { return nil }
        return { navigation.select(.home) }
    }
}

/// Decisions about the shell that the product owner may want to revisit, in one place.
enum ShellPolicy {
    /// Pushed screens cover the bottom bar, as in the Flutter app, where every screen
    /// outside the four tabs is a full page. Set to `.automatic` for the iOS default,
    /// which keeps the bar visible on pushed screens.
    static let tabBarOnPushedScreens: Visibility = .hidden
}

extension MainDestination {
    /// The SF Symbol of the bar item. The system draws the filled variant by itself for
    /// the selected item.
    var symbolName: String {
        switch self {
        case .home: return "house"
        case .tasks: return "checklist"
        case .shift: return "calendar.badge.clock"
        case .shifting: return "clock.arrow.2.circlepath"
        case .instruction: return "doc.text"
        case .setting: return "gearshape"
        }
    }
}
