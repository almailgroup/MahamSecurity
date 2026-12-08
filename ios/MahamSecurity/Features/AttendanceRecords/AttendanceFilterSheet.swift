import MahamCore
import MahamFeatures
import SwiftUI

/// What the filter sheet is opened with: the applied filters, as a draft to change.
struct AttendanceFilterRequest: Identifiable {
    let id = UUID()
    let draft: AttendanceFilterDraft
}

/// The filters of the employee attendance list: site, employee, status and a range of
/// dates. Nothing changes in the list until "Apply"; "Clear" removes every filter.
struct AttendanceFilterSheet: View {
    let onApply: (AttendanceFilterDraft) -> Void
    let onClear: () -> Void

    @State private var draft: AttendanceFilterDraft

    @Environment(Localizer.self) private var localizer

    init(
        draft: AttendanceFilterDraft,
        onApply: @escaping (AttendanceFilterDraft) -> Void,
        onClear: @escaping () -> Void
    ) {
        self.onApply = onApply
        self.onClear = onClear
        _draft = State(initialValue: draft)
    }

    var body: some View {
        MahamSheet(localizer(.filter), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                if draft.showsSiteFilter {
                    sitePicker
                }
                employeePicker
                statusPicker
                dates
                actions
            }
        }
    }

    private var sitePicker: some View {
        AttendanceFilterField(label: localizer(.selectSite)) {
            NavigationLink {
                AttendanceOptionList(
                    title: localizer(.selectSite),
                    options: draft.sites.map { (site: SiteOption) in AttendanceOption(id: site.id, label: site.label) },
                    selectedID: draft.site?.id,
                    emptyTitle: localizer(.noSiteAvailable)
                ) { (id: String?) in
                    draft.selectSite(draft.sites.first { (site: SiteOption) in site.id == id })
                }
            } label: {
                AttendanceFilterValue(text: draft.site?.label, placeholder: localizer(.selectSite))
            }
            .buttonStyle(.plain)
        }
    }

    private var employeePicker: some View {
        AttendanceFilterField(label: localizer(.selectEmployee)) {
            NavigationLink {
                AttendanceOptionList(
                    title: localizer(.selectEmployee),
                    options: draft.employeeChoices.map { (employee: EmployeeOption) in
                        AttendanceOption(id: employee.id, label: employee.label)
                    },
                    selectedID: draft.employee?.id,
                    emptyTitle: localizer(.noEmployeeAvailable)
                ) { (id: String?) in
                    draft.selectEmployee(draft.employees.first { (employee: EmployeeOption) in employee.id == id })
                }
            } label: {
                AttendanceFilterValue(text: draft.employee?.label, placeholder: localizer(.selectEmployee))
            }
            .buttonStyle(.plain)
        }
    }

    private var statusPicker: some View {
        AttendanceFilterField(label: localizer(.attendanceFilterStatus)) {
            MahamMenuPicker(
                localizer(.attendanceFilterStatus),
                selection: $draft.status,
                options: [AttendanceListFilter?.none] + AttendanceListFilter.allCases.map { (filter: AttendanceListFilter) in
                    AttendanceListFilter?.some(filter)
                }
            ) { (filter: AttendanceListFilter?) in
                filter.map { (filter: AttendanceListFilter) in localizer(filter.title) } ?? localizer(.all)
            }
        }
    }

    private var dates: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            AttendanceFilterField(label: localizer(.fromDate)) {
                OptionalDateField(
                    title: localizer(.fromDate),
                    date: draft.fromDate,
                    range: draft.fromRange,
                    suggested: draft.fromRange.upperBound,
                    clock: draft.clock
                ) { (date: Date?) in
                    draft.setFromDate(date)
                }
            }
            AttendanceFilterField(label: localizer(.toDate)) {
                OptionalDateField(
                    title: localizer(.toDate),
                    date: draft.toDate,
                    range: draft.toRange,
                    suggested: draft.toRange.upperBound,
                    clock: draft.clock
                ) { (date: Date?) in
                    draft.setToDate(date)
                }
            }
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.apply), systemImage: "checkmark") {
                onApply(draft)
            }
            if draft.canClear {
                MahamButton(localizer(.clear), systemImage: "xmark", kind: .secondary, action: onClear)
            }
        }
        .padding(.top, MahamSpacing.small)
    }
}

/// A labelled field of the filter sheet.
private struct AttendanceFilterField<Content: View>: View {
    let label: String
    let content: Content

    init(label: String, @ViewBuilder content: () -> Content) {
        self.label = label
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            Text(label)
                .font(MahamFont.fieldLabel)
                .foregroundStyle(MahamColor.textSecondary)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// The chosen value of a field that opens a list, or its placeholder.
private struct AttendanceFilterValue: View {
    let text: String?
    let placeholder: String

    var body: some View {
        HStack(spacing: MahamSpacing.small) {
            Text(text ?? placeholder)
                .font(MahamFont.body)
                .foregroundStyle(text == nil ? MahamColor.textSecondary : MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.forward")
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
        }
        .padding(.horizontal, MahamSpacing.normal)
        .frame(minHeight: MahamSize.control)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .contentShape(Rectangle())
    }
}

/// One choice in a searchable list of the filter sheet.
struct AttendanceOption: Identifiable, Hashable {
    let id: String
    let label: String
}

/// A searchable list to choose one option from, or none. It is pushed inside the sheet
/// and goes back when a choice is made.
private struct AttendanceOptionList: View {
    let title: String
    let options: [AttendanceOption]
    let selectedID: String?
    let emptyTitle: String
    let onSelect: (String?) -> Void

    @State private var query: String = ""

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        List {
            if selectedID != nil {
                MahamButton(localizer(.clear), systemImage: "xmark.circle", kind: .secondary, size: .compact) {
                    choose(nil)
                }
                .listRowSeparator(.hidden)
            }
            ForEach(results) { (option: AttendanceOption) in
                Button {
                    choose(option.id)
                } label: {
                    optionLabel(option)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(option.id == selectedID ? .isSelected : [])
            }
        }
        .listStyle(.plain)
        .overlay {
            if results.isEmpty {
                EmptyStateView(title: emptyTitle)
            }
        }
        .searchable(
            text: $query,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: Text(localizer(.search))
        )
        .autocorrectionDisabled()
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }

    private var results: [AttendanceOption] {
        let needle: String = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !needle.isEmpty else { return options }
        return options.filter { (option: AttendanceOption) in
            option.label.localizedCaseInsensitiveContains(needle)
        }
    }

    private func optionLabel(_ option: AttendanceOption) -> some View {
        HStack(spacing: MahamSpacing.medium) {
            Text(option.label)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "checkmark")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.brand)
                .opacity(option.id == selectedID ? 1 : 0)
                .accessibilityHidden(true)
        }
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
    }

    private func choose(_ id: String?) {
        onSelect(id)
        dismiss()
    }
}
