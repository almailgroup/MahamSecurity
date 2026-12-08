import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// The proof of a parcel: for a walk-in report the type, then a comment and up to five
/// photos or files. It closes once the server has the proof.
struct DeliveryProofSheet: View {
    let purpose: DeliveryProofModel.Purpose
    let onSaved: (Delivery) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: DeliveryProofModel?

    private var title: LKey {
        purpose == .report ? .deliveryReport : .deliveryMarkReceived
    }

    var body: some View {
        Group {
            if let model {
                DeliveryProofForm(model: model, onSaved: onSaved)
            } else {
                MahamSheet(localizer(title)) {
                    LoadingStateView()
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeDeliveryProofModel(purpose: purpose)
            }
        }
    }
}

private struct DeliveryProofForm: View {
    let model: DeliveryProofModel
    let onSaved: (Delivery) -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamSheet(localizer(model.titleKey), detents: [.large]) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(model.hintKey))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                if model.needsType {
                    DeliveryTypeField(model: model)
                        .formField(DeliveryProofModel.Field.type)
                }
                MahamTextArea(
                    localizer(.deliveryComment),
                    text: comment,
                    prompt: localizer(.deliveryCommentHint),
                    error: localizer.text(model.commentError),
                    maxLength: DeliveryProofModel.commentLimit
                )
                .formField(DeliveryProofModel.Field.comment)
                VStack(alignment: .leading, spacing: MahamSpacing.small) {
                    sourceButtons
                    if !model.files.isEmpty {
                        PickedFilesWrap(files: model.files) { (id: PickedFile.ID) in
                            model.removeFile(id: id)
                        }
                    }
                    if let error = localizer.text(model.filesError ?? model.error) {
                        FieldErrorText(text: error)
                    }
                }
                .formField(DeliveryProofModel.Field.files)
                actions
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isSaving)
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
        .task {
            await model.start()
        }
        .onChange(of: model.saved) { _, saved in
            guard let saved else { return }
            onSaved(saved)
            dismiss()
        }
    }

    private var sourceButtons: some View {
        MahamButtonRow {
            photoButton
            fileButton
        }
    }

    private var photoButton: some View {
        MahamButton(localizer(.deliveryTakePhoto), systemImage: "camera", kind: .secondary, size: .compact) {
            guard model.mayAddFiles() else { return }
            pickRequest = FilePickRequest(sources: [.camera], allowsPDF: false, selectionLimit: 1)
        }
    }

    private var fileButton: some View {
        MahamButton(localizer(.deliveryUploadFile), systemImage: "paperclip", kind: .secondary, size: .compact) {
            guard model.mayAddFiles() else { return }
            pickRequest = FilePickRequest(
                sources: [.files],
                allowsPDF: true,
                selectionLimit: model.remainingFiles,
                allowsWordDocuments: true
            )
        }
    }

    private var actions: some View {
        VStack(spacing: MahamSpacing.betweenButtons) {
            MahamButton(localizer(.deliverySave), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                Task {
                    await model.save()
                }
            }
            MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                dismiss()
            }
            .disabled(model.isSaving)
        }
        .padding(.top, MahamSpacing.small)
    }

    private var comment: Binding<String> {
        Binding(
            get: { model.comment },
            set: { (text: String) in model.comment = text }
        )
    }
}

/// The type of a walk-in delivery: a spinner while the types load, a line when there are
/// none, the choice otherwise.
private struct DeliveryTypeField: View {
    let model: DeliveryProofModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            choice
            if let error = localizer.text(model.typeError) {
                FieldErrorText(text: error)
            }
        }
    }

    @ViewBuilder
    private var choice: some View {
        if model.isLoadingTypes {
            ProgressView()
                .frame(maxWidth: .infinity)
                .accessibilityLabel(localizer(.loading))
        } else if model.types.isEmpty {
            Text(localizer(.deliveryNoTypes))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
        } else {
            LabeledField(localizer(.deliverySelectType)) {
                Menu {
                    ForEach(model.types) { (type: DeliveryType) in
                        Button(type.title(for: localizer.language.code)) {
                            model.selectType(type.id)
                        }
                    }
                } label: {
                    FieldValueLabel(
                        text: model.typeTitle(languageCode: localizer.language.code),
                        placeholder: localizer(.deliverySelectType),
                        systemImage: "chevron.up.chevron.down"
                    )
                }
                .buttonStyle(.plain)
            }
        }
    }
}

/// A comment for a step of a delivery: accepting it, with an optional comment.
struct DeliveryCommentSheet: View {
    let title: String
    let saveTitle: String
    let isSaving: Bool
    let onSave: (String) -> Void

    @State private var comment: String = ""
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(title) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextArea(
                    localizer(.deliveryOptionalComment),
                    text: $comment,
                    prompt: localizer(.deliveryCommentHint),
                    maxLength: DeliveryTransferModel.commentLimit
                )
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(saveTitle, systemImage: "checkmark", size: .key, isLoading: isSaving) {
                        onSave(comment)
                    }
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                    .disabled(isSaving)
                }
                .padding(.top, MahamSpacing.small)
            }
        }
        .interactiveDismissDisabled(isSaving)
    }
}

/// Passing an expected delivery to another guard of the site.
struct DeliveryTransferSheet: View {
    let deliveryID: String
    let onSaved: (Delivery) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: DeliveryTransferModel?

    var body: some View {
        Group {
            if let model {
                DeliveryTransferForm(model: model, onSaved: onSaved)
            } else {
                MahamSheet(localizer(.deliveryTransferTitle)) {
                    LoadingStateView()
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeDeliveryTransferModel(deliveryID: deliveryID)
            }
        }
    }
}

private struct DeliveryTransferForm: View {
    let model: DeliveryTransferModel
    let onSaved: (Delivery) -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.deliveryTransferTitle)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(.deliveryTransferHint))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                guardField
                    .formField(DeliveryTransferField.person)
                MahamTextArea(
                    localizer(.deliveryOptionalComment),
                    text: comment,
                    prompt: localizer(.deliveryCommentHint),
                    maxLength: DeliveryTransferModel.commentLimit
                )
                if let error = localizer.text(model.error) {
                    Text(error)
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.error)
                }
                VStack(spacing: MahamSpacing.betweenButtons) {
                    MahamButton(localizer(.deliveryTransfer), systemImage: "arrow.left.arrow.right", size: .key, isLoading: model.isSaving) {
                        Task {
                            await model.submit()
                        }
                    }
                    .disabled(!model.canSubmit)
                    MahamButton(localizer(.cancel), kind: .secondary, size: .key) {
                        dismiss()
                    }
                    .disabled(model.isSaving)
                }
                .padding(.top, MahamSpacing.small)
            }
            .formCheckFeedback(model.check)
        }
        .interactiveDismissDisabled(model.isSaving)
        .task {
            await model.start()
        }
        .onChange(of: model.saved) { _, saved in
            guard let saved else { return }
            onSaved(saved)
            dismiss()
        }
    }

    @ViewBuilder
    private var guardField: some View {
        if model.isLoading {
            ProgressView()
                .frame(maxWidth: .infinity)
                .accessibilityLabel(localizer(.loading))
        } else if model.guards.isEmpty {
            Text(localizer(.deliveryTransferNoGuards))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
        } else {
            LabeledField(localizer(.deliveryGuard)) {
                NavigationLink {
                    OptionListScreen(
                        title: localizer(.deliveryGuard),
                        options: model.guards.map { (person: DeliveryPerson) in OptionChoice(id: person.id, label: person.name) },
                        selectedID: model.selectedGuardID,
                        emptyTitle: localizer(.deliveryTransferNoGuards)
                    ) { (id: String?) in
                        model.selectGuard(id)
                    }
                } label: {
                    FieldValueLabel(text: model.selectedGuardName, placeholder: localizer(.deliveryGuard))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var comment: Binding<String> {
        Binding(
            get: { model.comment },
            set: { (text: String) in model.comment = text }
        )
    }
}
