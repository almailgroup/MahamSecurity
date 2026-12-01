import CoreLocation
import MahamCore
import MahamFeatures
import MapKit
import SwiftUI

/// The map of a day's punches: the chosen punch as a pin with its time, address and
/// coordinates, and the others along the bottom to choose from.
struct AttendanceMapSheet: View {
    let request: AttendanceMapRequest

    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer
    @State private var model: AttendanceMapModel?
    @State private var position: MapCameraPosition = .automatic

    var body: some View {
        NavigationStack {
            content
                .navigationTitle(title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button {
                            dismiss()
                        } label: {
                            Image(systemName: "xmark")
                        }
                        .accessibilityLabel(localizer(.close))
                    }
                }
        }
        .onAppear {
            if model == nil {
                let created: AttendanceMapModel = AttendanceMapModel(request: request)
                model = created
                show(created.selected, animated: false)
            }
        }
    }

    /// "MAP VIEW - Sara Ahmed"
    private var title: String {
        let name: String = request.personName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return name.isEmpty ? localizer(.mapView) : localizer(.mapView) + " - " + name
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            if model.stops.isEmpty {
                EmptyStateView(title: localizer(.noDataFound), systemImage: "mappin.slash")
            } else {
                VStack(spacing: 0) {
                    map(for: model)
                    if model.showsStops {
                        AttendanceMapStopStrip(model: model) { (stop: AttendanceMapStop) in
                            model.select(stop)
                            show(stop, animated: true)
                        }
                    }
                }
            }
        } else {
            LoadingStateView()
        }
    }

    private func map(for model: AttendanceMapModel) -> some View {
        let pins: [AttendanceMapPin] = AttendanceMapPin.pins(for: model.selected, title: pinTitle(of: model.selected))
        return Map(position: $position) {
            ForEach(pins) { (pin: AttendanceMapPin) in
                Marker(pin.title, coordinate: pin.coordinate)
            }
        }
        .overlay(alignment: .top) {
            if let stop = model.selected, let address = stop.address {
                AttendanceMapCard(stop: stop, address: address)
                    .padding(MahamSpacing.medium)
            }
        }
    }

    private func pinTitle(of stop: AttendanceMapStop?) -> String {
        guard let stop else { return "" }
        return localizer(stop.title) + ": " + stop.time
    }

    private func show(_ stop: AttendanceMapStop?, animated: Bool) {
        guard let point = stop?.point else { return }
        let region: MKCoordinateRegion = MKCoordinateRegion(
            center: CLLocationCoordinate2D(latitude: point.latitude, longitude: point.longitude),
            span: MKCoordinateSpan(latitudeDelta: 0.01, longitudeDelta: 0.01)
        )
        if animated {
            withAnimation {
                position = .region(region)
            }
        } else {
            position = .region(region)
        }
    }
}

/// The pin of the chosen punch. A punch without a position has none.
private struct AttendanceMapPin: Identifiable {
    let id: String
    let title: String
    let coordinate: CLLocationCoordinate2D

    static func pins(for stop: AttendanceMapStop?, title: String) -> [AttendanceMapPin] {
        guard let stop, let point = stop.point else { return [] }
        let coordinate: CLLocationCoordinate2D = CLLocationCoordinate2D(
            latitude: point.latitude,
            longitude: point.longitude
        )
        guard CLLocationCoordinate2DIsValid(coordinate) else { return [] }
        return [AttendanceMapPin(id: stop.id, title: title, coordinate: coordinate)]
    }
}

/// What the chosen punch says: which it is and when, the address, the coordinates.
private struct AttendanceMapCard: View {
    let stop: AttendanceMapStop
    let address: String

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.xSmall) {
            HStack(spacing: MahamSpacing.small) {
                Circle()
                    .fill(stop.side == .checkIn ? MahamColor.success : MahamColor.error)
                    .frame(width: 12, height: 12)
                    .accessibilityHidden(true)
                Text(verbatim: localizer(stop.title) + ": " + stop.time)
                    .font(MahamFont.label)
                    .foregroundStyle(MahamColor.textPrimary)
            }
            Text(address)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .lineLimit(2)
            if let coordinates = stop.coordinatesText {
                Text(verbatim: localizer(.coordinates) + ": " + DirectionalText.leftToRight(coordinates))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(MahamSpacing.medium)
        .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.medium)
                .strokeBorder(MahamColor.outline, lineWidth: 1)
        }
        .frame(maxWidth: 420)
        .accessibilityElement(children: .combine)
    }
}

/// The punches of the day, to choose which one the map shows.
private struct AttendanceMapStopStrip: View {
    let model: AttendanceMapModel
    let onSelect: (AttendanceMapStop) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: MahamSpacing.small) {
                ForEach(model.stops) { (stop: AttendanceMapStop) in
                    stopButton(stop)
                }
            }
            .padding(MahamSpacing.medium)
        }
        .background(MahamColor.surface)
    }

    private func stopButton(_ stop: AttendanceMapStop) -> some View {
        let isSelected: Bool = model.isSelected(stop)
        return Button {
            onSelect(stop)
        } label: {
            HStack(spacing: MahamSpacing.small) {
                Image(systemName: stop.side == .checkIn ? "arrow.down.left" : "arrow.up.right")
                    .font(MahamFont.label)
                    .foregroundStyle(Color.white)
                    .frame(width: 32, height: 32)
                    .background(stop.side == .checkIn ? MahamColor.success : MahamColor.error, in: Circle())
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(localizer(stop.title))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textSecondary)
                    Text(stop.time)
                        .font(MahamFont.label)
                        .monospacedDigit()
                        .foregroundStyle(MahamColor.textPrimary)
                }
            }
            .padding(MahamSpacing.small)
            .frame(minHeight: MahamSize.minimumTapTarget)
            .background(
                isSelected ? MahamColor.brand.opacity(0.12) : MahamColor.surface,
                in: RoundedRectangle.mahamRounded(MahamRadius.small)
            )
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.small)
                    .strokeBorder(isSelected ? MahamColor.brand : MahamColor.outline, lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
