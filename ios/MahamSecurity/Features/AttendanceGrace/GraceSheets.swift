import MahamCore
import MahamFeatures
import SwiftUI

/// The form a `GraceSheetRequest` asks for.
struct GraceSheetView: View {
    let request: GraceSheetRequest

    var body: some View {
        switch request.kind {
        case .minutes(let form):
            GraceMinutesSheet(form: form)
        case .group(let form):
            GraceGroupSheet(form: form)
        case .members(let form):
            GraceMembersSheet(form: form)
        }
    }
}

/// The frame of the grace forms: the fields scroll, "Save" stays at the bottom, "Close" at
/// the top. Messages show inside the sheet, which covers the screen's banner. "Save" is
/// disabled only without the update permission or while saving: an unfinished form shows
/// what is missing when it is tapped.
private struct GraceSheetFrame<Content: View>: View {
    private let title: String
    private let isSaving: Bool
    private let canSave: Bool
    private let onSave: () -> Void
    private let content: Content

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    init(
        title: String,
        isSaving: Bool,
        canSave: Bool,
        onSave: @escaping () -> Void,
        @ViewBuilder content: () -> Content
    ) {
        self.title = title
        self.isSaving = isSaving
        self.canSave = canSave
        self.onSave = onSave
        self.content = content()
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                    content
                }
                .padding(MahamSpacing.normal)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .scrollDismissesKeyboard(.interactively)
            .safeAreaInset(edge: .bottom) {
                MahamButton(localizer(.save), systemImage: "checkmark", size: .key, isLoading: isSaving, action: onSave)
                    .disabled(!canSave)
                    .padding(.horizontal, MahamSpacing.normal)
                    .padding(.vertical, MahamSpacing.small)
                    .background(.bar)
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
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .interactiveDismissDisabled(isSaving)
        .messageBanner()
    }
}

// MARK: Minutes

/// The late and early minutes of the company default or of one site, group or person.
private struct GraceMinutesSheet: View {
    let form: GraceMinutesFormModel

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        GraceSheetFrame(title: localizer(form.title), isSaving: form.isSaving, canSave: form.canSave, onSave: save) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                if form.asksTarget {
                    GraceTargetField(form: form)
                        .formField(GraceMinutesField.target)
                }
                MahamTextField(
                    localizer(.graceLateField),
                    text: Binding(get: { form.late }, set: { (text: String) in form.late = text }),
                    helper: localizer(.graceLateFieldHelp),
                    error: localizer.text(form.lateError),
                    systemImage: "clock"
                )
                .keyboardType(.numberPad)
                .formField(GraceMinutesField.late)
                MahamTextField(
                    localizer(.graceEarlyField),
                    text: Binding(get: { form.early }, set: { (text: String) in form.early = text }),
                    helper: localizer(.graceEarlyFieldHelp),
                    error: localizer.text(form.earlyError),
                    systemImage: "clock"
                )
                .keyboardType(.numberPad)
                .formField(GraceMinutesField.early)
            }
            .formCheckFeedback(form.check)
        }
        .task {
            await form.start()
        }
    }

    private func save() {
        KeyboardControl.dismiss()
        Task {
            if await form.save() {
                dismiss()
            }
        }
    }
}

/// The site, group or person a new override is for.
private struct GraceTargetField: View {
    let form: GraceMinutesFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer.composed(form.targetFieldTitle) + " *", error: localizer.text(form.targetError)) {
            switch form.targetsPhase {
            case .idle, .loading:
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            case .failed(let summary):
                ErrorStateView(summary) {
                    Task { await form.loadTargets() }
                }
            case .loaded:
                NavigationLink {
                    OptionListScreen(
                        title: localizer.composed(form.targetFieldTitle),
                        options: choices,
                        selectedID: form.target?.id,
                        emptyTitle: localizer(.noDataFound)
                    ) { (id: String?) in
                        form.chooseTarget(id: id)
                    }
                } label: {
                    FieldValueLabel(text: form.target?.name, placeholder: localizer.composed(form.targetFieldTitle))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var choices: [OptionChoice] {
        form.targetOptions.map { (option: GraceOption) in OptionChoice(id: option.id, label: option.label) }
    }
}

// MARK: Group

/// Creating or renaming a group.
private struct GraceGroupSheet: View {
    let form: GraceGroupFormModel

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        GraceSheetFrame(title: localizer(form.title), isSaving: form.isSaving, canSave: form.canSave, onSave: save) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextField(
                    localizer(.graceGroupName) + " *",
                    text: Binding(get: { form.name }, set: { (text: String) in form.name = text }),
                    prompt: localizer(.graceGroupNameHint),
                    error: localizer.text(form.nameError),
                    maxLength: GraceGroupFormModel.nameMaxLength
                )
                .textInputAutocapitalization(.words)
                .formField(GraceGroupField.name)
                MahamTextArea(
                    localizer(.graceDescriptionOptional),
                    text: Binding(get: { form.details }, set: { (text: String) in form.details = text }),
                    prompt: localizer(.graceGroupDescriptionHint),
                    error: localizer.text(form.detailsError),
                    maxLength: GraceGroupFormModel.descriptionMaxLength
                )
                .textInputAutocapitalization(.sentences)
                .formField(GraceGroupField.details)
            }
            .formCheckFeedback(form.check)
        }
    }

    private func save() {
        KeyboardControl.dismiss()
        Task {
            if await form.save() {
                dismiss()
            }
        }
    }
}

// MARK: Members

/// Ticking a group's members. People in another group are listed last, with that group's
/// name, and cannot be ticked.
private struct GraceMembersSheet: View {
    let form: GraceGroupMembersModel

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        GraceSheetFrame(title: localizer(form.title), isSaving: form.isSaving, canSave: form.canSave, onSave: save) {
            content
        }
        .task {
            await form.start()
        }
        .task(id: form.searchText) {
            await form.applySearch()
        }
        .onChange(of: form.shouldClose) { (_: Bool, shouldClose: Bool) in
            if shouldClose {
                dismiss()
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch form.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary)
        case .loaded:
            StatusChip(localizer(form.selectedCountText), tone: .info, systemImage: "checkmark.square.fill")
            GraceInfoNote(text: localizer(form.note))
            MahamTextField(
                localizer(.search),
                text: Binding(get: { form.searchText }, set: { (text: String) in form.searchText = text }),
                prompt: localizer(form.searchPrompt),
                systemImage: "magnifyingglass"
            )
            .submitLabel(.search)
            .autocorrectionDisabled()
            GraceMemberList(form: form)
            footer
        }
    }

    @ViewBuilder
    private var footer: some View {
        if form.isLoadingMore {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                .accessibilityLabel(localizer(.loading))
        } else if form.canLoadMore {
            MahamButton(localizer(.graceLoadMore), systemImage: "arrow.down.circle", kind: .secondary, size: .compact) {
                Task { await form.loadMore() }
            }
        }
    }

    private func save() {
        KeyboardControl.dismiss()
        Task {
            if await form.save() {
                dismiss()
            }
        }
    }
}

private struct GraceMemberList: View {
    let form: GraceGroupMembersModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let rows: [GraceMemberRow] = form.rows
        if rows.isEmpty {
            EmptyStateView(title: localizer(.noDataFound), systemImage: "person.2.slash")
        } else {
            MahamCard(padding: 0) {
                LazyVStack(spacing: 0) {
                    ForEach(rows) { (row: GraceMemberRow) in
                        GraceMemberRowView(row: row) {
                            form.toggle(row.id)
                        }
                        if row.id != rows.last?.id {
                            MahamRowDivider()
                                .padding(.leading, MahamSpacing.normal)
                        }
                    }
                }
            }
        }
    }
}

/// One person: the whole row ticks them. Someone in another group shows a lock instead of
/// the box and cannot be ticked.
private struct GraceMemberRowView: View {
    let row: GraceMemberRow
    let onToggle: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button(action: onToggle) {
            HStack(spacing: MahamSpacing.medium) {
                MahamRowSymbol(symbol, tint: row.isSelected ? MahamColor.brandText : MahamColor.textSecondary)
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Text(row.name)
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                    if let subtitle = localizer.text(row.subtitle) {
                        Text(subtitle)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(minHeight: MahamSize.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(row.isBlocked)
        .accessibilityAddTraits(row.isSelected ? .isSelected : [])
    }

    private var symbol: String {
        if row.isBlocked { return "lock.fill" }
        return row.isSelected ? "checkmark.square.fill" : "square"
    }
}
