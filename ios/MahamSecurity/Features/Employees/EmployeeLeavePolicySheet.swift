import MahamCore
import MahamFeatures
import SwiftUI

/// "Change Leave Policy": the employee's balances now, the days each type of the new
/// policy gives, which can be changed, and the types the new policy drops. The sheet
/// closes once the server has moved the employee.
struct EmployeeLeavePolicyChangeSheet: View {
    let model: EmployeeLeavePolicyChangeModel

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.changeLeavePolicy), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.large) {
                Text(localizer(model.description))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                currentBalances
                newAllocations
                if !model.removedRows.isEmpty {
                    removedTypes
                }
                buttons
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isConfirming)
        .onChange(of: model.isConfirmed) { _, isConfirmed in
            if isConfirmed {
                dismiss()
            }
        }
    }

    private var currentBalances: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            heading(localizer(.currentBalances))
            if model.currentRows.isEmpty {
                Text(localizer(.noLeaveBalancesFound))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            } else {
                ForEach(model.currentRows) { (row: LeavePolicyBalanceRow) in
                    LeavePolicyBalanceRowView(row: row)
                }
            }
        }
    }

    private var newAllocations: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            heading(localizer(.newAllocations))
            ForEach(model.allocations) { (row: LeavePolicyAllocationRow) in
                MahamTextField(
                    allocationLabel(row),
                    text: days(for: row.code),
                    prompt: localizer(.allocatedDays),
                    error: localizer.text(model.daysError(for: row.code))
                )
                .keyboardType(.decimalPad)
                .formField(row.code)
            }
        }
    }

    private var removedTypes: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            heading(localizer(.removedFromNewPolicy))
            Text(localizer(.removedFromNewPolicyDesc))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            ForEach(model.removedRows) { (row: LeavePolicyBalanceRow) in
                LeavePolicyBalanceRowView(row: row)
            }
        }
    }

    private var buttons: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.confirmPolicyChange), systemImage: "checkmark", size: .key, isLoading: model.isConfirming) {
                KeyboardControl.dismiss()
                Task {
                    await model.confirm()
                }
            }
            .disabled(!model.isConfirmAvailable)
            MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                dismiss()
            }
            .disabled(model.isConfirming)
        }
        .padding(.top, MahamSpacing.small)
    }

    private func heading(_ title: String) -> some View {
        Text(title)
            .font(MahamFont.bodyStrong)
            .foregroundStyle(MahamColor.textPrimary)
            .accessibilityAddTraits(.isHeader)
    }

    /// The type's name and code, with whether it is paid when the policy says.
    private func allocationLabel(_ row: LeavePolicyAllocationRow) -> String {
        var label: String = row.name.isEmpty ? row.code : row.name + " (" + row.code + ")"
        if let isPaid = row.isPaid {
            label += " \u{00B7} " + localizer(isPaid ? .leavePaidShort : .leaveUnpaidShort)
        }
        return label
    }

    private func days(for code: String) -> Binding<String> {
        Binding(
            get: { model.days(for: code) },
            set: { (text: String) in model.setDays(text, for: code) }
        )
    }
}

/// One leave type of a balance table: its name and code, what was taken, and what is left
/// of the total.
private struct LeavePolicyBalanceRowView: View {
    let row: LeavePolicyBalanceRow

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(row.code.isEmpty ? row.name : row.name + " (" + row.code + ")")
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
            InfoRow(localizer(.leaveBalanceTaken), value: row.taken)
            InfoRow(localizer(.remainingTotal), value: row.remainingOfTotal)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .accessibilityElement(children: .combine)
    }
}
