import MahamCore
import MahamFeatures
import SwiftUI

/// One penalty: the person and the site, the status, who raised it, the option, the two
/// amounts, the days, and the decisions a reviewer may take.
struct PenaltyCardView: View {
    let card: PenaltyCard
    let onOpen: () -> Void
    let onDecide: (PenaltyDecisionRequest.Kind) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Button(action: onOpen) {
                    PenaltyCardSummary(card: card)
                }
                .buttonStyle(.plain)
                if !actions.isEmpty {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var actions: [TaskActionItem] {
        if card.showsReview {
            return [
                TaskActionItem(id: "reject", title: localizer(.reject), tint: .danger, perform: { onDecide(.reject) }),
                TaskActionItem(id: "approve", title: localizer(.approve), tint: .hex(TaskColors.green), perform: { onDecide(.approve) }),
            ]
        }
        if card.showsRevoke {
            return [TaskActionItem(id: "revoke", title: localizer(.revoke).uppercased(), tint: .danger, perform: { onDecide(.revoke) })]
        }
        return []
    }
}

private struct PenaltyCardSummary: View {
    let card: PenaltyCard

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                AvatarView(name: card.personName, imageURL: app.configuration.mediaURL(forPath: card.profileImage), size: 48)
                VStack(alignment: .leading, spacing: 2) {
                    Text(card.personName)
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.textPrimary)
                    Text(card.siteName)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                TaskBadge(text: localizer(card.statusTitle), tint: card.statusTint)
            }
            Text(localizer(.createdBy, card.createdBy))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
            if let optionName = card.optionName {
                InfoRow(localizer(.penaltyOption), value: optionName)
            }
            PenaltyAmountTiles(amount: card.amountText, approvedAmount: card.approvedAmountText)
            PenaltyCardDates(card: card)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(Rectangle())
    }
}

/// The amount raised and the amount the company approved, side by side when they fit.
private struct PenaltyAmountTiles: View {
    let amount: String
    let approvedAmount: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.small) {
                tiles
            }
            VStack(spacing: MahamSpacing.small) {
                tiles
            }
        }
    }

    @ViewBuilder
    private var tiles: some View {
        PenaltyAmountTile(label: localizer(.penaltyAmountLabel), value: amount)
        PenaltyAmountTile(label: localizer(.penaltyCompanyApprovedAmount), value: approvedAmount)
    }
}

private struct PenaltyAmountTile: View {
    let label: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label)
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            Text(value)
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
        }
        .padding(.horizontal, MahamSpacing.small)
        .padding(.vertical, MahamSpacing.xSmall)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
        .accessibilityElement(children: .combine)
    }
}

private struct PenaltyCardDates: View {
    let card: PenaltyCard

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack {
                dateText
                Spacer(minLength: MahamSpacing.small)
                createdText
            }
            VStack(alignment: .leading, spacing: 2) {
                dateText
                createdText
            }
        }
        .font(MahamFont.caption)
        .foregroundStyle(MahamColor.textSecondary)
    }

    private var dateText: some View {
        Text(localizer(.date) + ": " + card.dateText)
    }

    private var createdText: some View {
        Text(localizer(.createdAt) + ": " + card.createdText)
    }
}

// MARK: - Decisions

/// Approve, reject or revoke one penalty.
struct PenaltyDecisionSheet: View {
    let request: PenaltyDecisionRequest
    let makeRevokeModel: () -> PenaltyRevokeModel
    let onApprove: (Double) -> Void
    let onReject: (String) -> Void
    let onRevoked: () -> Void

    var body: some View {
        switch request.kind {
        case .approve:
            PenaltyApproveSheet(penalty: request.penalty, onSubmit: onApprove)
        case .reject:
            PenaltyRejectSheet(onSubmit: onReject)
        case .revoke:
            PenaltyRevokeSheet(model: makeRevokeModel(), onDone: onRevoked)
        }
    }
}

/// "Company Approved Amount", which starts on the amount the penalty was raised with.
private struct PenaltyApproveSheet: View {
    let onSubmit: (Double) -> Void

    @State private var draft: PenaltyApprovalDraft
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(penalty: Penalty, onSubmit: @escaping (Double) -> Void) {
        self.onSubmit = onSubmit
        _draft = State(initialValue: PenaltyApprovalDraft(penalty: penalty))
    }

    var body: some View {
        MahamSheet(localizer(.approve)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextField(
                    localizer(.penaltyCompanyApprovedAmount),
                    text: amount,
                    error: localizer.text(draft.amountError)
                )
                .keyboardType(.decimalPad)
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.yesLabel), systemImage: "checkmark", size: .key, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                }
            }
        }
    }

    private var amount: Binding<String> {
        Binding(
            get: { draft.amount },
            set: { (text: String) in draft.setAmount(text) }
        )
    }

    private func submit() {
        guard let value = draft.validate() else { return }
        onSubmit(value)
    }
}

/// "Reject Reason", which is required.
private struct PenaltyRejectSheet: View {
    let onSubmit: (String) -> Void

    @State private var draft: PenaltyRejectionDraft = PenaltyRejectionDraft()
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.reject)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextArea(
                    localizer(.rejectReason),
                    text: $draft.reason,
                    prompt: localizer(.enterRejectReason),
                    error: localizer.text(draft.reasonError)
                )
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.yesLabel), systemImage: "checkmark", size: .key, role: .destructive, action: submit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                }
            }
        }
    }

    private func submit() {
        guard let reason = draft.validate() else { return }
        onSubmit(reason)
    }
}

// MARK: - Filter

/// The penalty filters: a site and a site supervisor for the company side, the status and
/// the days.
struct PenaltyFilterSheet: View {
    let onApply: (PenaltyFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: PenaltyFilterDraft
    @Environment(Localizer.self) private var localizer

    init(draft: PenaltyFilterDraft, onApply: @escaping (PenaltyFilterDraft) -> Void, onClear: @escaping () -> Void) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.penalties) + " " + localizer(.filter))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                if draft.showsSiteFilters {
                    siteField
                    if draft.showsSiteSupervisorFilter {
                        supervisorField
                    }
                }
                TaskMenuPicker(
                    localizer(.status),
                    selection: $draft.status,
                    choices: PenaltyFilters.statuses,
                    allTitle: localizer(.all)
                ) { (status: PenaltyStatus) in localizer(status.title) }
                TaskDateRangeFields(dates: $draft.dates)
                FilterSheetActions(canClear: draft.dates.canClear, onApply: { onApply(draft) }, onClear: onClear)
            }
        }
    }

    private var siteField: some View {
        PenaltyPickerField(
            title: localizer(.selectSiteManagement),
            value: draft.site?.shortLabel,
            kind: .site,
            selectedID: draft.site?.id,
            onSelect: { (choice: PenaltyPickerChoice) in
                draft.selectSite(SiteOption(id: choice.id, name: choice.name))
            },
            onClear: { draft.selectSite(nil) }
        )
    }

    private var supervisorField: some View {
        PenaltyPickerField(
            title: localizer(.selectSiteSupervisor),
            value: draft.siteSupervisor?.name,
            kind: .person(.siteSupervisors, siteID: draft.site?.id, checksPermission: false),
            selectedID: draft.siteSupervisor?.id,
            onSelect: { (choice: PenaltyPickerChoice) in
                draft.selectSiteSupervisor(PenaltyPerson(id: choice.id, name: choice.name))
            },
            onClear: { draft.selectSiteSupervisor(nil) }
        )
    }
}

/// A field that opens a searchable picker, with a button that empties it once filled.
struct PenaltyPickerField: View {
    let title: String
    let value: String?
    let kind: PenaltyPickerModel.Kind
    let selectedID: String?
    let onSelect: (PenaltyPickerChoice) -> Void
    var onClear: (() -> Void)?
    var error: String?

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(title) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                HStack(spacing: MahamSpacing.small) {
                    NavigationLink {
                        PenaltyPickerScreen(kind: kind, selectedID: selectedID, onSelect: onSelect)
                    } label: {
                        FieldValueLabel(text: value, placeholder: title)
                    }
                    .buttonStyle(.plain)
                    if value != nil, let onClear {
                        Button(action: onClear) {
                            Image(systemName: "xmark.circle.fill")
                                .foregroundStyle(MahamColor.textSecondary)
                                .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(localizer(.clear))
                    }
                }
                if let error {
                    FieldErrorText(text: error)
                }
            }
        }
    }
}

/// Active sites, or active people of a site, searched on the server; a tap chooses one
/// and goes back.
struct PenaltyPickerScreen: View {
    let kind: PenaltyPickerModel.Kind
    let selectedID: String?
    let onSelect: (PenaltyPickerChoice) -> Void

    @Environment(AppEnvironment.self) private var app
    @State private var model: PenaltyPickerModel?

    var body: some View {
        Group {
            if let model {
                PenaltyPickerList(model: model, onSelect: onSelect)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makePenaltyPickerModel(kind: kind, selectedID: selectedID)
            }
        }
    }
}

private struct PenaltyPickerList: View {
    let model: PenaltyPickerModel
    let onSelect: (PenaltyPickerChoice) -> Void

    @State private var query: String = ""
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        List {
            ForEach(model.choices) { (choice: PenaltyPickerChoice) in
                Button {
                    onSelect(choice)
                    dismiss()
                } label: {
                    row(choice)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(choice.id == model.selectedID ? .isSelected : [])
            }
        }
        .listStyle(.plain)
        .overlay {
            if model.isLoading {
                ProgressView()
                    .accessibilityLabel(localizer(.loading))
            } else if model.choices.isEmpty {
                EmptyStateView(title: localizer(model.emptyTitle))
            }
        }
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.searchHere)))
        .autocorrectionDisabled()
        .task(id: query) {
            await model.search(query)
        }
        .task {
            await model.start()
        }
        .navigationTitle(localizer(model.title))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func row(_ choice: PenaltyPickerChoice) -> some View {
        HStack(spacing: MahamSpacing.medium) {
            Text(choice.label)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "checkmark")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.brand)
                .opacity(choice.id == model.selectedID ? 1 : 0)
                .accessibilityHidden(true)
        }
        .frame(minHeight: MahamSize.minimumTapTarget)
        .contentShape(Rectangle())
    }
}
