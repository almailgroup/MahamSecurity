import MahamCore
import MahamFeatures
import SwiftUI

/// "Emergency": the SOS button of a guard or a site supervisor, its five-second countdown
/// that a tap calls off, and the emergency note. The model is the app's one instance, so an
/// alert under way goes out even when the user leaves the screen.
///
/// Each second of the countdown is felt as a light tap and shown as a number; a sent alert
/// is felt as a success and said on the screen until it is left.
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

    var body: some View {
        MahamScreen(spacing: MahamSpacing.xLarge) {
            control
                .frame(maxWidth: .infinity)
                .padding(.top, MahamSpacing.large)
            // What the button does, on the screen rather than behind an info symbol.
            Text(localizer(.sosInstructions))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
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
            ToolbarItem(placement: .topBarTrailing) {
                MahamToolbarButton(localizer(.sosAlertHistoryTitle), systemImage: "clock.arrow.circlepath") {
                    model.openHistory()
                }
            }
        }
        .permissionAlert(
            model.permissionAlert,
            onOpenSettings: { model.openSettings() },
            onDismiss: { model.dismissPermissionAlert() }
        )
        .task {
            await model.appear()
        }
        .onDisappear {
            model.disappear()
        }
        .sensoryFeedback(trigger: model.secondsLeft) { (_: Int?, newValue: Int?) -> SensoryFeedback? in
            newValue == nil ? nil : SensoryFeedback.impact(weight: .light)
        }
        .sensoryFeedback(trigger: model.phase) { (_: SOSAlertModel.Phase, newValue: SOSAlertModel.Phase) -> SensoryFeedback? in
            newValue == .sent ? SensoryFeedback.success : nil
        }
    }

    @ViewBuilder
    private var control: some View {
        if model.isBusy {
            SOSRunningControl(model: model)
        } else if model.phase == .sent {
            VStack(spacing: MahamSpacing.large) {
                SOSSentNote()
                SOSButton(model: model)
            }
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

/// The large red button: the full width, 200 points tall, with a warning symbol over the
/// word.
private struct SOSButton: View {
    let model: SOSAlertModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        Button {
            Task {
                await model.press()
            }
        } label: {
            VStack(spacing: MahamSpacing.small) {
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(.system(size: 48, weight: .semibold))
                    .accessibilityHidden(true)
                Text(localizer(.sosLabel))
                    .font(.system(size: 48, weight: .bold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
            }
            .foregroundStyle(MahamColor.onError)
            .padding(MahamSpacing.large)
            .frame(maxWidth: .infinity, minHeight: 200)
            .mahamGlass(in: RoundedRectangle.mahamRounded(MahamRadius.xLarge), tint: MahamColor.error, interactive: true)
            .contentShape(RoundedRectangle.mahamRounded(MahamRadius.xLarge))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(localizer(.sos))
        .accessibilityHint(localizer(.sosInstructions))
    }
}

/// "SOS alert sent successfully.", in place of a banner that would go away, until the
/// screen is left.
private struct SOSSentNote: View {
    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .center, spacing: MahamSpacing.medium) {
            Image(systemName: "checkmark.circle.fill")
                .font(MahamFont.title)
                .foregroundStyle(MahamColor.success)
                .accessibilityHidden(true)
            Text(localizer(.sosAlertDesc))
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.success.opacity(0.12), in: RoundedRectangle.mahamRounded(MahamRadius.normal))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.normal)
                .strokeBorder(MahamColor.success, lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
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
            .accessibilityValue(model.secondsLeft.map { (seconds: Int) -> String in "\(seconds)" } ?? "")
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
                .tint(MahamColor.onError)
                .controlSize(.large)
                .accessibilityLabel(localizer(.loading))
        } else {
            VStack(spacing: MahamSpacing.xSmall) {
                if let seconds = model.secondsLeft {
                    // The seconds left to call it off.
                    Text(verbatim: "\(seconds)")
                        .font(MahamFont.display)
                        .monospacedDigit()
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        .contentTransition(.numericText(countsDown: true))
                } else {
                    Image(systemName: "xmark")
                        .font(.system(size: 44, weight: .bold))
                }
                MahamControlLabel(localizer(.cancel))
                    .frame(maxWidth: 150)
            }
            .foregroundStyle(MahamColor.onError)
            .accessibilityHidden(true)
        }
    }
}
