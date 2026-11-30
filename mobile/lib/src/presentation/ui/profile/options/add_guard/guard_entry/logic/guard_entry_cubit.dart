import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class GuardEntryCubit extends BaseCubit<GuardEntryState> {
  GuardEntryCubit({
    this.args,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
    required GuardRepository guardRepository,
    required CommonRepository commonRepository,
    required AmazonRepository amazonRepository,
    required CompanyRepository companyRepository,
    required SettingRepository settingRepository,
  }) : _loadingHandler = loadingHandler,
       _userRepository = userRepository,
       _guardRepository = guardRepository,
       _commonRepository = commonRepository,
       _amazonRepository = amazonRepository,
       _companyRepository = companyRepository,
       _settingRepository = settingRepository,
       super(GuardEntryState(args: args));

  final GuardResponseData? args;
  final UserRepository _userRepository;
  final GuardRepository _guardRepository;
  final CommonRepository _commonRepository;
  final AmazonRepository _amazonRepository;
  final CompanyRepository _companyRepository;
  final SettingRepository _settingRepository;
  final LoadingHandler _loadingHandler;

  Future<void> getGuardTypeData() async {
    try {
      // page 0 and limit 0 return every matching type. Active-only keeps inactive types out of the picker.
      final result = await processRequest(
        () => _guardRepository.getGuardType(page: 0, limit: 0, isActive: ActiveStatus.active.value),
      );
      if (result != null) {
        emit(state.copyWith(guardTypeList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getSiteList() async {
    try {
      final result = await processRequest(() => _companyRepository.getSiteList(limit: 0, page: 0));
      if (result != null) {
        emit(state.copyWith(siteList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getLeavePolicies() async {
    try {
      final result = await processRequest(() => _companyRepository.getLeavePolicies(limit: 0, page: 0));
      if (result != null) {
        emit(state.copyWith(leavePolicyList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> refreshPageData() async {
    await getCountryList(showLoading: false);
    await getGuardTypeData();
    await getSiteList();
    await getLeavePolicies();
  }

  Future<void> loadAssetReturnDefault() async {
    if (args?.moduleType == FormActionType.edit.value) return;
    try {
      final result = await processRequest(_settingRepository.getAttendanceSetting);
      if (result != null) {
        emit(state.copyWith(assetReturnEnabled: result.guardAssetReturnEnabled ?? false));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getGuardData() async {
    if (args?.id == null) return;
    _loadingHandler.startLoading();
    emit(state.copyWith(guardDataStatus: const ProgressStatus.processing()));
    try {
      final result = await _guardRepository.getGuardOne(guardId: args!.id!);
      emit(
        state.copyWith(
          guardDataStatus: ProgressStatus.success(result),
          args: result.copyWith(moduleType: FormActionType.edit.value),
          guardTypeId: state.guardTypeId ?? result.guardType?.id,
        ),
      );
      _loadingHandler.stopLoading();
    } catch (error, stackTrace) {
      _loadingHandler.stopLoading();
      emit(state.copyWith(guardDataStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<bool> uploadGuardDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));
    try {
      final xFiles = paths.map<XFile>((e) => XFile(e.path as String)).toList();
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(images: xFiles, folderType: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        final responses = <UploadFileResponse>[];
        for (final file in result) {
          final bytes = await file.xFile?.readAsBytes();
          final fileName = path.basename(file.xFile!.name);
          responses.add(
            UploadFileResponse(path: file.filename!, name: fileName, size: bytes?.length, type: 'document'),
          );
        }
        emit(state.copyWith(guardDocument: responses));
        return true;
      } else {
        emit(
          state.copyWith(
            loadingStatus: ProgressStatus.failed(
              AppLocalizations.current.somethingWentWrongInUploadingDocumentPleaseTryAgain,
            ),
          ),
        );
        return false;
      }
    } catch (error, stackTrace) {
      emit(
        state.copyWith(
          loadingStatus: ProgressStatus.failed(
            AppLocalizations.current.somethingWentWrongInUploadingDocumentPleaseTryAgain,
          ),
        ),
      );
      handleError(error, stackTrace);
      return false;
    }
  }

  void setLocalProfile(String path) {
    emit(state.copyWith(localProfilePath: path));
  }

  /// Uploads a newly picked profile photo. Existing images are returned as-is.
  /// [failed] is true only when a new photo could not be uploaded.
  Future<({bool failed, String? profileImage})> _profileImageForSubmit() async {
    final localPath = state.localProfilePath;
    if (localPath == null || localPath.isEmpty) {
      final existing = state.profileImage?.toString();
      return (failed: false, profileImage: existing == null || existing.isEmpty ? null : existing);
    }

    final uploaded = await processRequest(
      () => _amazonRepository.uploadUserImagesToS3(images: [XFile(localPath)], folderType: 'profile'),
      loadingHandler: _loadingHandler.handleLoading,
      throwOnError: true,
    );
    final filename = uploaded != null && uploaded.isNotEmpty ? uploaded.first.filename : null;
    if (filename == null || filename.isEmpty) {
      emit(
        state.copyWith(
          loadingStatus: ProgressStatus.failed(
            AppLocalizations.current.somethingWentWrongInUploadingDocumentPleaseTryAgain,
          ),
        ),
      );
      return (failed: true, profileImage: null);
    }
    return (failed: false, profileImage: filename);
  }

  void addToFiles(List<dynamic> paths) {
    if (state.selectImageList.isNotEmpty) {
      emit(state.copyWith(selectImageList: List.from(state.selectImageList)..addAll(paths)));
    } else {
      emit(state.copyWith(selectImageList: paths));
    }
  }

  void removeFile(int index) {
    final photoList = List<dynamic>.from(state.selectImageList);
    if (photoList[index] is String) {
      final removeList = List<dynamic>.from(state.removeSelectImageList);
      removeList.add(photoList[index]);
      emit(state.copyWith(removeSelectImageList: removeList.cast<String>()));
    }

    photoList.removeAt(index);
    emit(state.copyWith(selectImageList: photoList));
  }

  void onFirstNameChanged(String value) {
    emit(state.copyWith(fullName: UserNameInput.dirty(value)));
  }

  void onGuardTypeChanged({required String id, required String title}) {
    emit(state.copyWith(guardType: ExtraInput.dirty(title), guardTypeId: id));
  }

  void onLeavePolicyChanged(String value) {
    emit(state.copyWith(leavePolicyId: ExtraInput.dirty(value)));
  }

  void onEmailChanged(String value) {
    emit(state.copyWith(emailAddress: EmailAddressInput.dirty(value)));
  }

  void onPasswordChanged(String value) {
    emit(state.copyWith(password: PasswordInput.dirty(value)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.dirty(value, phoneDetail)));
  }

  void onGenderChanged(String value) {
    emit(state.copyWith(gender: ExtraInput.dirty(value)));
  }

  void setData({
    required String fullName,
    required String emailAddress,
    required String mobile,
    required String dateOfBirth,
    required String joinDate,
    required String employeeId,
    required String height,
    required String weight,
    required String notes,
    required String guardType,
    String? guardTypeId,
    required String gender,
    required String guardCountry,
    required String guardState,
    required String guardCity,
    required String address,
    required String passportNumber,
    required String passportExpiryDate,
    required String drivingLicenceNumber,
    required String drivingLicenceExpiryDate,
    required String qualification,
    required String experience,
    required PhoneDetail? phoneDetail,
    required List<dynamic> selectImageList,
    required List<DocumentResponseModel> guardDocuments,
    required List<int> weekOffDays,
    required String siteId,
    required String nationality,
    required String civilId,
    required String civilIdExpiryDate,
    required String selfieReminderInterval,
    required String presentAddressDetails,
    required String presentAddressCountry,
    required String presentAddressState,
    required String presentAddressCity,
    required String? presentAddressCountryId,
    required String? presentAddressStateId,
    required String? presentAddressCityId,
    required String leavePolicyId,
    required bool assetReturnEnabled,
    required dynamic profileImage,
    required BuildContext context,
  }) {
    final genderType = GenderType.values
        .firstWhereOrNull((element) => element.name.toLowerCase() == gender.toLowerCase())
        ?.getLocalizedValue();
    final bool sameAddress =
        address.trim().isNotEmpty &&
        address.trim() == presentAddressDetails.trim() &&
        guardCountry.trim() == presentAddressCountry.trim() &&
        guardState.trim() == presentAddressState.trim() &&
        guardCity.trim() == presentAddressCity.trim();
    emit(
      state.copyWith(
        fullName: UserNameInput.pure(fullName),
        emailAddress: EmailAddressInput.pure(emailAddress),
        mobile: MobileInput.pure(mobile, phoneDetail),
        guardType: ExtraInput.pure(guardType),
        guardTypeId: guardTypeId,
        gender: ExtraInput.pure(genderType),
        dateOfBirth: ExtraInput.pure(dateOfBirth),
        height: ExtraInput.pure(height, 1, 10000, false, false),
        weight: ExtraInput.pure(weight, 1, 10000, false, false),
        joinDate: ExtraInput.pure(joinDate),
        employeeId: ExtraInput.pure(employeeId, 1, 10000, false, true),
        notes: ExtraInput.pure(notes, 1, 10000, false, false),
        address: AddressInput.pure(address),
        passportNumber: ExtraInput.pure(passportNumber.toUpperCase(), 5, 20, false, false, true, false),
        passportExpiryDate: ExpiryDateInput.dirty(passportExpiryDate, isRequired: false),
        drivingLicenceNumber: ExtraInput.pure(drivingLicenceNumber.toUpperCase(), 5, 20, false, false, false, true),
        drivingLicenceExpiryDate: ExpiryDateInput.dirty(drivingLicenceExpiryDate, isRequired: false),
        qualification: ExtraInput.pure(qualification, 1, 10000, false, false),
        experience: ExtraInput.pure(experience, 1, 10000, false, false),
        guardCountry: ExtraInput.pure(guardCountry),
        guardState: ExtraInput.pure(guardState),
        guardCity: ExtraInput.pure(guardCity),
        password: const PasswordInput.pure('Test@123'),
        selectImageList: selectImageList,
        guardDocuments: guardDocuments,
        weekOffDays: weekOffDays,
        siteId: ExtraInput.pure(siteId, 1, 10000, false, true),
        nationality: ExtraInput.pure(nationality, 2, 10000, false, true),
        civilId: ExtraInput.pure(civilId, 12, 12, false, false),
        civilIdExpiryDate: ExpiryDateInput.dirty(civilIdExpiryDate, isRequired: false),
        selfieReminderInterval: ExtraInput.pure(selfieReminderInterval, 1, 10000, false, false),
        presentAddressDetails: AddressInput.pure(presentAddressDetails),
        presentAddressCountry: ExtraInput.pure(presentAddressCountry, 1, 10000, false, false),
        presentAddressState: ExtraInput.pure(presentAddressState, 1, 10000, false, false),
        presentAddressCity: ExtraInput.pure(presentAddressCity, 1, 10000, false, false),
        presentAddressCountryId: presentAddressCountryId,
        presentAddressStateId: presentAddressStateId,
        presentAddressCityId: presentAddressCityId,
        leavePolicyId: ExtraInput.pure(leavePolicyId, 1, 10000, false, true),
        profileImage: profileImage,
        sameAsPermanentAddress: sameAddress,
        assetReturnEnabled: assetReturnEnabled,
      ),
    );

    if (args?.moduleType == FormActionType.edit.value) {
      if (guardCountry.isNotEmpty) {
        getStateList(guardCountry);
      }
      if (presentAddressCountry.isNotEmpty) {
        getPresentStateList(presentAddressCountry);
      }
    }
  }

  void onDateOfBirthChanged(String value) {
    emit(state.copyWith(dateOfBirth: ExtraInput.dirty(value)));
  }

  void onHeightChanged(String value) {
    emit(state.copyWith(height: value.isNullOrEmpty ? const ExtraInput.pure(null) : ExtraInput.dirty(value)));
  }

  void onWeightChanged(String value) {
    emit(state.copyWith(weight: value.isNullOrEmpty ? const ExtraInput.pure(null) : ExtraInput.dirty(value)));
  }

  void onJoinDateChanged(String value) {
    emit(state.copyWith(joinDate: ExtraInput.dirty(value)));
  }

  void onEmployeeIdChanged(String value) {
    final isEdit = state.args?.moduleType == FormActionType.edit.value;
    emit(state.copyWith(employeeId: ExtraInput.dirty(value, minLength: 1, isRequired: isEdit)));
  }

  void onNotesChanged(String value) {
    emit(state.copyWith(notes: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onAddressChanged(String value) {
    if (state.sameAsPermanentAddress) {
      emit(state.copyWith(address: AddressInput.dirty(value), presentAddressDetails: AddressInput.dirty(value)));
    } else {
      emit(state.copyWith(address: AddressInput.dirty(value)));
    }
  }

  void onCountryChanged(String value) {
    if (state.sameAsPermanentAddress) {
      emit(
        state.copyWith(
          guardCountry: ExtraInput.dirty(value),
          presentAddressCountry: ExtraInput.dirty(value, minLength: 1, isRequired: false),
        ),
      );
    } else {
      emit(state.copyWith(guardCountry: ExtraInput.dirty(value)));
    }
  }

  void onStateChanged(String value) {
    if (state.sameAsPermanentAddress) {
      emit(
        state.copyWith(
          guardState: ExtraInput.dirty(value),
          presentAddressState: ExtraInput.dirty(value, minLength: 1, isRequired: false),
        ),
      );
    } else {
      emit(state.copyWith(guardState: ExtraInput.dirty(value)));
    }
  }

  void onCityChanged(String value) {
    if (state.sameAsPermanentAddress) {
      emit(
        state.copyWith(
          guardCity: ExtraInput.dirty(value),
          presentAddressCity: ExtraInput.dirty(value, minLength: 1, isRequired: false),
        ),
      );
    } else {
      emit(state.copyWith(guardCity: ExtraInput.dirty(value)));
    }
  }

  void onPassportNumberChanged(String value) {
    final upper = value.toUpperCase();
    emit(
      state.copyWith(
        passportNumber: ExtraInput.dirty(
          upper,
          atleastOneLetter: false,
          isRequired: false,
          validatePassportFormat: true,
          minLength: 5,
          maxLength: 20,
        ),
      ),
    );
  }

  void onPassportExpiryDateChanged(String value) {
    emit(state.copyWith(passportExpiryDate: ExpiryDateInput.dirty(value, isRequired: false)));
  }

  void onDrivingLicenceNumberChanged(String value) {
    final upper = value.toUpperCase();
    emit(
      state.copyWith(
        drivingLicenceNumber: ExtraInput.dirty(
          upper,
          minLength: 5,
          maxLength: 20,
          isRequired: false,
          validateDrivingLicenceFormat: true,
        ),
      ),
    );
  }

  void onDrivingLicenceExpiryDateChanged(String value) {
    emit(state.copyWith(drivingLicenceExpiryDate: ExpiryDateInput.dirty(value, isRequired: false)));
  }

  void onSiteIdChanged(String value) {
    emit(state.copyWith(siteId: ExtraInput.dirty(value, minLength: 1, isRequired: true)));
  }

  void onNationalityChanged(String value) {
    emit(state.copyWith(nationality: ExtraInput.dirty(value, minLength: 2, maxLength: 10000, isRequired: true)));
  }

  void onCivilIdChanged(String value) {
    emit(state.copyWith(civilId: ExtraInput.dirty(value, minLength: 12, maxLength: 12, isRequired: false)));
  }

  void onCivilIdExpiryDateChanged(String value) {
    emit(state.copyWith(civilIdExpiryDate: ExpiryDateInput.dirty(value, isRequired: false)));
  }

  void onSelfieReminderIntervalChanged(String value) {
    emit(
      state.copyWith(
        selfieReminderInterval: ExtraInput.dirty(value, minLength: 1, maxLength: 10000, isRequired: false),
      ),
    );
  }

  void onPresentAddressDetailsChanged(String value) {
    emit(
      state.copyWith(
        presentAddressDetails: value.isNullOrEmpty ? const AddressInput.pure(null) : AddressInput.dirty(value),
        sameAsPermanentAddress: false,
      ),
    );
  }

  void onPresentAddressCountryChanged(String value) {
    emit(
      state.copyWith(
        presentAddressCountry: ExtraInput.dirty(value, minLength: 1, isRequired: false),
        sameAsPermanentAddress: false,
      ),
    );
  }

  void onPresentCountryChangeClearData() {
    emit(
      state.copyWith(
        presentAddressState: const ExtraInput.pure(null),
        presentAddressCity: const ExtraInput.pure(null),
        presentStateList: const [],
        presentCityList: const [],
        sameAsPermanentAddress: false,
      ),
    );
  }

  void onPresentAddressStateChanged(String value) {
    emit(
      state.copyWith(
        presentAddressState: ExtraInput.dirty(value, minLength: 1, isRequired: false),
        sameAsPermanentAddress: false,
      ),
    );
  }

  void onPresentStateChangeClearData() {
    emit(
      state.copyWith(
        presentAddressCity: const ExtraInput.pure(null),
        presentCityList: const [],
        sameAsPermanentAddress: false,
      ),
    );
  }

  void onPresentAddressCityChanged(String value) {
    emit(
      state.copyWith(
        presentAddressCity: ExtraInput.dirty(value, minLength: 1, isRequired: false),
        sameAsPermanentAddress: false,
      ),
    );
  }

  void onSameAsPermanentAddressChanged(bool value) {
    if (value) {
      emit(
        state.copyWith(
          sameAsPermanentAddress: true,
          presentAddressDetails: AddressInput.dirty(state.address.value),
          presentAddressCountry: ExtraInput.dirty(state.guardCountry.value, minLength: 1, isRequired: false),
          presentAddressState: ExtraInput.dirty(state.guardState.value, minLength: 1, isRequired: false),
          presentAddressCity: ExtraInput.dirty(state.guardCity.value, minLength: 1, isRequired: false),
          presentStateList: state.stateList,
          presentCityList: state.cityList,
        ),
      );
    } else {
      emit(state.copyWith(sameAsPermanentAddress: false));
    }
  }

  Future<bool> getPresentStateList(String value) async {
    if (state.args?.moduleType == FormActionType.add.value) {
      _loadingHandler.startLoading();
    }
    final country = state.countryList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final countryId = country?.id ?? '';

    try {
      final result = await processRequest(() => _commonRepository.getStateList(countryId: countryId));
      if (result != null) {
        emit(state.copyWith(presentStateList: result));
        if (state.presentStateList.isEmpty && state.countryList.isNotEmpty) {
          emit(
            state.copyWith(
              presentAddressState: const ExtraInput.pure('This country has no state'),
              presentAddressCity: const ExtraInput.pure('This state has no city'),
            ),
          );
        }
        if (state.args?.moduleType == FormActionType.edit.value &&
            state.presentAddressState.value.isNotEmpty &&
            state.presentAddressState.value != 'This country has no state') {
          await getPresentCityList(state.presentAddressState.value);
        }
        if (state.args?.moduleType == FormActionType.add.value) {
          _loadingHandler.stopLoading();
        }
        if (result.isEmpty) {
          return true;
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      _loadingHandler.stopLoading();
    }
    return false;
  }

  Future<bool> getPresentCityList(String value) async {
    if (state.args?.moduleType == FormActionType.add.value) {
      _loadingHandler.startLoading();
    }
    final stateMatch = state.presentStateList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final stateId = stateMatch?.id ?? '';

    try {
      final result = await processRequest(() => _commonRepository.getCityList(stateId: stateId));
      if (result != null) {
        emit(state.copyWith(presentCityList: result));
        if (result.isEmpty) {
          emit(state.copyWith(presentAddressCity: const ExtraInput.pure('This state has no city')));
        }
        if (state.args?.moduleType == FormActionType.add.value) {
          _loadingHandler.stopLoading();
        }
        return result.isEmpty;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      _loadingHandler.stopLoading();
    }
    return false;
  }

  void onQualificationChanged(String value) {
    emit(state.copyWith(qualification: ExtraInput.dirty(value, minLength: 1, isRequired: false)));
  }

  void onExperienceChanged(String value) {
    emit(state.copyWith(experience: ExtraInput.dirty(value, minLength: 1, isRequired: false)));
  }

  void onWeekOffDaysChanged(List<int> days) {
    emit(state.copyWith(weekOffDays: days));
  }

  void onAssetReturnEnabledChanged(bool value) {
    emit(state.copyWith(assetReturnEnabled: value));
  }

  bool isGuardDataEdited() {
    final original = state.args;
    final guard = original?.guard;
    final guardAddress = original?.address;

    final nameChanged = original?.name != state.fullName.value;
    final emailChanged = original?.email != state.emailAddress.value;
    final mobileChanged = original?.mobile != '+${state.mobile.phoneDetail?.code} ${state.mobile.value}';
    final guardTypeChanged = (original?.guardType?.id ?? '') != (state.guardTypeId ?? '');
    final genderChanged = guard?.gender?.toLowerCase() != state.gender.value.toLowerCase();
    final dobChanged = guard?.dateOfBirth?.dateFormat('yyyy-MM-dd') != state.dateOfBirth.value;
    final joinDateChanged =
        guard?.joinDate?.convertUtcToZone(_commonRepository.getCompanyTimeZone()) != state.joinDate.value;
    final employeeIdChanged = (guard?.guardNumber ?? '') != state.employeeId.value.trim();
    final heightChanged = guard?.height != state.height.value;
    final weightChanged = guard?.weight != state.weight.value;
    final notesChanged = guard?.notes != state.notes.value;
    final addressChanged = guardAddress?.fullAddress != state.address.value;
    final countryChanged = guardAddress?.country != state.guardCountry.value;
    final stateChanged = guardAddress?.state != state.guardState.value;
    final cityChanged = guardAddress?.city != state.guardCity.value;
    final documentsChanged =
        state.selectImageList.any((e) => e is! String) ||
        state.selectImageList.length != original?.guardDocuments?.length;

    final originalDates = guard?.weekOffDays ?? [];
    final currentDates = state.weekOffDays;
    bool weekOffDatesChanged =
        originalDates.length != currentDates.length || !originalDates.toSet().containsAll(currentDates.toSet());

    final passportNumberChanged = (guard?.passportNumber ?? '') != state.passportNumber.value;
    final passportExpiryDateChanged = (guard?.passportExpiryDate ?? '') != state.passportExpiryDate.value;
    final drivingLicenceNumberChanged = (guard?.drivingLicence ?? '') != state.drivingLicenceNumber.value;
    final drivingLicenceExpiryDateChanged =
        (guard?.drivingLicenceExpiryDate ?? '') != state.drivingLicenceExpiryDate.value;
    final qualificationChanged = (guard?.qualification ?? '') != state.qualification.value;
    final experienceChanged = (guard?.experience?.toString() ?? '') != state.experience.value;
    final leavePolicyIdChanged =
        (original?.leavePolicyId ?? original?.guard?.leavePolicyId ?? '') != state.leavePolicyId.value;
    final assetReturnEnabledChanged = (guard?.assetReturnEnabled ?? false) != state.assetReturnEnabled;
    final profileImageChanged = state.localProfilePath != null && state.localProfilePath!.isNotEmpty;

    return nameChanged ||
        emailChanged ||
        mobileChanged ||
        guardTypeChanged ||
        genderChanged ||
        dobChanged ||
        joinDateChanged ||
        employeeIdChanged ||
        heightChanged ||
        weightChanged ||
        notesChanged ||
        addressChanged ||
        countryChanged ||
        stateChanged ||
        documentsChanged ||
        weekOffDatesChanged ||
        cityChanged ||
        passportNumberChanged ||
        passportExpiryDateChanged ||
        drivingLicenceNumberChanged ||
        drivingLicenceExpiryDateChanged ||
        qualificationChanged ||
        experienceChanged ||
        leavePolicyIdChanged ||
        assetReturnEnabledChanged ||
        profileImageChanged;
  }

  Future<void> getCountryList({bool showLoading = true}) async {
    if (showLoading) _loadingHandler.startLoading();
    try {
      final result = await processRequest(_commonRepository.getCountryList);
      if (result != null) {
        emit(state.copyWith(countryList: result, stateList: [], cityList: []));
        final selectedCountry = state.guardCountry.value.trim();
        if (state.args?.moduleType == FormActionType.edit.value && selectedCountry.isNotEmpty) {
          getStateList(selectedCountry);
        }
        if (showLoading && state.args?.moduleType == FormActionType.add.value) {
          _loadingHandler.stopLoading();
        }
      }
    } catch (error, stackTrace) {
      if (showLoading) _loadingHandler.stopLoading();
      handleError(error, stackTrace);
    }
  }

  void onCountryChangeClearData() {
    if (state.sameAsPermanentAddress) {
      emit(
        state.copyWith(
          guardCity: const ExtraInput.pure(null),
          guardState: const ExtraInput.pure(null),
          cityList: const [],
          stateList: const [],
          presentAddressCity: const ExtraInput.pure(null),
          presentAddressState: const ExtraInput.pure(null),
          presentCityList: const [],
          presentStateList: const [],
        ),
      );
    } else {
      emit(
        state.copyWith(
          guardCity: const ExtraInput.pure(null),
          guardState: const ExtraInput.pure(null),
          cityList: const [],
          stateList: const [],
        ),
      );
    }
  }

  void onStateChangeClearData() {
    if (state.sameAsPermanentAddress) {
      emit(
        state.copyWith(
          guardCity: const ExtraInput.pure(null),
          cityList: const [],
          presentAddressCity: const ExtraInput.pure(null),
          presentCityList: const [],
        ),
      );
    } else {
      emit(state.copyWith(guardCity: const ExtraInput.pure(null), cityList: const []));
    }
  }

  Future<bool> getStateList(String value) async {
    if (state.args?.moduleType == FormActionType.add.value) {
      _loadingHandler.startLoading();
    }
    final country = state.countryList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final countryId = country?.id ?? '';

    if (state.selectedCountryId == countryId && state.stateList.isNotEmpty) {
      return false;
    }

    try {
      final result = await processRequest(() => _commonRepository.getStateList(countryId: countryId));
      if (result != null) {
        emit(
          state.copyWith(
            stateList: result,
            selectedCountryId: countryId,
            presentStateList: state.sameAsPermanentAddress ? result : state.presentStateList,
          ),
        );
        if (state.stateList.isEmpty && state.countryList.isNotEmpty) {
          emit(
            state.copyWith(
              guardState: const ExtraInput.pure('This country has no state'),
              guardCity: const ExtraInput.pure('This state has no city'),
              presentAddressState: state.sameAsPermanentAddress
                  ? const ExtraInput.pure('This country has no state')
                  : state.presentAddressState,
              presentAddressCity: state.sameAsPermanentAddress
                  ? const ExtraInput.pure('This state has no city')
                  : state.presentAddressCity,
            ),
          );
        }
        if (state.args?.moduleType == FormActionType.edit.value &&
            state.guardState.value.isNotEmpty &&
            state.guardState.value != 'This country has no state') {
          await getCityList(state.guardState.value);
        }
        if (state.args?.moduleType == FormActionType.add.value) {
          _loadingHandler.stopLoading();
        }
        if (result.isEmpty) {
          return true;
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      _loadingHandler.stopLoading();
    }
    return false;
  }

  Future<bool> getCityList(String value) async {
    if (state.args?.moduleType == FormActionType.add.value) {
      _loadingHandler.startLoading();
    }
    final stateMatch = state.stateList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final stateId = stateMatch?.id ?? '';

    // Don't fetch again if already fetched for same stateId
    if (state.selectedStateId == stateId && state.cityList.isNotEmpty) return false;

    try {
      final result = await processRequest(() => _commonRepository.getCityList(stateId: stateId));
      if (result != null) {
        emit(
          state.copyWith(
            cityList: result,
            selectedStateId: stateId,
            presentCityList: state.sameAsPermanentAddress ? result : state.presentCityList,
          ),
        );
        if (result.isEmpty) {
          emit(
            state.copyWith(
              guardCity: const ExtraInput.pure('This state has no city'),
              presentAddressCity: state.sameAsPermanentAddress
                  ? const ExtraInput.pure('This state has no city')
                  : state.presentAddressCity,
            ),
          );
        }

        if (state.args?.moduleType == FormActionType.add.value) {
          _loadingHandler.stopLoading();
        }

        return result.isEmpty;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {
      _loadingHandler.stopLoading();
    }
    return false;
  }

  Future<bool> removeMultipleFile({required List<String> path}) async {
    final results = await Future.wait(
      path.map((path) {
        return _userRepository.removeFile([path]);
      }),
    );
    if (results.every((element) => element)) {
      if (!isClosed) emit(state.copyWith(removeSelectImageList: []));
    }
    return results.every((element) => element);
  }

  Future<void> submitEntry(BuildContext context) async {
    if (state.isNotValid) {
      _markAllDirty();
      return;
    }
    String countryId =
        state.countryList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.guardCountry.value.toLowerCase())
            ?.id ??
        '';
    String? stateId = state.stateList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.guardState.value.toLowerCase())
        ?.id;
    String? cityId = state.cityList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.guardCity.value.toLowerCase())
        ?.id;

    String presentCountryId =
        state.countryList
            .firstWhereOrNull(
              (element) => element.name?.toLowerCase() == state.presentAddressCountry.value.toLowerCase(),
            )
            ?.id ??
        '';
    String? presentStateId = state.presentStateList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.presentAddressState.value.toLowerCase())
        ?.id;
    String? presentCityId = state.presentCityList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.presentAddressCity.value.toLowerCase())
        ?.id;

    String? nationalityId = state.countryList
        .firstWhereOrNull((element) => element.nationality?.toLowerCase() == state.nationality.value.toLowerCase())
        ?.id;

    emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      final isUpload = await uploadGuardDocuments(uploadList);
      if (!isUpload) return;
    }
    final genderType = GenderType.values
        .firstWhereOrNull((element) => element.getLocalizedValue() == state.gender.value)
        ?.name;

    try {
      final profile = await _profileImageForSubmit();
      if (profile.failed) return;

      final result = await processRequest(() {
        return _guardRepository.addGuard(
          name: state.fullName.value.trim(),
          email: state.emailAddress.value.isNotEmpty ? state.emailAddress.value.trim() : '',
          mobile: state.mobile.value.isNotEmpty
              ? '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim()
              : '',
          password: state.password.value.trim(),
          gender: genderType?.toLowerCase() ?? '',
          dateOfBirth: state.dateOfBirth.value,
          height: state.height.value,
          weight: state.weight.value,
          guardDocument: state.guardDocument,
          notes: state.notes.value.trim(),
          joinDate: state.joinDate.value,
          guardType: state.guardTypeId ?? '',
          employeeId: null,
          street: null,
          city: (cityId != null && cityId.isNotEmpty) ? state.guardCity.value : null,
          state: (stateId != null && stateId.isNotEmpty) ? state.guardState.value : null,
          country: state.guardCountry.value,
          zipcode: null,
          address: state.address.value.trim(),
          countryId: countryId,
          stateID: stateId,
          cityId: cityId,
          coordinates: [],
          weekOffDays: state.weekOffDays,
          passportNumber: state.passportNumber.value.trim(),
          passportExpiryDate: _cleanOptionalField(state.passportExpiryDate.value) ?? '',
          drivingLicence: _cleanOptionalField(state.drivingLicenceNumber.value),
          drivingLicenceExpiryDate: _cleanOptionalField(state.drivingLicenceExpiryDate.value),
          qualification: _cleanOptionalField(state.qualification.value),
          experience: int.tryParse(_cleanOptionalField(state.experience.value) ?? ''),
          siteId: _cleanOptionalField(state.siteId.value),
          nationalityId: _cleanOptionalField(nationalityId ?? state.nationality.value),
          civilId: _cleanOptionalField(state.civilId.value),
          civilIdExpiryDate: _cleanOptionalField(state.civilIdExpiryDate.value),
          selfieReminderInterval: int.tryParse(state.selfieReminderInterval.value.trim()),
          presentAddress: PresentAddress(
            fullAddress: state.presentAddressDetails.value.trim(),
            country: state.presentAddressCountry.value.trim(),
            state: state.presentAddressState.value.trim(),
            city: state.presentAddressCity.value.trim(),
          ),
          presentAddressCountryId: presentCountryId,
          presentAddressStateId: presentStateId,
          presentAddressCityId: presentCityId,
          leavePolicyId: state.leavePolicyId.value,
          assetReturnEnabled: state.assetReturnEnabled,
          profileImage: profile.profileImage,
        );
      }, loadingHandler: _loadingHandler.handleLoading);
      if (result ?? false) {
        emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loadingStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void removeImagesIdListUpdate() {
    final removeSelectedIds = state.guardDocuments
        .where((doc) => state.removeSelectImageList.contains(doc.fileUrl))
        .map((doc) => doc.id)
        .toList();

    emit(state.copyWith(removeSelectImageList: removeSelectedIds));
  }

  Future<void> onUpdateGuard(BuildContext context) async {
    if (state.isNotValid) {
      for (final input in state.inputs) {
        if (input.isNotValid) {}
      }
      _markAllDirty();
      return;
    }

    emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));

    if (isGuardDataEdited()) {
      String countryId =
          state.countryList
              .firstWhereOrNull((element) => element.name?.toLowerCase() == state.guardCountry.value.toLowerCase())
              ?.id ??
          '';
      String? stateId = state.stateList
          .firstWhereOrNull((element) => element.name?.toLowerCase() == state.guardState.value.toLowerCase())
          ?.id;
      String? cityId = state.cityList
          .firstWhereOrNull((element) => element.name?.toLowerCase() == state.guardCity.value.toLowerCase())
          ?.id;

      String presentCountryId =
          state.countryList
              .firstWhereOrNull(
                (element) => element.name?.toLowerCase() == state.presentAddressCountry.value.toLowerCase(),
              )
              ?.id ??
          '';
      String? presentStateId = state.presentStateList
          .firstWhereOrNull((element) => element.name?.toLowerCase() == state.presentAddressState.value.toLowerCase())
          ?.id;
      String? presentCityId = state.presentCityList
          .firstWhereOrNull((element) => element.name?.toLowerCase() == state.presentAddressCity.value.toLowerCase())
          ?.id;

      String? nationalityId = state.countryList
          .firstWhereOrNull((element) => element.nationality?.toLowerCase() == state.nationality.value.toLowerCase())
          ?.id;

      List<dynamic> uploadList = [];
      if (state.selectImageList.isNotEmpty) {
        uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          final isUpload = await uploadGuardDocuments(uploadList, isEdit: true);
          if (!isUpload) return;
        }
      }

      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }
      final genderType = GenderType.values
          .firstWhereOrNull((element) => element.getLocalizedValue() == state.gender.value)
          ?.name;

      try {
        final profile = await _profileImageForSubmit();
        if (profile.failed) return;

        final result = await processRequest(
          () => _guardRepository.updateGuard(
            id: state.args?.id ?? '',
            name: state.fullName.value.trim(),
            email: state.emailAddress.value.isNotEmpty ? state.emailAddress.value.trim() : '',
            mobile: state.mobile.value.isNotEmpty
                ? '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim()
                : '',
            gender: genderType?.toLowerCase() ?? '',
            dateOfBirth: state.dateOfBirth.value,
            height: state.height.value,
            weight: state.weight.value,
            guardDocument: state.guardDocument,
            notes: state.notes.value.trim(),
            joinDate: state.joinDate.value,
            guardType: state.guardTypeId ?? '',
            employeeId: state.employeeId.value.trim().isEmpty ? null : state.employeeId.value.trim(),
            street: null,
            city: (cityId != null && cityId.isNotEmpty) ? state.guardCity.value : null,
            state: (stateId != null && stateId.isNotEmpty) ? state.guardState.value : null,
            country: state.guardCountry.value,
            zipcode: null,
            address: state.address.value.trim(),
            countryId: countryId,
            stateID: stateId,
            cityId: cityId,
            coordinates: [],
            removeSelectedIds: state.removeSelectImageList,
            weekOffDays: state.weekOffDays,
            passportNumber: state.passportNumber.value.trim(),
            passportExpiryDate: _cleanOptionalField(state.passportExpiryDate.value) ?? '',
            drivingLicenceNumber: _cleanOptionalField(state.drivingLicenceNumber.value),
            drivingLicenceExpiryDate: _cleanOptionalField(state.drivingLicenceExpiryDate.value),
            qualification: _cleanOptionalField(state.qualification.value),
            experience: int.tryParse(_cleanOptionalField(state.experience.value) ?? ''),
            siteId: _cleanOptionalField(state.siteId.value),
            nationalityId: _cleanOptionalField(nationalityId ?? state.nationality.value),
            civilId: _cleanOptionalField(state.civilId.value),
            civilIdExpiryDate: _cleanOptionalField(state.civilIdExpiryDate.value),
            selfieReminderInterval: int.tryParse(state.selfieReminderInterval.value.trim()),
            presentAddress: PresentAddress(
              fullAddress: state.presentAddressDetails.value.trim(),
              country: state.presentAddressCountry.value.trim(),
              state: state.presentAddressState.value.trim(),
              city: state.presentAddressCity.value.trim(),
            ),
            presentAddressCountryId: presentCountryId,
            presentAddressStateId: presentStateId,
            presentAddressCityId: presentCityId,
            leavePolicyId: state.leavePolicyId.value,
            assetReturnEnabled: state.assetReturnEnabled,
            profileImage: profile.profileImage,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result ?? false) {
          emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
        }
      } catch (error, stackTrace) {
        emit(state.copyWith(loadingStatus: ProgressStatus.failed(error)));
        handleError(error, stackTrace);
      }
    } else {
      emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
    }
  }

  String? _cleanOptionalField(String? val) {
    if (val == null) return null;
    final trimmed = val.trim();
    if (trimmed.isEmpty || trimmed.toLowerCase() == 'invalid date') return null;
    return trimmed;
  }

  void _markAllDirty() {
    emit(
      state.copyWith(
        fullName: UserNameInput.dirty(state.fullName.value),
        emailAddress: EmailAddressInput.dirty(state.emailAddress.value),
        mobile: MobileInput.dirty(state.mobile.value, state.mobile.phoneDetail),
        password: PasswordInput.dirty(state.password.value),
        gender: ExtraInput.dirty(state.gender.value),
        dateOfBirth: ExtraInput.dirty(state.dateOfBirth.value),
        height: ExtraInput.dirty(
          state.height.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: false,
          atleastOneLetter: false,
        ),
        weight: ExtraInput.dirty(
          state.weight.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: false,
          atleastOneLetter: false,
        ),
        joinDate: ExtraInput.dirty(state.joinDate.value),
        // mandatory
        employeeId: ExtraInput.dirty(
          state.employeeId.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: state.args?.moduleType == FormActionType.edit.value,
          atleastOneLetter: false,
        ),
        notes: ExtraInput.dirty(
          state.notes.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: false,
          atleastOneLetter: false,
        ),
        guardCountry: ExtraInput.dirty(state.guardCountry.value),
        guardState: ExtraInput.dirty(state.guardState.value),
        guardCity: ExtraInput.dirty(state.guardCity.value),
        address: AddressInput.dirty(state.address.value),
        passportNumber: ExtraInput.dirty(
          state.passportNumber.value,
          minLength: 5,
          maxLength: 20,
          isRequired: false,
          atleastOneLetter: false,
          validatePassportFormat: true,
        ),
        passportExpiryDate: ExpiryDateInput.dirty(state.passportExpiryDate.value, isRequired: false),
        drivingLicenceNumber: ExtraInput.dirty(
          state.drivingLicenceNumber.value,
          minLength: 5,
          maxLength: 20,
          isRequired: false,
          validateDrivingLicenceFormat: true,
        ),
        drivingLicenceExpiryDate: ExpiryDateInput.dirty(state.drivingLicenceExpiryDate.value, isRequired: false),
        qualification: ExtraInput.dirty(state.qualification.value, minLength: 1, maxLength: 10000, isRequired: false),
        experience: ExtraInput.dirty(state.experience.value, minLength: 1, maxLength: 10000, isRequired: false),
        siteId: ExtraInput.dirty(state.siteId.value, minLength: 1, maxLength: 10000, isRequired: true),
        nationality: ExtraInput.dirty(state.nationality.value, minLength: 2, maxLength: 10000, isRequired: true),
        civilId: ExtraInput.dirty(state.civilId.value, minLength: 12, maxLength: 12, isRequired: false),
        civilIdExpiryDate: ExpiryDateInput.dirty(state.civilIdExpiryDate.value, isRequired: false),
        selfieReminderInterval: ExtraInput.dirty(
          state.selfieReminderInterval.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: false,
        ),
        presentAddressCountry: ExtraInput.dirty(
          state.presentAddressCountry.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: false,
        ),
        presentAddressState: ExtraInput.dirty(
          state.presentAddressState.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: false,
        ),
        presentAddressCity: ExtraInput.dirty(
          state.presentAddressCity.value,
          minLength: 1,
          maxLength: 10000,
          isRequired: false,
        ),
        presentAddressDetails: AddressInput.dirty(state.presentAddressDetails.value),
        leavePolicyId: ExtraInput.dirty(state.leavePolicyId.value, minLength: 1, maxLength: 10000, isRequired: true),
      ),
    );
  }

  Future<CanChangeLeavePolicyResponse> canChangeLeavePolicy(String guardId) async {
    return await _guardRepository.canChangeLeavePolicy(guardId: guardId);
  }

  Future<ChangeLeavePolicyPreviewResponse> changeLeavePolicyPreview({
    required String guardId,
    required String newPolicyId,
  }) async {
    return await _guardRepository.changeLeavePolicyPreview(guardId: guardId, newPolicyId: newPolicyId);
  }

  Future<bool> confirmLeavePolicyChange({required String guardId, required ConfirmLeavePolicyRequest request}) async {
    return await _guardRepository.confirmLeavePolicyChange(guardId: guardId, request: request);
  }
}
