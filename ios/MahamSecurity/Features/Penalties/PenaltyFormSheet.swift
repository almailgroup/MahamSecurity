import MahamCore
import MahamFeatures
import SwiftUI

/// Raising a penalty: whom it is against, the site, the person, the day, the option, the
/// amount, the comments and up to five pictures.
struct PenaltyFormSheet: View {
    let workforce: Workforce
    let onSaved: () -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: PenaltyFormModel?

    var body: some View {
        MahamSheet(localizer(.addPenalty), detents: [.large]) {
            content
        }
        .task {
            if model == nil {
                model = app.makePenaltyFormModel(workforce: workforce)
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            PenaltyForm(model: model, onSaved: onSaved)
        } else {
            LoadingStateView()
        }
    }
}

private struct PenaltyForm: View {
    let model: PenaltyFormModel
    let onSaved: () -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            PenaltyFormLocation(state: model.location)
            if model.choosesWorkforce {
                workforcePicker
            }
            PenaltyFormPeople(model: model)
            PenaltyFormDate(model: model)
            PenaltyFormOption(model: model)
                .formField(PenaltyFormModel.Field.option)
            MahamTextField(
                localizer(.penaltyAmountLabel) + " *",
                text: amount,
                error: localizer.text(model.amountError)
            )
            .keyboardType(.decimalPad)
            .formField(PenaltyFormModel.Field.amount)
            MahamTextArea(
                localizer(.penaltyComments),
                text: comments,
                error: localizer.text(model.commentsError),
                isRequired: true
            )
            .formField(PenaltyFormModel.Field.comments)
            PenaltyFormPictures(model: model, onAdd: askForFiles)
            MahamButton(localizer(.submit), systemImage: "checkmark", size: .key, isLoading: model.isSubmitting) {
                Task {
                    await model.submit()
                }
            }
            .padding(.top, MahamSpacing.small)
        }
        .formCheckFeedback(model.check)
        .interactiveDismissDisabled(model.isSubmitting)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
        .task {
            await model.start()
        }
        .onChange(of: model.isFinished) { _, isFinished in
            guard isFinished else { return }
            onSaved()
            dismiss()
        }
    }

    private var workforcePicker: some View {
        LabeledField(localizer(.selectAssigneeType)) {
            MahamSegmentedPicker(localizer(.selectAssigneeType), selection: workforce, options: [Workforce.employees, Workforce.siteSupervisors]) { (option: Workforce) in
                option == Workforce.employees ? localizer(.employee) : localizer(.siteSupervisor)
            }
        }
    }

    private var workforce: Binding<Workforce> {
        Binding(
            get: { model.workforce },
            set: { (chosen: Workforce) in model.selectWorkforce(chosen) }
        )
    }

    private var amount: Binding<String> {
        Binding(
            get: { model.amount },
            set: { (text: String) in model.setAmount(text) }
        )
    }

    private var comments: Binding<String> {
        Binding(
            get: { model.comments },
            set: { (text: String) in model.comments = text }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: false,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}

/// Where the penalty is raised from: the address once found, a warning when the position
/// may not be read, a spinner while it is looked for.
private struct PenaltyFormLocation: View {
    let state: PenaltyLocationState

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch state {
        case .notNeeded, .unavailable:
            EmptyView()
        case .locating:
            HStack(spacing: MahamSpacing.small) {
                ProgressView()
                Text(localizer(.locationInformation))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .accessibilityElement(children: .combine)
        case .denied:
            NoticeBox(text: localizer(.incidentReportLocationWarning), isError: true)
        case .found(let address):
            if !address.isEmpty {
                LabeledField(localizer(.locationInformation)) {
                    Text(address)
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(MahamSpacing.normal)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .overlay {
                            RoundedRectangle.mahamRounded(MahamRadius.small)
                                .strokeBorder(MahamColor.outline, lineWidth: 1)
                        }
                }
            }
        }
    }
}

/// The site, then the person at it.
private struct PenaltyFormPeople: View {
    let model: PenaltyFormModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            if model.isSiteFixed, let site = model.site {
                LabeledField(siteTitle) {
                    FixedFieldValue(text: site.shortLabel)
                }
                .formField(PenaltyFormModel.Field.site)
            } else {
                PenaltyPickerField(
                    title: siteTitle,
                    value: model.site?.shortLabel,
                    kind: .site,
                    selectedID: model.site?.id,
                    onSelect: { (choice: PenaltyPickerChoice) in model.selectSite(choice) },
                    onClear: nil,
                    error: localizer.text(model.siteError)
                )
                .formField(PenaltyFormModel.Field.site)
            }
            personField
                .formField(PenaltyFormModel.Field.person)
        }
    }

    private var siteTitle: String {
        localizer(.select) + " " + localizer(.sitesManagement) + " *"
    }

    private var personTitle: String {
        localizer(model.isSiteSupervisorSubject ? .selectSiteSupervisor : .selectEmployee) + " *"
    }

    @ViewBuilder
    private var personField: some View {
        if let kind = model.personPicker {
            PenaltyPickerField(
                title: personTitle,
                value: model.person?.name,
                kind: kind,
                selectedID: model.person?.id,
                onSelect: { (choice: PenaltyPickerChoice) in model.selectPerson(choice) },
                onClear: nil,
                error: localizer.text(model.personError)
            )
        } else {
            LabeledField(personTitle) {
                VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                    Button {
                        if let refusal = model.personRefusal {
                            messages.show(refusal, kind: .error)
                        }
                    } label: {
                        FieldValueLabel(text: nil, placeholder: localizer(.pleaseSelectSiteFirst))
                    }
                    .buttonStyle(.plain)
                    if let error = localizer.text(model.personError) {
                        FieldErrorText(text: error)
                    }
                }
            }
        }
    }
}

/// The day the penalty counts for: from the first of last month to today.
private struct PenaltyFormDate: View {
    let model: PenaltyFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.date) + " *") {
            MahamDatePickerField(localizer(.date), date: model.date, in: model.dateRange, timeZone: model.clock.timeZone) { (chosen: Date) in
                model.setDate(chosen)
            }
        }
    }
}

/// The active penalty options, each with its preset amount.
private struct PenaltyFormOption: View {
    let model: PenaltyFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.penaltyOption) + " *") {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                if model.isLoadingOptions {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                        .accessibilityLabel(localizer(.loading))
                } else {
                    NavigationLink {
                        OptionListScreen(
                            title: localizer(.penaltyOptions),
                            options: choices,
                            selectedID: model.selectedOption?.id,
                            emptyTitle: localizer(.noPenaltyOptionsFound)
                        ) { (id: String?) in
                            guard let id else { return }
                            model.selectOption(id: id)
                        }
                    } label: {
                        FieldValueLabel(text: selectedLabel, placeholder: localizer(.selectPenaltyOption))
                    }
                    .buttonStyle(.plain)
                }
                if let error = localizer.text(model.optionError) {
                    FieldErrorText(text: error)
                }
            }
        }
    }

    private var choices: [OptionChoice] {
        model.options.map { (option: PenaltyOption) in
            OptionChoice(id: option.id, label: option.pickerLabel(languageCode: localizer.language.code))
        }
    }

    private var selectedLabel: String? {
        model.selectedOption.map { (option: PenaltyOption) in option.pickerLabel(languageCode: localizer.language.code) }
    }
}

/// Up to five pictures, optional.
private struct PenaltyFormPictures: View {
    let model: PenaltyFormModel
    let onAdd: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.documentsAttachments) + " (" + localizer(.optional) + ")") {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                if !model.files.isEmpty {
                    PickedFilesWrap(files: model.files) { (id: PickedFile.ID) in
                        model.removeFile(id: id)
                    }
                }
                if model.remainingFiles > 0 {
                    Button(action: onAdd) {
                        FieldValueLabel(text: nil, placeholder: localizer(.selectFile), systemImage: "photo.on.rectangle")
                    }
                    .buttonStyle(.plain)
                    Text(localizer(.maxFiles, "5") + " · " + localizer(.filesSupported, "PNG, JPG, JPEG, WEBP"))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                }
            }
        }
    }
}
