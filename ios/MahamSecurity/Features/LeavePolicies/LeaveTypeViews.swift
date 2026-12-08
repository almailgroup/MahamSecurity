import MahamCore
import MahamFeatures
import SwiftUI

/// A leave type's card, on the policy's details and on the new policy's form: the name
/// with its code and pay, its figures, its notice rules, and what `footer` adds.
struct LeaveTypeCardView<Footer: View>: View {
    let card: LeaveTypeCard
    /// The form shows whether the type is on; the details screen has its switch instead.
    var showsStatus: Bool = false
    let footer: Footer

    @State private var showsRules: Bool = false
    @Environment(Localizer.self) private var localizer

    init(card: LeaveTypeCard, showsStatus: Bool = false, @ViewBuilder footer: () -> Footer) {
        self.card = card
        self.showsStatus = showsStatus
        self.footer = footer()
    }

    var body: some View {
        MahamCard(padding: MahamSpacing.medium) {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                header
                Divider()
                ForEach(card.metrics) { (metric: LeaveTypeMetric) in
                    LeavePolicyFact(
                        title: localizer(metric.title),
                        value: localizer.composed(metric.value),
                        systemImage: Self.symbol(of: metric.id)
                    )
                }
                if !card.noticeRules.isEmpty {
                    rulesButton
                }
                footer
            }
        }
        .sheet(isPresented: $showsRules) {
            NoticeRulesSheet(name: card.name, rules: card.noticeRules)
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(card.name)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
            FlowingChips {
                if let code = card.code {
                    StatusChip(code, tone: .neutral)
                }
                StatusChip(localizer(card.payTitle), tone: card.isPaid ? .pending : .inProgress)
                if showsStatus {
                    StatusChip(localizer(card.isActive ? .active : .inactive), tone: card.isActive ? .success : .danger)
                }
            }
        }
    }

    /// "Notice rules:" with each rule; it opens the table of rules.
    private var rulesButton: some View {
        Button {
            showsRules = true
        } label: {
            HStack(spacing: MahamSpacing.small) {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    Label(localizer(.noticeRulesColon), systemImage: "list.bullet.rectangle")
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textPrimary)
                    FlowingChips {
                        ForEach(card.noticeRules) { (rule: LeaveNoticeRuleRow) in
                            StatusChip(localizer(rule.label), tone: .pending)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "chevron.forward")
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                    .flipsForRightToLeftLayoutDirection(true)
                    .accessibilityHidden(true)
            }
            .padding(MahamSpacing.medium)
            .frame(minHeight: MahamSize.listRow)
            .background(MahamColor.pending.opacity(0.08), in: RoundedRectangle(cornerRadius: MahamRadius.medium))
            .overlay {
                RoundedRectangle(cornerRadius: MahamRadius.medium)
                    .strokeBorder(MahamColor.pending.opacity(0.3))
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHint(localizer(.viewNoticeRulesFor, card.name))
    }

    nonisolated static func symbol(of metricID: String) -> String {
        switch metricID {
        case "perYear": return "calendar"
        case "eligible": return "hourglass"
        case "carry": return "arrow.uturn.forward"
        case "medical": return "cross.case"
        default: return "bell"
        }
    }
}

/// Chips that wrap onto more lines as the text grows.
struct FlowingChips<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: MahamSpacing.small) {
                content
            }
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                content
            }
        }
    }
}

/// "View notice rules — Annual": each rule's leave days beside the days of notice.
private struct NoticeRulesSheet: View {
    let name: String
    let rules: [LeaveNoticeRuleRow]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.viewNoticeRulesFor, name)) {
            VStack(spacing: 0) {
                row(localizer(.leaveDays), localizer(.applyBeforeDays), isHeader: true)
                ForEach(rules) { (rule: LeaveNoticeRuleRow) in
                    Divider()
                    row(rule.leaveDays, rule.applyBeforeDays, isHeader: false)
                }
            }
            .background(MahamColor.surfaceMuted, in: RoundedRectangle(cornerRadius: MahamRadius.medium))
            .overlay {
                RoundedRectangle(cornerRadius: MahamRadius.medium)
                    .strokeBorder(MahamColor.outline)
            }
        }
    }

    private func row(_ first: String, _ second: String, isHeader: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: MahamSpacing.medium) {
            Text(first)
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(second)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(isHeader ? MahamFont.label : MahamFont.bodyStrong)
        .foregroundStyle(isHeader ? MahamColor.textSecondary : MahamColor.textPrimary)
        .fixedSize(horizontal: false, vertical: true)
        .padding(MahamSpacing.medium)
        .frame(minHeight: MahamSize.control)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(isHeader ? .isHeader : [])
    }
}

/// What the leave type form is opened with, and what takes the finished type.
struct LeaveTypeFormRequest: Identifiable {
    let id = UUID()
    let model: LeaveTypeFormModel
    let onSubmit: (CompanyLeaveType) -> Void
}

/// "Add Leave Type" and "Edit Leave Type": the type's name, code and pay, its days, and
/// whether it needs a medical document or notice, with the notice rules.
struct LeaveTypeFormSheet: View {
    let request: LeaveTypeFormRequest

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?

    private var model: LeaveTypeFormModel { request.model }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                    basicInformation
                    allowances
                    requirements
                    if model.advanceNoticeRequired {
                        noticeRules
                    }
                }
                .padding(MahamSpacing.normal)
                .frame(maxWidth: MahamSize.readableWidth)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .formCheckFeedback(model.check)
            .background { MahamBackground() }
            .navigationTitle(localizer(model.title))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    MahamToolbarButton(localizer(.close), systemImage: "xmark") {
                        dismiss()
                    }
                }
            }
            .safeAreaInset(edge: .bottom) {
                MahamButton(localizer(model.submitTitle), systemImage: "checkmark", size: .key) {
                    KeyboardControl.dismiss()
                    if let leaveType = model.submit() {
                        dismiss()
                        request.onSubmit(leaveType)
                    }
                }
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: MahamSize.readableWidth)
            }
            .mahamConfirmation($confirmation)
        }
    }

    private var basicInformation: some View {
        LeaveTypeFormSection(title: localizer(.basicInformation)) {
            MahamTextField(
                localizer(.leaveName) + " *",
                text: Binding(get: { model.name }, set: { (text: String) in model.setName(text) }),
                prompt: localizer(.pleaseEnterSickLeave),
                error: localizer.text(model.nameError)
            )
            .textInputAutocapitalization(.words)
            .formField(LeaveTypeFormModel.Field.name)
            MahamTextField(
                localizer(.leaveCodeLettersOnly),
                text: Binding(get: { model.code }, set: { (text: String) in model.setCode(text) }),
                prompt: localizer(.pleaseEnterLeaveCode)
            )
            .textInputAutocapitalization(.characters)
            .autocorrectionDisabled()
            LabeledField(localizer(.paidUnpaid)) {
                MahamSegmentedPicker(
                    localizer(.paidUnpaid),
                    selection: Binding(get: { model.isPaid }, set: { (isPaid: Bool) in model.isPaid = isPaid }),
                    options: [true, false]
                ) { (isPaid: Bool) in
                    localizer(isPaid ? .paidLabel : .unpaidLabel)
                }
            }
        }
    }

    private var allowances: some View {
        LeaveTypeFormSection(title: localizer(.accrualAllowances)) {
            MahamTextField(
                localizer(.numberOfDaysPerYear) + " *",
                text: Binding(get: { model.daysPerYear }, set: { (text: String) in model.setDaysPerYear(text) }),
                prompt: localizer(.eg12),
                error: localizer.text(model.daysError)
            )
            .keyboardType(.numberPad)
            .formField(LeaveTypeFormModel.Field.daysPerYear)
            MahamTextField(
                localizer(.eligibleAfterDays),
                text: Binding(get: { model.eligibleAfterDays }, set: { (text: String) in model.setEligibleAfterDays(text) }),
                prompt: localizer(.eg90)
            )
            .keyboardType(.numberPad)
            MahamTextField(
                localizer(.carryForwardDays),
                text: Binding(get: { model.carryForwardDays }, set: { (text: String) in model.setCarryForwardDays(text) }),
                prompt: localizer(.eg5)
            )
            .keyboardType(.numberPad)
        }
    }

    private var requirements: some View {
        LeaveTypeFormSection(title: localizer(.rulesRequirements)) {
            yesNoField(
                localizer(.medicalDocumentRequired),
                isOn: Binding(get: { model.medicalDocumentRequired }, set: { (isOn: Bool) in model.medicalDocumentRequired = isOn })
            )
            yesNoField(
                localizer(.advanceNoticeRequired),
                isOn: Binding(get: { model.advanceNoticeRequired }, set: { (isOn: Bool) in model.advanceNoticeRequired = isOn })
            )
        }
    }

    private func yesNoField(_ title: String, isOn: Binding<Bool>) -> some View {
        LabeledField(title) {
            MahamSegmentedPicker(title, selection: isOn, options: [true, false]) { (value: Bool) in
                localizer(value ? .yesLabel : .noLabel)
            }
        }
    }

    private var noticeRules: some View {
        LeaveTypeFormSection(title: localizer(.noticeRules)) {
            ForEach(model.rules) { (rule: LeaveNoticeRuleInput) in
                NoticeRuleInputCard(
                    model: model,
                    number: (model.rules.firstIndex { (other: LeaveNoticeRuleInput) in other.id == rule.id } ?? 0) + 1,
                    rule: rule,
                    onRemove: { askToRemove(rule.id) }
                )
            }
            MahamButton(localizer(.addRule), systemImage: "plus", kind: .secondary) {
                model.addRule()
            }
        }
    }

    private func askToRemove(_ id: UUID) {
        KeyboardControl.dismiss()
        confirmation = ConfirmationRequest(
            title: localizer(.removeRule),
            message: localizer(.deleteDesc),
            confirmTitle: localizer(.remove),
            isDestructive: true
        ) {
            model.removeRule(id: id)
        }
    }
}

/// One notice rule of the form: its two numbers and the rule in words.
private struct NoticeRuleInputCard: View {
    let model: LeaveTypeFormModel
    let number: Int
    let rule: LeaveNoticeRuleInput
    let onRemove: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.noticeRuleCardTitle, String(number)))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            MahamTextField(
                localizer(.leaveDurationDays),
                text: Binding(get: { rule.leaveDays }, set: { (text: String) in model.setRuleLeaveDays(text, id: rule.id) }),
                prompt: localizer(.days)
            )
            .keyboardType(.numberPad)
            MahamTextField(
                localizer(.applyBeforeDays),
                text: Binding(get: { rule.applyBeforeDays }, set: { (text: String) in model.setRuleApplyBeforeDays(text, id: rule.id) }),
                prompt: localizer(.days)
            )
            .keyboardType(.numberPad)
            Label(localizer(rule.preview), systemImage: "info.circle")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            if model.canRemoveRules {
                MahamButton(localizer(.removeRule), systemImage: "trash", kind: .secondary, size: .compact, role: .destructive, action: onRemove)
            }
        }
        .padding(MahamSpacing.medium)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle(cornerRadius: MahamRadius.medium))
    }
}

/// A titled card of a leave policy form.
struct LeaveTypeFormSection<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(title)
                    .font(MahamFont.heading)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityAddTraits(.isHeader)
                Divider()
                content
            }
        }
    }
}
