import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/guard.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'visitor_entry_state.dart';

base class VisitorEntryCubit extends BaseCubit<VisitorEntryState> {
  VisitorEntryCubit({
    required GuardRepository guardRepository,
    required LoadingHandler loadingHandler,
    required AmazonRepository amazonRepository,
    this.args,
    required this.timezone,
  }) : _guardRepository = guardRepository,
       _loadingHandler = loadingHandler,
       _amazonRepository = amazonRepository,
       super(
         VisitorEntryState(
           args: args,
           checkInDate: ExtraInput.pure(args?.checkIn?.convertUtcToZone(timezone)),
           checkInTime: ExtraInput.pure(args?.checkIn?.toCompanyTimeZone(timezone).dateFormat('h:mm a')),
           checkOutDate: ExtraInput.pure(args?.checkOut?.convertUtcToZone(timezone)),
           checkOutTime: ExtraInput.pure(args?.checkOut?.toCompanyTimeZone(timezone).dateFormat('h:mm a')),
           mobile: MobileInput.pure(
             _getCountry(args?.mobile ?? '').mobile ?? '',
             _getCountry(args?.mobile ?? '').country?.phoneDetail,
           ),
           firstName: UserNameInput.pure(args?.name),
           notes: ExtraInput.pure(args?.notes ?? '', 0, 10000, false, false),
           purpose: ExtraInput.pure(
             VisitOfPurpose.values.firstWhereOrNull((element) => element.type == args?.purpose)?.value,
           ),
           reason: ExtraInput.pure(
             args?.reason ?? '',
             args?.purpose == VisitOfPurpose.other.type ? 2 : 0,
             255,
             false,
             args?.purpose == VisitOfPurpose.other.type,
           ),
           vehicleNumber: ExtraInput.pure(args?.vehicleNo, 2, 10000, false, false),
           civilId: ExtraInput.pure(args?.civilId, 12, 12, false, false),
           passportNumber: ExtraInput.pure(args?.passportNumber, 7, 10, false, false),
           email: EmailAddressInput.pure(args?.email ?? ''),
            civilIdImages: args?.civilIdImages ?? [
              if (args != null && args.documentImage != null && args.civilId != null && args.civilId!.isNotEmpty) args.documentImage!,
            ],
            passportImages: args?.passportImages ?? [
              if (args != null && args.documentImage != null && args.passportNumber != null && args.passportNumber!.isNotEmpty) args.documentImage!,
            ],
           hasVehicle: args?.hasVehicle ?? false,
           existingVehicles: args?.existingVehicles ?? const [],
           vehicles: (args?.existingVehicles != null && args!.existingVehicles.isNotEmpty)
               ? args.existingVehicles.map((v) => VehicleFormEntry(
                   vehicleNo: v.vehicleNo,
                   existingVehicleId: v.id,
                   uploadedImage: (v.vehicleImageUrl != null && v.vehicleImageUrl!.isNotEmpty)
                       ? VisitorFileData(
                           fileUrl: v.vehicleImageUrl!,
                           fileType: 'image/jpeg',
                           fileSize: 0,
                         )
                       : null,
                 )).toList()
               : const [VehicleFormEntry()],
         ),
       );

  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;
  final AmazonRepository _amazonRepository;
  final AddVisitorArgs? args;
  final String timezone;

  static ({String? mobile, Country? country}) _getCountry(String? mobile) {
    String? countryCode;
    String? mobileNumber;
    final phoneNumber = mobile ?? '';
    int spaceIndex = phoneNumber.indexOf(' ');

    if (spaceIndex != -1) {
      countryCode = phoneNumber.substring(1, spaceIndex);
      mobileNumber = phoneNumber.substring(spaceIndex + 1);
    }

    final country = CountryPickerHelper.getCountryByPhoneCode(countryCode ?? '');
    return (mobile: mobileNumber, country: country);
  }

  // ─── Basic field changes ───────────────────────────────────────────────────

  void onFirstNameChanged(String value) {
    emit(state.copyWith(firstName: UserNameInput.dirty(value)));
  }

  void onCheckInDateChanged(String value) {
    emit(state.copyWith(checkInDate: ExtraInput.dirty(value)));
  }

  void onCheckInTimeChanged(String value) {
    emit(state.copyWith(checkInTime: ExtraInput.dirty(value, minLength: 0)));
  }

  void onCheckOutTimeChanged(String value) {
    emit(state.copyWith(checkOutTime: ExtraInput.dirty(value, minLength: 0)));
  }

  void onCheckOutDateChanged(String value) {
    emit(state.copyWith(checkOutDate: ExtraInput.dirty(value, minLength: 0)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.dirty(value, phoneDetail)));
  }

  void onEmailChanged(String value) {
    emit(state.copyWith(email: EmailAddressInput.dirty(value)));
  }

  void onPurposeChanged(String value) {
    final isOther = VisitOfPurpose.isOtherLabel(value);
    emit(
      state.copyWith(
        purpose: ExtraInput.dirty(value),
        reason: isOther
            ? ExtraInput.pure(
                state.reason.value,
                2,
                255,
                false,
                true,
              )
            : const ExtraInput.pure('', 0, 255, false, false),
      ),
    );
  }

  void onReasonChanged(String value) {
    emit(
      state.copyWith(
        reason: ExtraInput.dirty(
          value,
          minLength: 2,
          maxLength: 255,
          atleastOneLetter: false,
          isRequired: true,
        ),
      ),
    );
  }

  void onVehicleNumberChanged(String value) {
    emit(state.copyWith(vehicleNumber: ExtraInput.dirty(value, isRequired: false)));
  }

  void onCivilIdChanged(String value) {
    emit(state.copyWith(civilId: ExtraInput.dirty(value, minLength: 12, maxLength: 12, isRequired: false)));
  }

  void onPassportNumberChanged(String value) {
    emit(state.copyWith(passportNumber: ExtraInput.dirty(value, minLength: 7, maxLength: 10, isRequired: false)));
  }

  void onNotesChanged(String value) {
    emit(state.copyWith(notes: ExtraInput.dirty(value, minLength: 0, atleastOneLetter: false, isRequired: false)));
  }

  // ─── Vehicle management ───────────────────────────────────────────────────

  void onHasVehicleToggled(bool value) {
    final vehicles = value && state.vehicles.isEmpty
        ? const [VehicleFormEntry()]
        : state.vehicles;
    emit(state.copyWith(hasVehicle: value, vehicles: vehicles));
  }

  void onAddVehicle() {
    final updated = List<VehicleFormEntry>.from(state.vehicles)..add(const VehicleFormEntry());
    emit(state.copyWith(vehicles: updated));
  }

  void onRemoveVehicle(int index) {
    final vehicle = state.vehicles[index];
    final updated = List<VehicleFormEntry>.from(state.vehicles)..removeAt(index);
    // If this vehicle exists on the server, track its ID for the removeVehicles payload
    List<String> removedIds = List<String>.from(state.removedVehicleIds);
    if (vehicle.existingVehicleId != null && vehicle.existingVehicleId!.isNotEmpty) {
      removedIds.add(vehicle.existingVehicleId!);
    }
    emit(state.copyWith(vehicles: updated, removedVehicleIds: removedIds, hasVehicle: updated.isNotEmpty));
  }

  void onVehicleNoChanged(int index, String value) {
    final updated = List<VehicleFormEntry>.from(state.vehicles);
    updated[index] = updated[index].copyWith(vehicleNo: value);
    emit(state.copyWith(vehicles: updated));
  }

  void onVehicleLocalImagePicked(int index, String localPath) {
    final updated = List<VehicleFormEntry>.from(state.vehicles);
    if (localPath.isEmpty) {
      updated[index] = updated[index].copyWith(
        clearLocalImage: true,
        clearUploadedImage: true,
      );
    } else {
      updated[index] = updated[index].copyWith(
        localImagePath: localPath,
        clearUploadedImage: true,
      );
    }
    emit(state.copyWith(vehicles: updated));
  }

  void onVehicleImageUploaded(int index, VisitorFileData image) {
    final updated = List<VehicleFormEntry>.from(state.vehicles);
    updated[index] = updated[index].copyWith(uploadedImage: image);
    emit(state.copyWith(vehicles: updated));
  }

  // ─── Document image ───────────────────────────────────────────────────────

  void onCivilIdLocalImagePicked(String localPath) {
    if (localPath.isEmpty) return;
    if ((state.localCivilIdImagePaths.length + state.civilIdImages.length) >= 2) {
      return;
    }
    final updated = List<String>.from(state.localCivilIdImagePaths)..add(localPath);
    emit(state.copyWith(localCivilIdImagePaths: updated));
  }

  void onRemoveCivilIdLocalImage(int index) {
    final updated = List<String>.from(state.localCivilIdImagePaths)..removeAt(index);
    emit(state.copyWith(localCivilIdImagePaths: updated));
  }

  void onRemoveCivilIdUploadedImage(int index) {
    final updated = List<VisitorFileData>.from(state.civilIdImages)..removeAt(index);
    emit(state.copyWith(civilIdImages: updated));
  }

  void onPassportLocalImagePicked(String localPath) {
    if (localPath.isEmpty) return;
    if ((state.localPassportImagePaths.length + state.passportImages.length) >= 2) {
      return;
    }
    final updated = List<String>.from(state.localPassportImagePaths)..add(localPath);
    emit(state.copyWith(localPassportImagePaths: updated));
  }

  void onRemovePassportLocalImage(int index) {
    final updated = List<String>.from(state.localPassportImagePaths)..removeAt(index);
    emit(state.copyWith(localPassportImagePaths: updated));
  }

  void onRemovePassportUploadedImage(int index) {
    final updated = List<VisitorFileData>.from(state.passportImages)..removeAt(index);
    emit(state.copyWith(passportImages: updated));
  }

  // ─── Upload helper ────────────────────────────────────────────────────────

  Future<VisitorFileData?> _uploadSingleImage(String localPath) async {
    if (localPath.isEmpty) return null;
    try {
      final xFile = XFile(localPath);
      final results = await _amazonRepository.uploadUserFilesToS3(
        files: [xFile],
        folderType: 'document',
      );
      if (results.isNotEmpty) {
        final file = results.first;
        final mimeType = lookupMimeType(localPath) ?? 'image/jpeg';
        final fileSize = await File(localPath).length();
        return VisitorFileData(
          fileUrl: file.filename ?? '',
          fileType: mimeType,
          fileSize: fileSize,
        );
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
    return null;
  }

  Future<List<VisitorFileData>> _uploadImagesList(List<String> paths) async {
    final List<VisitorFileData> result = [];
    for (final path in paths) {
      final uploaded = await _uploadSingleImage(path);
      if (uploaded != null) {
        result.add(uploaded);
      }
    }
    return result;
  }

  Future<List<VehicleFormEntry>> _uploadVehicleImages(List<VehicleFormEntry> entries) async {
    final updated = <VehicleFormEntry>[];
    for (final entry in entries) {
      if (entry.localImagePath != null && entry.localImagePath!.isNotEmpty && entry.uploadedImage == null) {
        final uploaded = await _uploadSingleImage(entry.localImagePath!);
        updated.add(entry.copyWith(uploadedImage: uploaded));
      } else {
        updated.add(entry);
      }
    }
    return updated;
  }

  // ─── Submit ───────────────────────────────────────────────────────────────

  Future<void> onCreateSite() async {
    if (state.status is ProgressStatusProcessing) return;
    final purpose = VisitOfPurpose.values
        .firstWhereOrNull((element) => element.value?.toLowerCase().trim() == state.purpose.value.toLowerCase().trim())
        ?.type;
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      // Upload Civil ID images
      final List<VisitorFileData> uploadedCivilId = await _uploadImagesList(state.localCivilIdImagePaths);
      final List<VisitorFileData> allCivilId = [...state.civilIdImages, ...uploadedCivilId];
      emit(state.copyWith(civilIdImages: allCivilId, localCivilIdImagePaths: const []));

      // Upload Passport images
      final List<VisitorFileData> uploadedPassport = await _uploadImagesList(state.localPassportImagePaths);
      final List<VisitorFileData> allPassport = [...state.passportImages, ...uploadedPassport];
      emit(state.copyWith(passportImages: allPassport, localPassportImagePaths: const []));



      // Upload vehicle images
      List<VehicleEntry>? vehicleEntries;
      if (state.hasVehicle && state.vehicles.isNotEmpty) {
        final uploaded = await _uploadVehicleImages(state.vehicles);
        final hasFailedUpload = uploaded.any((v) =>
            v.localImagePath != null && v.localImagePath!.isNotEmpty && v.uploadedImage == null);
        if (hasFailedUpload) {
          throw Exception('Failed to upload vehicle image(s)');
        }
        emit(state.copyWith(vehicles: uploaded));
        vehicleEntries = uploaded
            .where((v) => v.vehicleNo.isNotEmpty)
            .map((v) => VehicleEntry(vehicleNo: v.vehicleNo, vehicleImage: v.uploadedImage))
            .toList();
      }

      final result = await processRequest(
        () => _guardRepository.createVisitor(
          name: state.firstName.value.trim(),
          notes: state.notes.value.trim(),
          mobile: state.mobile.value.isNotEmpty
              ? '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim()
              : '',
          email: state.email.value.isNotEmpty ? state.email.value.trim() : null,
          purpose: purpose ?? 0,
          reason: purpose == VisitOfPurpose.other.type ? state.reason.value.trim() : null,
          vehicleNo: state.vehicleNumber.value.trim(),
          site: args?.visitorId ?? '',
          civilId: state.civilId.value.trim(),
          passportNumber: state.passportNumber.value.trim(),
          hasVehicle: state.hasVehicle,
          vehicles: vehicleEntries,
          documentImage: null,
          civilIdImages: allCivilId.isNotEmpty ? allCivilId : null,
          passportImages: allPassport.isNotEmpty ? allPassport : null,
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> onUpdateVisitor() async {
    if (state.status is ProgressStatusProcessing) return;
    final purpose = VisitOfPurpose.values.firstWhereOrNull((element) => element.value == state.purpose.value)?.type;
    final checkInDate = DateTime.parse(state.checkInDate.value);
    final checkInTime = state.checkInTime.value.parseTimeOfDay;
    final checkInDateTime = DateTime(
      checkInDate.year,
      checkInDate.month,
      checkInDate.day,
      checkInTime.hour,
      checkInTime.minute,
    );
    DateTime? checkOutDateTime;

    if (!state.checkOutDate.value.replaceAll('-', '').isNullOrEmpty &&
        !state.checkOutTime.value.replaceAll('-', '').isNullOrEmpty) {
      final checkOutDate = DateTime.parse(state.checkOutDate.value);
      final checkOutTime = state.checkOutTime.value.parseTimeOfDay;
      checkOutDateTime = DateTime(
        checkOutDate.year,
        checkOutDate.month,
        checkOutDate.day,
        checkOutTime.hour,
        checkOutTime.minute,
      );
    }
    if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      // Upload Civil ID images
      final List<VisitorFileData> uploadedCivilId = await _uploadImagesList(state.localCivilIdImagePaths);
      final List<VisitorFileData> allCivilId = [...state.civilIdImages, ...uploadedCivilId];
      emit(state.copyWith(civilIdImages: allCivilId, localCivilIdImagePaths: const []));

      // Upload Passport images
      final List<VisitorFileData> uploadedPassport = await _uploadImagesList(state.localPassportImagePaths);
      final List<VisitorFileData> allPassport = [...state.passportImages, ...uploadedPassport];
      emit(state.copyWith(passportImages: allPassport, localPassportImagePaths: const []));

      final String civilIdVal = state.civilId.value.trim();
      final String passportVal = state.passportNumber.value.trim();

      final List<VisitorFileData> finalCivilIdImages = civilIdVal.isEmpty ? const [] : allCivilId;
      final List<VisitorFileData> finalPassportImages = passportVal.isEmpty ? const [] : allPassport;



      // ── Build vehicle payloads ──────────────────────────────────────────
      // New vehicles: entries without an existingVehicleId
      // Modified existing vehicles: entries with an existingVehicleId and a new localImagePath
      // Removed vehicles: tracked in state.removedVehicleIds
      List<VehicleEntry>? vehicleEntries;
      if (state.hasVehicle && state.vehicles.isNotEmpty) {
        final List<VehicleEntry> entries = [];

        for (final v in state.vehicles) {
          final bool hasNewImage = v.localImagePath != null && v.localImagePath!.isNotEmpty;

          if (hasNewImage) {
            final uploaded = await _uploadSingleImage(v.localImagePath!);
            if (uploaded == null) {
              throw Exception('Failed to upload vehicle image');
            }
            entries.add(VehicleEntry(
              vehicleNo: v.vehicleNo,
              vehicleImage: uploaded,
            ));
          } else {
            entries.add(VehicleEntry(
              vehicleNo: v.vehicleNo,
              vehicleImage: v.uploadedImage,
            ));
          }
        }

        vehicleEntries = entries.isNotEmpty ? entries : null;
      }

      // Build mobile string safely (avoid "+null")
      final mobileString = state.mobile.value.isNotEmpty
          ? '+${state.mobile.phoneDetail?.code ?? ''} ${state.mobile.value}'.trim()
          : '';

      final result = await processRequest(
        () => _guardRepository.updateVisitor(
          visitorId: args?.visitorId ?? '',
          name: state.firstName.value.trim(),
          mobile: mobileString,
          notes: state.notes.value.trim(),
          purpose: purpose ?? 0,
          reason: purpose == VisitOfPurpose.other.type ? state.reason.value.trim() : null,
          checkIn: checkInDateTime.toIso8601String(),
          checkOut: (checkOutDateTime != null) ? checkOutDateTime.toIso8601String() : null,
          vehicleNo: state.vehicleNumber.value.trim(),
          civilId: civilIdVal,
          passportNumber: passportVal,
          email: state.email.value.isNotEmpty ? state.email.value.trim() : null,
          hasVehicle: state.hasVehicle,
          vehicles: vehicleEntries,
          removeVehicles: state.removedVehicleIds.isNotEmpty ? state.removedVehicleIds : null,
          documentImage: null,
          civilIdImages: finalCivilIdImages,
          passportImages: finalPassportImages,
        ),
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> loadPopulatedVisitor() async {
    if (args?.visitorId == null) return;
    try {
      final populated = await _guardRepository.getVisitorFromScanHistory(visitorId: args!.visitorId!);
      if (populated != null) {
        // Helper: only accept real S3 keys (contain '/'), not raw ObjectIds
        bool isValidS3Path(String? path) =>
            path != null && path.isNotEmpty && path.contains('/');

        // Document image — prefer the populated fileUrl if it's a real S3 key
        final docImgRaw = populated.documentImage;
        List<String> docPaths = [];
        if (docImgRaw is String) {
          docPaths.add(docImgRaw);
        } else if (docImgRaw is Map) {
          final url = docImgRaw['fileUrl'] as String?;
          if (url != null) docPaths.add(url);
        } else if (docImgRaw is List) {
          for (final item in docImgRaw) {
            if (item is String) {
              docPaths.add(item);
            } else if (item is Map) {
              final url = item['fileUrl'] as String?;
              if (url != null) docPaths.add(url);
            }
          }
        }

        docPaths = docPaths.where(isValidS3Path).toList();

        List<VisitorFileData> civImages = populated.civilIdImages ?? const [];
        List<VisitorFileData> passImages = populated.passportImages ?? const [];

        // Fallback to old docPaths parsing if new fields were not present
        if (civImages.isEmpty && passImages.isEmpty) {
          final hasCivil = populated.civilId != null && populated.civilId!.isNotEmpty;
          final hasPass = populated.passportNumber != null && populated.passportNumber!.isNotEmpty;

          if (hasCivil && hasPass) {
            if (docPaths.isNotEmpty) {
              civImages = [VisitorFileData(fileUrl: docPaths[0], fileType: 'image/jpeg', fileSize: 0)];
            }
            if (docPaths.length > 1) {
              passImages = [VisitorFileData(fileUrl: docPaths[1], fileType: 'image/jpeg', fileSize: 0)];
            }
          } else if (hasCivil) {
            civImages = docPaths.map((p) => VisitorFileData(fileUrl: p, fileType: 'image/jpeg', fileSize: 0)).toList();
          } else if (hasPass) {
            passImages = docPaths.map((p) => VisitorFileData(fileUrl: p, fileType: 'image/jpeg', fileSize: 0)).toList();
          }
        }

        emit(state.copyWith(
          civilIdImages: civImages.isNotEmpty ? civImages : state.civilIdImages,
          passportImages: passImages.isNotEmpty ? passImages : state.passportImages,
          vehicles: (populated.vehicles ?? []).map((v) {
            final vImgRaw = v.vehicleImage;
            String? vPath;
            if (vImgRaw is String) {
              vPath = vImgRaw;
            } else if (vImgRaw is Map) {
              vPath = vImgRaw['fileUrl'] as String?;
            }
            // Only use populated image if it's a real S3 key
            final VisitorFileData? resolvedVehicleImage = isValidS3Path(vPath)
                ? VisitorFileData(fileUrl: vPath!, fileType: 'image/jpeg', fileSize: 0)
                : null;

            return VehicleFormEntry(
              existingVehicleId: v.vehicleId,
              vehicleNo: v.vehicleNo ?? '',
              uploadedImage: resolvedVehicleImage,
            );
          }).toList(),
        ));
      }
    } catch (e, stackTrace) {
      handleError(e, stackTrace);
    }
  }

  bool _isPickingFile = false;

  Future<String?> pickImage(ImageSource source) async {
    if (_isPickingFile) return null;
    _isPickingFile = true;
    try {
      if (source == ImageSource.camera) {
        final result = await ImagePicker().pickImage(
          source: ImageSource.camera,
          maxWidth: 1080,
          maxHeight: 1080,
          imageQuality: 85,
        );
        return result?.path;
      } else {
        final result = await FilePicker.platform.pickFiles(
          type: FileType.custom,
          allowMultiple: false,
          allowedExtensions: ['jpg', 'jpeg', 'png', 'webp'],
          withData: false,
        );
        return result?.files.firstOrNull?.path;
      }
    } finally {
      _isPickingFile = false;
    }
  }
}
