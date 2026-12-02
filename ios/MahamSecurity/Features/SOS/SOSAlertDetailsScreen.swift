import CoreLocation
import MahamCore
import MahamFeatures
import MapKit
import SwiftUI

/// One SOS alert: the message, when and where, the map, who raised it and the answers. The
/// company owner can answer it.
struct SOSAlertDetailsScreen: View {
    let alertID: String

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: SOSAlertDetailsModel?

    var body: some View {
        Group {
            if let model {
                SOSAlertDetailsContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.sosAlertDetailsTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeSOSAlertDetailsModel(alertID: alertID)
            }
        }
    }
}

private struct SOSAlertDetailsContent: View {
    let model: SOSAlertDetailsModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @State private var showsReply: Bool = false

    var body: some View {
        if model.canView {
            phaseContent
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        if model.canReply {
                            Button(localizer(.reply)) {
                                showsReply = true
                            }
                        }
                    }
                }
                .sheet(isPresented: $showsReply) {
                    SOSReplySheet(model: model)
                }
                .task {
                    await model.loadIfNeeded()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var phaseContent: some View {
        switch model.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary, retry: reload)
                .frame(maxHeight: .infinity)
        case .loaded:
            if let details = model.details(languageCode: localizer.language.code) {
                MahamScreen(onRefresh: { await model.load() }) {
                    SOSAlertSummaryCard(details: details)
                    SOSAlertPeopleSections(details: details)
                }
            }
        }
    }

    private func reload() {
        Task {
            await model.load()
        }
    }
}

/// The message, the time, the place, the map and the way to the Maps app.
private struct SOSAlertSummaryCard: View {
    let details: SOSAlertDetails

    @Environment(\.openURL) private var openURL
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamCard {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                Text(details.message ?? localizer(.emergency))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if let time = details.time {
                    detailLine(time, systemImage: "clock")
                }
                if let location = details.location {
                    detailLine(location, systemImage: "mappin.and.ellipse")
                }
                if let position = details.position {
                    SOSAlertMap(position: position, title: localizer(.sos))
                    if let url = position.mapsURL {
                        Button {
                            openURL(url)
                        } label: {
                            Label(localizer(.sosAlertDetailsOpenInMaps), systemImage: "map")
                                .font(MahamFont.label)
                                .foregroundStyle(MahamColor.brand)
                                .frame(minHeight: MahamSize.minimumTapTarget)
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private func detailLine(_ text: String, systemImage: String) -> some View {
        Label {
            Text(text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: systemImage)
                .foregroundStyle(MahamColor.brand)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// A small map of where the alert was raised, with one pin.
private struct SOSAlertMap: View {
    let position: SOSPosition
    let title: String

    @State private var camera: MapCameraPosition

    init(position: SOSPosition, title: String) {
        self.position = position
        self.title = title
        let region: MKCoordinateRegion = MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: position.latitude, longitude: position.longitude),
            span: MKCoordinateSpan(latitudeDelta: 0.02, longitudeDelta: 0.02)
        )
        _camera = State(initialValue: MapCameraPosition.region(region))
    }

    var body: some View {
        Map(position: $camera) {
            Marker(title, coordinate: coordinate)
        }
        .frame(height: 196)
        .clipShape(RoundedRectangle.mahamRounded(MahamRadius.medium))
        .accessibilityLabel(position.text)
    }

    private var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: position.latitude, longitude: position.longitude)
    }
}

/// "Alert initiator" and "Responses (n)".
private struct SOSAlertPeopleSections: View {
    let details: SOSAlertDetails

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            heading(localizer(.alertInitiator))
            MahamCard {
                personRow(details.sender, size: MahamSize.avatar)
            }
        }
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            heading(localizer(.responses) + " (" + String(details.replies.count) + ")")
            MahamCard {
                replies
            }
        }
    }

    @ViewBuilder
    private var replies: some View {
        if details.replies.isEmpty {
            Text(localizer(.sosAlertDetailsNoResponsesHint))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            VStack(alignment: .leading, spacing: MahamSpacing.medium) {
                ForEach(details.replies) { (reply: SOSReplyLine) in
                    replyRow(reply)
                }
            }
        }
    }

    private func heading(_ text: String) -> some View {
        Text(text.uppercased())
            .font(MahamFont.label.weight(.semibold))
            .foregroundStyle(MahamColor.textSecondary)
            .accessibilityAddTraits(.isHeader)
    }

    private func personRow(_ person: SOSPersonLine, size: CGFloat) -> some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            AvatarView(
                name: person.name ?? localizer(.someone),
                imageURL: app.configuration.mediaURL(forPath: person.imagePath),
                size: size
            )
            SOSPersonText(person: person)
        }
    }

    private func replyRow(_ reply: SOSReplyLine) -> some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            personRow(reply.person, size: MahamSize.avatarSmall)
            if let time = reply.time {
                Text(time)
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            Text(reply.text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(MahamSpacing.medium)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
    }
}

/// The owner's answer to an alert. The sheet stays open until the answer is accepted.
private struct SOSReplySheet: View {
    let model: SOSAlertDetailsModel

    @State private var text: String = ""
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.reply)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                MahamTextArea(localizer(.reply), text: $text, prompt: localizer(.sosAlertDetailsReplyHint))
                VStack(spacing: MahamSpacing.small) {
                    MahamButton(localizer(.submit), isLoading: model.isReplying, action: submit)
                        .disabled(isEmpty)
                    MahamButton(localizer(.cancel), kind: .secondary) {
                        dismiss()
                    }
                }
            }
        }
    }

    private var isEmpty: Bool {
        text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private func submit() {
        Task {
            if await model.reply(text) {
                dismiss()
            }
        }
    }
}
