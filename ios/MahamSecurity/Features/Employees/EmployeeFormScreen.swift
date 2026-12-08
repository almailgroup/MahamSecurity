import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// "Add Employee" and "Edit Employee": the employee's account, addresses, work, papers and
/// files. A change keeps the gender, height, weight and join date as they are.
struct EmployeeFormScreen: View {
    let arguments: EmployeeFormArguments

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: EmployeeFormModel?

    var body: some View {
        Group {
            if let model {
                EmployeeFormContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(arguments.isEditing ? .editEmployee : .addEmployee))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeEmployeeFormModel(arguments: arguments)
            }
        }
    }
}

private struct EmployeeFormContent: View {
    let model: EmployeeFormModel

    @Environment(NavigationState.self) private var navigation

    var body: some View {
        if model.canUse {
            LoadPhaseView(model.phase, retry: retry) {
                EmployeeFormBody(model: model)
            }
            .task {
                await model.start()
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

private struct EmployeeFormBody: View {
    let model: EmployeeFormModel

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var pickRequest: FilePickRequest?

    var body: some View {
        MahamScreen(spacing: MahamSpacing.large, onRefresh: { await model.refreshOptions() }) {
            AccountPhotoHeader(
                name: model.name,
                pickedPhoto: model.pickedPhoto,
                photoPath: model.photoPath,
                isDisabled: model.isProcessingPhoto || model.isSaving
            ) { (data: Data) in
                // A picture without a face is refused.
                Task {
                    await model.choosePhoto(data)
                }
            }
            if !model.missingPrerequisites.isEmpty {
                AccountPrerequisiteBanner(
                    intro: model.prerequisiteIntro,
                    items: model.missingPrerequisites,
                    footer: model.prerequisiteFooter
                )
            }
            // What the server needs first; the rest folded under "Optional".
            EmployeeAccountSection(model: model)
            EmployeeAddressSection(model: model, kind: .permanent)
            EmployeeWorkSection(model: model)
            EmployeeIdentitySection(model: model, part: .passportAndCivilID)
            EmployeeOptionalFold(isOpen: model.showsOptional, onToggle: { model.toggleOptional() }) {
                EmployeeMeasureFields(model: model)
                EmployeeAddressSection(model: model, kind: .present)
                EmployeeIdentitySection(model: model, part: .drivingLicence)
                EmployeeExtrasSection(model: model, onAddFiles: askForFiles)
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .formCheckFeedback(model.check)
        .safeAreaInset(edge: .bottom) {
            MahamButton(localizer(model.saveTitle), systemImage: "checkmark", size: .key, isLoading: model.isSaving) {
                KeyboardControl.dismiss()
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
            if model.isSaving || model.isProcessingPhoto || model.isCheckingPolicy {
                BlockingLoaderView()
            }
        }
        .sheet(isPresented: showsPolicyChange) {
            if let change = model.policyChange {
                EmployeeLeavePolicyChangeSheet(model: change)
            }
        }
        .filePicker($pickRequest) { (files: [PickedFile]) in
            model.addFiles(files)
        }
    }

    /// Open while the model holds a change; closing the sheet in any way tells the model,
    /// which keeps the new policy only when it was confirmed.
    private var showsPolicyChange: Binding<Bool> {
        Binding(
            get: { model.policyChange != nil },
            set: { (isShown: Bool) in
                if !isShown {
                    model.finishPolicyChange()
                }
            }
        )
    }

    private func askForFiles() {
        if let refusal = model.addFilesRefusal() {
            app.messages.show(refusal, kind: .error)
            return
        }
        pickRequest = FilePickRequest(
            sources: [.camera, .library, .files],
            allowsPDF: true,
            selectionLimit: max(1, model.remainingFiles)
        )
    }
}
