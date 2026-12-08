import Foundation
import Observation
import MahamCore

/// The state of the main shell: which bottom bar destinations exist, which one is selected,
/// and the stack of pushed screens of each. Plain data for the tab view and its navigation
/// stacks to bind to.
///
/// Unlike the Flutter shell, which rebuilds a tab on every switch and has one stack for the
/// whole app, each destination keeps its own stack while another one is selected.
@MainActor
@Observable
public final class NavigationState {
    public private(set) var accountType: AccountType = .unknown

    /// The selected destination. Bind the tab view's selection to it.
    public var selection: MainDestination = .home

    /// The pushed screens of each destination, root first. A destination without an entry
    /// shows its root screen.
    public var paths: [MainDestination: [Route]] = [:]

    /// How many times the person has switched to another destination with the bottom bar.
    /// The tab view plays its selection haptic when this changes, so the tap is felt only
    /// for the person's own switch: not when the selected item is tapped again, and not
    /// when the app changes the destination itself, as a notification does.
    public private(set) var barSwitchCount: Int = 0

    /// Hands a conversation to the chat screen that is open; true when it took it.
    @ObservationIgnored private var conversationTaker: (@MainActor (ChatOpenArguments) -> Bool)?

    public init() {}

    /// Lets a conversation opened from outside the stack go to the chat screen that is
    /// already open (see `open(_:in:)`).
    public func handConversations(to hub: ChatHub) {
        conversationTaker = { [weak hub] (arguments: ChatOpenArguments) -> Bool in
            hub?.openOnScreen(arguments) ?? false
        }
    }

    public var destinations: [MainDestination] {
        MainDestination.destinations(for: accountType)
    }

    /// Starts the shell for an account: Home selected and nothing pushed. Called at every
    /// sign-in and sign-out.
    public func start(for accountType: AccountType) {
        self.accountType = accountType
        selection = .home
        paths = [:]
    }

    /// Keeps this state in step with the session: the shell starts afresh whenever a user
    /// signs in, and is emptied when the session ends.
    public func follow(_ session: SessionStore) {
        session.onStateChange { [weak self, weak session] state in
            guard let self else { return }
            self.start(for: state == .signedIn ? session?.accountType ?? .unknown : .unknown)
        }
        start(for: session.state == .signedIn ? session.accountType : .unknown)
    }

    /// Selects a destination of the current bar. Selecting the one that is already selected
    /// returns it to its root screen.
    public func select(_ destination: MainDestination) {
        guard destinations.contains(destination) else { return }
        if selection == destination {
            popToRoot(destination)
        } else {
            selection = destination
        }
    }

    /// Selects a destination because the person tapped it in the bottom bar. It behaves as
    /// `select(_:)` and also counts a switch to another destination (`barSwitchCount`).
    public func selectFromBar(_ destination: MainDestination) {
        let previous: MainDestination = selection
        select(destination)
        if selection != previous {
            barSwitchCount += 1
        }
    }

    public func path(for destination: MainDestination) -> [Route] {
        paths[destination] ?? []
    }

    /// For a navigation stack's path binding.
    public func setPath(_ path: [Route], for destination: MainDestination) {
        paths[destination] = path.isEmpty ? nil : path
    }

    /// Pushes a screen on the selected destination.
    public func push(_ route: Route) {
        paths[selection, default: []].append(route)
    }

    /// Selects a destination and shows a screen on top of its root, replacing whatever was
    /// pushed there. For arriving from outside the current stack, such as a notification.
    ///
    /// A conversation opened while a chat screen is on a stack goes to that screen instead,
    /// which leaves the conversation it showed; the screen is shown with nothing above it.
    /// A new screen in its place would keep the old one's conversation joined, and a
    /// second chat screen on another destination would stay behind.
    public func open(_ route: Route, in destination: MainDestination) {
        guard destinations.contains(destination) else { return }
        if case .chatConversation(let arguments) = route, showOpenChat(handing: arguments) { return }
        selection = destination
        paths[destination] = [route]
    }

    /// The one chat screen on the stacks takes the conversation and is shown.
    private func showOpenChat(handing arguments: ChatOpenArguments) -> Bool {
        let holders = destinations.filter { (holder: MainDestination) -> Bool in
            path(for: holder).contains { $0.isChatScreen }
        }
        guard holders.count == 1, let holder = holders.first else { return false }
        let stack = path(for: holder)
        guard stack.filter({ $0.isChatScreen }).count == 1,
              let index = stack.firstIndex(where: { $0.isChatScreen }),
              conversationTaker?(arguments) == true else { return false }
        selection = holder
        paths[holder] = Array(stack.prefix(through: index))
        return true
    }

    /// Removes the top screen of the selected destination. Does nothing at the root.
    public func pop() {
        guard var path = paths[selection], !path.isEmpty else { return }
        path.removeLast()
        setPath(path, for: selection)
    }

    /// Whether a screen is still on one of the stacks: a screen that disappears while it
    /// is is only covered or on another destination, not taken off.
    public func isOnStack(_ route: Route) -> Bool {
        paths.values.contains { $0.contains(route) }
    }

    /// Returns a destination to its root screen; the selected one when none is given.
    public func popToRoot(_ destination: MainDestination? = nil) {
        paths[destination ?? selection] = nil
    }
}
