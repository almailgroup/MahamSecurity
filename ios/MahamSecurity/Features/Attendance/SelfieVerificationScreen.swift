import AVFoundation
import MahamFeatures
import SwiftUI

/// The selfie a notification asks for during a shift: a selfie reminder, its warning, or
/// an attendance alert. The photo is taken with the check-in selfie's camera and sent with
/// "Submit Verification". A guard answering a reminder may send a reason instead, and the
/// warning asks for a reason in any case.
struct SelfieVerificationScreen: View {
    let arguments: SelfieVerificationArguments?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @Environment(NavigationState.self) private var navigation

    @State private var camera: FrontCamera?
    @State private var model: SelfieVerificationModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.selfieVerification))
            .navigationBarTitleDisplayMode(.inline)
            // No way back while the selfie is on its way.
            .navigationBarBackButtonHidden(model?.isSubmitting ?? false)
            .task {
                let current: SelfieVerificationModel = prepare()
                await current.start()
            }
            .onDisappear {
                model?.disappear()
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model, let camera {
            if model.mayOpen {
                SelfieVerificationContent(model: model, session: camera.session)
            } else {
                AccessDeniedView(goBack: { navigation.pop() })
            }
        } else {
            LoadingStateView()
        }
    }

    /// The camera and the model are made when the screen first appears, not with the
    /// view's value, which SwiftUI makes many times.
    private func prepare() -> SelfieVerificationModel {
        if let model { return model }
        let newCamera: FrontCamera = FrontCamera()
        let newModel: SelfieVerificationModel = app.makeSelfieVerificationModel(arguments: arguments, camera: newCamera)
        camera = newCamera
        model = newModel
        return newModel
    }
}

private struct SelfieVerificationContent: View {
    @Bindable var model: SelfieVerificationModel
    let session: AVCaptureSession

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Text(localizer(model.introduction))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                if model.requiresReason {
                    hint
                    reasonField
                }
                if model.offersUnableNow {
                    unableNowBox
                    if model.isUnableNow {
                        reasonField
                    }
                }
                if model.showsPhotoArea {
                    SelfiePhotoArea(capture: model.selfie, isLocked: model.isSubmitting)
                }
            }
            .padding(MahamSpacing.normal)
            .frame(maxWidth: MahamSize.readableWidth)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom) {
            BottomActionButton(
                title: localizer(.submitVerification),
                systemImage: "checkmark.shield",
                size: .key,
                isLoading: model.isSubmitting
            ) {
                submit()
            }
        }
        .selfieCamera(model.selfie, session: session)
        .mahamDialog(
            localizer(.selfieReminderWarningTitle),
            isPresented: showsWarning,
            message: localizer(.selfieReminderAttendanceAtRisk) + "\n\n" + localizer(.selfieReminderProvideReasonHint),
            actions: [
                MahamDialogAction(localizer(.ok)) { [model] in
                    model.dismissWarning()
                }
            ]
        )
    }

    private var hint: some View {
        Text(localizer(.selfieReminderProvideReasonHint))
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var reasonField: some View {
        MahamTextArea(
            localizer(.selfieReminderReasonLabel),
            text: $model.reason,
            prompt: localizer(.selfieReminderEnterReason),
            error: model.reasonError.map { (key: LKey) -> String in localizer(key) },
            maxLength: SelfieVerificationModel.reasonLengths.upperBound,
            isRequired: true
        )
        .disabled(model.isSubmitting)
    }

    /// "Unable to upload selfie right now": a reason goes in place of the photo.
    private var unableNowBox: some View {
        Toggle(isOn: unableNow) {
            VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
                Text(localizer(.selfieReminderUnableNow))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(localizer(.selfieReminderProvideReasonHint))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .toggleStyle(MahamCheckboxToggleStyle())
        .disabled(model.isSubmitting)
    }

    private var unableNow: Binding<Bool> {
        Binding(
            get: { model.isUnableNow },
            set: { (isOn: Bool) in model.setUnableNow(isOn) }
        )
    }

    private var showsWarning: Binding<Bool> {
        Binding(
            get: { model.showsWarning },
            set: { (isShown: Bool) in
                if !isShown { model.dismissWarning() }
            }
        )
    }

    private func submit() {
        KeyboardControl.dismiss()
        Task {
            await model.submit()
        }
    }
}
