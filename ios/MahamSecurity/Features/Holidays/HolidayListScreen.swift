import MahamCore
import MahamFeatures
import SwiftUI

/// "Holiday List" under Settings: the company's holidays, latest first, with "Delete" on
/// each for those who may change them and "Add Holiday" at the bottom.
struct HolidayListScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: HolidayListModel?

    var body: some View {
        Group {
            if let model {
                HolidayListContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.holidayList))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeHolidayListModel()
            }
        }
    }
}

private struct HolidayListContent: View {
    let model: HolidayListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var confirmation: ConfirmationRequest?

    /// The list's main action, offered again by its empty state.
    private var emptyListAction: EmptyStateAction? {
        guard model.canAdd else { return nil }
        return EmptyStateAction(title: localizer(.addHoliday), systemImage: "plus", perform: { model.add() })
    }

    var body: some View {
        if model.canView {
            PaginatedListView(
                model.list,
                emptyTitle: localizer(.noHolidayListFound),
                emptySystemImage: "calendar",
                emptyAction: emptyListAction
            ) { (holiday: Holiday) in
                HolidayCardView(card: model.card(for: holiday, languageCode: localizer.language.code)) {
                    confirmDelete(holiday)
                }
            }
            .safeAreaInset(edge: .bottom) {
                if model.canAdd {
                    BottomActionButton(title: localizer(.addHoliday), systemImage: "plus") {
                        model.add()
                    }
                }
            }
            .overlay {
                if model.busyHolidayID != nil {
                    BlockingLoaderView()
                }
            }
            .mahamConfirmation($confirmation)
            .task {
                await model.start()
            }
            .onAppear {
                Task {
                    await model.reappeared()
                }
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func confirmDelete(_ holiday: Holiday) {
        let question: EmployeeQuestion = model.deleteQuestion
        confirmation = ConfirmationRequest(
            title: localizer.composed(question.title),
            message: localizer.composed(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: question.isDestructive
        ) {
            Task {
                await model.delete(holiday)
            }
        }
    }
}

/// One holiday: a calendar leaf with the month and the day, the title, the date and the
/// weekday, and "Delete" set apart below.
private struct HolidayCardView: View {
    let card: HolidayCard
    let onDelete: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(alignment: .center, spacing: MahamSpacing.normal) {
                    HolidayLeaf(month: card.month, day: card.dayOfMonth)
                    VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                        Text(card.title)
                            .font(MahamFont.bodyStrong)
                            .foregroundStyle(MahamColor.textPrimary)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        SiteLine(text: card.date, systemImage: "calendar")
                        SiteLine(text: card.weekday, systemImage: "calendar.day.timeline.leading")
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .accessibilityElement(children: .combine)
                if card.canDelete {
                    TaskActionBar(actions: [
                        TaskActionItem(id: "delete", title: localizer(.delete), tint: .danger, perform: onDelete),
                    ])
                }
            }
        }
    }
}

/// The month on a coloured band over the day of the month, as the Flutter card draws it.
private struct HolidayLeaf: View {
    let month: String
    let day: String

    @ScaledMetric(relativeTo: .title3) private var width: CGFloat = 64

    var body: some View {
        VStack(spacing: 0) {
            Text(month)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.onBrand)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .padding(.vertical, MahamSpacing.xSmall)
                .frame(maxWidth: .infinity)
                .background(MahamColor.brand)
            Text(day)
                .font(MahamFont.heading)
                .monospacedDigit()
                .foregroundStyle(MahamColor.textPrimary)
                .padding(.vertical, MahamSpacing.small)
                .frame(maxWidth: .infinity)
        }
        .frame(width: width)
        .clipShape(RoundedRectangle.mahamRounded(MahamRadius.small))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.small)
                .strokeBorder(MahamColor.brand, lineWidth: 1)
        }
        .accessibilityHidden(true)
    }
}
