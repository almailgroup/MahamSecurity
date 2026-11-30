import MahamFeatures
import SwiftUI

// HOW A FEATURE ADDS ITS SCREENS
//
// This file is the one place where destinations are mapped to screens. Both switches
// below are exhaustive on purpose (no `default`), so a new destination does not compile
// until it has a screen here.
//
// To replace a "not available yet" screen with the real one:
//   1. Put the screen's logic in MahamKit (`MahamFeatures/<Feature>/`, a view model with
//      tests) and its SwiftUI view in `Features/<Feature>/` in this target.
//   2. Change the destination's case below from `FeatureUnavailableView` to that view.
//
// To add a screen that is pushed from somewhere:
//   1. Add a case to `Route` (MahamFeatures/Navigation/Route.swift) carrying the typed
//      arguments the screen needs, for example `case employeeDetails(id: String)`.
//   2. Add the case to `RouteScreen` below, passing the arguments to the view.
//   3. Open it from any screen with `navigation.push(.employeeDetails(id: id))`, where
//      `navigation` is `@Environment(NavigationState.self)`; from outside the current
//      tab (a notification) with `navigation.open(_:in:)`. Go back with
//      `navigation.pop()` or the system back button.
//
// A screen is a plain view inside the tab's `NavigationStack`: it sets its own
// `.navigationTitle` and toolbar, takes shared state from the environment (`SessionStore`,
// `Localizer`, `MessageCenter`, `NavigationState`) and its repositories from
// `AppEnvironment`. It does not create a `NavigationStack` of its own. Sheets are
// presented by the screen that owns them, with `MahamSheet`.
//
// Permissions: a tab root is already guarded by `MainDestination.requirement` in
// `DestinationRoot`. A pushed screen that needs a permission checks
// `session.access.allows(...)` and shows `AccessDeniedView`.

/// The first screen of each bottom bar destination.
struct DestinationRootScreen: View {
    let destination: MainDestination

    var body: some View {
        switch destination {
        case .home:
            FeatureUnavailableView(title: destination.title)
        case .tasks:
            FeatureUnavailableView(title: destination.title)
        case .shift:
            FeatureUnavailableView(title: destination.title)
        case .shifting:
            FeatureUnavailableView(title: destination.title)
        case .instruction:
            FeatureUnavailableView(title: destination.title)
        case .setting:
            FeatureUnavailableView(title: destination.title)
        }
    }
}

/// The screen of each route that can be pushed on a destination.
struct RouteScreen: View {
    let route: Route

    var body: some View {
        switch route {
        case .profileMenu:
            FeatureUnavailableView()
        case .notifications:
            FeatureUnavailableView()
        case .sos:
            FeatureUnavailableView(title: .sos)
        case .twoFactorStatus:
            FeatureUnavailableView(title: .twoFactorAuthentication)
        case .language:
            FeatureUnavailableView(title: .language)
        case .changePassword:
            FeatureUnavailableView(title: .changePassword)
        }
    }
}
