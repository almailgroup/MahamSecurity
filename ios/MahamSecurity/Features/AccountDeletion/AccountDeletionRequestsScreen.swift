import MahamCore
import MahamFeatures
import SwiftUI

/// "Account Delete Request": the requests the signed-in user reviews, to read and, where
/// the user's step is open, to approve or reject.
struct AccountDeletionRequestsScreen: View {
    let requester: AccountType?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AccountDeletionListModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeAccountDeletionListModel(requester: requester)
                }
            }
    }

    private var title: String {
        if let model {
            return localizer.composed(model.title)
        }
        return localizer(.accountDeleteRequest)
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            AccountDeletionContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

/// The request whose details or reject sheet is open.
private struct AccountDeletionSheetRequest: Identifiable {
    enum Purpose {
        case details
        case reject
    }

    let id = UUID()
    let entry: AccountDeletionEntry
    let card: AccountDeletionCard
    let purpose: Purpose
}

private struct AccountDeletionContent: View {
    let model: AccountDeletionListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var sheet: AccountDeletionSheetRequest?
    @State private var confirmation: ConfirmationRequest?

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canView {
            list
                .searchable(
                    text: $searchText,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: Text(localizer(.search))
                )
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .mahamConfirmation($confirmation)
                .overlay {
                    if model.busyRequestID != nil {
                        BlockingLoaderView()
                    }
                }
                .sheet(item: $sheet) { (request: AccountDeletionSheetRequest) in
                    sheetContent(request)
                }
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private func sheetContent(_ request: AccountDeletionSheetRequest) -> some View {
        switch request.purpose {
        case .details:
            AccountDeletionDetailsSheet(card: request.card)
        case .reject:
            RejectReasonSheet(
                title: localizer(.rejectReason),
                fieldLabel: localizer(.rejectReason),
                prompt: localizer(.rejectReason),
                validate: { (reason: String) -> DisplayText? in AccountDeletionListModel.rejectionError(for: reason) },
                onSubmit: { (reason: String) in
                    sheet = nil
                    Task {
                        await model.reject(request.entry, reason: reason)
                    }
                }
            )
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noAccountDeletionRequestsFound),
            emptySystemImage: "person.crop.circle.badge.xmark",
            filtering: listFiltering
        ) { (entry: AccountDeletionEntry) in
            let card: AccountDeletionCard = model.card(for: entry)
            AccountDeletionCardView(
                card: card,
                onOpen: { sheet = AccountDeletionSheetRequest(entry: entry, card: card, purpose: .details) },
                onApprove: { askToApprove(entry) },
                onReject: { sheet = AccountDeletionSheetRequest(entry: entry, card: card, purpose: .reject) }
            )
        }
    }

    private func askToApprove(_ entry: AccountDeletionEntry) {
        confirmation = ConfirmationRequest(
            title: localizer(.approveRequestTitle),
            message: localizer(.accountDeleteRequestApproveDescription),
            confirmTitle: localizer(.approve)
        ) {
            Task {
                await model.approve(entry)
            }
        }
    }
}

/// One request: who asked, the site, when, how each review step stands and the reasons
/// given, with approve and reject while the viewer's step is open.
private struct AccountDeletionCardView: View {
    let card: AccountDeletionCard
    let onOpen: () -> Void
    let onApprove: () -> Void
    let onReject: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard(padding: 0) {
            VStack(alignment: .leading, spacing: 0) {
                Button(action: onOpen) {
                    summary
                        .padding(MahamSpacing.normal)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                if card.canDecide {
                    MahamRowDivider()
                    DecisionButtons(onApprove: onApprove, onReject: onReject)
                        .padding(MahamSpacing.normal)
                }
            }
        }
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            HStack(spacing: MahamSpacing.medium) {
                AvatarView(name: card.name)
                Text(card.name)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .lineLimit(2)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            if let siteName = card.siteName {
                InfoRow(localizer(.site), value: siteName, systemImage: "building.2")
            }
            InfoRow(localizer(.requestedOn), value: card.requestedText, systemImage: "calendar")
            AccountDeletionStatusRow(siteStatus: card.siteStatus, companyStatus: card.companyStatus)
            AccountDeletionReasons(reasons: card.reasons)
        }
    }
}

/// The site's and the company's step, side by side.
private struct AccountDeletionStatusRow: View {
    let siteStatus: AccountDeletionStepStatus?
    let companyStatus: AccountDeletionStepStatus

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            if let siteStatus {
                tile(localizer(.siteStatus), status: siteStatus)
            }
            tile(localizer(.companyStatus), status: companyStatus)
        }
    }

    private func tile(_ label: String, status: AccountDeletionStepStatus) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.caption.weight(.semibold))
                .foregroundStyle(MahamColor.textSecondary)
            StatusChip(localizer(status.title), tone: tone(of: status))
        }
        .padding(MahamSpacing.small)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }

    private func tone(of status: AccountDeletionStepStatus) -> StatusTone {
        switch status {
        case .pending: return .pending
        case .approved: return .success
        case .rejected: return .danger
        }
    }
}

/// The reasons given on a request, each in its own quiet box.
private struct AccountDeletionReasons: View {
    let reasons: [AccountDeletionCard.Reason]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ForEach(reasons) { (reason: AccountDeletionCard.Reason) in
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(reason.label))
                    .font(MahamFont.caption.weight(.semibold))
                    .foregroundStyle(MahamColor.textSecondary)
                Text(reason.text)
                    .font(MahamFont.caption.italic())
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(MahamSpacing.small)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        }
    }
}

/// A request in full.
private struct AccountDeletionDetailsSheet: View {
    let card: AccountDeletionCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.accountDeleteRequestDetails)) {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                InfoRow(localizer(.employeeNameTitle), value: card.name)
                if let siteName = card.siteName {
                    InfoRow(localizer(.site), value: siteName)
                }
                InfoRow(localizer(.requestedOn), value: card.requestedText)
                AccountDeletionStatusRow(siteStatus: card.siteStatus, companyStatus: card.companyStatus)
                AccountDeletionReasons(reasons: card.reasons)
            }
        }
    }
}

/// Approve above reject: full-width key buttons, the destructive one apart below in the
/// error colour.
struct DecisionButtons: View {
    let onApprove: () -> Void
    let onReject: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.large) {
            MahamButton(localizer(.approve), systemImage: "checkmark", size: .key, action: onApprove)
            MahamButton(localizer(.reject), systemImage: "xmark", kind: .secondary, size: .key, role: .destructive, action: onReject)
        }
    }
}

/// The reject sheet's one field.
enum RejectReasonField: Hashable, Sendable {
    case reason
}

/// Asks why a request is rejected. What the reason needs is the screen's rule; its
/// message shows once "Reject" was tried.
struct RejectReasonSheet<Header: View>: View {
    let title: String
    let fieldLabel: String
    let prompt: String
    let validate: (String) -> DisplayText?
    let onSubmit: (String) -> Void
    let header: Header

    @State private var reason: String = ""
    @State private var check: FormCheck<RejectReasonField> = FormCheck<RejectReasonField>()

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(
        title: String,
        fieldLabel: String,
        prompt: String,
        validate: @escaping (String) -> DisplayText?,
        onSubmit: @escaping (String) -> Void,
        @ViewBuilder header: () -> Header
    ) {
        self.title = title
        self.fieldLabel = fieldLabel
        self.prompt = prompt
        self.validate = validate
        self.onSubmit = onSubmit
        self.header = header()
    }

    var body: some View {
        MahamSheet(title, detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                header
                MahamTextArea(
                    fieldLabel,
                    text: $reason,
                    prompt: prompt,
                    error: localizer.text(check.shows(validate(reason))),
                    isRequired: true
                )
                .formField(RejectReasonField.reason)
                MahamButton(localizer(.reject), systemImage: "xmark", size: .key, role: .destructive) {
                    submit()
                }
                MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                    dismiss()
                }
            }
            .formCheckFeedback(check)
        }
    }

    private func submit() {
        guard check.attempt(FormCheck.failing((RejectReasonField.reason, validate(reason) != nil))) else { return }
        KeyboardControl.dismiss()
        onSubmit(reason.trimmingCharacters(in: .whitespacesAndNewlines))
    }
}

extension RejectReasonSheet where Header == EmptyView {
    init(
        title: String,
        fieldLabel: String,
        prompt: String,
        validate: @escaping (String) -> DisplayText?,
        onSubmit: @escaping (String) -> Void
    ) {
        self.init(title: title, fieldLabel: fieldLabel, prompt: prompt, validate: validate, onSubmit: onSubmit) {
            EmptyView()
        }
    }
}
