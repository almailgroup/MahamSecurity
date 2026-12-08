import CoreLocation
import MahamCore
import MahamFeatures
import MapKit
import SwiftUI

/// "Select Location": a map the site's position is chosen on. A tap, a search result or
/// "Use my location" moves the pin; "Add more location details" shows the pin's address,
/// takes a line of details and saves the position.
struct SiteLocationPickerSheet: View {
    let initial: SiteLocationChoice?
    let onChoose: (SiteLocationChoice) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(\.dismiss) private var dismiss
    @Environment(Localizer.self) private var localizer
    @State private var model: SiteLocationPickerModel?

    var body: some View {
        NavigationStack {
            Group {
                if let model {
                    SiteLocationPickerContent(model: model, onSave: save)
                } else {
                    LoadingStateView()
                }
            }
            .navigationTitle(localizer(.selectLocation))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    MahamToolbarButton(localizer(.close), systemImage: "xmark") {
                        dismiss()
                    }
                }
            }
        }
        .task {
            if model == nil {
                model = app.makeSiteLocationPickerModel(initial: initial)
            }
        }
    }

    private func save(_ choice: SiteLocationChoice) {
        onChoose(choice)
        dismiss()
    }
}

private struct SiteLocationPickerContent: View {
    let model: SiteLocationPickerModel
    let onSave: (SiteLocationChoice) -> Void

    /// About the width of a few streets, as the Flutter map's zoom 16.
    private static let span: CLLocationDistance = 800

    @Environment(Localizer.self) private var localizer
    @State private var camera: MapCameraPosition = .automatic
    @State private var searchText: String = ""
    @State private var showsDetails: Bool = false
    @FocusState private var isSearchFocused: Bool

    var body: some View {
        map
            .overlay(alignment: .top) {
                SiteLocationSearchPanel(
                    model: model,
                    text: $searchText,
                    isFocused: $isSearchFocused,
                    onChoose: choose
                )
                .padding(MahamSpacing.medium)
            }
            .overlay {
                if model.phase == .locating {
                    ProgressView()
                        .padding(MahamSpacing.normal)
                        .background(.regularMaterial, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
                }
            }
            .safeAreaInset(edge: .bottom) {
                bottomPanel
            }
            .task {
                await model.start()
            }
            .task(id: searchText) {
                await model.searchPlaces(searchText)
            }
            .onChange(of: model.cameraTarget, initial: true) { (_: DevicePosition?, target: DevicePosition?) in
                guard let target else { return }
                withAnimation {
                    camera = .region(MKCoordinateRegion(
                        center: Self.coordinate(of: target),
                        latitudinalMeters: Self.span,
                        longitudinalMeters: Self.span
                    ))
                }
            }
            .sheet(isPresented: $showsDetails) {
                SiteLocationDetailsSheet(model: model, onSave: onSave)
            }
    }

    private var map: some View {
        MapReader { (proxy: MapProxy) in
            Map(position: $camera) {
                UserAnnotation()
                if let pin = model.pin {
                    Marker(localizer(.location), systemImage: "mappin", coordinate: Self.coordinate(of: pin))
                        .tint(MahamColor.brand)
                }
            }
            .mapControls {
                MapCompass()
            }
            .onTapGesture(coordinateSpace: .local) { (point: CGPoint) in
                isSearchFocused = false
                guard let coordinate: CLLocationCoordinate2D = proxy.convert(point, from: .local) else { return }
                Task {
                    await model.place(at: DevicePosition(latitude: coordinate.latitude, longitude: coordinate.longitude))
                }
            }
        }
    }

    /// The pin's address, and the button that goes on to the details and saving.
    private var bottomPanel: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.medium) {
            if model.pin != nil {
                HStack(alignment: .top, spacing: MahamSpacing.small) {
                    Image(systemName: "mappin.and.ellipse")
                        .foregroundStyle(MahamColor.brand)
                        .accessibilityHidden(true)
                    if model.isFindingAddress {
                        ProgressView()
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        Text(model.address)
                            .font(MahamFont.body)
                            .foregroundStyle(MahamColor.textPrimary)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            } else if model.phase == .ready {
                Text(localizer(.pleaseSelectLocation))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            useMyLocationButton
            MahamButton(localizer(.addMoreLocationDetails), systemImage: "plus") {
                isSearchFocused = false
                showsDetails = true
            }
            .disabled(!model.canSave)
        }
        .padding(MahamSpacing.normal)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.regularMaterial)
    }

    /// A worded button in place of the map's icon-only location control.
    @ViewBuilder
    private var useMyLocationButton: some View {
        MahamButton(
            localizer(.siteLocationUseCurrent),
            systemImage: "location.fill",
            kind: .secondary,
            isLoading: model.isLocating
        ) {
            isSearchFocused = false
            Task {
                await model.useMyLocation()
            }
        }
        .disabled(model.phase == .locating)
        if model.isLocationUnavailable {
            Text(localizer(.pleaseEnableLocationServicesOrGrantPermissionInAppSettings))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.errorText)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func choose(_ suggestion: PlaceSuggestion) {
        isSearchFocused = false
        searchText = ""
        Task {
            await model.choose(suggestion)
        }
    }

    nonisolated static func coordinate(of position: DevicePosition) -> CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: position.latitude, longitude: position.longitude)
    }
}

/// "Search Location", with the places found under it.
private struct SiteLocationSearchPanel: View {
    let model: SiteLocationPickerModel
    @Binding var text: String
    var isFocused: FocusState<Bool>.Binding
    let onChoose: (PlaceSuggestion) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            field
            if !text.isEmpty {
                results
            }
        }
        .frame(maxWidth: MahamSize.readableWidth)
    }

    private var field: some View {
        HStack(spacing: MahamSpacing.small) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(MahamColor.textSecondary)
                .accessibilityHidden(true)
            TextField(localizer(.searchLocation), text: $text)
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textPrimary)
                .focused(isFocused)
                .submitLabel(.search)
                .autocorrectionDisabled()
                .textContentType(.fullStreetAddress)
            if !text.isEmpty {
                MahamIconButton(localizer(.clear), systemImage: "xmark.circle.fill", style: .plain, size: .compact) {
                    text = ""
                }
            }
        }
        .padding(.horizontal, MahamSpacing.medium)
        .frame(minHeight: MahamSize.minimumTapTarget)
        .background(.regularMaterial, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
    }

    @ViewBuilder
    private var results: some View {
        if model.isSearching {
            ProgressView()
                .frame(maxWidth: .infinity)
                .padding(MahamSpacing.medium)
                .background(.regularMaterial, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        } else if model.searchFoundNothing {
            Text(localizer(.noDataFound))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(MahamSpacing.medium)
                .background(.regularMaterial, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        } else if !shown.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(shown) { (suggestion: PlaceSuggestion) in
                    row(suggestion)
                    if suggestion.id != shown.last?.id {
                        MahamRowDivider()
                    }
                }
            }
            .background(.regularMaterial, in: RoundedRectangle.mahamRounded(MahamRadius.medium))
        }
    }

    /// The five best places, as many as the Flutter search offers; a longer list would
    /// hide the map.
    private var shown: [PlaceSuggestion] {
        Array(model.suggestions.prefix(5))
    }

    private func row(_ suggestion: PlaceSuggestion) -> some View {
        Button {
            onChoose(suggestion)
        } label: {
            Label {
                VStack(alignment: .leading, spacing: 2) {
                    Text(suggestion.title)
                        .font(MahamFont.body)
                        .foregroundStyle(MahamColor.textPrimary)
                    if !suggestion.subtitle.isEmpty {
                        Text(suggestion.subtitle)
                            .font(MahamFont.caption)
                            .foregroundStyle(MahamColor.textSecondary)
                    }
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            } icon: {
                Image(systemName: "mappin.circle")
                    .foregroundStyle(MahamColor.brand)
            }
            .padding(MahamSpacing.medium)
            .frame(minHeight: MahamSize.listRow)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// The pin's address with a line of details put before it, and "Save".
private struct SiteLocationDetailsSheet: View {
    @Bindable var model: SiteLocationPickerModel
    let onSave: (SiteLocationChoice) -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamSheet(localizer(.addressDetails)) {
            VStack(alignment: .leading, spacing: MahamSpacing.normal) {
                Label {
                    Text(model.addressTitle)
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.textPrimary)
                } icon: {
                    Image(systemName: "mappin.and.ellipse")
                        .foregroundStyle(MahamColor.brand)
                }
                Text(model.address)
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                MahamTextField(
                    localizer(.addressDetails),
                    text: $model.details,
                    prompt: localizer(.addMoreLocationDetails),
                    systemImage: "mappin",
                    maxLength: SiteLocationPickerModel.detailsLimit
                )
                .submitLabel(.done)
                MahamButton(localizer(.save), systemImage: "checkmark", size: .key) {
                    guard let choice: SiteLocationChoice = model.choice else { return }
                    // Closing the map closes this sheet with it.
                    onSave(choice)
                }
                .disabled(model.choice == nil)
            }
        }
    }
}
