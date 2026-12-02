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
            .confirmationDialog(
                localizer(.uploadDocuments),
                isPresented: isAsking,
                titleVisibility: .visible,
                presenting: request
            ) { (current: FilePickRequest) in
                ForEach(current.sources, id: \.self) { (source: FileSource) in
                    Button(title(of: source)) {
                        choose(source, for: current)
                    }
                }
                Button(localizer(.cancel), role: .cancel) {}
            }
            .fullScreenCover(isPresented: $showsCamera) {
                CameraImagePicker(onImage: tookPhoto, onCancel: { showsCamera = false })
                    .ignoresSafeArea()
            }
            .photosPicker(
                isPresented: $showsLibrary,
                selection: $libraryItems,
                maxSelectionCount: selectionLimit,
                matching: .images
            )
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

    private var isAsking: Binding<Bool> {
        Binding(
            get: { request != nil },
            set: { (isShown: Bool) in
                if !isShown { request = nil }
            }
        )
    }

    private func title(of source: FileSource) -> String {
        switch source {
        case .camera: return localizer(.camera)
        case .library: return localizer(.gallery)
        case .files: return localizer(.uploadFile)
        }
    }

    private var contentTypes: [UTType] {
        var types: [UTType] = [.jpeg, .png, .webP]
        if allowsPDF {
            types.append(.pdf)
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
        Task {
            var picked: [PickedFile] = []
            for (index, item) in items.enumerated() {
                guard let raw: Data = try? await item.loadTransferable(type: Data.self),
                      let image: UIImage = UIImage(data: raw),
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
