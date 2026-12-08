import MahamCore
import MahamFeatures
import SwiftUI

/// The user's own task days ("Tasks and Logs"): the Tasks/Logs tab of a guard and a site
/// supervisor, and where their task notifications lead. A row opens the day.
struct AssignedTasksScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssignedTasksModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.tasks))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeAssignedTasksModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            AssignedTasksContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct AssignedTasksContent: View {
    let model: AssignedTasksModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        guarded
            .task {
                await model.start()
            }
            .onAppear {
                Task {
                    await model.reappeared()
                }
            }
    }

    @ViewBuilder
    private var guarded: some View {
        if model.canView {
            AssignedTaskList(model: model)
        } else {
            AccessDeniedView(goBack: goBack)
        }
    }

    /// "Go back" where the list was pushed; the tab's own list has nowhere to go.
    private var goBack: (() -> Void)? {
        guard !navigation.path(for: navigation.selection).isEmpty else { return nil }
        return { navigation.pop() }
    }
}

/// The paged list of the user's own days. A site supervisor's task list shows it as its
/// "Site" tab.
struct AssignedTaskList: View {
    let model: AssignedTasksModel
    /// Only the "Site" tab has a filter that can empty the list.
    var filtering: ListFiltering? = nil

    @Environment(Localizer.self) private var localizer

    var body: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(model.emptyTitle),
            emptySystemImage: "checklist",
            emptyAction: checkInAction,
            filtering: filtering
        ) { (entry: TaskDayEntry) in
            Button {
                model.open(entry)
            } label: {
                TaskDayCardView(card: model.card(for: entry), style: .assignee, showsHistory: false)
            }
            .buttonStyle(.plain)
        }
    }

    /// Before the check-in the empty list offers it, since a day appears only after it.
    private var checkInAction: EmptyStateAction? {
        guard model.offersCheckIn else { return nil }
        return EmptyStateAction(
            title: localizer(.attendanceCheckIn),
            systemImage: "clock.badge.checkmark",
            perform: { model.startCheckIn() }
        )
    }
}

/// One of the user's own days in full, with "Update Task" while the day is open.
struct AssignedTaskDayScreen: View {
    let day: TaskDay

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssignedTaskDayModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.taskDetails))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeAssignedTaskDayModel(day: day)
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            AssignedTaskDayContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct AssignedTaskDayContent: View {
    let model: AssignedTaskDayModel

    @Environment(Localizer.self) private var localizer
    @State private var attachment: AttachmentRequest?

    var body: some View {
        MahamScreen {
            AssignedTaskDayCards(model: model) { (file: TaskAttachment) in
                attachment = AttachmentRequest(attachment: file)
            }
        }
        .safeAreaInset(edge: .bottom) {
            if model.showsUpdateButton {
                AssignedTaskDayActions(model: model)
            }
        }
        .overlay {
            if model.isStarting {
                BlockingLoaderView()
            }
        }
        .fullScreenCover(item: $attachment) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
        .onAppear {
            model.reappeared()
        }
    }
}

/// The everyday steps of a day as buttons: "In Progress" sends the status at once and
/// "Complete" opens the form on Complete with the photo first. "Update Task" stays for a
/// note or files alone.
private struct AssignedTaskDayActions: View {
    let model: AssignedTaskDayModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButtonRow {
                if model.showsStartButton {
                    MahamButton(
                        localizer(.inprogress),
                        systemImage: "clock",
                        kind: .secondary,
                        size: .key,
                        isLoading: model.isStarting
                    ) {
                        Task {
                            await model.start()
                        }
                    }
                }
                if model.showsCompleteButton {
                    MahamButton(localizer(.complete), systemImage: "checkmark", size: .key) {
                        model.complete()
                    }
                }
            }
            MahamButton(localizer(.updateTask), systemImage: "square.and.pencil", kind: .text) {
                model.update()
            }
        }
        .padding(.horizontal, MahamSpacing.normal)
        .padding(.vertical, MahamSpacing.small)
    }
}

/// The day's card, then the description, the attempts, the reason of a reschedule and
/// the history, each on its own card.
private struct AssignedTaskDayCards: View {
    let model: AssignedTaskDayModel
    let onOpenFile: (TaskAttachment) -> Void

    var body: some View {
        let card: TaskDayCard = model.card
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            TaskDayCardView(card: card, style: .assignee, showsHistory: false)
            if let description = card.description {
                MahamCard {
                    TaskDescriptionView(text: description)
                }
            }
            if card.showsAttempts {
                MahamCard {
                    TaskAttemptSelector(count: card.attemptCount, selected: card.selectedAttempt) { (index: Int) in
                        model.selectAttempt(index)
                    }
                }
            }
            if let note = card.rescheduleNote {
                TaskRescheduleNoteView(note: note)
            }
            if !card.timeline.isEmpty {
                MahamCard {
                    TaskTimelineView(nodes: card.timeline, onOpen: onOpenFile)
                }
            }
        }
    }
}
