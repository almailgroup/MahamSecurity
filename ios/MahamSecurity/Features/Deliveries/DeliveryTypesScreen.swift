import MahamCore
import MahamFeatures
import SwiftUI

/// "Types": the company's kinds of parcel, each named in four languages, searched,
/// filtered by status, added, renamed and switched on or off as the role allows.
struct DeliveryTypesScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: DeliveryTypeListModel?

    var body: some View {
        Group {
            if let model {
                DeliveryTypesContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.deliveryTypes))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeDeliveryTypeListModel()
            }
        }
    }
}

/// The type form, for a new type (nil) or a type to rename.
private struct DeliveryTypeFormRequest: Identifiable {
    let id = UUID()
    let type: DeliveryType?
}

/// The status filter sheet, opened with the applied status.
private struct DeliveryTypeFilterRequest: Identifiable {
    let id = UUID()
    let status: DeliveryTypeStatusFilter
}

private struct DeliveryTypesContent: View {
    let model: DeliveryTypeListModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var form: DeliveryTypeFormRequest?
    @State private var filter: DeliveryTypeFilterRequest?
    @State private var confirmation: ConfirmationRequest?

    var body: some View {
        if model.canView {
            list
                .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
                .autocorrectionDisabled()
                .task(id: searchText) {
                    await model.search(searchText)
                }
                .toolbar {
                    ToolbarItemGroup(placement: .topBarTrailing) {
                        ListFilterButton(isApplied: model.isFilterApplied) {
                            filter = DeliveryTypeFilterRequest(status: model.statusFilter)
                        }
                        if model.canAdd {
                            Button {
                                form = DeliveryTypeFormRequest(type: nil)
                            } label: {
                                Image(systemName: "plus")
                            }
                            .accessibilityLabel(localizer(.deliveryAddType))
                        }
                    }
                }
                .overlay {
                    if model.busyTypeID != nil {
                        BlockingLoaderView()
                    }
                }
                .mahamConfirmation($confirmation)
                .sheet(item: $form) { (request: DeliveryTypeFormRequest) in
                    DeliveryTypeFormSheet(type: request.type) {
                        form = nil
                        Task {
                            await model.saved()
                        }
                    }
                }
                .sheet(item: $filter) { (request: DeliveryTypeFilterRequest) in
                    DeliveryTypeFilterSheet(applied: request.status) { (chosen: DeliveryTypeStatusFilter) in
                        filter = nil
                        Task {
                            await model.selectStatus(chosen)
                        }
                    }
                }
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var list: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.deliveryNoTypesFound),
            emptyMessage: localizer(.deliveryNoTypesFoundDesc),
            emptySystemImage: "shippingbox"
        ) { (type: DeliveryType) in
            DeliveryTypeCardView(
                card: model.card(for: type, languageCode: localizer.language.code),
                onToggle: { askToToggle(type) },
                onEdit: { form = DeliveryTypeFormRequest(type: type) }
            )
        }
    }

    private func askToToggle(_ type: DeliveryType) {
        let question: DeliveryTypeToggleQuestion = model.toggleQuestion(for: type)
        confirmation = ConfirmationRequest(
            title: localizer(question.title),
            message: localizer(question.message),
            confirmTitle: localizer(question.confirmTitle),
            isDestructive: type.isActive
        ) {
            Task {
                await model.toggle(type)
            }
        }
    }
}

/// One type: its name in the user's language, whether it is active, and the actions.
private struct DeliveryTypeCardView: View {
    let card: DeliveryTypeCard
    let onToggle: () -> Void
    let onEdit: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                HStack(spacing: MahamSpacing.medium) {
                    Image(systemName: "shippingbox")
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(MahamColor.brand)
                        .frame(width: 40, height: 40)
                        .background(MahamColor.brand.opacity(0.1), in: Circle())
                        .accessibilityHidden(true)
                    Text(card.title)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    StatusChip(localizer(card.statusTitle), tone: card.isActive ? .success : .danger)
                }
                if card.hasActions {
                    TaskActionBar(actions: actions)
                }
            }
        }
    }

    private var actions: [TaskActionItem] {
        var items: [TaskActionItem] = []
        if card.showsToggle {
            items.append(TaskActionItem(
                id: "toggle",
                title: localizer(card.toggleTitle),
                tint: card.isActive ? .danger : .hex(DeliveryColors.completed),
                perform: onToggle
            ))
        }
        if card.showsEdit {
            items.append(TaskActionItem(id: "edit", title: localizer(.edit), tint: .brand, perform: onEdit))
        }
        return items
    }
}

/// "All", "Active" or "Inactive".
private struct DeliveryTypeFilterSheet: View {
    let onApply: (DeliveryTypeStatusFilter) -> Void

    @State private var status: DeliveryTypeStatusFilter
    private let canClear: Bool

    @Environment(Localizer.self) private var localizer

    init(applied: DeliveryTypeStatusFilter, onApply: @escaping (DeliveryTypeStatusFilter) -> Void) {
        self.onApply = onApply
        canClear = applied != .all
        _status = State(initialValue: applied)
    }

    var body: some View {
        MahamSheet(localizer(.filter)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.deliveryTypes))
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textSecondary)
                LabeledField(localizer(.status)) {
                    Picker(localizer(.status), selection: $status) {
                        ForEach(DeliveryTypeStatusFilter.allCases, id: \.self) { (option: DeliveryTypeStatusFilter) in
                            Text(localizer(option.title)).tag(option)
                        }
                    }
                    .pickerStyle(.segmented)
                }
                FilterSheetActions(
                    canClear: canClear,
                    onApply: { onApply(status) },
                    onClear: { onApply(.all) }
                )
            }
        }
    }
}

/// The type form: the name in each of the four languages, behind language tabs.
private struct DeliveryTypeFormSheet: View {
    let type: DeliveryType?
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: DeliveryTypeFormModel?

    private var title: LKey {
        type == nil ? .deliveryAddType : .deliveryEditType
    }

    var body: some View {
        Group {
            if let model {
                DeliveryTypeForm(model: model, onSaved: onSaved)
            } else {
                MahamSheet(localizer(title)) {
                    LoadingStateView()
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeDeliveryTypeFormModel(type: type)
            }
        }
    }
}

private struct DeliveryTypeForm: View {
    let model: DeliveryTypeFormModel
    let onSaved: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(model.titleKey)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                header
                Picker(localizer(.deliveryTypeName), selection: language) {
                    ForEach(DeliveryTypeFormModel.languages) { (option: AppLanguage) in
                        Text(option.tabLabel + " *").tag(option)
                    }
                }
                .pickerStyle(.segmented)
                DeliveryTypeNameField(model: model, language: model.language)
                    .id(model.language)
                MahamButton(localizer(model.saveTitle), isLoading: model.isSaving) {
                    Task {
                        await model.save()
                    }
                }
                .padding(.top, MahamSpacing.small)
            }
        }
        .interactiveDismissDisabled(model.isSaving)
        .onChange(of: model.isSaved) { _, isSaved in
            if isSaved {
                onSaved()
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(localizer(.deliveryTypeName) + " *")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text(localizer(.allLanguagesRequiredHint))
                .font(MahamFont.caption)
                .foregroundStyle(MahamColor.textSecondary)
        }
    }

    private var language: Binding<AppLanguage> {
        Binding(
            get: { model.language },
            set: { (chosen: AppLanguage) in model.language = chosen }
        )
    }
}

/// One language's name, written in that language's direction.
private struct DeliveryTypeNameField: View {
    let model: DeliveryTypeFormModel
    let language: AppLanguage

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamTextField(
            localizer(.deliveryTypeName),
            text: name,
            prompt: localizer(.deliveryEnterTypeName, language.englishName),
            error: localizer.text(model.error),
            maxLength: DeliveryTypeFormModel.nameLimit
        )
        .textInputAutocapitalization(.sentences)
        .environment(\.layoutDirection, language.isRightToLeft ? .rightToLeft : .leftToRight)
        .submitLabel(.done)
        .onSubmit {
            Task {
                await model.save()
            }
        }
    }

    private var name: Binding<String> {
        Binding(
            get: { model.name(for: language) },
            set: { (text: String) in model.setName(text, for: language) }
        )
    }
}
