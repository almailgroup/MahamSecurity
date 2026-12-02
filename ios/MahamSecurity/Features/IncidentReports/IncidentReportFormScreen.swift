import MahamCore
import MahamFeatures
import SwiftUI

/// Writing an incident report, or changing one.
struct IncidentReportFormScreen: View {
    let report: IncidentReport?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: IncidentReportFormModel?

    var body: some View {
        Group {
            if let model {
                IncidentReportFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(report == nil ? .addIncidentReport : .updateIncidentReport))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeIncidentReportFormModel(report: report)
            }
        }
    }
}

private struct IncidentReportFormContent: View {
    let model: IncidentReportFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            IncidentReportForm(model: model)
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

private struct IncidentReportForm: View {
    let model: IncidentReportFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen {
            IncidentLocationSection(state: model.location)
            IncidentDateField(model: model)
            if model.requiresSite {
                IncidentSiteField(model: model)
            }
            IncidentTypeField(model: model)
            MahamTextField(
                localizer(.subject) + " *",
                text: subject,
                prompt: localizer(.pleaseEnterTitle),
                error: localizer.text(model.subjectError)
            )
            MahamTextArea(
                localizer(.description) + " *",
                text: description,
                prompt: localizer(.pleaseEnterDescription),
                error: localizer.text(model.descriptionError),
                maxLength: IncidentReportFormModel.descriptionLimit
            )
            DocumentFilesField(
                title: localizer(.uploadDocuments),
                storedFiles: StoredFileItem.items(model.storedDocuments, configuration: app.configuration),
                pickedFiles: model.newFiles,
                onRemoveStored: { (index: Int) in model.removeStoredDocument(at: index) },
                onRemovePicked: { (id: PickedFile.ID) in model.removeNewFile(id: id) },
                onAdd: askForFiles
            )
        }
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), isLoading: model.isSaving) {
                Task {
                    await model.save()
                }
            }
            .disabled(!model.canSave)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    private var subject: Binding<String> {
        Binding(
            get: { model.subject },
            set: { (text: String) in model.setSubject(text) }
        )
    }

    private var description: Binding<String> {
        Binding(
            get: { model.description },
            set: { (text: String) in model.setDescription(text) }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}

/// Where the device is: being found, its address, or a note that the report goes
/// without it.
private struct IncidentLocationSection: View {
    let state: IncidentLocationState

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch state {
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
        case .notNeeded, .unavailable:
            EmptyView()
        }
    }
}

/// "Incident date and time": a day and a time in the company's zone, never after now.
private struct IncidentDateField: View {
    let model: IncidentReportFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.incidentDateTime) + " *") {
            HStack {
                DatePicker(
                    localizer(.incidentDateTime),
                    selection: date,
                    in: model.dateRange,
                    displayedComponents: [.date, .hourAndMinute]
                )
                .labelsHidden()
                .environment(\.timeZone, model.clock.timeZone)
                .environment(\.calendar, model.clock.calendar)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, MahamSpacing.normal)
            .frame(minHeight: MahamSize.control)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
            .accessibilityValue(model.incidentDateText)
        }
    }

    private var date: Binding<Date> {
        Binding(
            get: { model.incidentDate },
            set: { (chosen: Date) in model.setIncidentDate(chosen) }
        )
    }
}

/// "Site": the site of a site supervisor's report.
private struct IncidentSiteField: View {
    let model: IncidentReportFormModel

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
                            options: model.sites.map { (site: SiteOption) in OptionChoice(id: site.id, label: site.name ?? site.label) },
                            selectedID: model.selectedSiteID,
                            emptyTitle: localizer(.noDataFound)
                        ) { (id: String?) in
                            guard let id else { return }
                            model.selectSite(id: id)
                        }
                    } label: {
                        FieldValueLabel(text: model.selectedSite.map { (site: SiteOption) in site.name ?? site.label }, placeholder: localizer(.selectSite))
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

/// "Incident type": the kinds the company names, in the chosen language.
private struct IncidentTypeField: View {
    let model: IncidentReportFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        LabeledField(localizer(.incidentType) + " *") {
            if model.isLoadingTypes {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: MahamSize.control)
                    .accessibilityLabel(localizer(.loading))
            } else {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.selectIncidentType),
                        options: choices,
                        selectedID: model.selectedTypeID,
                        emptyTitle: localizer(model.typesFailed ? .noDataFound : .noIncidentTypesAvailable)
                    ) { (id: String?) in
                        guard let id else { return }
                        model.selectType(id: id)
                    }
                } label: {
                    FieldValueLabel(text: selectedName, placeholder: localizer(.selectIncidentType))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var choices: [OptionChoice] {
        model.types.map { (type: IncidentType) in
            OptionChoice(id: type.id, label: type.name(for: localizer.language.code))
        }
    }

    private var selectedName: String? {
        model.selectedType.map { (type: IncidentType) in type.name(for: localizer.language.code) }
    }
}
