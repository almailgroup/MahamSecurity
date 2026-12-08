import MahamFeatures
import PhotosUI
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// Where a file can come from.
enum FileSource: Hashable {
    case camera
    case library
    case files
}

/// A request to pick files: the sources to offer, whether documents may be picked, and how
/// many files fit.
struct FilePickRequest: Identifiable {
    let id = UUID()
    let sources: [FileSource]
    let allowsPDF: Bool
    let selectionLimit: Int
    /// Word documents (`.doc`, `.docx`) from Files, where a form accepts them.
    var allowsWordDocuments: Bool = false
    /// Videos from the photo library and Files (`.mp4`, `.mov`, `.mkv`).
    var allowsVideos: Bool = false
    /// Pictures from the photo library and Files. Off for a picker of videos or documents
    /// only.
    var allowsImages: Bool = true
    /// SVG drawings from Files, for the company logo.
    var allowsSVG: Bool = false
    /// Off for a request with one source that opens it at once, without the question.
    var asksForSource: Bool = true
}

extension View {
    /// Asks where the files come from, opens the camera, the photo library or Files, and
    /// hands the picked files over. Pictures are passed on as JPEG, so a library photo
    /// stored as HEIC arrives in a form the server accepts.
    func filePicker(_ request: Binding<FilePickRequest?>, onPick: @escaping ([PickedFile]) -> Void) -> some View {
        modifier(FilePickerModifier(request: request, onPick: onPick))
    }
}

private struct FilePickerModifier: ViewModifier {
    @Binding var request: FilePickRequest?
    let onPick: ([PickedFile]) -> Void

    @State private var allowsPDF: Bool = false
    @State private var allowsWordDocuments: Bool = false
    @State private var allowsVideos: Bool = false
    @State private var allowsImages: Bool = true
    @State private var allowsSVG: Bool = false
    @State private var selectionLimit: Int = 1
    @State private var showsCamera: Bool = false
    @State private var showsLibrary: Bool = false
    @State private var showsFiles: Bool = false
    @State private var libraryItems: [PhotosPickerItem] = []
    @State private var cameraAlert: PermissionAlert?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    func body(content: Content) -> some View {
        content
            .mahamDialog(sourceQuestion) { (current: FilePickRequest) in
                sourceDialog(for: current)
            }
            .fullScreenCover(isPresented: $showsCamera) {
                CameraImagePicker(onImage: tookPhoto, onCancel: { showsCamera = false })
                    .ignoresSafeArea()
            }
            .photosPicker(
                isPresented: $showsLibrary,
                selection: $libraryItems,
                maxSelectionCount: selectionLimit,
                matching: libraryFilter
            )
            .onChange(of: request?.id) { _, _ in
                openDirectly()
            }
            .onChange(of: libraryItems) { _, items in
                loadLibraryItems(items)
            }
            .fileImporter(
                isPresented: $showsFiles,
                allowedContentTypes: contentTypes,
                allowsMultipleSelection: true
            ) { (result: Result<[URL], Error>) in
                importFiles(result)
            }
            .permissionAlert(
                cameraAlert,
                onOpenSettings: openSettings,
                onDismiss: { cameraAlert = nil }
            )
    }

    /// The request while it asks where the files come from.
    private var sourceQuestion: Binding<FilePickRequest?> {
        Binding(
            get: { (request?.asksForSource ?? false) ? request : nil },
            set: { (value: FilePickRequest?) in
                if value == nil { request = nil }
            }
        )
    }

    /// "Camera", "Gallery", "Upload file" and "Cancel" as stacked, full-width buttons. The
    /// chosen source opens once the question has closed.
    private func sourceDialog(for current: FilePickRequest) -> MahamDialogContent {
        let sources: [MahamDialogAction] = current.sources.map { (source: FileSource) -> MahamDialogAction in
            MahamDialogAction(title(of: source), kind: .secondary) {
                choose(source, for: current)
            }
        }
        return MahamDialogContent(title: localizer(.uploadDocuments), actions: sources + [MahamDialogAction.cancel()])
    }

    private func title(of source: FileSource) -> String {
        switch source {
        case .camera: return localizer(.camera)
        case .library: return localizer(.gallery)
        case .files: return localizer(.uploadFile)
        }
    }

    private var libraryFilter: PHPickerFilter {
        if allowsVideos && allowsImages {
            return PHPickerFilter.any(of: [PHPickerFilter.images, PHPickerFilter.videos])
        }
        return allowsVideos ? PHPickerFilter.videos : PHPickerFilter.images
    }

    /// A request that does not ask opens its one source at once.
    private func openDirectly() {
        guard let current: FilePickRequest = request, !current.asksForSource, let source: FileSource = current.sources.first else {
            return
        }
        request = nil
        choose(source, for: current)
    }

    private var contentTypes: [UTType] {
        var types: [UTType] = allowsImages ? [.jpeg, .png, .webP] : []
        if allowsVideos {
            types.append(contentsOf: [.mpeg4Movie, .quickTimeMovie])
            if let matroska: UTType = UTType(filenameExtension: "mkv") {
                types.append(matroska)
            }
        }
        if allowsPDF {
            types.append(.pdf)
        }
        if allowsSVG {
            types.append(.svg)
        }
        if allowsWordDocuments {
            for fileExtension in ["doc", "docx"] {
                if let type: UTType = UTType(filenameExtension: fileExtension) {
                    types.append(type)
                }
            }
        }
        return types
    }

    private func choose(_ source: FileSource, for current: FilePickRequest) {
        allowsPDF = current.allowsPDF
        allowsWordDocuments = current.allowsWordDocuments
        allowsVideos = current.allowsVideos
        allowsImages = current.allowsImages
        allowsSVG = current.allowsSVG
        selectionLimit = max(1, current.selectionLimit)
        switch source {
        case .camera:
            Task { await openCamera() }
        case .library:
            libraryItems = []
            showsLibrary = true
        case .files:
            showsFiles = true
        }
    }

    private func openCamera() async {
        guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
            app.messages.show(.key(.cameraUnavailable), kind: .error)
            return
        }
        var permission: DevicePermission = await app.cameraAccess.status()
        if permission == .notAsked {
            permission = await app.cameraAccess.request()
        }
        if permission == .granted {
            showsCamera = true
        } else {
            cameraAlert = PermissionAlert(subject: .camera, isPermanent: permission == .refused)
        }
    }

    private func openSettings() {
        cameraAlert = nil
        guard let url: URL = URL(string: UIApplication.openSettingsURLString) else { return }
        UIApplication.shared.open(url)
    }

    private func tookPhoto(_ image: UIImage) {
        showsCamera = false
        guard let data: Data = image.jpegData(compressionQuality: 0.85) else { return }
        onPick([PickedFile(fileName: Self.photoName(index: 0), contentType: "image/jpeg", data: data)])
    }

    private func loadLibraryItems(_ items: [PhotosPickerItem]) {
        guard !items.isEmpty else { return }
        libraryItems = []
        let acceptsMovies: Bool = allowsVideos
        Task {
            var picked: [PickedFile] = []
            for (index, item) in items.enumerated() {
                guard let raw: Data = try? await item.loadTransferable(type: Data.self) else { continue }
                if acceptsMovies, let movie: PickedFile = Self.movie(raw, types: item.supportedContentTypes, index: index) {
                    picked.append(movie)
                    continue
                }
                guard let image: UIImage = UIImage(data: raw),
                      let jpeg: Data = image.jpegData(compressionQuality: 0.85)
                else { continue }
                picked.append(PickedFile(fileName: Self.photoName(index: index), contentType: "image/jpeg", data: jpeg))
            }
            if !picked.isEmpty {
                onPick(picked)
            }
        }
    }

    private func importFiles(_ result: Result<[URL], Error>) {
        guard case .success(let urls) = result, !urls.isEmpty else { return }
        Task {
            let picked: [PickedFile] = await Task.detached { () -> [PickedFile] in
                urls.compactMap { (url: URL) -> PickedFile? in Self.readFile(at: url) }
            }.value
            if !picked.isEmpty {
                onPick(picked)
            }
        }
    }

    private nonisolated static func readFile(at url: URL) -> PickedFile? {
        let isScoped: Bool = url.startAccessingSecurityScopedResource()
        defer {
            if isScoped { url.stopAccessingSecurityScopedResource() }
        }
        guard let data: Data = try? Data(contentsOf: url) else { return nil }
        let type: String = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        return PickedFile(fileName: url.lastPathComponent, contentType: type, data: data)
    }

    /// A video from the library, kept as the file it is: `VID_20261201093000_0.mov`.
    private static func movie(_ data: Data, types: [UTType], index: Int) -> PickedFile? {
        guard let type: UTType = types.first(where: { (candidate: UTType) -> Bool in candidate.conforms(to: .movie) }) else {
            return nil
        }
        let fileExtension: String = type.preferredFilenameExtension ?? "mov"
        let mime: String = type.preferredMIMEType ?? "video/quicktime"
        let name: String = photoName(index: index)
            .replacingOccurrences(of: "IMG_", with: "VID_")
            .replacingOccurrences(of: ".jpg", with: "." + fileExtension)
        return PickedFile(fileName: name, contentType: mime, data: data)
    }

    /// `IMG_20261201093000_0.jpg`
    private static func photoName(index: Int) -> String {
        let formatter: DateFormatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyyMMddHHmmss"
        return "IMG_\(formatter.string(from: Date()))_\(index).jpg"
    }
}

/// The system camera, taking one photo.
struct CameraImagePicker: UIViewControllerRepresentable {
    let onImage: (UIImage) -> Void
    let onCancel: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onImage: onImage, onCancel: onCancel)
    }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker: UIImagePickerController = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ controller: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        private let onImage: (UIImage) -> Void
        private let onCancel: () -> Void

        init(onImage: @escaping (UIImage) -> Void, onCancel: @escaping () -> Void) {
            self.onImage = onImage
            self.onCancel = onCancel
        }

        func imagePickerController(
            _ picker: UIImagePickerController,
            didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
        ) {
            if let image: UIImage = info[.originalImage] as? UIImage {
                onImage(image)
            } else {
                onCancel()
            }
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            onCancel()
        }
    }
}
