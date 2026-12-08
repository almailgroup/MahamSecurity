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
/// The bar stays as it is while a screen scrolls: it never shrinks out of the way, so a
/// guard always finds it in the same place. Switching to another destination with the bar
/// gives a light selection tap; tapping the selected item again, or the app changing the
/// destination by itself (a notification opening a screen), does not.
///
/// The worked time is shown only on Home's attendance card: a floating copy above the bar
/// covered the tiles and was one more thing for a guard to read.
struct MainTabView: View {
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
        .sensoryFeedback(SensoryFeedback.selection, trigger: navigation.barSwitchCount)
    }

    /// The tab view writes the binding only when the person taps a bar item.
    private var selection: Binding<MainDestination> {
        Binding(
            get: { navigation.selection },
            set: { (destination: MainDestination) in navigation.selectFromBar(destination) }
        )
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
