import Foundation

/// Why a visitor came. The raw value is the server's `purpose`.
public enum VisitPurpose: Int, Sendable, Hashable, CaseIterable {
    case visitor = 1
    case meeting = 2
    case delivery = 3
    case interview = 4
    case maintenance = 5
    /// The visitor's own reason is required with this one.
    case other = 6
}

/// A stored picture of a visitor record: a civil ID or passport page, or a vehicle.
///
/// The server sends one in two shapes: the document itself (`{fileUrl, fileType, ...}`,
/// from the list's `civilIdImagesData`), or wrapped (`{fileId: {fileUrl, ...}}`, from the
/// details). Anything without a `fileUrl` is not a file the app can show.
public struct VisitorFile: Sendable, Hashable, Decodable {
    /// The stored path, for example `document/1700000000_a.jpg`.
    public var fileURL: String
    public var fileType: String
    public var fileSize: Int
    public var name: String?
    public var thumbnail: String?

    public init(fileURL: String, fileType: String = "image/jpeg", fileSize: Int = 0, name: String? = nil, thumbnail: String? = nil) {
        self.fileURL = fileURL
        self.fileType = fileType
        self.fileSize = fileSize
        self.name = name
        self.thumbnail = thumbnail
    }

    private enum CodingKeys: String, CodingKey {
        case fileUrl, fileType, fileSize, name, thumbnail, fileId
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        if let url = container.lenientString(.fileUrl) {
            self.init(container: container, url: url)
            return
        }
        // The wrapped form keeps the name and the small copy beside the document when the
        // document has none.
        guard let inner = try? container.nestedContainer(keyedBy: CodingKeys.self, forKey: .fileId),
              let url = inner.lenientString(.fileUrl)
        else {
            throw DecodingError.dataCorruptedError(forKey: .fileUrl, in: container, debugDescription: "A file needs a path.")
        }
        self.init(container: inner, url: url)
        name = name ?? Self.text(container.lenientString(.name))
        thumbnail = thumbnail ?? Self.text(container.lenientString(.thumbnail))
    }

    private init(container: KeyedDecodingContainer<CodingKeys>, url: String) {
        self.init(
            fileURL: url,
            fileType: Self.text(container.lenientString(.fileType)) ?? "image/jpeg",
            fileSize: container.lenientInt(.fileSize) ?? 0,
            name: Self.text(container.lenientString(.name)),
            thumbnail: Self.text(container.lenientString(.thumbnail))
        )
    }

    /// What a request sends: the path, its type and size, and the name and small copy
    /// only when there are any.
    public var jsonValue: JSONValue {
        var object: [String: JSONValue] = [
            "fileUrl": .string(fileURL),
            "fileType": .string(fileType),
            "fileSize": .int(fileSize),
        ]
        if let name { object["name"] = .string(name) }
        if let thumbnail { object["thumbnail"] = .string(thumbnail) }
        return .object(object)
    }

    private static func text(_ value: String?) -> String? {
        guard let value, !value.isEmpty else { return nil }
        return value
    }
}

/// The stored pictures of a visitor's civil ID and passport.
public struct VisitorIdentityImages: Sendable, Hashable {
    public var civilID: [VisitorFile]
    public var passport: [VisitorFile]

    public init(civilID: [VisitorFile] = [], passport: [VisitorFile] = []) {
        self.civilID = civilID
        self.passport = passport
    }
}

/// One vehicle a visitor came with.
public struct VisitorVehicle: Sendable, Hashable, Decodable {
    public var id: String?
    public var vehicleNo: String?
    /// The stored path of the vehicle's photo. The list sends only the photo's id, which is
    /// not a path; only a value with a `/` is one.
    public var imagePath: String?
    /// The id of the photo's record, when the photo is named by id or populated.
    public var imageID: String?

    public init(id: String? = nil, vehicleNo: String? = nil, imagePath: String? = nil, imageID: String? = nil) {
        self.id = id
        self.vehicleNo = vehicleNo
        self.imagePath = imagePath
        self.imageID = imageID
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case vehicleNo, vehicleImage
    }

    private enum ImageKeys: String, CodingKey {
        case id = "_id"
        case fileUrl
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        vehicleNo = container.lenientString(.vehicleNo)
        if let image = try? container.nestedContainer(keyedBy: ImageKeys.self, forKey: .vehicleImage) {
            imagePath = Self.storedPath(image.lenientString(.fileUrl))
            imageID = image.lenientID(.id)
        } else if let text = container.lenientString(.vehicleImage), !text.isEmpty {
            imagePath = Self.storedPath(text)
            imageID = text
        }
    }

    /// The id a removed vehicle is reported by: its own, or else its photo's.
    public var vehicleID: String? { id ?? imageID }

    static func storedPath(_ value: String?) -> String? {
        guard let value, value.contains("/") else { return nil }
        return value
    }
}

/// A person or a site a visitor record points to, with what the screens show of them.
public struct VisitorContact: Sendable, Hashable, Decodable {
    public var id: String?
    public var name: String?
    public var email: String?
    public var mobile: String?
    public var profileImage: String?

    public init(id: String? = nil, name: String? = nil, email: String? = nil, mobile: String? = nil, profileImage: String? = nil) {
        self.id = id
        self.name = name
        self.email = email
        self.mobile = mobile
        self.profileImage = profileImage
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case name, email, mobile, profileImage
    }

    /// Only a populated document reads; a bare id (the scan's answer) does not.
    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = container.lenientID(.id)
        name = container.lenientString(.name)
        email = container.lenientString(.email)
        mobile = container.lenientString(.mobile)
        profileImage = container.lenientString(.profileImage)
    }
}

/// One visitor in the gate register of a site.
public struct Visitor: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    /// The guard who registered the visitor.
    public var registeredBy: VisitorContact?
    public var site: VisitorContact?
    public var name: String?
    public var mobile: String?
    public var email: String?
    public var checkIn: Date?
    public var checkOut: Date?
    /// The single vehicle number of older records.
    public var vehicleNo: String?
    /// The server's `purpose` number.
    public var purpose: Int?
    public var reason: String?
    public var notes: String?
    public var civilID: String?
    public var passportNumber: String?
    /// The paths of the older single `documentImage` field.
    public var documentPaths: [String]
    public var vehicles: [VisitorVehicle]
    public var passID: String?
    public var civilIDImages: [VisitorFile]
    public var passportImages: [VisitorFile]

    public init(
        id: String,
        registeredBy: VisitorContact? = nil,
        site: VisitorContact? = nil,
        name: String? = nil,
        mobile: String? = nil,
        email: String? = nil,
        checkIn: Date? = nil,
        checkOut: Date? = nil,
        vehicleNo: String? = nil,
        purpose: Int? = nil,
        reason: String? = nil,
        notes: String? = nil,
        civilID: String? = nil,
        passportNumber: String? = nil,
        documentPaths: [String] = [],
        vehicles: [VisitorVehicle] = [],
        passID: String? = nil,
        civilIDImages: [VisitorFile] = [],
        passportImages: [VisitorFile] = []
    ) {
        self.id = id
        self.registeredBy = registeredBy
        self.site = site
        self.name = name
        self.mobile = mobile
        self.email = email
        self.checkIn = checkIn
        self.checkOut = checkOut
        self.vehicleNo = vehicleNo
        self.purpose = purpose
        self.reason = reason
        self.notes = notes
        self.civilID = civilID
        self.passportNumber = passportNumber
        self.documentPaths = documentPaths
        self.vehicles = vehicles
        self.passID = passID
        self.civilIDImages = civilIDImages
        self.passportImages = passportImages
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case registeredBy = "guard"
        case site, name, mobile, email, checkIn, checkOut, vehicleNo, purpose, reason, notes
        case civilId, passportNumber, documentImage, vehicles, visitorPassId
        case civilIdImages, civilIdImagesData, passportImages, passportImagesData
    }

    private enum DocumentKeys: String, CodingKey {
        case fileUrl
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A visitor needs an id.")
        }
        self.init(id: id)
        registeredBy = container.lenient(VisitorContact.self, .registeredBy)
        site = container.lenient(VisitorContact.self, .site)
        name = container.lenientString(.name)
        mobile = container.lenientString(.mobile)
        email = container.lenientString(.email)
        checkIn = container.lenientDate(.checkIn)
        checkOut = container.lenientDate(.checkOut)
        vehicleNo = container.lenientString(.vehicleNo)
        purpose = container.lenientInt(.purpose)
        reason = container.lenientString(.reason)
        notes = container.lenientString(.notes)
        civilID = container.lenientString(.civilId)
        passportNumber = container.lenientString(.passportNumber)
        documentPaths = Self.documentPaths(in: container)
        vehicles = container.lenientList(of: VisitorVehicle.self, .vehicles)
        passID = container.lenientString(.visitorPassId)
        // The list sends the documents themselves beside the references; the details send
        // the references populated.
        civilIDImages = Self.files(in: container, preferred: .civilIdImagesData, fallback: .civilIdImages)
        passportImages = Self.files(in: container, preferred: .passportImagesData, fallback: .passportImages)
    }

    private static func files(
        in container: KeyedDecodingContainer<CodingKeys>,
        preferred: CodingKeys,
        fallback: CodingKeys
    ) -> [VisitorFile] {
        let key = container.contains(preferred) && (try? container.decodeNil(forKey: preferred)) == false ? preferred : fallback
        return container.lenientList(of: VisitorFile.self, key)
    }

    private static func documentPaths(in container: KeyedDecodingContainer<CodingKeys>) -> [String] {
        if let text = container.lenientString(.documentImage) {
            return [text]
        }
        if let object = try? container.nestedContainer(keyedBy: DocumentKeys.self, forKey: .documentImage) {
            return object.lenientString(.fileUrl).map { [$0] } ?? []
        }
        guard var list = try? container.nestedUnkeyedContainer(forKey: .documentImage) else { return [] }
        var paths: [String] = []
        while !list.isAtEnd {
            let index = list.currentIndex
            if let text = try? list.decode(String.self) {
                paths.append(text)
            } else if let object = try? list.nestedContainer(keyedBy: DocumentKeys.self) {
                if let url = object.lenientString(.fileUrl) { paths.append(url) }
            } else {
                _ = try? list.decodeNil()
            }
            if list.currentIndex == index { break }
        }
        return paths
    }

    public var visitPurpose: VisitPurpose? { purpose.flatMap(VisitPurpose.init(rawValue:)) }

    /// A visitor is inside until checked out.
    public var isCheckedIn: Bool { checkOut == nil }

    /// Every stored document path, the older field first, without the bare ids the list
    /// sends before a file is stored, and without repeats.
    public var documentImagePaths: [String] {
        var paths: [String] = []
        let candidates = documentPaths + civilIDImages.map(\.fileURL) + passportImages.map(\.fileURL)
        for candidate in candidates {
            guard let path = Self.validFilePath(candidate), !paths.contains(path) else { continue }
            paths.append(path)
        }
        return paths
    }

    /// The first stored document, which the older records keep alone.
    public var documentImagePath: String? { documentImagePaths.first }

    /// The stored pictures of the civil ID and the passport, as the visitor form loads them
    /// (Flutter `VisitorEntryCubit.loadPopulatedVisitor`). An older record with neither keeps
    /// them in the single document field: its paths go to the number the visitor has, and
    /// with both numbers the first path to the civil ID and the second to the passport.
    public var storedIdentityImages: VisitorIdentityImages {
        guard civilIDImages.isEmpty && passportImages.isEmpty else {
            return VisitorIdentityImages(civilID: civilIDImages, passport: passportImages)
        }
        let files = documentPaths.filter { $0.contains("/") }.map { VisitorFile(fileURL: $0) }
        let hasCivilID = !(civilID ?? "").isEmpty
        let hasPassport = !(passportNumber ?? "").isEmpty
        switch (hasCivilID, hasPassport) {
        case (true, true):
            return VisitorIdentityImages(civilID: Array(files.prefix(1)), passport: Array(files.dropFirst().prefix(1)))
        case (true, false):
            return VisitorIdentityImages(civilID: files)
        case (false, true):
            return VisitorIdentityImages(passport: files)
        case (false, false):
            return VisitorIdentityImages()
        }
    }

    /// A 24-character lower-case hexadecimal value is a record id, not a stored path.
    static func validFilePath(_ value: String?) -> String? {
        guard let value, !value.isEmpty else { return nil }
        let isObjectID = value.utf8.count == 24 && value.unicodeScalars.allSatisfy {
            ("0"..."9").contains($0) || ("a"..."f").contains($0)
        }
        return isObjectID ? nil : value
    }

    /// The record of the details answer, keeping what the list had where the details have
    /// no documents (Flutter `VisitorDetailView._loadPopulatedData`).
    public func filling(documentsFrom listed: Visitor) -> Visitor {
        var merged = self
        if merged.civilIDImages.isEmpty { merged.civilIDImages = listed.civilIDImages }
        if merged.passportImages.isEmpty { merged.passportImages = listed.passportImages }
        if documentImagePath == nil, let listedPath = listed.documentImagePath {
            merged.documentPaths = [listedPath]
        }
        return merged
    }
}

/// One scan of a visitor's pass at a gate.
public struct VisitorScan: Sendable, Hashable, Identifiable, Decodable {
    public var id: String
    public var location: String?
    public var scannedAt: Date?
    public var scannedBy: String?

    public init(id: String, location: String? = nil, scannedAt: Date? = nil, scannedBy: String? = nil) {
        self.id = id
        self.location = location
        self.scannedAt = scannedAt
        self.scannedBy = scannedBy
    }

    private enum CodingKeys: String, CodingKey {
        case id = "_id"
        case location, createdAt, scannedBy
    }

    private enum ScannerKeys: String, CodingKey {
        case name
    }

    public init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        guard let id = container.lenientID(.id) else {
            throw DecodingError.dataCorruptedError(forKey: .id, in: container, debugDescription: "A scan needs an id.")
        }
        self.id = id
        location = container.lenientString(.location)
        scannedAt = container.lenientDate(.createdAt)
        let scanner = try? container.nestedContainer(keyedBy: ScannerKeys.self, forKey: .scannedBy)
        scannedBy = scanner?.lenientString(.name)
    }
}

/// `GET /visitor/scan-history/{id}`: the visitor in full and every scan of the pass,
/// newest first.
public struct VisitorScanHistory: Sendable, Hashable, Decodable {
    public var visitor: Visitor?
    public var scans: [VisitorScan]

    public init(visitor: Visitor? = nil, scans: [VisitorScan] = []) {
        self.visitor = visitor
        self.scans = scans
    }

    private enum CodingKeys: String, CodingKey {
        case visitor, movementHistory
    }

    public init(from decoder: any Decoder) throws {
        let container = try? decoder.container(keyedBy: CodingKeys.self)
        self.init(
            visitor: container?.lenient(Visitor.self, .visitor),
            scans: container?.lenientList(of: VisitorScan.self, .movementHistory) ?? []
        )
    }
}

/// The filters of the visitor list.
public struct VisitorQuery: Sendable, Hashable {
    public var search: String?
    public var siteID: String?
    public var employeeID: String?
    /// Calendar days, `yyyy-MM-dd`.
    public var fromDate: String?
    public var toDate: String?

    public init(search: String? = nil, siteID: String? = nil, employeeID: String? = nil, fromDate: String? = nil, toDate: String? = nil) {
        self.search = search
        self.siteID = siteID
        self.employeeID = employeeID
        self.fromDate = fromDate
        self.toDate = toDate
    }

    func parameters(page: Int, limit: Int) -> QueryParameters {
        var query: QueryParameters = ["page": page, "limit": limit]
        addFilters(to: &query)
        return query
    }

    func exportParameters(format: Int) -> QueryParameters {
        var query = QueryParameters()
        addFilters(to: &query)
        query.set("exportType", format)
        return query
    }

    private func addFilters(to query: inout QueryParameters) {
        query.set("search", Self.filled(search))
        query.set("siteId", Self.filled(siteID))
        query.set("guardId", Self.filled(employeeID))
        query.set("fromDate", Self.filled(fromDate))
        query.set("toDate", Self.filled(toDate))
    }

    private static func filled(_ text: String?) -> String? {
        guard let text, !text.isEmpty else { return nil }
        return text
    }
}

/// One page of the visitor list.
public struct VisitorPage: Sendable, Hashable {
    public var visitors: [Visitor]
    public var total: Int?

    public init(visitors: [Visitor] = [], total: Int? = nil) {
        self.visitors = visitors
        self.total = total
    }
}

/// A vehicle as the visitor form sends it.
public struct VisitorVehicleEntry: Sendable, Hashable {
    public var vehicleNo: String
    public var image: VisitorFile?

    public init(vehicleNo: String, image: VisitorFile?) {
        self.vehicleNo = vehicleNo
        self.image = image
    }

    var jsonValue: JSONValue {
        var object: [String: JSONValue] = ["vehicleNo": .string(vehicleNo)]
        if let image { object["vehicleImage"] = image.jsonValue }
        return .object(object)
    }
}

/// The body of `POST /visitor/add-visitor` and `PUT /visitor/update-visitor`. Members left
/// nil are not sent.
public struct VisitorRequest: Sendable, Hashable {
    public var visitorID: String?
    public var site: String?
    public var name: String
    public var mobile: String?
    public var email: String?
    /// The company's local time, `yyyy-MM-dd'T'HH:mm:ss.SSS`, without a zone: the server
    /// reads it in the company's time zone.
    public var checkIn: String?
    public var checkOut: String?
    public var vehicleNo: String?
    public var purpose: Int
    public var reason: String?
    public var notes: String?
    public var civilID: String?
    public var passportNumber: String?
    public var hasVehicle: Bool
    public var vehicles: [VisitorVehicleEntry]?
    public var removedVehicleIDs: [String]?
    public var civilIDImages: [VisitorFile]?
    public var passportImages: [VisitorFile]?

    public init(
        visitorID: String? = nil,
        site: String? = nil,
        name: String,
        mobile: String? = nil,
        email: String? = nil,
        checkIn: String? = nil,
        checkOut: String? = nil,
        vehicleNo: String? = nil,
        purpose: Int,
        reason: String? = nil,
        notes: String? = nil,
        civilID: String? = nil,
        passportNumber: String? = nil,
        hasVehicle: Bool,
        vehicles: [VisitorVehicleEntry]? = nil,
        removedVehicleIDs: [String]? = nil,
        civilIDImages: [VisitorFile]? = nil,
        passportImages: [VisitorFile]? = nil
    ) {
        self.visitorID = visitorID
        self.site = site
        self.name = name
        self.mobile = mobile
        self.email = email
        self.checkIn = checkIn
        self.checkOut = checkOut
        self.vehicleNo = vehicleNo
        self.purpose = purpose
        self.reason = reason
        self.notes = notes
        self.civilID = civilID
        self.passportNumber = passportNumber
        self.hasVehicle = hasVehicle
        self.vehicles = vehicles
        self.removedVehicleIDs = removedVehicleIDs
        self.civilIDImages = civilIDImages
        self.passportImages = passportImages
    }

    /// A new visitor, with the empty optional fields left out, as Flutter
    /// `GuardRepository.createVisitor` sends them. The notes are always sent.
    public static func create(
        site: String,
        name: String,
        mobile: String,
        email: String,
        vehicleNo: String,
        purpose: Int,
        reason: String,
        notes: String,
        civilID: String,
        passportNumber: String,
        hasVehicle: Bool,
        vehicles: [VisitorVehicleEntry],
        civilIDImages: [VisitorFile],
        passportImages: [VisitorFile]
    ) -> VisitorRequest {
        VisitorRequest(
            site: site,
            name: name,
            mobile: filled(mobile),
            email: filled(email),
            vehicleNo: filled(vehicleNo),
            purpose: purpose,
            reason: filled(reason),
            notes: notes,
            civilID: filled(civilID),
            passportNumber: filled(passportNumber),
            hasVehicle: hasVehicle,
            vehicles: vehicles.isEmpty ? nil : vehicles,
            civilIDImages: civilIDImages.isEmpty ? nil : civilIDImages,
            passportImages: passportImages.isEmpty ? nil : passportImages
        )
    }

    /// A change of a visitor, as Flutter `GuardRepository.updateVisitor` sends it: the
    /// civil ID and the passport number go as they are, empty or not, with their pictures
    /// (an empty list removes them). The older single `vehicleNo` is not sent: the server's
    /// update ignores it, and the vehicles carry their own numbers.
    public static func update(
        visitorID: String,
        name: String,
        mobile: String,
        email: String,
        checkIn: String,
        checkOut: String?,
        purpose: Int,
        reason: String,
        notes: String,
        civilID: String,
        passportNumber: String,
        hasVehicle: Bool,
        vehicles: [VisitorVehicleEntry],
        removedVehicleIDs: [String],
        civilIDImages: [VisitorFile],
        passportImages: [VisitorFile]
    ) -> VisitorRequest {
        VisitorRequest(
            visitorID: visitorID,
            name: name,
            mobile: filled(mobile),
            email: filled(email),
            checkIn: checkIn,
            checkOut: checkOut,
            purpose: purpose,
            reason: filled(reason),
            notes: notes,
            civilID: civilID,
            passportNumber: passportNumber,
            hasVehicle: hasVehicle,
            vehicles: vehicles.isEmpty ? nil : vehicles,
            removedVehicleIDs: removedVehicleIDs.isEmpty ? nil : removedVehicleIDs,
            civilIDImages: civilIDImages,
            passportImages: passportImages
        )
    }

    public var body: JSONValue {
        var object: [String: JSONValue] = [
            "name": .string(name),
            "purpose": .int(purpose),
            "hasVehicle": .bool(hasVehicle),
        ]
        object["visitorId"] = visitorID.map(JSONValue.string)
        object["site"] = site.map(JSONValue.string)
        object["mobile"] = mobile.map(JSONValue.string)
        object["email"] = email.map(JSONValue.string)
        object["checkIn"] = checkIn.map(JSONValue.string)
        object["checkOut"] = checkOut.map(JSONValue.string)
        object["vehicleNo"] = vehicleNo.map(JSONValue.string)
        object["reason"] = reason.map(JSONValue.string)
        object["notes"] = notes.map(JSONValue.string)
        object["civilId"] = civilID.map(JSONValue.string)
        object["passportNumber"] = passportNumber.map(JSONValue.string)
        object["vehicles"] = vehicles.map { JSONValue.array($0.map(\.jsonValue)) }
        object["removeVehicles"] = removedVehicleIDs.map { JSONValue.array($0.map(JSONValue.string)) }
        object["civilIdImages"] = civilIDImages.map { JSONValue.array($0.map(\.jsonValue)) }
        object["passportImages"] = passportImages.map { JSONValue.array($0.map(\.jsonValue)) }
        return .object(object)
    }

    private static func filled(_ text: String) -> String? {
        text.isEmpty ? nil : text
    }
}

/// The body of the one-tap "Check-out" (`PUT /visitor/update-visitor`): the visitor, the
/// check-out and one stored identity with its stored pictures, and nothing else, so the
/// server keeps every other field as stored. The server refuses an update without a civil
/// ID or a passport number, and a number without its pictures (`visitorUpdateValidator`).
public struct VisitorCheckOutRequest: Sendable, Hashable {
    /// A number with the one or two stored pictures that go with it.
    public enum Identity: Sendable, Hashable {
        case civilID(String, images: [VisitorFile])
        case passport(String, images: [VisitorFile])

        /// The stored civil ID when it has the twelve digits the server asks for and one or
        /// two stored pictures; otherwise the stored passport number when it has seven to ten
        /// letters or digits and one or two stored pictures. Nil when neither does. The
        /// pictures are the ones the visitor form loads, older records included.
        public init?(storedIn visitor: Visitor) {
            let images = visitor.storedIdentityImages
            let civilNumber = (visitor.civilID ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            if VisitorCheckOutRequest.isValidCivilID(civilNumber), VisitorCheckOutRequest.imageCount.contains(images.civilID.count) {
                self = .civilID(civilNumber, images: images.civilID)
                return
            }
            let passportNumber = (visitor.passportNumber ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            if VisitorCheckOutRequest.isValidPassportNumber(passportNumber), VisitorCheckOutRequest.imageCount.contains(images.passport.count) {
                self = .passport(passportNumber, images: images.passport)
                return
            }
            return nil
        }
    }

    public var visitorID: String
    /// The company's local time, as `VisitorRequest.checkOut` takes it.
    public var checkOut: String
    public var identity: Identity

    public init(visitorID: String, checkOut: String, identity: Identity) {
        self.visitorID = visitorID
        self.checkOut = checkOut
        self.identity = identity
    }

    /// Each picture goes as the object the visitor form sends, with its stored path: the
    /// server then makes a new record of the same file and keeps the file. A bare record id
    /// would make the server delete that record and the stored file with it.
    public var body: JSONValue {
        var object: [String: JSONValue] = [
            "visitorId": .string(visitorID),
            "checkOut": .string(checkOut),
        ]
        switch identity {
        case .civilID(let number, let images):
            object["civilId"] = .string(number)
            object["civilIdImages"] = .array(images.map(\.jsonValue))
        case .passport(let number, let images):
            object["passportNumber"] = .string(number)
            object["passportImages"] = .array(images.map(\.jsonValue))
        }
        return .object(object)
    }

    /// The server takes one or two pictures with a number.
    static let imageCount = 1...2

    /// Twelve digits (`/^\d{12}$/`).
    static func isValidCivilID(_ text: String) -> Bool {
        text.unicodeScalars.count == 12 && text.unicodeScalars.allSatisfy { ("0"..."9").contains($0) }
    }

    /// Seven to ten letters or digits (`/^[A-Za-z0-9]+$/`).
    static func isValidPassportNumber(_ text: String) -> Bool {
        (7...10).contains(text.unicodeScalars.count) && text.unicodeScalars.allSatisfy {
            ("0"..."9").contains($0) || ("a"..."z").contains($0) || ("A"..."Z").contains($0)
        }
    }
}
