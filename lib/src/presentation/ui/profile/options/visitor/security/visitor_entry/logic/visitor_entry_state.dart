import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/request/guard.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

/// Holds form state for a single vehicle row
class VehicleFormEntry {
  final String vehicleNo;
  final String? localImagePath; // local file path before upload
  final VisitorFileData? uploadedImage; // after upload
  /// Server-side _id for existing vehicles (null for newly added entries)
  final String? existingVehicleId;

  const VehicleFormEntry({
    this.vehicleNo = '',
    this.localImagePath,
    this.uploadedImage,
    this.existingVehicleId,
  });

  VehicleFormEntry copyWith({
    String? vehicleNo,
    String? localImagePath,
    VisitorFileData? uploadedImage,
    String? existingVehicleId,
    bool clearLocalImage = false,
    bool clearUploadedImage = false,
  }) {
    return VehicleFormEntry(
      vehicleNo: vehicleNo ?? this.vehicleNo,
      localImagePath: clearLocalImage ? null : localImagePath ?? this.localImagePath,
      uploadedImage: clearUploadedImage ? null : uploadedImage ?? this.uploadedImage,
      existingVehicleId: existingVehicleId ?? this.existingVehicleId,
    );
  }
}

class VisitorEntryState extends Equatable with FormzMixin {
  const VisitorEntryState({
    this.firstName = const UserNameInput.pure(),
    this.checkInDate = const ExtraInput.pure(),
    this.checkOutDate = const ExtraInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.email = const EmailAddressInput.pure(),
    this.purpose = const ExtraInput.pure(),
    this.reason = const ExtraInput.pure(null, 0, 255, false, false),
    this.vehicleNumber = const ExtraInput.pure(null, 2, 10000, false, false),
    this.civilId = const ExtraInput.pure(null, 12, 12, false, false),
    this.passportNumber = const ExtraInput.pure(null, 7, 10, false, false),
    this.notes = const ExtraInput.pure(null, 0, 10000, false, false),
    this.checkInTime = const ExtraInput.pure(),
    this.checkOutTime = const ExtraInput.pure(),
    this.hasVehicle = false,
    this.vehicles = const [],
    this.localCivilIdImagePaths = const [],
    this.civilIdImages = const [],
    this.localPassportImagePaths = const [],
    this.passportImages = const [],
    this.status = const ProgressStatus.initial(),
    this.args,
    this.existingVehicles = const [],
    this.removedVehicleIds = const [],
  });

  final UserNameInput firstName;
  final ExtraInput checkInDate;
  final ExtraInput checkInTime;
  final ExtraInput checkOutTime;
  final ExtraInput checkOutDate;
  final MobileInput mobile;
  final EmailAddressInput email;
  final ExtraInput purpose;
  final ExtraInput reason;
  final ExtraInput vehicleNumber;
  final ExtraInput civilId;
  final ExtraInput passportNumber;
  final ExtraInput notes;
  final bool hasVehicle;
  final List<VehicleFormEntry> vehicles;
  final List<String> localCivilIdImagePaths;
  final List<VisitorFileData> civilIdImages;
  final List<String> localPassportImagePaths;
  final List<VisitorFileData> passportImages;
  final ProgressStatus<bool> status;
  final AddVisitorArgs? args;
  /// Existing vehicles loaded from server in edit mode
  final List<ExistingVehicleArg> existingVehicles;
  /// IDs of existing server vehicles marked for removal
  final List<String> removedVehicleIds;

  /// True if EITHER civil ID or passport number is non-empty (also true in
  /// edit mode when a documentImage was already uploaded by the server).
  bool get requiresDocumentImage =>
      civilId.value.isNotEmpty ||
      passportNumber.value.isNotEmpty ||
      civilIdImages.isNotEmpty ||
      passportImages.isNotEmpty;

  /// True when purpose of visit is "Other" and a custom reason is required.
  bool get isOtherPurpose => purpose.value.trim().toLowerCase() == 'other';

  /// True if at least one of mobile/email is filled
  bool get hasMobileOrEmail =>
      mobile.value.isNotEmpty || email.value.isNotEmpty;

  /// Cross-validation: mobile or email is valid
  bool get mobileOrEmailValid {
    if (mobile.value.isNotEmpty && email.value.isEmpty) {
      return mobile.isValid;
    }
    if (email.value.isNotEmpty && mobile.value.isEmpty) {
      return email.isValid;
    }
    if (mobile.value.isNotEmpty && email.value.isNotEmpty) {
      return mobile.isValid && email.isValid;
    }
    return false; // both empty
  }

  /// Cross-validation: at least one of civil ID / passport must be filled.
  /// Returns true when either has a value OR when both are completely empty
  /// (making them truly optional as a pair), but the server requires at least
  /// one when a document image exists.
  bool get civilIdOrPassportValid {
    final civilVal = civilId.value.trim();
    final passportVal = passportNumber.value.trim();
    if (civilVal.isEmpty && passportVal.isEmpty) {
      return false;
    }
    final civilFilledAndValid = civilVal.isNotEmpty && civilId.isValid;
    final passportFilledAndValid = passportVal.isNotEmpty && passportNumber.isValid;
    return civilFilledAndValid || passportFilledAndValid;
  }

  bool get requiresCivilIdDocument => civilId.value.trim().isNotEmpty;
  bool get requiresPassportDocument => passportNumber.value.trim().isNotEmpty;

  bool get civilIdDocumentValid {
    if (!requiresCivilIdDocument) return true;
    final hasLocal = localCivilIdImagePaths.isNotEmpty;
    final hasUploaded = civilIdImages.isNotEmpty;
    return hasLocal || hasUploaded;
  }

  bool get passportDocumentValid {
    if (!requiresPassportDocument) return true;
    final hasLocal = localPassportImagePaths.isNotEmpty;
    final hasUploaded = passportImages.isNotEmpty;
    return hasLocal || hasUploaded;
  }

  bool get documentImageValid => civilIdDocumentValid && passportDocumentValid;

  /// Returns true if two or more vehicle entries have the exact same vehicle number (case-insensitive & trimmed)
  bool get hasDuplicateVehicles {
    if (!hasVehicle || vehicles.length < 2) return false;
    final seen = <String>{};
    for (final v in vehicles) {
      final trimmed = v.vehicleNo.trim().toUpperCase();
      if (trimmed.isNotEmpty) {
        if (seen.contains(trimmed)) {
          return true;
        }
        seen.add(trimmed);
      }
    }
    return false;
  }

  /// Vehicles validation: if hasVehicle is true, all vehicles must have non-empty number and image, and no duplicate vehicle numbers
  bool get vehiclesValid =>
      !hasVehicle ||
      (vehicles.isNotEmpty &&
          !hasDuplicateVehicles &&
          vehicles.every((v) =>
              v.vehicleNo.trim().isNotEmpty &&
              (v.localImagePath != null && v.localImagePath!.isNotEmpty || v.uploadedImage != null)));

  @override
  bool get isValid {
    final baseInputsValid = inputs
        .where((i) => i != mobile && i != email)
        .every((i) => i.isValid);
    return baseInputsValid &&
        mobileOrEmailValid &&
        civilIdOrPassportValid &&
        documentImageValid &&
        vehiclesValid;
  }

  @override
  bool get isNotValid => !isValid;

  @override
  List<Object?> get props => [
    firstName,
    checkInDate,
    mobile,
    email,
    purpose,
    reason,
    vehicleNumber,
    status,
    checkOutDate,
    notes,
    args,
    checkInTime,
    checkOutTime,
    civilId,
    passportNumber,
    hasVehicle,
    vehicles,
    localCivilIdImagePaths,
    civilIdImages,
    localPassportImagePaths,
    passportImages,
    existingVehicles,
    removedVehicleIds,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    firstName,
    purpose,
    if (isOtherPurpose) reason,
    notes,
    vehicleNumber,
    civilId,
    passportNumber,
    if (args?.moduleType == VisitorType.edit.value) ...[
      checkInDate,
      checkInTime,
    ],
  ];

  VisitorEntryState copyWith({
    UserNameInput? firstName,
    ExtraInput? checkInDate,
    ExtraInput? checkInTime,
    ExtraInput? checkOutTime,
    ExtraInput? checkOutDate,
    MobileInput? mobile,
    EmailAddressInput? email,
    ExtraInput? purpose,
    ExtraInput? reason,
    ExtraInput? vehicleNumber,
    ExtraInput? civilId,
    ExtraInput? passportNumber,
    ExtraInput? notes,
    bool? hasVehicle,
    List<VehicleFormEntry>? vehicles,
    List<String>? localCivilIdImagePaths,
    List<VisitorFileData>? civilIdImages,
    List<String>? localPassportImagePaths,
    List<VisitorFileData>? passportImages,
    ProgressStatus<bool>? status,
    AddVisitorArgs? args,
    List<ExistingVehicleArg>? existingVehicles,
    List<String>? removedVehicleIds,
  }) {
    return VisitorEntryState(
      firstName: firstName ?? this.firstName,
      checkInDate: checkInDate ?? this.checkInDate,
      checkInTime: checkInTime ?? this.checkInTime,
      checkOutTime: checkOutTime ?? this.checkOutTime,
      checkOutDate: checkOutDate ?? this.checkOutDate,
      mobile: mobile ?? this.mobile,
      email: email ?? this.email,
      purpose: purpose ?? this.purpose,
      reason: reason ?? this.reason,
      vehicleNumber: vehicleNumber ?? this.vehicleNumber,
      civilId: civilId ?? this.civilId,
      passportNumber: passportNumber ?? this.passportNumber,
      notes: notes ?? this.notes,
      hasVehicle: hasVehicle ?? this.hasVehicle,
      vehicles: vehicles ?? this.vehicles,
      localCivilIdImagePaths: localCivilIdImagePaths ?? this.localCivilIdImagePaths,
      civilIdImages: civilIdImages ?? this.civilIdImages,
      localPassportImagePaths: localPassportImagePaths ?? this.localPassportImagePaths,
      passportImages: passportImages ?? this.passportImages,
      status: status ?? this.status,
      args: args ?? this.args,
      existingVehicles: existingVehicles ?? this.existingVehicles,
      removedVehicleIds: removedVehicleIds ?? this.removedVehicleIds,
    );
  }
}
