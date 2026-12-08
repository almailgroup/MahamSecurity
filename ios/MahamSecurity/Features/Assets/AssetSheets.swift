import MahamCore
import MahamFeatures
import SwiftUI

/// The sheet of an asset action: the form, the assignment, the handover, the return or
/// the history. `onSaved` runs once a change was saved.
struct AssetSheetContent: View {
    let request: AssetSheetRequest
    let returnAsksDestination: Bool
    let onSaved: () -> Void

    var body: some View {
        switch request {
        case .form(let asset):
            AssetFormSheet(asset: asset, onSaved: onSaved)
        case .assign(let asset, let isReassignment):
            AssetAssignSheet(asset: asset, isReassignment: isReassignment, onSaved: onSaved)
        case .handover(let asset):
            AssetHandoverSheet(asset: asset, onSaved: onSaved)
        case .returnAsset(let asset):
            AssetReturnSheet(asset: asset, asksDestination: returnAsksDestination, onSaved: onSaved)
        case .history(let asset):
            AssetHistorySheet(asset: asset)
        }
    }
}

// MARK: - Form

/// Adding an asset, or changing one.
private struct AssetFormSheet: View {
    let asset: Asset?
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetFormModel?

    var body: some View {
        MahamSheet(localizer(asset == nil ? .addAsset : .editAsset), detents: [.large]) {
            if let model {
                AssetForm(model: model, onSaved: onSaved)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeAssetFormModel(asset: asset)
            }
        }
    }
}

private struct AssetForm: View {
    let model: AssetFormModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.assetName) + " *",
                text: name,
                prompt: localizer(.assetName),
                error: localizer.text(model.nameError)
            )
            .formField(AssetFormModel.Field.name)
            MahamTextField(
                localizer(.assetSerialNumber) + " *",
                text: serial,
                prompt: localizer(.assetSerialNumber),
                error: localizer.text(model.serialError)
            )
            .textInputAutocapitalization(.never)
            .formField(AssetFormModel.Field.serialNumber)
            AssetCategoryField(model: model)
                .formField(AssetFormModel.Field.category)
            conditionField
            MahamTextArea(
                localizer(.assetDescription),
                text: description,
                prompt: localizer(.assetDescription),
                error: localizer.text(model.descriptionError)
            )
            .formField(AssetFormModel.Field.description)
            DocumentFilesField(
                title: localizer(.assetPhotos),
                storedFiles: StoredFileItem.items(model.storedPhotos, configuration: app.configuration),
                pickedFiles: model.newPhotos,
                onRemoveStored: { (index: Int) in model.removeStoredPhoto(at: index) },
                onRemovePicked: { (id: PickedFile.ID) in model.removeNewPhoto(id: id) },
                onAdd: askForPhotos
            )
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                Task {
                    await model.save()
                }
            }
            .padding(.top, MahamSpacing.small)
        }
        .formCheckFeedback(model.check)
        .interactiveDismissDisabled(model.isSaving)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addPhotos(files)
        }
        .task {
            await model.start()
        }
        .onChange(of: model.isSaved) { _, isSaved in
            guard isSaved else { return }
            onSaved()
            dismiss()
        }
    }

    private var conditionField: some View {
        LabeledField(localizer(.assetCondition) + " *") {
            MahamMenuPicker(
                localizer(.assetCondition),
                selection: condition,
                options: AssetCondition.allCases
            ) { (option: AssetCondition) in
                localizer(option.title)
            }
        }
    }

    private var name: Binding<String> {
        Binding(get: { model.name }, set: { (text: String) in model.name = text })
    }

    private var serial: Binding<String> {
        Binding(get: { model.serialNumber }, set: { (text: String) in model.serialNumber = text })
    }

    private var description: Binding<String> {
        Binding(get: { model.description }, set: { (text: String) in model.description = text })
    }

    private var condition: Binding<AssetCondition> {
        Binding(get: { model.condition }, set: { (chosen: AssetCondition) in model.condition = chosen })
    }

    private func askForPhotos() {
        if let refusal = model.addPhotosRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: false,
            selectionLimit: max(1, model.remainingPhotos)
        )
    }
}

/// The active categories; the asset's own stays on offer after it was switched off.
private struct AssetCategoryField: View {
    let model: AssetFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assetCategory) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isLoadingCategories {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                        .accessibilityLabel(localizer(.loading))
                } else {
                    NavigationLink {
                        OptionListScreen(
                            title: localizer(.assetCategory),
                            options: model.categories.map { (category: AssetCategory) in
                                OptionChoice(id: category.id, label: category.displayTitle)
                            },
                            selectedID: model.categoryID,
                            emptyTitle: localizer(.noAssetCategoriesFound)
                        ) { (id: String?) in
                            guard let id else { return }
                            model.selectCategory(id: id)
                        }
                    } label: {
                        FieldValueLabel(text: model.categoryTitle, placeholder: localizer(.assetSelectCategory))
                    }
                    .buttonStyle(.plain)
                }
                if let error = localizer.text(model.categoryError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }
}

// MARK: - Assign

/// Giving assets out, or moving one to someone else.
private struct AssetAssignSheet: View {
    let asset: Asset?
    let isReassignment: Bool
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetAssignModel?

    var body: some View {
        MahamSheet(localizer(title), detents: [.large]) {
            if let model {
                AssetAssignForm(model: model, onSaved: onSaved)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeAssetAssignModel(asset: asset, isReassignment: isReassignment)
            }
        }
    }

    private var title: LKey {
        if let model { return model.title }
        return isReassignment ? .reassignAsset : .assignAsset
    }
}

private struct AssetAssignForm: View {
    let model: AssetAssignModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            if model.showsSiteField {
                AssetAssignSiteField(model: model)
                    .formField(AssetAssignModel.Field.site)
            }
            if model.showsTargetField {
                targetField
            }
            if model.showsSupervisorField {
                AssetRecipientField(
                    model: model,
                    title: localizer(.assetSelectSupervisor) + " *",
                    placeholder: localizer(.assetSelectSupervisorPlaceholder),
                    emptyText: localizer(.assetNoSiteSupervisors)
                )
                .formField(AssetAssignModel.Field.recipient)
            }
            if model.showsEmployeeField {
                AssetRecipientField(
                    model: model,
                    title: localizer(.assetSelectEmployee) + " *",
                    placeholder: localizer(.assetSelectEmployeePlaceholder),
                    emptyText: localizer(.noEmployeeAvailable)
                )
                .formField(AssetAssignModel.Field.recipient)
            }
            AssetPicksField(model: model)
                .formField(AssetAssignModel.Field.assets)
            MahamTextArea(
                localizer(.assetNotes),
                text: notes,
                prompt: localizer(.assetNotes),
                error: localizer.text(model.notesError)
            )
            .formField(AssetAssignModel.Field.notes)
            VStack(spacing: MahamSpacing.betweenButtons) {
                MahamButton(localizer(model.submitTitle), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                    Task {
                        await model.submit()
                    }
                }
                MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                    dismiss()
                }
                .disabled(model.isSubmitting)
            }
            .padding(.top, MahamSpacing.small)
        }
        .formCheckFeedback(model.check)
        .interactiveDismissDisabled(model.isSubmitting)
        .task {
            await model.start()
        }
        .onChange(of: model.isDone) { _, isDone in
            guard isDone else { return }
            onSaved()
            dismiss()
        }
    }

    private var targetField: some View {
        LabeledField(localizer(.assetAssignmentLevel)) {
            MahamSegmentedPicker(
                localizer(.assetAssignmentLevel),
                selection: target,
                options: AssetAssignTarget.allCases
            ) { (option: AssetAssignTarget) in
                localizer(option.title)
            }
        }
    }

    private var target: Binding<AssetAssignTarget> {
        Binding(
            get: { model.target },
            set: { (chosen: AssetAssignTarget) in
                Task {
                    await model.selectTarget(chosen)
                }
            }
        )
    }

    private var notes: Binding<String> {
        Binding(get: { model.notes }, set: { (text: String) in model.notes = text })
    }
}

/// The company's active sites.
private struct AssetAssignSiteField: View {
    let model: AssetAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.site) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isLoadingSites {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                        .accessibilityLabel(localizer(.loading))
                } else {
                    NavigationLink {
                        OptionListScreen(
                            title: localizer(.selectSite),
                            options: model.sites.map { (site: SiteOption) in
                                OptionChoice(id: site.id, label: AssetText.text(site.name, dash: "-"))
                            },
                            selectedID: model.siteID,
                            emptyTitle: localizer(.noSiteAvailable)
                        ) { (id: String?) in
                            guard let id else { return }
                            Task {
                                await model.selectSite(id: id)
                            }
                        }
                    } label: {
                        FieldValueLabel(
                            text: model.site.map { (site: SiteOption) in AssetText.text(site.name, dash: "-") },
                            placeholder: localizer(.selectSite)
                        )
                    }
                    .buttonStyle(.plain)
                }
                if let error = localizer.text(model.siteError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }
}

/// The site supervisor or the employee the assets go to.
private struct AssetRecipientField: View {
    let model: AssetAssignModel
    let title: String
    let placeholder: String
    let emptyText: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(title) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isLoadingPeople {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                        .accessibilityLabel(localizer(.loading))
                } else if model.recipientChoices.isEmpty {
                    Text(emptyText)
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                } else {
                    NavigationLink {
                        OptionListScreen(
                            title: placeholder,
                            options: model.recipientChoices.map { (choice: AssetRecipientChoice) in
                                OptionChoice(id: choice.id, label: choice.label)
                            },
                            selectedID: model.recipientID,
                            emptyTitle: emptyText
                        ) { (id: String?) in
                            guard let id else { return }
                            model.selectRecipient(id: id)
                        }
                    } label: {
                        FieldValueLabel(text: model.recipientLabel, placeholder: placeholder)
                    }
                    .buttonStyle(.plain)
                }
                if let error = localizer.text(model.recipientError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }
}

/// The assets to give out, chosen from a checklist; the one asset being moved is fixed.
private struct AssetPicksField: View {
    let model: AssetAssignModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.assetSelectAssets) + (model.isReassignment ? "" : " *")) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isReassignment {
                    FieldValueLabel(text: model.fixedAssetLabel, placeholder: model.fixedAssetLabel, isEnabled: false)
                } else if model.isLoadingAssets {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                        .accessibilityLabel(localizer(.loading))
                } else {
                    NavigationLink {
                        AssetPicksScreen(model: model)
                    } label: {
                        FieldValueLabel(
                            text: model.selectedAssetsText,
                            placeholder: localizer(.assetSelectAssetsPlaceholder),
                            isEnabled: model.canChooseAssets
                        )
                    }
                    .buttonStyle(.plain)
                    .disabled(!model.canChooseAssets)
                }
                if model.showsNoAssets {
                    Text(localizer(.assetNoAssetsToAssign))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
                if let error = localizer.text(model.assetsError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }
}

/// A searchable checklist of the assets the assignment allows.
private struct AssetPicksScreen: View {
    let model: AssetAssignModel

    @State private var query: String = ""
    @Environment(Localizer.self) private var localizer

    var body: some View {
        List {
            ForEach(results) { (pick: AssetPick) in
                Button {
                    model.toggleAsset(id: pick.id)
                } label: {
                    row(pick)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(model.isSelected(assetID: pick.id) ? .isSelected : [])
            }
        }
        .listStyle(.plain)
        .overlay {
            if results.isEmpty {
                EmptyStateView(title: localizer(.assetNoAssetsToAssign))
            }
        }
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(localizer(.search)))
        .autocorrectionDisabled()
        .navigationTitle(localizer(.assetSelectAssets))
        .navigationBarTitleDisplayMode(.inline)
    }

    private var results: [AssetPick] {
        let needle: String = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !needle.isEmpty else { return model.assetChoices }
        return model.assetChoices.filter { (pick: AssetPick) in pick.label.localizedCaseInsensitiveContains(needle) }
    }

    private func row(_ pick: AssetPick) -> some View {
        let isSelected: Bool = model.isSelected(assetID: pick.id)
        return HStack(spacing: MahamSpacing.medium) {
            MahamRowSymbol(isSelected ? "checkmark.square.fill" : "square", tint: isSelected ? MahamColor.brand : MahamColor.textSecondary)
            Text(pick.label)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(minHeight: MahamSize.listRow)
        .contentShape(Rectangle())
    }
}

// MARK: - Handover

/// A guard hands an asset to another employee of the same site.
private struct AssetHandoverSheet: View {
    let asset: Asset
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetHandoverModel?

    var body: some View {
        MahamSheet(localizer(.reassignAsset), detents: [.large]) {
            if let model {
                AssetHandoverForm(model: model, onSaved: onSaved)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeAssetHandoverModel(asset: asset)
            }
        }
    }
}

private struct AssetHandoverForm: View {
    let model: AssetHandoverModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            Text(localizer(.assetReassignDesc))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            employeeField
                .formField(AssetHandoverModel.Field.employee)
            MahamTextArea(
                localizer(.assetNotes),
                text: notes,
                prompt: localizer(.assetNotes),
                error: localizer.text(model.notesError)
            )
            .formField(AssetHandoverModel.Field.notes)
            VStack(spacing: MahamSpacing.betweenButtons) {
                MahamButton(localizer(.reassignAsset), systemImage: "arrow.left.arrow.right", size: .key, isLoading: model.isSubmitting) {
                    Task {
                        await model.submit()
                    }
                }
                .disabled(!model.canSubmit)
                MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                    dismiss()
                }
                .disabled(model.isSubmitting)
            }
            .padding(.top, MahamSpacing.small)
        }
        .formCheckFeedback(model.check)
        .interactiveDismissDisabled(model.isSubmitting)
        .task {
            await model.start()
        }
        .onChange(of: model.isDone) { _, isDone in
            guard isDone else { return }
            onSaved()
            dismiss()
        }
    }

    private var employeeField: some View {
        LabeledField(localizer(.assetSelectEmployee) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isLoading {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                        .accessibilityLabel(localizer(.loading))
                } else if model.employees.isEmpty {
                    Text(localizer(.noEmployeeAvailable))
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textSecondary)
                } else {
                    NavigationLink {
                        OptionListScreen(
                            title: localizer(.assetSelectEmployeePlaceholder),
                            options: model.employees.map { (person: AssetRecipient) in
                                OptionChoice(id: person.id, label: AssetText.text(person.name, dash: "-"))
                            },
                            selectedID: model.selectedID,
                            emptyTitle: localizer(.noEmployeeAvailable)
                        ) { (id: String?) in
                            guard let id else { return }
                            model.select(id: id)
                        }
                    } label: {
                        FieldValueLabel(text: model.selectedName, placeholder: localizer(.assetSelectEmployeePlaceholder))
                    }
                    .buttonStyle(.plain)
                }
                if let error = localizer.text(model.employeeError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }

    private var notes: Binding<String> {
        Binding(get: { model.notes }, set: { (text: String) in model.notes = text })
    }
}

// MARK: - Return

/// Giving an asset back: notes, and for a guard where it goes.
private struct AssetReturnSheet: View {
    let asset: Asset
    let asksDestination: Bool
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetReturnModel?

    var body: some View {
        MahamSheet(localizer(.assetReturnTitle)) {
            if let model {
                AssetReturnForm(model: model, onSaved: onSaved)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeAssetReturnModel(asset: asset, asksDestination: asksDestination)
            }
        }
    }
}

private struct AssetReturnForm: View {
    let model: AssetReturnModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            Text(localizer(model.explanation))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            if model.asksDestination {
                LabeledField(localizer(.assetReturnToTitle) + " *") {
                    VStack(alignment: .leading, spacing: MahamSpacing.small) {
                        RadioChoiceRow(title: localizer(.assetReturnToCompany), isSelected: model.destination == .company) {
                            model.destination = .company
                        }
                        RadioChoiceRow(title: localizer(.assetReturnToSite), isSelected: model.destination == .site) {
                            model.destination = .site
                        }
                    }
                }
            }
            MahamTextArea(
                localizer(.assetNotes),
                text: notes,
                prompt: localizer(.assetNotes),
                error: localizer.text(model.notesError)
            )
            .formField(AssetReturnModel.Field.notes)
            VStack(spacing: MahamSpacing.betweenButtons) {
                MahamButton(localizer(.returnAsset), systemImage: "arrow.uturn.backward", size: .key, isLoading: model.isSubmitting) {
                    Task {
                        await model.submit()
                    }
                }
                MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                    dismiss()
                }
                .disabled(model.isSubmitting)
            }
            .padding(.top, MahamSpacing.small)
        }
        .formCheckFeedback(model.check)
        .interactiveDismissDisabled(model.isSubmitting)
        .onChange(of: model.isDone) { _, isDone in
            guard isDone else { return }
            onSaved()
            dismiss()
        }
    }

    private var notes: Binding<String> {
        Binding(get: { model.notes }, set: { (text: String) in model.notes = text })
    }
}

// MARK: - History

/// The events of an asset, oldest first.
private struct AssetHistorySheet: View {
    let asset: Asset

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: AssetHistoryModel?

    var body: some View {
        MahamSheet(localizer(.assetHistory), detents: [.large]) {
            if let model {
                AssetHistoryContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeAssetHistoryModel(asset: asset)
            }
        }
    }
}

private struct AssetHistoryContent: View {
    let model: AssetHistoryModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            Text(model.name)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
            switch model.phase {
            case .idle, .loading:
                LoadingStateView()
            case .failed(let summary):
                ErrorStateView(summary) {
                    Task {
                        await model.load()
                    }
                }
            case .loaded:
                AssetTimelineView(items: model.items)
            }
        }
        .task {
            await model.loadIfNeeded()
        }
    }
}

/// An asset's events in order, each with its holder change, notes, who and when.
struct AssetTimelineView: View {
    let items: [AssetHistoryItem]

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if items.isEmpty {
            Text(localizer(.assetNoHistory))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(maxWidth: .infinity)
                .padding(.vertical, MahamSpacing.normal)
        } else {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                ForEach(items) { (item: AssetHistoryItem) in
                    AssetTimelineRow(item: item)
                }
            }
        }
    }
}

private struct AssetTimelineRow: View {
    let item: AssetHistoryItem

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: item.symbol)
                .font(MahamFont.caption)
                .foregroundStyle(item.tint.color)
                .frame(width: 28, height: 28)
                .background(item.tint.color.opacity(0.16), in: Circle())
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(item.title))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                if let movement = item.movement {
                    secondary(movement)
                }
                if let change = item.holdingChange {
                    secondary(localizer(change.from) + " \u{2192} " + localizer(change.to))
                }
                if let notes = item.notes {
                    TextBlock(title: localizer(.assetNotes), text: notes)
                }
                secondary(item.actor + " | " + item.dateText)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }

    private func secondary(_ text: String) -> some View {
        Text(text)
            .font(MahamFont.caption)
            .foregroundStyle(MahamColor.textSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}
