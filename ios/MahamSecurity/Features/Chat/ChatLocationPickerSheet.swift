import MahamCore
import MahamFeatures
import SwiftUI

/// "Select Location": finds the device's position, shows it on a map, and sends it.
struct ChatLocationPickerSheet: View {
    let onSend: (ChatPendingLocation) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: ChatLocationModel?

    var body: some View {
        MahamSheet(localizer(.selectLocation), detents: [.large]) {
            if let model {
                ChatLocationContent(model: model, onSend: onSend)
            } else {
                LoadingStateView()
            }
        }
        .task {
            if model == nil {
                model = app.makeChatLocationModel()
            }
            await model?.start()
        }
    }
}

private struct ChatLocationContent: View {
    let model: ChatLocationModel
    let onSend: (ChatPendingLocation) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        switch model.phase {
        case .locating:
            LoadingStateView()
                .frame(minHeight: 320)
        case .unavailable:
            StateMessageView(
                systemImage: "location.slash",
                tone: .danger,
                title: localizer(.locationRequired)
            )
            .frame(minHeight: 320)
        case .found(let location):
            found(location)
        }
    }

    private func found(_ location: ChatPendingLocation) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.normal) {
            ChatMapPreview(latitude: location.latitude, longitude: location.longitude, title: localizer(.location))
                .frame(height: 320)
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.normal))
            if !location.address.isEmpty {
                Text(location.address)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let accuracy = localizer.text(model.accuracyText) {
                Text(accuracy)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            MahamButton(localizer(.chatSendCurrentLocation), systemImage: "location.fill", size: .key) {
                onSend(location)
            }
        }
    }
}
