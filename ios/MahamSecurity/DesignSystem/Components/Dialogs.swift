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

extension View {
    /// Shows a confirmation dialog while the binding holds a request, and clears it when
    /// the user answers. The dialog is the system alert, so it is drawn in the current
    /// iOS style and reads correctly at every text size.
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
        modifier(ConfirmationModifier(request: request))
    }
}

private struct ConfirmationModifier: ViewModifier {
    @Binding var request: ConfirmationRequest?

    @Environment(Localizer.self) private var localizer

    func body(content: Content) -> some View {
        content.alert(
            request?.title ?? "",
            isPresented: isPresented,
            presenting: request,
            actions: { (current: ConfirmationRequest) in
                Button(current.confirmTitle, role: current.isDestructive ? .destructive : nil) {
                    current.onConfirm()
                }
                Button(localizer(.cancel), role: .cancel) {}
            },
            message: { (current: ConfirmationRequest) in
                if let message = current.message {
                    Text(message)
                }
            }
        )
    }

    private var isPresented: Binding<Bool> {
        Binding(
            get: { request != nil },
            set: { isShown in
                if !isShown { request = nil }
            }
        )
    }
}

/// The frame of a bottom sheet: a title, a close button, and scrolling content. Put it
/// inside `.sheet`:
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
                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                    }
                    .accessibilityLabel(localizer(.close))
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
