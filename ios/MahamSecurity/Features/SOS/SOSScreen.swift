import MahamCore
import MahamFeatures
import SwiftUI

/// "Emergency": the SOS button of a guard or a site supervisor, its five-second countdown
/// that a tap calls off, and the emergency note. The model is the app's one instance, so an
/// alert under way goes out even when the user leaves the screen.
struct SOSScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        content
            .navigationTitle(localizer(.emergency))
            .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder
    private var content: some View {
        if app.sos.isSender {
            SOSAlertContent(model: app.sos)
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background { MahamBackground() }
        }
    }
}

private struct SOSAlertContent: View {
    let model: SOSAlertModel

    @Environment(Localizer.self) private var localizer
    @State private var showsInfo: Bool = false

    var body: some View {
        MahamScreen(spacing: MahamSpacing.xLarge) {
            control
                .frame(maxWidth: .infinity)
                .padding(.top, MahamSpacing.xLarge)
            MahamTextArea(
                localizer(.emergencyNote),
                text: note,
                prompt: localizer(.pleaseEnterEmergencyNote),
                error: localizer.text(model.noteError),
                isRequired: model.isNoteRequired
            )
            .disabled(model.phase == .sending)
        }
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button {
                    model.openHistory()
                } label: {
                    Image(systemName: "clock.arrow.circlepath")
                }
                .accessibilityLabel(localizer(.sosAlertHistoryTitle))
                Button {
                    showsInfo = true
                } label: {
                    Image(systemName: "info.circle")
                }
                .accessibilityLabel(localizer(.sos))
            }
        }
        .alert(localizer(.sos), isPresented: $showsInfo) {
            Button(localizer(.close), role: .cancel) {}
        } message: {
            Text(localizer(.sosInfoDesc))
        }
        .permissionAlert(
            model.permissionAlert,
            onOpenSettings: { model.openSettings() },
            onDismiss: { model.dismissPermissionAlert() }
        )
        .task {
            await model.appear()
        }
    }

    @ViewBuilder
    private var control: some View {
        if model.isBusy {
            SOSRunningControl(model: model)
        } else {
            SOSButton(model: model)
        }
    }

    private var note: Binding<String> {
        Binding(
            get: { model.note },
            set: { (value: String) in model.note = value }
        )
    }
}

/// The large red button.
private struct SOSButton: View {
    let model: SOSAlertModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button {
            Task {
                await model.press()
            }
        } label: {
            Text(localizer(.sosLabel))
                .font(.system(size: 56, weight: .semibold))
                .foregroundStyle(Color.white)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .padding(MahamSpacing.large)
                .frame(width: 200, height: 200)
                .mahamGlass(in: Circle(), tint: MahamColor.error, interactive: true)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(localizer(.sos))
        .accessibilityHint(localizer(.sosInfoDesc))
    }
}

/// The running alert: a pulsing circle that calls the alert off while it can still be
/// called off, and a spinner while it is being sent.
private struct SOSRunningControl: View {
    let model: SOSAlertModel

    @Environment(Localizer.self) private var localizer
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isPulsing: Bool = false

    var body: some View {
        VStack(spacing: MahamSpacing.large) {
            Button {
                model.cancel()
            } label: {
                pulse
            }
            .buttonStyle(.plain)
            .disabled(!model.canCancel)
            .accessibilityLabel(localizer(.cancel))
            .accessibilityHint(localizer(.notePleaseTapOnSosButtonToCancelEmergencyAlert))
            Text(localizer(.notePleaseTapOnSosButtonToCancelEmergencyAlert))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .onAppear {
            isPulsing = !reduceMotion
        }
    }

    private var pulse: some View {
        ZStack {
            Circle()
                .fill(MahamColor.error.opacity(0.16))
                .frame(width: 260, height: 260)
                .scaleEffect(isPulsing ? 1 : 0.8)
            Circle()
                .fill(MahamColor.error.opacity(0.3))
                .frame(width: 220, height: 220)
                .scaleEffect(isPulsing ? 1 : 0.86)
            Circle()
                .fill(MahamColor.error)
                .frame(width: 180, height: 180)
            centre
        }
        .frame(width: 270, height: 270)
        .animation(
            isPulsing ? Animation.easeInOut(duration: 0.8).repeatForever(autoreverses: true) : nil,
            value: isPulsing
        )
        .contentShape(Circle())
    }

    @ViewBuilder
    private var centre: some View {
        if model.phase == .sending {
            ProgressView()
                .tint(Color.white)
                .controlSize(.large)
                .accessibilityLabel(localizer(.loading))
        } else {
            Image(systemName: "xmark")
                .font(.system(size: 44, weight: .bold))
                .foregroundStyle(Color.white)
                .accessibilityHidden(true)
        }
    }
}
