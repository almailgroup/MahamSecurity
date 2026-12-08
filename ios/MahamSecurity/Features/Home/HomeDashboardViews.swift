import MahamCore
import MahamFeatures
import SwiftUI

/// The count cards of the dashboard: sites (not for a site supervisor) and employees.
struct HomeCountCards: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.showsSitesCard {
            HomeCountCard(
                title: localizer(.totalSites),
                todayTitle: localizer(.todaySites),
                total: model.dashboard?.totalSites ?? 0,
                today: model.dashboard?.todaySites ?? 0,
                systemImage: "building.2.fill"
            )
        }
        HomeCountCard(
            title: localizer(.totalEmployees),
            todayTitle: localizer(.todayEmployees),
            total: model.dashboard?.totalEmployees ?? 0,
            today: model.dashboard?.todayEmployees ?? 0,
            systemImage: "person.3.fill"
        )
    }
}

/// One count with what was added today.
private struct HomeCountCard: View {
    let title: String
    let todayTitle: String
    let total: Int
    let today: Int
    let systemImage: String

    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(spacing: MahamSpacing.medium) {
                    Image(systemName: systemImage)
                        .font(MahamControlMetrics(textScale: textScale).symbolFont(MahamIconSize.listRow))
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget)
                        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(String(total))
                            .font(MahamFont.display)
                            .monospacedDigit()
                            .foregroundStyle(MahamColor.textPrimary)
                        Text(title)
                            .font(MahamFont.label)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
                HStack(spacing: MahamSpacing.xSmall) {
                    Text(String(today))
                        .font(MahamFont.bodyStrong)
                        .monospacedDigit()
                        .foregroundStyle(MahamColor.error)
                    Text(verbatim: "/")
                        .foregroundStyle(MahamColor.textSecondary)
                    Text(todayTitle)
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textPrimary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }
}

/// Tells a company's owner that nobody holds the CEO role yet.
struct CEOAssignmentBanner: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.small) {
            Image(systemName: "exclamationmark.triangle.fill")
                .foregroundStyle(MahamColor.pending)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(.actionRequired))
                    .font(MahamFont.bodyStrong)
                Text(localizer(.ceoRoleAssignmentRequiredMessage))
                    .font(MahamFont.caption)
            }
            .foregroundStyle(MahamColor.textPrimary)
            .fixedSize(horizontal: false, vertical: true)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.pending.opacity(0.16), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.pending.opacity(0.4), lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
    }
}

/// The tiles that lead to the modules: two to a row, one at the largest text sizes, so
/// each tile is a large target whose words are never cut.
struct HomeShortcutGrid: View {
    let model: HomeModel
    /// The heading above the tiles. A guard's buttons have none.
    let title: String?

    @Environment(Localizer.self) private var localizer
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        let shortcuts: [HomeShortcut] = model.shortcuts
        if !shortcuts.isEmpty {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                if let title {
                    Text(title)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                }
                LazyVGrid(columns: columns, spacing: MahamSpacing.medium) {
                    ForEach(shortcuts) { (shortcut: HomeShortcut) in
                        HomeShortcutTile(
                            title: HomeShortcuts.singleLine(localizer(shortcut.title)),
                            systemImage: shortcut.icon.symbolName,
                            action: { model.open(shortcut) }
                        )
                    }
                }
            }
        }
    }

    private var columns: [GridItem] {
        let count: Int = dynamicTypeSize.isAccessibilitySize ? 1 : 2
        return Array(repeating: GridItem(.flexible(), spacing: MahamSpacing.medium), count: count)
    }
}

/// A tile: its symbol above its words, which are never split inside a word.
private struct HomeShortcutTile: View {
    let title: String
    let systemImage: String
    let action: () -> Void

    @ScaledMetric(relativeTo: .body) private var textScale: CGFloat = 100

    var body: some View {
        Button(action: action) {
            VStack(spacing: MahamSpacing.small) {
                Image(systemName: systemImage)
                    .font(MahamControlMetrics(textScale: textScale).symbolFont(MahamIconSize.iconButton))
                    .foregroundStyle(MahamColor.brandText)
                    .accessibilityHidden(true)
                MahamControlLabel(title, text: .compact)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            .padding(MahamSpacing.medium)
            .frame(maxWidth: .infinity, minHeight: 112)
            .contentShape(Rectangle())
            .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(MahamColor.outline, lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}

/// Who is free now and who will be within a week, for employees or site supervisors.
struct EmployeeAvailabilitySection: View {
    let model: HomeModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let overview: EmployeeAvailabilityOverview = model.availability
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            Text(localizer(.employeeAvailability))
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            MahamSegmentedPicker(
                localizer(.employeeAvailability),
                selection: workforce,
                options: [Workforce.employees, Workforce.siteSupervisors]
            ) { (option: Workforce) in
                localizer(option == Workforce.employees ? LKey.employees : LKey.siteSupervisors)
            }
            if overview.showsPlaceholder {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: 120)
                    .accessibilityLabel(localizer(.loading))
            } else {
                EmployeeAvailabilityList(
                    model: model,
                    title: localizer(overview.freeingSoonTitle),
                    people: overview.freeingSoon
                )
                EmployeeAvailabilityList(
                    model: model,
                    title: localizer(overview.freeTitle),
                    people: overview.free
                )
            }
        }
    }

    private var workforce: Binding<Workforce> {
        Binding(
            get: { model.availability.workforce },
            set: { (chosen: Workforce) in
                Task {
                    await model.selectWorkforce(chosen)
                }
            }
        )
    }
}

private struct EmployeeAvailabilityList: View {
    let model: HomeModel
    let title: String
    let people: [EmployeeAvailability]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(title)
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if people.isEmpty {
                    Text(localizer(model.availability.emptyText))
                        .font(MahamFont.label)
                        .foregroundStyle(MahamColor.textSecondary)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, MahamSpacing.normal)
                } else {
                    ForEach(visible.indices, id: \.self) { (index: Int) in
                        EmployeeAvailabilityRow(model: model, person: visible[index])
                    }
                    if people.count > EmployeeAvailabilityOverview.visibleLimit {
                        MahamButton(localizer(.viewMore), systemImage: "arrow.forward", kind: .secondary, size: .compact) {
                            model.openAvailabilityList()
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var visible: [EmployeeAvailability] {
        Array(people.prefix(EmployeeAvailabilityOverview.visibleLimit))
    }
}

private struct EmployeeAvailabilityRow: View {
    let model: HomeModel
    let person: EmployeeAvailability

    @Environment(Localizer.self) private var localizer

    var body: some View {
        let status: AvailabilityStatus = EmployeeAvailabilityOverview.status(of: person)
        HStack(spacing: MahamSpacing.small) {
            Text(EmployeeAvailabilityOverview.initial(of: person))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(width: MahamSize.avatarSmall, height: MahamSize.avatarSmall)
                .overlay {
                    Circle().strokeBorder(MahamColor.outlineStrong, lineWidth: 0.5)
                }
                .accessibilityHidden(true)
            Text(person.name ?? localizer(.unknown))
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
            StatusChip(statusText(status), tone: status.isFree ? .success : .pending)
            if let warning = EmployeeAvailabilityOverview.gapWarning(for: person) {
                MahamIconButton(localizer(warning), systemImage: "exclamationmark.triangle", size: .compact, tint: MahamColor.inProgress) {
                    model.showGapWarning(for: person)
                }
            }
        }
    }

    private func statusText(_ status: AvailabilityStatus) -> String {
        switch status {
        case .label(let key):
            return localizer(key)
        case .days(let count):
            return String(count) + " " + localizer(.days)
        }
    }
}
