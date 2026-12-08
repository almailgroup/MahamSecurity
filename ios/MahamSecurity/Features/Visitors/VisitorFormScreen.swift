import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// A guard registers a visitor or changes one.
struct VisitorFormScreen: View {
    let arguments: VisitorFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: VisitorFormModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(title))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeVisitorFormModel(arguments: arguments)
                }
            }
    }

    private var title: LKey {
        if case .edit = arguments { return .updateVisitorEntry }
        return .addVisitorEntry
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            VisitorFormContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct VisitorFormContent: View {
    let model: VisitorFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            VisitorForm(model: model)
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }
}

/// Where the picked photo goes: a document or a vehicle.
private enum VisitorPhotoTarget {
    case document(VisitorDocumentKind)
    case vehicle(UUID)
}

private struct VisitorForm: View {
    let model: VisitorFormModel

    @Environment(Localizer.self) private var localizer
    @Environment(MessageCenter.self) private var messages
    @State private var pickRequest: FilePickRequest?
    @State private var photoTarget: VisitorPhotoTarget?
    @State private var viewer: AttachmentRequest?

    var body: some View {
        MahamScreen {
            VisitorNameField(model: model)
                .formField(VisitorFormField.name)
            VisitorContactFields(model: model)
                .formField(VisitorFormField.contact)
            if model.isEditing {
                VisitorTimesFields(model: model)
            }
            VisitorPurposeField(model: model)
                .formField(VisitorFormField.purpose)
            VisitorDocumentFields(model: model, kind: .civilID, onAdd: { addPhoto(to: .civilID) }, onOpen: open)
                .formField(VisitorFormField.civilID)
            VisitorDocumentFields(model: model, kind: .passport, onAdd: { addPhoto(to: .passport) }, onOpen: open)
                .formField(VisitorFormField.passport)
            if model.showsDocumentWarning {
                VisitorWarningText(text: localizer(.civilIdOrPassportRequiredError))
            }
            MahamTextArea(
                localizer(.notes),
                text: notes,
                prompt: localizer(.pleaseEnterNotes),
                error: localizer.text(model.notesError),
                maxLength: VisitorFormModel.notesLimit,
                isRequired: model.notesAreRequired
            )
            .formField(VisitorFormField.notes)
            VisitorVehicleToggle(model: model)
                .formField(VisitorFormField.vehicles)
            if model.hasVehicle {
                VisitorVehiclesFields(model: model, onPickImage: pickVehicleImage, onOpen: open)
            }
        }
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                Task {
                    await model.save()
                }
            }
            .disabled(!model.isSaveAvailable)
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: MahamSize.readableWidth)
        }
        .overlay {
            if model.isSaving {
                BlockingLoaderView()
            }
        }
        .filePicker($pickRequest, onPick: picked)
        .fullScreenCover(item: $viewer) { (request: AttachmentRequest) in
            AttachmentViewer(attachment: request.attachment)
        }
    }

    private var notes: Binding<String> {
        Binding(
            get: { model.notes },
            set: { (text: String) in model.setNotes(text) }
        )
    }

    private func addPhoto(to kind: VisitorDocumentKind) {
        if let refusal = model.imageRefusal(of: kind) {
            messages.show(refusal, kind: .error)
            return
        }
        photoTarget = .document(kind)
        pickRequest = FilePickRequest(sources: [.camera, .library], allowsPDF: false, selectionLimit: 1)
    }

    private func pickVehicleImage(_ id: UUID) {
        photoTarget = .vehicle(id)
        pickRequest = FilePickRequest(sources: [.camera, .library], allowsPDF: false, selectionLimit: 1)
    }

    private func picked(_ files: [PickedFile]) {
        guard let target = photoTarget else { return }
        photoTarget = nil
        switch target {
        case .document(let kind):
            model.addImage(files, to: kind)
        case .vehicle(let id):
            Task {
                await model.setVehicleImage(files, for: id)
            }
        }
    }

    private func open(_ attachment: TaskAttachment) {
        viewer = AttachmentRequest(attachment: attachment)
    }
}

/// A warning line in the error colour, under the field it is about.
private struct VisitorWarningText: View {
    let text: String

    var body: some View {
        Label {
            Text(text)
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.error)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: "exclamationmark.triangle")
                .foregroundStyle(MahamColor.error)
        }
    }
}

private struct VisitorNameField: View {
    let model: VisitorFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamTextField(
            localizer(.name),
            text: name,
            prompt: localizer(.enterFirstName),
            error: localizer.text(model.nameError)
        )
        .textContentType(.name)
        .textInputAutocapitalization(.words)
    }

    private var name: Binding<String> {
        Binding(
            get: { model.name },
            set: { (text: String) in model.setName(text) }
        )
    }
}

/// The mobile number with its country, the email address, and the warning while both
/// are empty.
private struct VisitorContactFields: View {
    let model: VisitorFormModel

    @Environment(Localizer.self) private var localizer
    @State private var showsCountries: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            MahamTextField(
                localizer(.mobileNumber),
                text: mobile,
                prompt: localizer(.enterMobileNumber),
                error: localizer.text(model.mobileError)
            ) {
                CountryCodeButton(country: model.country) {
                    showsCountries = true
                }
            }
            .keyboardType(.numberPad)
            .textContentType(.telephoneNumber)
            .phoneNumberField()
            MahamTextField(
                localizer(.emailLabel),
                text: email,
                prompt: localizer(.enterEmailAddressHint),
                error: localizer.text(model.emailError)
            )
            .keyboardType(.emailAddress)
            .textContentType(.emailAddress)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            if model.showsContactWarning {
                VisitorWarningText(text: localizer(.mobileOrEmailRequiredError))
            }
        }
        .sheet(isPresented: $showsCountries) {
            CountryPickerSheet(selection: model.country) { (country: Country) in
                model.selectCountry(country)
                showsCountries = false
            }
        }
    }

    private var mobile: Binding<String> {
        Binding(
            get: { model.mobile },
            set: { (text: String) in model.setMobile(text) }
        )
    }

    private var email: Binding<String> {
        Binding(
            get: { model.email },
            set: { (text: String) in model.setEmail(text) }
        )
    }
}

/// The check-in and check-out of a visitor being changed: a day and a time each.
private struct VisitorTimesFields: View {
    let model: VisitorFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(localizer(.checkIn), error: localizer.text(model.checkInError)) {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    VisitorDayControl(
                        title: localizer(.checkIn),
                        date: model.checkInDay,
                        range: model.checkInDayRange,
                        clock: model.clock,
                        onEmptyTap: { model.setCheckInDay(model.checkInDayRange.lowerBound) },
                        onChange: { (date: Date) in model.setCheckInDay(date) }
                    )
                    VisitorTimeControl(
                        title: localizer(.checkIn),
                        time: model.checkInTime,
                        clock: model.clock,
                        onEmptyTap: { model.setCheckInTime(model.suggestedTime(for: model.checkInDay)) },
                        onChange: { (date: Date) in model.setCheckInTime(date) }
                    )
                }
            }
            .formField(VisitorFormField.checkIn)
            LabeledField(localizer(.checkOut), error: localizer.text(model.checkOutError)) {
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    checkOutDay
                    VisitorTimeControl(
                        title: localizer(.checkOut),
                        time: model.checkOutTime,
                        clock: model.clock,
                        onEmptyTap: { model.setCheckOutTime(model.suggestedTime(for: model.checkOutDay)) },
                        onChange: { (date: Date) in model.setCheckOutTime(date) }
                    )
                }
            }
            .formField(VisitorFormField.checkOut)
        }
    }

    @ViewBuilder
    private var checkOutDay: some View {
        if let range = model.checkOutDayRange {
            VisitorDayControl(
                title: localizer(.checkOut),
                date: model.checkOutDay,
                range: range,
                clock: model.clock,
                onEmptyTap: { model.setCheckOutDay(range.lowerBound) },
                onChange: { (date: Date) in model.setCheckOutDay(date) }
            )
        } else {
            Button {
                model.explainMissingCheckInDay()
            } label: {
                FieldValueLabel(text: nil, placeholder: localizer(.selectDate), systemImage: "calendar")
            }
            .buttonStyle(.plain)
        }
    }
}

/// A day: a button until one is chosen, then a date field, in the company's time zone.
private struct VisitorDayControl: View {
    let title: String
    let date: Date?
    let range: ClosedRange<Date>
    let clock: CompanyClock
    let onEmptyTap: () -> Void
    let onChange: (Date) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if let date {
            MahamDatePickerField(title, date: date, in: range, timeZone: clock.timeZone, onChange: onChange)
        } else {
            Button(action: onEmptyTap) {
                FieldValueLabel(text: nil, placeholder: localizer(.selectDate), systemImage: "calendar")
            }
            .buttonStyle(.plain)
            .accessibilityLabel(title)
        }
    }
}

/// A time of day: a button until one is chosen, then a time field, in the company's time
/// zone.
private struct VisitorTimeControl: View {
    let title: String
    let time: Date?
    let clock: CompanyClock
    let onEmptyTap: () -> Void
    let onChange: (Date) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        if let time {
            MahamDatePickerField(title, date: time, kind: .time, timeZone: clock.timeZone, onChange: onChange)
        } else {
            Button(action: onEmptyTap) {
                FieldValueLabel(text: nil, placeholder: localizer(.selectTime), systemImage: "clock")
            }
            .buttonStyle(.plain)
            .accessibilityLabel(title)
        }
    }
}

/// The purpose of the visit, and the visitor's own reason for "Other".
private struct VisitorPurposeField: View {
    let model: VisitorFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            LabeledField(localizer(.purposeOfVisit), error: localizer.text(model.purposeError)) {
                Menu {
                    ForEach(VisitPurpose.formOrder, id: \.self) { (purpose: VisitPurpose) in
                        Button(localizer(purpose.title)) {
                            model.selectPurpose(purpose)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: model.purpose.map { (purpose: VisitPurpose) in localizer(purpose.title) },
                        placeholder: localizer(.pleaseSelectPurposeOfVisit),
                        systemImage: "chevron.up.chevron.down"
                    )
                }
                .buttonStyle(.plain)
            }
            if model.showsReason {
                MahamTextField(
                    localizer(.reason),
                    text: reason,
                    prompt: localizer(.pleaseEnterReason),
                    error: localizer.text(model.reasonError),
                    maxLength: VisitorFormModel.reasonRule.maxLength
                )
            }
        }
    }

    private var reason: Binding<String> {
        Binding(
            get: { model.reason },
            set: { (text: String) in model.setReason(text) }
        )
    }
}

/// A civil ID or a passport number, and once it is filled in the pictures of the document.
private struct VisitorDocumentFields: View {
    let model: VisitorFormModel
    let kind: VisitorDocumentKind
    let onAdd: () -> Void
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            numberField
            if model.showsImages(of: kind) {
                LabeledField(imagesLabel) {
                    VisitorDocumentImages(model: model, kind: kind, onAdd: onAdd, onOpen: onOpen)
                }
            }
        }
    }

    @ViewBuilder
    private var numberField: some View {
        switch kind {
        case .civilID:
            MahamTextField(
                localizer(.civilIdLabel),
                text: civilID,
                prompt: localizer(.enterCivilIdHint),
                error: localizer.text(model.civilIDError),
                maxLength: VisitorFormModel.civilIDLength
            )
            .keyboardType(.numberPad)
        case .passport:
            MahamTextField(
                localizer(.passportNumber),
                text: passport,
                prompt: localizer(.enterPassportNumberHint),
                error: localizer.text(model.passportError)
            )
            .textInputAutocapitalization(.characters)
            .autocorrectionDisabled()
        }
    }

    private var imagesLabel: String {
        let field: String = localizer(kind == .civilID ? .civilIdLabel : .passportNumber)
        return field + " " + localizer(.documentImageLabel) + " *"
    }

    private var civilID: Binding<String> {
        Binding(
            get: { model.civilID },
            set: { (text: String) in model.setCivilID(text) }
        )
    }

    private var passport: Binding<String> {
        Binding(
            get: { model.passportNumber },
            set: { (text: String) in model.setPassportNumber(text) }
        )
    }
}

/// The stored and the new pictures of a document, the button that adds one while there is
/// room, and the warning while there is none.
private struct VisitorDocumentImages: View {
    let model: VisitorFormModel
    let kind: VisitorDocumentKind
    let onAdd: () -> Void
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            if model.imageCount(of: kind) > 0 {
                tiles
            }
            if model.imageRefusal(of: kind) == nil {
                Button(action: onAdd) {
                    FieldValueLabel(text: nil, placeholder: localizer(.uploadDocumentImageHint), systemImage: "camera")
                }
                .buttonStyle(.plain)
            }
            if let missing = localizer.text(model.missingImagesText(of: kind)) {
                VisitorWarningText(text: missing)
            }
        }
    }

    private func storedTile(at index: Int) -> some View {
        let file: VisitorFile = model.storedImages(of: kind)[index]
        return VisitorStoredImageTile(
            attachment: model.attachment(for: file, id: "\(kind)-\(index)"),
            onOpen: onOpen,
            onRemove: { model.removeStoredImage(at: index, of: kind) }
        )
    }

    private var tiles: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: MahamSpacing.small) {
                ForEach(model.storedImages(of: kind).indices, id: \.self) { (index: Int) in
                    storedTile(at: index)
                }
                ForEach(model.newImages(of: kind)) { (file: PickedFile) in
                    PickedFileTile(name: file.fileName, imageData: file.data) {
                        model.removeNewImage(id: file.id, of: kind)
                    }
                }
            }
        }
    }
}

/// A stored picture with a button that takes it out; a tap opens it.
private struct VisitorStoredImageTile: View {
    let attachment: TaskAttachment
    let onOpen: (TaskAttachment) -> Void
    let onRemove: () -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Button {
                onOpen(attachment)
            } label: {
                AttachmentThumbnail(attachment: attachment, size: 76)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(attachment.name)
            .padding(.top, 14)
            .padding(.trailing, 14)
            Button(action: onRemove) {
                Image(systemName: "xmark.circle.fill")
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(Color.white, MahamColor.error)
                    .frame(width: 28, height: 28)
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget, alignment: .topTrailing)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.delete))
        }
    }
}

/// "Has vehicle": whether the visitor came with vehicles.
private struct VisitorVehicleToggle: View {
    let model: VisitorFormModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Toggle(isOn: hasVehicle) {
                    HStack(spacing: MahamSpacing.medium) {
                        Image(systemName: "car.fill")
                            .foregroundStyle(MahamColor.brand)
                            .frame(width: 40, height: 40)
                            .background(MahamColor.brand.opacity(0.1), in: Circle())
                            .accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(localizer(.hasVehicleLabel))
                                .font(MahamFont.bodyStrong)
                                .foregroundStyle(MahamColor.textPrimary)
                            Text(localizer(.hasVehicleDesc))
                                .font(MahamFont.caption)
                                .foregroundStyle(MahamColor.textSecondary)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }
                .toggleStyle(MahamSwitchToggleStyle())
                // Inside the card, so the scroll to the vehicles on an unfinished save
                // lands on the reason; the number is not on the form to fix here.
                if let legacy = localizer.text(model.legacyVehicleNoError) {
                    FieldErrorText(text: legacy)
                }
            }
        }
    }

    private var hasVehicle: Binding<Bool> {
        Binding(
            get: { model.hasVehicle },
            set: { (isOn: Bool) in model.setHasVehicle(isOn) }
        )
    }
}

/// The vehicles: a photo and a number each, and "Add Vehicle".
private struct VisitorVehiclesFields: View {
    let model: VisitorFormModel
    let onPickImage: (UUID) -> Void
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            Text(localizer(.vehiclesLabel))
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            ForEach(model.vehicles) { (vehicle: VisitorVehicleDraft) in
                VisitorVehicleRowView(
                    model: model,
                    vehicle: vehicle,
                    number: number(of: vehicle),
                    onPickImage: { onPickImage(vehicle.id) },
                    onOpen: onOpen
                )
            }
            MahamButton(localizer(.addVehicleButton), systemImage: "plus", kind: .secondary) {
                model.addVehicle()
            }
        }
    }

    /// The vehicle's place in the list, from one.
    private func number(of vehicle: VisitorVehicleDraft) -> Int {
        let index: Int = model.vehicles.firstIndex { (candidate: VisitorVehicleDraft) in candidate.id == vehicle.id } ?? 0
        return index + 1
    }
}

private struct VisitorVehicleRowView: View {
    let model: VisitorFormModel
    let vehicle: VisitorVehicleDraft
    let number: Int
    let onPickImage: () -> Void
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            HStack(alignment: .top, spacing: MahamSpacing.medium) {
                VisitorVehiclePhoto(
                    model: model,
                    vehicle: vehicle,
                    onPick: onPickImage,
                    onOpen: onOpen
                )
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    header
                    MahamTextField(
                        localizer(.vehicleNo),
                        text: vehicleNo,
                        prompt: localizer(.pleaseEnterVehicleNumber),
                        error: localizer.text(model.vehicleNoError(vehicle))
                    )
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                }
            }
        }
        .overlay {
            if model.isDuplicate(vehicle) || model.isMissingImage(vehicle) {
                RoundedRectangle.mahamRounded(MahamRadius.normal)
                    .strokeBorder(MahamColor.error, lineWidth: 1.5)
            }
        }
    }

    private var header: some View {
        HStack {
            Text(localizer(.vehiclesLabel) + " " + String(number))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
            Spacer(minLength: 0)
            if model.canRemoveVehicles {
                MahamIconButton(
                    localizer(.delete),
                    spokenTitle: localizer(.delete) + " " + localizer(.vehiclesLabel) + " " + String(number),
                    systemImage: "trash",
                    titlePlacement: .beside,
                    size: .compact,
                    role: .destructive
                ) {
                    model.removeVehicle(id: vehicle.id)
                }
                .layoutPriority(1)
            }
        }
    }

    private var vehicleNo: Binding<String> {
        Binding(
            get: { vehicle.vehicleNo },
            set: { (text: String) in model.setVehicleNo(text, for: vehicle.id) }
        )
    }
}

/// The vehicle's photo: a button that takes one, or the photo with a button that takes it
/// out. While the number is read from a new photo, a spinner covers it.
private struct VisitorVehiclePhoto: View {
    let model: VisitorFormModel
    let vehicle: VisitorVehicleDraft
    let onPick: () -> Void
    let onOpen: (TaskAttachment) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack(alignment: .topTrailing) {
            content
                .frame(width: 80, height: 80)
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
                .overlay {
                    if model.readingPlateVehicleID == vehicle.id {
                        ProgressView()
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                            .background(Color.black.opacity(0.35), in: RoundedRectangle.mahamRounded(MahamRadius.medium))
                            .accessibilityLabel(localizer(.loading))
                    }
                }
            if vehicle.hasImage {
                Button {
                    model.clearVehicleImage(id: vehicle.id)
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(MahamFont.bodyStrong)
                        .foregroundStyle(Color.white, MahamColor.error)
                        .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget, alignment: .topTrailing)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(localizer(.delete))
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let data = vehicle.newImage?.data, let image = UIImage(data: data) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
                .accessibilityLabel(localizer(.vehiclesLabel))
        } else if let stored = vehicle.storedImage {
            Button {
                onOpen(model.attachment(for: stored, id: vehicle.id.uuidString))
            } label: {
                AttachmentThumbnail(attachment: model.attachment(for: stored, id: vehicle.id.uuidString), size: 80)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.vehiclesLabel))
        } else {
            Button(action: onPick) {
                VStack(spacing: MahamSpacing.xSmall) {
                    Image(systemName: "camera")
                        .font(.system(size: MahamIconSize.listRow))
                    Text(localizer(.uploadFileText))
                        .font(.caption2.weight(.bold))
                        .multilineTextAlignment(.center)
                        .lineLimit(2)
                        .minimumScaleFactor(0.7)
                }
                .foregroundStyle(MahamColor.textSecondary)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(MahamColor.surfaceMuted)
                .overlay {
                    RoundedRectangle.mahamRounded(MahamRadius.medium)
                        .strokeBorder(model.isMissingImage(vehicle) ? MahamColor.error : MahamColor.outlineStrong, lineWidth: 1.5)
                }
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.uploadFileText))
        }
    }
}
