import MahamCore
import MahamFeatures
import SwiftUI

/// "Bank Details" of a payroll month: the month's people with their bank account. People
/// whose payslip is not released yet are chosen, their details changed and saved together.
struct PayrollBankDetailsScreen: View {
    let period: PayrollMonth

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollBankDetailsModel?

    var body: some View {
        Group {
            if let model {
                PayrollBankDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.bankDetails))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollBankDetailsModel(period: period)
            }
        }
    }
}

/// "Bonus and Penalty Deductions" of a payroll month: the month's people with their bonus,
/// its note, their penalties and the pay that follows. People whose payslip is not released
/// yet are chosen and their bonus changed.
struct PayrollBonusScreen: View {
    let period: PayrollMonth

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PayrollBonusModel?

    var body: some View {
        Group {
            if let model {
                PayrollBonusContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.bonusAndPenaltyDeductions))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makePayrollBonusModel(period: period)
            }
        }
    }
}

// MARK: Bank details

private struct PayrollBankDetailsContent: View {
    let model: PayrollBankDetailsModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation
    @State private var searchText: String = ""

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canUse {
            ScrollViewReader { (proxy: ScrollViewProxy) in
                VStack(spacing: 0) {
                    if model.canSelectAll {
                        PayrollSelectAllRow(isAllSelected: model.isAllSelected) {
                            model.toggleAll()
                        }
                    }
                    PaginatedListView(
                        model.list,
                        emptyTitle: localizer(.noBankDetails),
                        emptyMessage: localizer(.noBankBonusDetailsDesc),
                        emptySystemImage: "building.columns",
                        filtering: listFiltering
                    ) { (person: PayrollPerson) in
                        let card: PayrollPersonCard = model.card(for: person)
                        PayrollEditorCard(
                            card: card,
                            imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                            isSelected: model.isSelected(person),
                            isHighlighted: false,
                            onToggle: { model.toggle(person) }
                        ) {
                            ForEach(PayrollBankField.allCases) { (field: PayrollBankField) in
                                bankField(field, of: person)
                            }
                        }
                        .id(person.id)
                    }
                }
                .onChange(of: model.focusedID) { _, newID in
                    guard let newID else { return }
                    withAnimation {
                        proxy.scrollTo(newID, anchor: .top)
                    }
                    model.focusHandled()
                }
            }
            // The row is brought into view above; this adds the warning tap of an
            // unfinished save, as on every form.
            .formCheckFeedback(model.check)
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
            .autocorrectionDisabled()
            .task(id: searchText) {
                await model.search(searchText)
            }
            .safeAreaInset(edge: .bottom) {
                if !model.selectedIDs.isEmpty {
                    BottomActionButton(
                        title: localizer(.save),
                        systemImage: "checkmark",
                        isLoading: model.isSaving,
                        isEnabled: model.canSave
                    ) {
                        Task {
                            await model.save()
                        }
                    }
                }
            }
            .overlay {
                if model.isSaving {
                    BlockingLoaderView()
                }
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func bankField(_ field: PayrollBankField, of person: PayrollPerson) -> some View {
        let binding: Binding<String> = Binding(
            get: { model.text(field, of: person) },
            set: { (text: String) in model.setText(text, for: field, of: person) }
        )
        return MahamTextField(
            localizer(field.title),
            text: binding,
            prompt: localizer(field.hint),
            error: localizer.text(model.error(for: field, of: person)),
            maxLength: field.maxLength
        )
        .textInputAutocapitalization(field == .swiftCode ? .characters : .words)
        .autocorrectionDisabled()
        .disabled(!model.isSelected(person))
    }
}

// MARK: Bonuses

private struct PayrollBonusContent: View {
    let model: PayrollBonusModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation
    @State private var searchText: String = ""

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        if model.canUse {
            ScrollViewReader { (proxy: ScrollViewProxy) in
                VStack(spacing: 0) {
                    header
                    PaginatedListView(
                        model.list,
                        emptyTitle: localizer(.noBonusDetails),
                        emptyMessage: localizer(.noBankBonusDetailsDesc),
                        emptySystemImage: "gift",
                        filtering: listFiltering
                    ) { (person: PayrollPerson) in
                        let card: PayrollPersonCard = model.card(for: person)
                        PayrollEditorCard(
                            card: card,
                            imageURL: app.configuration.mediaURL(forPath: card.profileImage),
                            isSelected: model.isSelected(person),
                            isHighlighted: model.highlightedID == person.id,
                            onToggle: { model.toggle(person) }
                        ) {
                            bonusFields(of: person)
                        }
                        .id(person.id)
                    }
                }
                .onChange(of: model.focusedID) { _, newID in
                    guard let newID else { return }
                    withAnimation {
                        proxy.scrollTo(newID, anchor: .top)
                    }
                    model.focusHandled()
                }
            }
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
            .autocorrectionDisabled()
            .task(id: searchText) {
                await model.search(searchText)
            }
            .onChange(of: model.searchRequest) { _, request in
                guard let request else { return }
                searchText = request
                model.searchRequestHandled()
            }
            .safeAreaInset(edge: .bottom) {
                if !model.selectedIDs.isEmpty {
                    BottomActionButton(
                        title: localizer(.save),
                        systemImage: "checkmark",
                        isLoading: model.isSaving,
                        isEnabled: model.canSave
                    ) {
                        Task {
                            await model.save()
                        }
                    }
                }
            }
            .overlay {
                if model.isSaving {
                    BlockingLoaderView()
                }
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.netPayHint))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            if !model.issues.isEmpty {
                PayrollBonusIssuesBanner(model: model)
            }
            if model.canSelectAll {
                PayrollSelectAllRow(isAllSelected: model.isAllSelected) {
                    model.toggleAll()
                }
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.top, MahamSpacing.small)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private func bonusFields(of person: PayrollPerson) -> some View {
        let isSelected: Bool = model.isSelected(person)
        MahamTextField(
            localizer(PayrollBonusField.bonus.title),
            text: binding(.bonus, of: person),
            prompt: localizer(PayrollBonusField.bonus.hint)
        )
        .keyboardType(.decimalPad)
        .disabled(!isSelected)
        MahamTextArea(
            localizer(PayrollBonusField.note.title),
            text: binding(.note, of: person),
            prompt: localizer(PayrollBonusField.note.hint),
            error: localizer.text(model.noteError(of: person)),
            maxLength: PayrollBonusField.note.maxLength
        )
        .disabled(!isSelected)
        PayrollAmountRow(title: localizer(.penaltyDeduction), value: model.penaltyText(of: person), isEmphasized: false)
        PayrollAmountRow(title: localizer(.netPay), value: model.netPayText(of: person), isEmphasized: true)
    }

    private func binding(_ field: PayrollBonusField, of person: PayrollPerson) -> Binding<String> {
        Binding(
            get: { model.text(field, of: person) },
            set: { (text: String) in model.setText(text, for: field, of: person) }
        )
    }
}

/// The people whose bonus has no note, each a button that brings their row into view.
private struct PayrollBonusIssuesBanner: View {
    let model: PayrollBonusModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Label(localizer(.bonusNoteIssuesSummary, String(model.issues.count)), systemImage: "exclamationmark.circle.fill")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.error)
                .fixedSize(horizontal: false, vertical: true)
            VStack(spacing: MahamSpacing.betweenButtons) {
                ForEach(model.issues) { (issue: PayrollBonusIssue) in
                    MahamButton(issue.name, systemImage: "person.crop.circle.badge.exclamationmark", kind: .secondary, size: .compact) {
                        model.focus(issue)
                    }
                }
                MahamButton(localizer(.bonusNoteIssuesDismiss), kind: .secondary, size: .compact) {
                    model.dismissIssues()
                }
            }
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.error.opacity(0.08), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.error.opacity(0.35), lineWidth: 1)
        }
    }
}

// MARK: Shared parts

/// "Select All" over the people who can still be chosen.
private struct PayrollSelectAllRow: View {
    let isAllSelected: Bool
    let onToggle: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Toggle(isOn: Binding(get: { isAllSelected }, set: { (_: Bool) in onToggle() })) {
            Text(localizer(.selectAll))
        }
        .toggleStyle(MahamCheckboxToggleStyle())
        .padding(.horizontal, MahamSpacing.normal)
        .frame(maxWidth: MahamSize.readableWidth)
        .frame(maxWidth: .infinity)
    }
}

/// A person of the month with their fields: a tick box while their payslip is not
/// released, else "Payslip Released" and the fields stay as they are.
private struct PayrollEditorCard<Fields: View>: View {
    let card: PayrollPersonCard
    let imageURL: URL?
    let isSelected: Bool
    let isHighlighted: Bool
    let onToggle: () -> Void
    @ViewBuilder let fields: () -> Fields

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                PayrollPersonHeader(
                    name: card.name,
                    detail: card.email,
                    imageURL: imageURL,
                    trailing: card.typeTitle.map { (key: LKey) in localizer(key) }
                )
                .opacity(card.isReleased ? 0.6 : 1)
                if card.isReleased {
                    StatusChip(localizer(.payslipReleased), tone: .neutral, systemImage: "checkmark.seal")
                } else {
                    Toggle(isOn: Binding(get: { isSelected }, set: { (_: Bool) in onToggle() })) {
                        Text(localizer(.select))
                    }
                    .toggleStyle(MahamCheckboxToggleStyle())
                    .accessibilityLabel(localizer(.select) + ", " + card.name)
                }
                fields()
            }
        }
        .overlay {
            if isHighlighted {
                RoundedRectangle.mahamRounded(MahamRadius.normal)
                    .strokeBorder(MahamColor.error, lineWidth: 2)
            }
        }
    }
}

/// An amount under the bonus fields, the net pay in bold.
private struct PayrollAmountRow: View {
    let title: String
    let value: String
    let isEmphasized: Bool

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.small) {
            Text(title)
                .font(isEmphasized ? MahamFont.bodyStrong : MahamFont.label)
                .foregroundStyle(isEmphasized ? MahamColor.textPrimary : MahamColor.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(value)
                .font(isEmphasized ? MahamFont.bodyStrong : MahamFont.body)
                .foregroundStyle(isEmphasized ? MahamColor.brandText : MahamColor.textPrimary)
                .multilineTextAlignment(.trailing)
        }
        .accessibilityElement(children: .combine)
    }
}
