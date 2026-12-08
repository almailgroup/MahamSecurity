import Foundation
import Observation
import MahamCore

/// A vehicle of the visitor form: its number and its photo, a stored one or one just taken.
public struct VisitorVehicleDraft: Sendable, Hashable, Identifiable {
    public let id: UUID
    public var vehicleNo: String
    public var newImage: PickedFile?
    public var storedImage: VisitorFile?
    /// The id of a vehicle the visitor already has, reported when it is removed.
    public var existingID: String?

    public init(
        id: UUID = UUID(),
        vehicleNo: String = "",
        newImage: PickedFile? = nil,
        storedImage: VisitorFile? = nil,
        existingID: String? = nil
    ) {
        self.id = id
        self.vehicleNo = vehicleNo
        self.newImage = newImage
        self.storedImage = storedImage
        self.existingID = existingID
    }

    public var hasImage: Bool { newImage != nil || storedImage != nil }

    /// Trimmed and in capitals, as duplicates are compared.
    var normalizedNumber: String { vehicleNo.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() }
}

/// Which identity document a picture belongs to.
public enum VisitorDocumentKind: Sendable, Hashable {
    case civilID
    case passport
}

/// The parts of the visitor form, in screen order: where an unfinished "Save" scrolls to.
public enum VisitorFormField: Sendable, Hashable {
    case name
    /// The mobile number and the email address, one of which is needed.
    case contact
    case checkIn
    case checkOut
    /// The purpose, and the reason of "Other".
    case purpose
    /// The civil ID with its pictures, and the "civil ID or passport" rule.
    case civilID
    case passport
    case notes
    case vehicles
}

/// A guard registers a visitor or changes one (Flutter `VisitorEntryScreen` and its cubit):
/// the name, a mobile number or an email address, the purpose, a civil ID or a passport
/// number with pictures of it, notes and the vehicles. A change also sets the check-in and
/// check-out times.
@MainActor
@Observable
public final class VisitorFormModel {
    public nonisolated static let notesLimit = 225
    public nonisolated static let civilIDLength = 12
    public nonisolated static let maxDocumentImages = 2
    public nonisolated static let reasonRule = ExtraInputRule(minLength: 2, maxLength: 255, requiresLetter: false, isRequired: true)
    /// The rule of a passport number once it is typed in; the stored one is checked alike.
    public nonisolated static let passportRule = ExtraInputRule(minLength: 7, maxLength: 10, requiresLetter: false, isRequired: false)
    /// The check-in date may move up to 60 days on, as the Flutter date pickers allow.
    public nonisolated static let dayRangeLength = 60

    public let arguments: VisitorFormArguments

    public private(set) var name = ""
    public private(set) var country: Country = .kuwait
    public private(set) var mobile = ""
    public private(set) var email = ""
    public private(set) var purpose: VisitPurpose?
    public private(set) var reason = ""
    public private(set) var civilID = ""
    public private(set) var passportNumber = ""
    public private(set) var notes = ""
    public private(set) var checkInDay: Date?
    public private(set) var checkInTime: Date?
    public private(set) var checkOutDay: Date?
    public private(set) var checkOutTime: Date?
    public private(set) var storedCivilIDImages: [VisitorFile] = []
    public private(set) var newCivilIDImages: [PickedFile] = []
    public private(set) var storedPassportImages: [VisitorFile] = []
    public private(set) var newPassportImages: [PickedFile] = []
    public private(set) var hasVehicle = false
    public private(set) var vehicles: [VisitorVehicleDraft] = [VisitorVehicleDraft()]
    /// Raised by "Add Vehicle" while a vehicle is incomplete; cleared when one is added.
    public private(set) var showsVehicleErrors = false
    /// The vehicle whose photo is being read for its number.
    public private(set) var readingPlateVehicleID: UUID?
    public private(set) var isSaving = false
    /// Set by a tap on "Save" while something is missing or wrong.
    public private(set) var check = FormCheck<VisitorFormField>()

    private var isNameEdited = false
    private var isMobileEdited = false
    private var isEmailEdited = false
    private var isReasonEdited = false
    private var isPassportEdited = false
    private var isNotesEdited = false
    private var removedVehicleIDs: [String] = []
    /// The older single vehicle number, which the form does not show but sends back.
    private var legacyVehicleNo = ""
    private var hasTouchedVehicles = false
    private var hasTouchedDocuments = false
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private var firstCheckInDay: Date?

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let visitors: any VisitorRepository
    @ObservationIgnored private let uploads: any UploadRepository
    @ObservationIgnored private let recognizer: any TextRecognizer
    @ObservationIgnored private let changes: VisitorChangeLog
    @ObservationIgnored private let configuration: AppConfiguration?
    @ObservationIgnored private let timekeeper: Timekeeper

    public init(
        arguments: VisitorFormArguments,
        session: SessionStore,
        navigation: NavigationState,
        messages: MessageCenter,
        visitors: any VisitorRepository,
        uploads: any UploadRepository,
        recognizer: any TextRecognizer,
        changes: VisitorChangeLog,
        configuration: AppConfiguration?,
        timekeeper: Timekeeper = .system
    ) {
        self.arguments = arguments
        self.session = session
        self.navigation = navigation
        self.messages = messages
        self.visitors = visitors
        self.uploads = uploads
        self.recognizer = recognizer
        self.changes = changes
        self.configuration = configuration
        self.timekeeper = timekeeper
        if case .edit(let visitor, _) = arguments {
            fill(from: visitor)
        }
    }

    private func fill(from visitor: Visitor) {
        name = visitor.name ?? ""
        let phone = Self.splitMobile(visitor.mobile)
        country = phone.country
        mobile = phone.number
        email = visitor.email ?? ""
        purpose = visitor.visitPurpose
        reason = visitor.reason ?? ""
        civilID = visitor.civilID ?? ""
        passportNumber = visitor.passportNumber ?? ""
        notes = visitor.notes ?? ""
        legacyVehicleNo = visitor.vehicleNo ?? ""
        storedCivilIDImages = visitor.civilIDImages
        storedPassportImages = visitor.passportImages
        hasVehicle = !visitor.vehicles.isEmpty
        vehicles = visitor.vehicles.isEmpty ? [VisitorVehicleDraft()] : visitor.vehicles.map(Self.draft)
        let clock = clock
        if let checkIn = visitor.checkIn {
            let day = clock.calendar.startOfDay(for: checkIn)
            checkInDay = day
            firstCheckInDay = day
            checkInTime = checkIn
        }
        if let checkOut = visitor.checkOut {
            checkOutDay = clock.calendar.startOfDay(for: checkOut)
            checkOutTime = checkOut
        }
    }

    private static func draft(_ vehicle: VisitorVehicle) -> VisitorVehicleDraft {
        VisitorVehicleDraft(
            vehicleNo: vehicle.vehicleNo ?? "",
            storedImage: vehicle.imagePath.map { VisitorFile(fileURL: $0) },
            existingID: vehicle.vehicleID
        )
    }

    /// `+965 55512345` as its country and number. A number stored without the space reads
    /// as no number, as in the Flutter form.
    static func splitMobile(_ stored: String?) -> (country: Country, number: String) {
        guard let stored, let space = stored.firstIndex(of: " ") else { return (.kuwait, "") }
        let code = String(stored[..<space]).trimmingCharacters(in: CharacterSet(charactersIn: "+"))
        let number = String(stored[stored.index(after: space)...])
        return (Country.country(dialCode: code) ?? .kuwait, number)
    }

    public var clock: CompanyClock {
        session.companyClock(now: timekeeper.now)
    }

    // MARK: The form

    public var isEditing: Bool {
        if case .edit = arguments { return true }
        return false
    }

    public var titleKey: LKey { isEditing ? .updateVisitorEntry : .addVisitorEntry }

    public var saveTitle: LKey { isEditing ? .update : .create }

    /// Only a guard registers and changes visitors.
    public var canUse: Bool { session.accountType == .guard }

    /// In a change, the populated record replaces the list's pictures and vehicles, as
    /// long as the user has not changed them yet.
    public func start() async {
        guard canUse, !hasStarted, case .edit(let visitor, _) = arguments else { return }
        hasStarted = true
        guard let populated = try? await visitors.scanHistory(visitorID: visitor.id).visitor else { return }
        apply(populated: populated)
    }

    /// Flutter `VisitorEntryCubit.loadPopulatedVisitor`, with its fallback to the older
    /// single document field.
    func apply(populated: Visitor) {
        if !hasTouchedDocuments {
            var civil = populated.civilIDImages
            var passport = populated.passportImages
            if civil.isEmpty && passport.isEmpty {
                let paths = populated.documentPaths.filter { $0.contains("/") }
                let hasCivil = !(populated.civilID ?? "").isEmpty
                let hasPassport = !(populated.passportNumber ?? "").isEmpty
                if hasCivil && hasPassport {
                    civil = paths.prefix(1).map { VisitorFile(fileURL: $0) }
                    passport = paths.dropFirst().prefix(1).map { VisitorFile(fileURL: $0) }
                } else if hasCivil {
                    civil = paths.map { VisitorFile(fileURL: $0) }
                } else if hasPassport {
                    passport = paths.map { VisitorFile(fileURL: $0) }
                }
            }
            if !civil.isEmpty { storedCivilIDImages = civil }
            if !passport.isEmpty { storedPassportImages = passport }
        }
        if !hasTouchedVehicles {
            vehicles = populated.vehicles.map(Self.draft)
        }
    }

    // MARK: Name and contact

    public func setName(_ text: String) {
        let filtered = InputFilter.personName(text)
        guard filtered != name else { return }
        name = filtered
        isNameEdited = true
    }

    public var nameError: DisplayText? {
        guard isNameEdited || check.showsAllErrors else { return nil }
        return InputValidator.name(name)?.displayText
    }

    public func setMobile(_ text: String) {
        let digits = InputFilter.digits(text)
        guard digits != mobile else { return }
        mobile = digits
        isMobileEdited = true
    }

    public func selectCountry(_ newCountry: Country) {
        country = newCountry
        isMobileEdited = true
    }

    /// "Required" is not shown here: the warning under the email covers it.
    public var mobileError: DisplayText? {
        guard isMobileEdited || check.showsAllErrors, let failure = mobileFailure, failure != .required else { return nil }
        return failure.displayText
    }

    private var mobileFailure: MobileNumberFailure? {
        InputValidator.mobile(mobile, phoneRule: country.phoneRule)
    }

    public func setEmail(_ text: String) {
        guard text != email else { return }
        email = text
        isEmailEdited = true
    }

    public var emailError: DisplayText? {
        guard isEmailEdited || check.showsAllErrors, let failure = emailFailure, failure != .required else { return nil }
        return failure.displayText
    }

    private var emailFailure: EmailAddressFailure? {
        InputValidator.email(email)
    }

    /// "Mobile number or email is required" while both are empty.
    public var showsContactWarning: Bool { mobile.isEmpty && email.isEmpty }

    private var isContactValid: Bool {
        switch (mobile.isEmpty, email.isEmpty) {
        case (false, true): return mobileFailure == nil
        case (true, false): return emailFailure == nil
        case (false, false): return mobileFailure == nil && emailFailure == nil
        case (true, true): return false
        }
    }

    // MARK: Check-in and check-out

    /// The check-in day may move from the visitor's first check-in day up to 60 days on.
    public var checkInDayRange: ClosedRange<Date> {
        let start = firstCheckInDay ?? clock.calendar.startOfDay(for: clock.now())
        let end = clock.calendar.date(byAdding: .day, value: Self.dayRangeLength, to: start) ?? start
        return start...end
    }

    /// The check-out day lies from the check-in day up to 60 days after it.
    public var checkOutDayRange: ClosedRange<Date>? {
        guard let checkInDay else { return nil }
        let end = clock.calendar.date(byAdding: .day, value: Self.dayRangeLength, to: checkInDay) ?? checkInDay
        return checkInDay...end
    }

    /// A new check-in day asks for its time again, and drops the check-out.
    public func setCheckInDay(_ date: Date) {
        let day = clock.calendar.startOfDay(for: date)
        guard day != checkInDay else { return }
        checkInDay = day
        checkInTime = nil
        checkOutDay = nil
        checkOutTime = nil
    }

    /// A new check-in time drops the check-out.
    public func setCheckInTime(_ date: Date) {
        guard checkInDay != nil else {
            explainMissingCheckInDay()
            return
        }
        guard date != checkInTime else { return }
        checkInTime = date
        checkOutDay = nil
        checkOutTime = nil
    }

    /// A day before the check-in is refused; a new day asks for its time again.
    public func setCheckOutDay(_ date: Date) {
        guard let checkInDay else {
            explainMissingCheckInDay()
            return
        }
        let day = clock.calendar.startOfDay(for: date)
        guard day >= checkInDay, day != checkOutDay else { return }
        checkOutDay = day
        checkOutTime = nil
    }

    public func setCheckOutTime(_ date: Date) {
        guard checkOutDay != nil else {
            explainMissingCheckOutDay()
            return
        }
        checkOutTime = date
    }

    public func explainMissingCheckInDay() {
        messages.show(.key(.pleaseFirstSelectCheckInDate), kind: .info)
    }

    public func explainMissingCheckOutDay() {
        messages.show(.key(.pleaseFirstSelectCheckOutDate), kind: .info)
    }

    /// A time that is not chosen yet starts at the moment the field's day had, or at now.
    public func suggestedTime(for day: Date?) -> Date {
        day ?? clock.now()
    }

    /// The check-out needs both its day and its time, or neither.
    private var isCheckOutComplete: Bool { (checkOutDay == nil) == (checkOutTime == nil) }

    /// A changed visitor keeps a check-in day and time.
    private var isCheckInComplete: Bool { !isEditing || (checkInDay != nil && checkInTime != nil) }

    /// Under the check-in once "Save" was tapped without its day or time.
    public var checkInError: DisplayText? {
        guard !isCheckInComplete else { return nil }
        return check.shows(.key(checkInDay == nil ? .pleaseSelectDate : .pleaseSelectTime))
    }

    /// Under the check-out once "Save" was tapped with a day but no time.
    public var checkOutError: DisplayText? {
        isCheckOutComplete ? nil : check.shows(.key(.pleaseSelectTime))
    }

    /// The company's local time of a day and a time of day, as the server reads it.
    func localTimeText(day: Date, time: Date) -> String? {
        let calendar = clock.calendar
        let date = calendar.dateComponents([.year, .month, .day], from: day)
        let clockTime = calendar.dateComponents([.hour, .minute], from: time)
        var parts = DateComponents()
        parts.year = date.year
        parts.month = date.month
        parts.day = date.day
        parts.hour = clockTime.hour
        parts.minute = clockTime.minute
        guard let moment = calendar.date(from: parts) else { return nil }
        return clock.text(moment, pattern: "yyyy-MM-dd'T'HH:mm:ss.SSS")
    }

    // MARK: Purpose

    public func selectPurpose(_ chosen: VisitPurpose) {
        guard chosen != purpose else { return }
        if chosen != .other {
            reason = ""
            isReasonEdited = false
        }
        purpose = chosen
    }

    public var showsReason: Bool { purpose == .other }

    /// Under the purpose once "Save" was tapped without one.
    public var purposeError: DisplayText? {
        purpose == nil ? check.shows(.key(.pleaseSelectPurposeOfVisit)) : nil
    }

    public func setReason(_ text: String) {
        let limited = String(text.prefix(Self.reasonRule.maxLength))
        guard limited != reason else { return }
        reason = limited
        isReasonEdited = true
    }

    public var reasonError: DisplayText? {
        guard showsReason, isReasonEdited || check.showsAllErrors else { return nil }
        return Self.reasonRule.error(for: reason)
    }

    // MARK: Civil ID and passport

    public func setCivilID(_ text: String) {
        civilID = InputFilter.digits(text, limit: Self.civilIDLength)
    }

    /// Twelve digits, once anything is typed.
    public var civilIDError: DisplayText? {
        let trimmed = civilID.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !civilID.isEmpty, trimmed.count < Self.civilIDLength else { return nil }
        return .key(.invalidCivilIdLength)
    }

    private var isCivilIDValid: Bool {
        let trimmed = civilID.trimmingCharacters(in: .whitespacesAndNewlines)
        return civilID.isEmpty || trimmed.count == Self.civilIDLength
    }

    public func setPassportNumber(_ text: String) {
        let filtered = InputFilter.upperCaseCode(text)
        guard filtered != passportNumber else { return }
        passportNumber = filtered
        isPassportEdited = true
    }

    public var passportError: DisplayText? {
        guard isPassportEdited || check.showsAllErrors else { return nil }
        return Self.passportRule.error(for: passportNumber)
    }

    /// "Please enter either a civil ID or a passport number": neither is filled in and
    /// valid.
    public var showsDocumentWarning: Bool { !isCivilIDOrPassportValid }

    private var isCivilIDOrPassportValid: Bool {
        let civil = civilID.trimmingCharacters(in: .whitespacesAndNewlines)
        let passport = passportNumber.trimmingCharacters(in: .whitespacesAndNewlines)
        if civil.isEmpty && passport.isEmpty { return false }
        return (!civil.isEmpty && isCivilIDValid) || (!passport.isEmpty && Self.passportRule.failure(for: passportNumber) == nil)
    }

    /// The pictures of a document are asked for once its number is filled in.
    public func showsImages(of kind: VisitorDocumentKind) -> Bool {
        switch kind {
        case .civilID: return !civilID.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        case .passport: return !passportNumber.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }
    }

    public func imageCount(of kind: VisitorDocumentKind) -> Int {
        switch kind {
        case .civilID: return storedCivilIDImages.count + newCivilIDImages.count
        case .passport: return storedPassportImages.count + newPassportImages.count
        }
    }

    public func storedImages(of kind: VisitorDocumentKind) -> [VisitorFile] {
        kind == .civilID ? storedCivilIDImages : storedPassportImages
    }

    public func newImages(of kind: VisitorDocumentKind) -> [PickedFile] {
        kind == .civilID ? newCivilIDImages : newPassportImages
    }

    /// Shown under a document's pictures while there is none.
    public func missingImagesText(of kind: VisitorDocumentKind) -> DisplayText? {
        guard showsImages(of: kind), imageCount(of: kind) == 0 else { return nil }
        return .key(kind == .civilID ? .civilIdDocumentImageRequired : .passportDocumentImageRequired)
    }

    /// Why no further picture can be added, or nil when one can.
    public func imageRefusal(of kind: VisitorDocumentKind) -> DisplayText? {
        guard imageCount(of: kind) >= Self.maxDocumentImages else { return nil }
        return .key(kind == .civilID ? .maxCivilIdImagesLimit : .maxPassportImagesLimit)
    }

    /// Takes the first picture of a pick, while there is room.
    public func addImage(_ files: [PickedFile], to kind: VisitorDocumentKind) {
        guard let file = files.first(where: \.isImage), imageRefusal(of: kind) == nil else { return }
        hasTouchedDocuments = true
        switch kind {
        case .civilID: newCivilIDImages.append(file)
        case .passport: newPassportImages.append(file)
        }
    }

    public func removeStoredImage(at index: Int, of kind: VisitorDocumentKind) {
        hasTouchedDocuments = true
        switch kind {
        case .civilID:
            guard storedCivilIDImages.indices.contains(index) else { return }
            storedCivilIDImages.remove(at: index)
        case .passport:
            guard storedPassportImages.indices.contains(index) else { return }
            storedPassportImages.remove(at: index)
        }
    }

    public func removeNewImage(id: PickedFile.ID, of kind: VisitorDocumentKind) {
        hasTouchedDocuments = true
        switch kind {
        case .civilID: newCivilIDImages.removeAll { $0.id == id }
        case .passport: newPassportImages.removeAll { $0.id == id }
        }
    }

    /// A stored picture as a file the viewer opens.
    public func attachment(for file: VisitorFile, id: String) -> TaskAttachment {
        VisitorText.attachment(id: id, path: file.fileURL, name: file.name ?? "", configuration: configuration)
    }

    // MARK: Notes

    public func setNotes(_ text: String) {
        let limited = String(text.prefix(Self.notesLimit))
        guard limited != notes else { return }
        notes = limited
        isNotesEdited = true
    }

    /// The server needs notes on a new entry and lets a change leave them empty.
    public var notesAreRequired: Bool { !isEditing }

    public var notesError: DisplayText? {
        guard isNotesEdited || check.showsAllErrors else { return nil }
        return Self.notesFailure(notes, isRequired: notesAreRequired).map { DisplayText.key($0) }
    }

    /// The server trims the notes and wants at least two characters once they are filled
    /// (`visitorValidator.ts`); lengths are counted as the server counts them.
    public nonisolated static func notesFailure(_ notes: String, isRequired: Bool) -> LKey? {
        let length = notes.trimmingCharacters(in: .whitespacesAndNewlines).utf16.count
        if length == 0 { return isRequired ? .pleaseEnterNotes : nil }
        return length < 2 ? .minimum2CharacterRequired : nil
    }

    // MARK: Vehicles

    public func setHasVehicle(_ isOn: Bool) {
        hasTouchedVehicles = true
        hasVehicle = isOn
        if isOn && vehicles.isEmpty {
            vehicles = [VisitorVehicleDraft()]
        }
        showsVehicleErrors = false
    }

    public func setVehicleNo(_ text: String, for id: UUID) {
        guard let index = vehicles.firstIndex(where: { $0.id == id }) else { return }
        let filtered = InputFilter.upperCaseCode(text)
        guard filtered != vehicles[index].vehicleNo else { return }
        hasTouchedVehicles = true
        vehicles[index].vehicleNo = filtered
    }

    /// "Add Vehicle" adds a row once every row has a number and a photo and no number is
    /// repeated; otherwise it marks what is missing.
    public func addVehicle() {
        let isIncomplete = vehicles.contains { $0.vehicleNo.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !$0.hasImage }
        guard !isIncomplete, !hasDuplicateVehicles else {
            showsVehicleErrors = true
            return
        }
        hasTouchedVehicles = true
        vehicles.append(VisitorVehicleDraft())
        showsVehicleErrors = false
    }

    /// A row can be removed while there are others; a stored vehicle is reported removed.
    public var canRemoveVehicles: Bool { vehicles.count > 1 }

    public func removeVehicle(id: UUID) {
        guard canRemoveVehicles, let index = vehicles.firstIndex(where: { $0.id == id }) else { return }
        hasTouchedVehicles = true
        let removed = vehicles.remove(at: index)
        if let existing = removed.existingID, !existing.isEmpty {
            removedVehicleIDs.append(existing)
        }
        hasVehicle = !vehicles.isEmpty
    }

    public func clearVehicleImage(id: UUID) {
        guard let index = vehicles.firstIndex(where: { $0.id == id }) else { return }
        hasTouchedVehicles = true
        vehicles[index].newImage = nil
        vehicles[index].storedImage = nil
    }

    /// Takes the vehicle's photo and reads its number from it: a number found replaces the
    /// typed one, and the user is told whether one was found.
    public func setVehicleImage(_ files: [PickedFile], for id: UUID) async {
        guard let file = files.first(where: \.isImage), let index = vehicles.firstIndex(where: { $0.id == id }) else { return }
        hasTouchedVehicles = true
        vehicles[index].newImage = file
        vehicles[index].storedImage = nil
        readingPlateVehicleID = id
        defer { readingPlateVehicleID = nil }
        let lines = await recognizer.lines(in: file.data)
        guard let number = VehiclePlateText.bestCandidate(lines), !number.isEmpty else {
            messages.show(.key(.vehicleNumberNotDetected), kind: .error)
            return
        }
        guard let current = vehicles.firstIndex(where: { $0.id == id }) else { return }
        vehicles[current].vehicleNo = number
        messages.showSuccess(.key(.vehicleNumberDetected, [number]))
    }

    public func isDuplicate(_ vehicle: VisitorVehicleDraft) -> Bool {
        let number = vehicle.normalizedNumber
        guard !number.isEmpty else { return false }
        return vehicles.filter { $0.normalizedNumber == number }.count > 1
    }

    public func vehicleNoError(_ vehicle: VisitorVehicleDraft) -> DisplayText? {
        if isDuplicate(vehicle) { return .key(.sameVehicleNoNotAllowed) }
        if showsVehicleErrors && vehicle.vehicleNo.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return .key(.pleaseEnterVehicleNumber)
        }
        return nil
    }

    public func isMissingImage(_ vehicle: VisitorVehicleDraft) -> Bool {
        showsVehicleErrors && !vehicle.hasImage
    }

    private var hasDuplicateVehicles: Bool {
        guard hasVehicle, vehicles.count > 1 else { return false }
        var seen: Set<String> = []
        for vehicle in vehicles {
            let number = vehicle.normalizedNumber
            if number.isEmpty { continue }
            if !seen.insert(number).inserted { return true }
        }
        return false
    }

    /// The older single vehicle number: none, or at least two characters.
    private static let legacyVehicleRule = ExtraInputRule(minLength: 2, maxLength: 10_000, isRequired: false)

    /// Under the vehicles, from the start: the single vehicle number an older record keeps
    /// breaks today's rule. The form does not show that number but sends it back as
    /// stored, so it alone would stop "Save" without a word. The number is kept as it is.
    public var legacyVehicleNoError: DisplayText? {
        guard Self.legacyVehicleRule.failure(for: legacyVehicleNo) != nil else { return nil }
        return .key(.visitorLegacyVehicleNoInvalid, [legacyVehicleNo.trimmingCharacters(in: .whitespacesAndNewlines)])
    }

    private var areVehiclesValid: Bool {
        guard hasVehicle else { return true }
        return !vehicles.isEmpty && !hasDuplicateVehicles && vehicles.allSatisfy {
            !$0.vehicleNo.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && $0.hasImage
        }
    }

    // MARK: Saving

    /// Every rule of the Flutter form holds, apart from the check-out pair, which
    /// `canSave` adds.
    public var isValid: Bool {
        invalidFields.allSatisfy { (field: VisitorFormField) in field == .checkOut }
    }

    /// The form is complete and may be sent now.
    public var canSave: Bool { isSaveAvailable && invalidFields.isEmpty }

    /// "Save" is tappable: a guard's form that is not being sent. An unfinished form does
    /// not grey it; a tap then shows what is missing.
    public var isSaveAvailable: Bool { canUse && !isSaving }

    /// What stops a save, in screen order.
    private var invalidFields: [VisitorFormField] {
        let isPurposeValid = purpose != nil && (!showsReason || Self.reasonRule.failure(for: reason) == nil)
        let isCivilIDComplete = isCivilIDValid && isCivilIDOrPassportValid
            && (!showsImages(of: .civilID) || imageCount(of: .civilID) > 0)
        let isPassportComplete = Self.passportRule.failure(for: passportNumber) == nil
            && (!showsImages(of: .passport) || imageCount(of: .passport) > 0)
        return FormCheck<VisitorFormField>.failing(
            (.name, InputValidator.name(name) != nil),
            (.contact, !isContactValid),
            (.checkIn, !isCheckInComplete),
            (.checkOut, !isCheckOutComplete),
            (.purpose, !isPurposeValid),
            (.civilID, !isCivilIDComplete),
            (.passport, !isPassportComplete),
            (.notes, Self.notesFailure(notes, isRequired: notesAreRequired) != nil),
            (.vehicles, legacyVehicleNoError != nil || !areVehiclesValid)
        )
    }

    /// `+965 55512345`, or nothing without a number.
    private var mobileText: String {
        mobile.isEmpty ? "" : "+\(country.dialCode) \(mobile)"
    }

    /// Sends the form, or on an unfinished one shows every message, marks the
    /// incomplete vehicles and points at the first part to fix.
    public func save() async {
        guard isSaveAvailable else { return }
        let invalid = invalidFields
        if invalid.contains(.vehicles) {
            showsVehicleErrors = true
        }
        guard check.attempt(invalid), let purpose else { return }
        isSaving = true
        defer { isSaving = false }
        do {
            let civilImages = storedCivilIDImages + (try await upload(newCivilIDImages))
            let passportImages = storedPassportImages + (try await upload(newPassportImages))
            switch arguments {
            case .add(let siteID):
                let request = VisitorRequest.create(
                    site: siteID,
                    name: name.trimmingCharacters(in: .whitespacesAndNewlines),
                    mobile: mobileText,
                    email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                    vehicleNo: legacyVehicleNo.trimmingCharacters(in: .whitespacesAndNewlines),
                    purpose: purpose.rawValue,
                    reason: purpose == .other ? reason.trimmingCharacters(in: .whitespacesAndNewlines) : "",
                    notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
                    civilID: civilID.trimmingCharacters(in: .whitespacesAndNewlines),
                    passportNumber: passportNumber.trimmingCharacters(in: .whitespacesAndNewlines),
                    hasVehicle: hasVehicle,
                    vehicles: try await vehicleEntries(keepsUnnumbered: false),
                    civilIDImages: civilImages,
                    passportImages: passportImages
                )
                try await visitors.addVisitor(request)
                messages.showSuccess(.key(.visitorEntrySuccess))
                finish(closesDetails: false)
            case .edit(let visitor, let fromDetails):
                guard let request = try await updateRequest(
                    visitorID: visitor.id,
                    purpose: purpose,
                    civilImages: civilImages,
                    passportImages: passportImages
                ) else { return }
                try await visitors.updateVisitor(request)
                messages.showSuccess(.key(.visitorUpdatedSuccessfully))
                finish(closesDetails: fromDetails)
            }
        } catch {
            TaskErrors.report(error, to: messages)
        }
    }

    private func updateRequest(
        visitorID: String,
        purpose: VisitPurpose,
        civilImages: [VisitorFile],
        passportImages: [VisitorFile]
    ) async throws -> VisitorRequest? {
        guard let checkInDay, let checkInTime, let checkIn = localTimeText(day: checkInDay, time: checkInTime) else { return nil }
        var checkOut: String?
        if let checkOutDay, let checkOutTime {
            checkOut = localTimeText(day: checkOutDay, time: checkOutTime)
        }
        let civil = civilID.trimmingCharacters(in: .whitespacesAndNewlines)
        let passport = passportNumber.trimmingCharacters(in: .whitespacesAndNewlines)
        return VisitorRequest.update(
            visitorID: visitorID,
            name: name.trimmingCharacters(in: .whitespacesAndNewlines),
            mobile: mobileText,
            email: email.trimmingCharacters(in: .whitespacesAndNewlines),
            checkIn: checkIn,
            checkOut: checkOut,
            vehicleNo: legacyVehicleNo.trimmingCharacters(in: .whitespacesAndNewlines),
            purpose: purpose.rawValue,
            reason: purpose == .other ? reason.trimmingCharacters(in: .whitespacesAndNewlines) : "",
            notes: notes.trimmingCharacters(in: .whitespacesAndNewlines),
            civilID: civil,
            passportNumber: passport,
            hasVehicle: hasVehicle,
            vehicles: try await vehicleEntries(keepsUnnumbered: true),
            removedVehicleIDs: removedVehicleIDs,
            // A document whose number was cleared loses its pictures.
            civilIDImages: civil.isEmpty ? [] : civilImages,
            passportImages: passport.isEmpty ? [] : passportImages
        )
    }

    /// The vehicles with their photos stored. A new visitor sends only numbered rows, as
    /// the Flutter form does; a change sends every row.
    private func vehicleEntries(keepsUnnumbered: Bool) async throws -> [VisitorVehicleEntry] {
        guard hasVehicle else { return [] }
        var entries: [VisitorVehicleEntry] = []
        for vehicle in vehicles {
            guard keepsUnnumbered || !vehicle.vehicleNo.isEmpty else { continue }
            var image = vehicle.storedImage
            if let newImage = vehicle.newImage {
                image = try await upload([newImage]).first
            }
            entries.append(VisitorVehicleEntry(vehicleNo: vehicle.vehicleNo, image: image))
        }
        return entries
    }

    /// Stores pictures in the `document` folder, as the Flutter form does.
    private func upload(_ files: [PickedFile]) async throws -> [VisitorFile] {
        var stored: [VisitorFile] = []
        for file in files {
            let saved = try await uploads.upload(file.data, fileName: file.fileName, contentType: file.contentType, folder: "document")
            stored.append(VisitorFile(fileURL: saved.key, fileType: file.contentType, fileSize: file.data.count))
        }
        return stored
    }

    /// Back to the list, which loads again. Saved from the details, the details close too.
    private func finish(closesDetails: Bool) {
        changes.recordChange()
        navigation.pop()
        if closesDetails {
            navigation.pop()
        }
    }
}
