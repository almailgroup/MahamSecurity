import MahamFeatures
import SwiftUI

/// A question the user must answer before something happens: "Sign out?", "Delete this
/// report?". Set one on a screen's state to ask it.
struct ConfirmationRequest: Identifiable {
    let id = UUID()
    let title: String
    let message: String?
    /// The text of the button that goes ahead, for example "Delete".
    let confirmTitle: String
    /// Marks the confirming button as destructive (red).
    let isDestructive: Bool
    let onConfirm: () -> Void

    init(
        title: String,
        message: String? = nil,
        confirmTitle: String,
        isDestructive: Bool = false,
        onConfirm: @escaping () -> Void
    ) {
        self.title = title
        self.message = message
        self.confirmTitle = confirmTitle
        self.isDestructive = isDestructive
        self.onConfirm = onConfirm
    }
}

/// One button of a dialog.
struct MahamDialogAction: Identifiable {
    enum Kind {
        /// The action the dialog is about, drawn as the main button.
        case primary
        /// One more choice beside the primary one, such as "Gallery" beside "Camera".
        case secondary
        /// An action that deletes, rejects or signs out: the main button in the error colour.
        case destructive
        /// The safe way out. It sits last, nearest the thumb, and pulling the dialog down
        /// does the same.
        case cancel
    }

    let id = UUID()
    /// The button's words; a cancel action without a title says "Cancel".
    let title: String?
    let kind: Kind
    let perform: () -> Void

    init(_ title: String?, kind: Kind = .primary, perform: @escaping () -> Void = {}) {
        self.title = title
        self.kind = kind
        self.perform = perform
    }

    /// "Cancel", which runs `perform` when chosen or when the dialog is pulled down.
    static func cancel(perform: @escaping () -> Void = {}) -> MahamDialogAction {
        MahamDialogAction(nil, kind: .cancel, perform: perform)
    }
}

/// What a dialog shows: a title, an optional message, and its buttons.
struct MahamDialogContent {
    let title: String
    let message: String?
    let actions: [MahamDialogAction]

    init(title: String, message: String? = nil, actions: [MahamDialogAction]) {
        self.title = title
        self.message = message
        self.actions = actions
    }
}

extension View {
    /// Shows a dialog while `isPresented` is true: a sheet that rises from the bottom with
    /// the title, the message, and the actions as stacked, full-width 64 point buttons,
    /// the safe one last where the thumb rests. It replaces the system alert, whose buttons
    /// are small and side by side. The chosen action runs when the dialog has closed, and
    /// `isPresented` is set back to false.
    ///
    /// ```swift
    /// .mahamDialog(localizer(.sos), isPresented: $showsInfo, message: localizer(.sosInfoDesc), actions: [
    ///     MahamDialogAction(localizer(.close))
    /// ])
    /// ```
    ///
    /// Without a cancel action the dialog cannot be pulled down: one of its buttons must be
    /// chosen, as with an alert.
    func mahamDialog(
        _ title: String,
        isPresented: Binding<Bool>,
        message: String? = nil,
        actions: [MahamDialogAction]
    ) -> some View {
        modifier(DialogPresenter(
            isRequested: isPresented.wrappedValue,
            makeContent: { MahamDialogContent(title: title, message: message, actions: actions) },
            onClosed: {
                if isPresented.wrappedValue {
                    isPresented.wrappedValue = false
                }
            }
        ))
    }

    /// Shows a dialog while `item` holds a value, built from that value, and clears it when
    /// the dialog closes.
    func mahamDialog<Item>(
        _ item: Binding<Item?>,
        content: @escaping (Item) -> MahamDialogContent
    ) -> some View {
        modifier(DialogPresenter(
            isRequested: item.wrappedValue != nil,
            makeContent: { item.wrappedValue.map(content) },
            onClosed: { item.wrappedValue = nil }
        ))
    }

    /// Shows a confirmation dialog while the binding holds a request, and clears it when
    /// the user answers: the confirming button (red when destructive) above "Cancel".
    ///
    /// ```swift
    /// @State private var confirmation: ConfirmationRequest?
    /// ...
    /// MahamButton(localizer(.logout), kind: .secondary, role: .destructive) {
    ///     confirmation = ConfirmationRequest(title: localizer(.areYouSure), confirmTitle: localizer(.logout), isDestructive: true) {
    ///         Task { await model.signOut() }
    ///     }
    /// }
    /// .mahamConfirmation($confirmation)
    /// ```
    func mahamConfirmation(_ request: Binding<ConfirmationRequest?>) -> some View {
        mahamDialog(request) { (current: ConfirmationRequest) in
            MahamDialogContent(
                title: current.title,
                message: current.message,
                actions: [
                    MahamDialogAction(
                        current.confirmTitle,
                        kind: current.isDestructive ? .destructive : .primary,
                        perform: current.onConfirm
                    ),
                    MahamDialogAction.cancel()
                ]
            )
        }
    }
}

/// The dialog as it was when it opened, so that it does not change while it closes.
private struct PresentedDialog: Identifiable {
    let id = UUID()
    let content: MahamDialogContent
}

/// Presents a dialog sheet in step with its owner's state. The sheet has a state of its
/// own, so it always closes when a button is chosen, whatever the owner's binding does.
private struct DialogPresenter: ViewModifier {
    let isRequested: Bool
    let makeContent: () -> MahamDialogContent?
    let onClosed: () -> Void

    @State private var presented: PresentedDialog?
    @State private var chosen: MahamDialogAction?
    @State private var cancelAction: MahamDialogAction?
    @State private var isClosedByOwner: Bool = false

    func body(content: Content) -> some View {
        content
            .onAppear {
                sync(isRequested)
            }
            .onChange(of: isRequested) { _, newValue in
                sync(newValue)
            }
            .sheet(item: $presented, onDismiss: finish) { (dialog: PresentedDialog) in
                MahamDialogSheet(content: dialog.content) { (action: MahamDialogAction) in
                    chosen = action
                    presented = nil
                }
                .interactiveDismissDisabled(cancelAction == nil)
            }
    }

    private func sync(_ requested: Bool) {
        if requested {
            guard presented == nil, let built = makeContent() else { return }
            isClosedByOwner = false
            cancelAction = built.actions.first { (action: MahamDialogAction) -> Bool in action.kind == .cancel }
            presented = PresentedDialog(content: built)
        } else if presented != nil {
            isClosedByOwner = true
            presented = nil
        }
    }

    /// Runs the chosen action once the sheet is gone, so that whatever it opens next is
    /// not refused for arriving during the dismissal. Pulling the sheet down chooses
    /// cancel.
    private func finish() {
        let action: MahamDialogAction? = isClosedByOwner ? nil : (chosen ?? cancelAction)
        chosen = nil
        cancelAction = nil
        isClosedByOwner = false
        action?.perform()
        onClosed()
    }
}

/// The dialog itself: a sheet just tall enough for its title, message and buttons.
private struct MahamDialogSheet: View {
    let content: MahamDialogContent
    let onChoose: (MahamDialogAction) -> Void

    @State private var contentHeight: CGFloat = 0
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.xLarge) {
                texts
                buttons
            }
            .padding(.horizontal, MahamSpacing.large)
            .padding(.top, MahamSpacing.xLarge)
            .padding(.bottom, MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
            .background {
                GeometryReader { (proxy: GeometryProxy) in
                    Color.clear
                        .onAppear {
                            contentHeight = proxy.size.height
                        }
                        .onChange(of: proxy.size.height) { _, newHeight in
                            contentHeight = newHeight
                        }
                }
            }
        }
        .presentationDetents(detents)
        .presentationDragIndicator(.visible)
    }

    private var texts: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(content.title)
                .font(MahamFont.title)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            if let message = content.message {
                Text(message)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var buttons: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            ForEach(orderedActions) { (action: MahamDialogAction) in
                button(for: action)
            }
        }
    }

    /// The safe choice last, nearest the thumb.
    private var orderedActions: [MahamDialogAction] {
        let others: [MahamDialogAction] = content.actions.filter { (action: MahamDialogAction) -> Bool in action.kind != .cancel }
        let safe: [MahamDialogAction] = content.actions.filter { (action: MahamDialogAction) -> Bool in action.kind == .cancel }
        return others + safe
    }

    private func button(for action: MahamDialogAction) -> some View {
        let title: String = action.title ?? localizer(.cancel)
        let kind: MahamButton.Kind = action.kind == .cancel || action.kind == .secondary ? .secondary : .primary
        let role: ButtonRole? = action.kind == .destructive ? .destructive : nil
        return MahamButton(title, kind: kind, size: .key, role: role) {
            onChoose(action)
        }
    }

    /// Just the height of the content once it is measured; the medium height before.
    private var detents: Set<PresentationDetent> {
        guard contentHeight > 0 else { return [.medium] }
        return [.height(contentHeight)]
    }
}

/// The frame of a bottom sheet: a title, a close button with its word, and scrolling
/// content. Put it inside `.sheet`:
///
/// ```swift
/// .sheet(isPresented: $showsFilters) {
///     MahamSheet(localizer(.filter)) {
///         FilterForm(model: model)
///     }
/// }
/// ```
///
/// The sheet keeps the system background, so on iOS 26 it is the system's glass sheet.
/// It opens at half height when its content fits and can be pulled to full height.
struct MahamSheet<Content: View>: View {
    private let title: String
    private let detents: Set<PresentationDetent>
    private let content: Content

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(
        _ title: String,
        detents: Set<PresentationDetent> = [.medium, .large],
        @ViewBuilder content: () -> Content
    ) {
        self.title = title
        self.detents = detents
        self.content = content()
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                content
                    .padding(MahamSpacing.normal)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    MahamToolbarButton(localizer(.close), systemImage: "xmark") {
                        dismiss()
                    }
                }
            }
        }
        .presentationDetents(detents)
        .presentationDragIndicator(.visible)
    }
}

/// The frame of an ordinary screen: content that scrolls over the brand background, with
/// the standard margins, and pull to refresh when a refresh action is given.
///
/// ```swift
/// MahamScreen(onRefresh: { await model.refresh() }) {
///     MahamCard { ... }
///     MahamCard { ... }
/// }
/// .navigationTitle(localizer(.settings))
/// ```
struct MahamScreen<Content: View>: View {
    private let spacing: CGFloat
    private let onRefresh: (@MainActor () async -> Void)?
    private let content: Content

    init(
        spacing: CGFloat = MahamSpacing.normal,
        onRefresh: (@MainActor () async -> Void)? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.spacing = spacing
        self.onRefresh = onRefresh
        self.content = content()
    }

    var body: some View {
        if let onRefresh {
            scroll.refreshable {
                await runDetached(onRefresh)
            }
        } else {
            scroll
        }
    }

    private var scroll: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: spacing) {
                content
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .background { MahamBackground() }
    }
}

/// Runs a refresh to its end even if SwiftUI cancels the gesture's own task, which it
/// does whenever the refreshed data redraws the list. Without this a refresh would
/// regularly end as a cancelled request.
@MainActor
func runDetached(_ operation: @escaping @MainActor () async -> Void) async {
    let task: Task<Void, Never> = Task { @MainActor in
        await operation()
    }
    await task.value
}
