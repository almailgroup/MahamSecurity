import MahamCore
import MahamFeatures
import SwiftUI
import UIKit

/// What the address section needs of a form. The employee form and the site supervisor
/// form keep a permanent and a present address the same way.
@MainActor
protocol AccountAddressForm: AnyObject {
    var addressLine: String { get set }
    var presentAddressLine: String { get set }
    var sameAsPermanent: Bool { get }
    var countryChoices: [NationalityOption] { get }
    /// The message under the permanent address line.
    var addressError: DisplayText? { get }
    func setSameAsPermanent(_ isOn: Bool)
    func address(_ kind: EmployeeAddressKind) -> EmployeeAddressState
    func canChooseState(_ kind: EmployeeAddressKind) -> Bool
    func canChooseCity(_ kind: EmployeeAddressKind) -> Bool
    func selectCountry(id: String, for kind: EmployeeAddressKind) async
    func selectState(id: String, for kind: EmployeeAddressKind) async
    func selectCity(id: String, for kind: EmployeeAddressKind)
}

/// What the identification section needs of a form: the passport, the civil ID and the
/// driving licence, each with its expiry date.
@MainActor
protocol AccountPapersForm: AnyObject {
    var passportNumber: String { get set }
    var civilID: String { get set }
    var drivingLicence: String { get set }
    var passportExpiry: Date? { get }
    var civilIDExpiry: Date? { get }
    var drivingLicenceExpiry: Date? { get }
    var requiresPassportExpiry: Bool { get }
    var requiresCivilIDExpiry: Bool { get }
    var showsCivilIDOrPassportMessage: Bool { get }
    var clock: CompanyClock { get }
    var passportNumberError: DisplayText? { get }
    var passportExpiryError: DisplayText? { get }
    var civilIDError: DisplayText? { get }
    var civilIDExpiryError: DisplayText? { get }
    var drivingLicenceError: DisplayText? { get }
    func setPassportExpiry(_ date: Date?)
    func setCivilIDExpiry(_ date: Date?)
    func setDrivingLicenceExpiry(_ date: Date?)
    func expiryRange(including date: Date?) -> ClosedRange<Date>
    func suggestedDate(in range: ClosedRange<Date>, isBirthday: Bool) -> Date
}

extension EmployeeFormModel: AccountAddressForm, AccountPapersForm {
    var addressError: DisplayText? { error(for: .address) }
    var passportNumberError: DisplayText? { error(for: .passportNumber) }
    var passportExpiryError: DisplayText? { error(for: .passportExpiry) }
    var civilIDError: DisplayText? { error(for: .civilID) }
    var civilIDExpiryError: DisplayText? { error(for: .civilIDExpiry) }
    var drivingLicenceError: DisplayText? { error(for: .drivingLicence) }
}

extension SiteSupervisorFormModel: AccountAddressForm, AccountPapersForm {
    var addressError: DisplayText? { error(for: .address) }
    var passportNumberError: DisplayText? { error(for: .passportNumber) }
    var passportExpiryError: DisplayText? { error(for: .passportExpiry) }
    var civilIDError: DisplayText? { error(for: .civilID) }
    var civilIDExpiryError: DisplayText? { error(for: .civilIDExpiry) }
    var drivingLicenceError: DisplayText? { error(for: .drivingLicence) }
}

/// The account's picture, chosen from the photo library as in the Flutter forms.
struct AccountPhotoHeader: View {
    let name: String
    /// The picture just chosen, shown before it is uploaded.
    let pickedPhoto: Data?
    /// The stored picture's path.
    let photoPath: String?
    let isDisabled: Bool
    let onPick: (Data) -> Void

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var picksPhoto: Bool = false

    var body: some View {
        ZStack(alignment: .bottomTrailing) {
            picture
            Button {
                picksPhoto = true
            } label: {
                Image(systemName: "camera.fill")
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.onBrand)
                    .frame(width: 32, height: 32)
                    .background(MahamColor.brand, in: Circle())
                    .overlay {
                        Circle().strokeBorder(MahamColor.surface, lineWidth: 2)
                    }
                    .frame(width: MahamSize.minimumTapTarget, height: MahamSize.minimumTapTarget, alignment: .bottomTrailing)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(localizer(.editProfilePicture))
            .disabled(isDisabled)
        }
        .frame(maxWidth: .infinity)
        .fullScreenCover(isPresented: $picksPhoto) {
            ProfilePhotoPicker(source: .library, onImage: picked, onCancel: { picksPhoto = false })
                .ignoresSafeArea()
        }
    }

    @ViewBuilder
    private var picture: some View {
        if let data = pickedPhoto, let image = UIImage(data: data) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
                .frame(width: MahamSize.avatarLarge, height: MahamSize.avatarLarge)
                .clipShape(Circle())
                .accessibilityLabel(name)
        } else {
            AvatarView(
                name: name,
                imageURL: app.configuration.mediaURL(forPath: photoPath),
                size: MahamSize.avatarLarge
            )
        }
    }

    private func picked(_ image: UIImage) {
        picksPhoto = false
        guard let data: Data = image.jpegData(compressionQuality: 0.85) else { return }
        onPick(data)
    }
}

/// What the company must add or fix before an account can be saved.
struct AccountPrerequisiteBanner: View {
    let intro: LKey
    let items: [LKey]
    let footer: LKey

    @Environment(Localizer.self) private var localizer

    var body: some View {
        HStack(alignment: .top, spacing: MahamSpacing.medium) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(MahamFont.bodyStrong)
                .foregroundStyle(MahamColor.pending)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: MahamSpacing.small) {
                Text(localizer(.guardPrerequisiteBannerTitle))
                    .font(MahamFont.bodyStrong)
                    .foregroundStyle(MahamColor.textPrimary)
                Text(localizer(intro))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textPrimary)
                ForEach(items, id: \.self) { (item: LKey) in
                    Text("\u{2022} " + localizer(item))
                        .font(MahamFont.caption)
                        .foregroundStyle(MahamColor.textPrimary)
                }
                Text(localizer(footer))
                    .font(MahamFont.caption)
                    .foregroundStyle(MahamColor.textSecondary)
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(MahamSpacing.normal)
        .background(MahamColor.pending.opacity(0.12), in: RoundedRectangle.mahamRounded(MahamRadius.normal))
        .overlay {
            RoundedRectangle.mahamRounded(MahamRadius.normal)
                .strokeBorder(MahamColor.pending.opacity(0.4), lineWidth: 1)
        }
        .accessibilityElement(children: .combine)
    }
}
