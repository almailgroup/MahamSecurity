import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/cupertino.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

base class GuardEntryCubit extends BaseCubit<GuardEntryState> {
  GuardEntryCubit({
    this.args,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
    required GuardRepository guardRepository,
    required CommonRepository commonRepository,
  }) : _loadingHandler = loadingHandler,
       _userRepository = userRepository,
       _guardRepository = guardRepository,
       _commonRepository = commonRepository,
       super(GuardEntryState(args: args));

  final GuardResponseData? args;
  final UserRepository _userRepository;
  final GuardRepository _guardRepository;
  final CommonRepository _commonRepository;

  final LoadingHandler _loadingHandler;

  Future<List<GuardType>> fetchGuardTypeData(int page) async {
    return await _guardRepository.getGuardType(page: page);
  }

  Future<void> getGuardTypeData() async {
    try {
      final result = await processRequest(_guardRepository.getGuardType);
      if (result != null) {
        final activeGuards = result.where((e) => e.isActive == ActiveStatus.active.value).toList();
        emit(state.copyWith(guardTypeList: activeGuards));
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
        ),
      );
      _loadingHandler.stopLoading();
    } catch (error, stackTrace) {
      _loadingHandler.stopLoading();
      emit(state.copyWith(guardDataStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> uploadGuardDocuments(List<dynamic> paths, {bool isEdit = false}) async {
    try {
      final result = await processRequest(
        () => _userRepository.uploadMultipleFiles(files: paths, type: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(guardDocument: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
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

  void onGuardTypeChanged(String value) {
    emit(state.copyWith(guardType: ExtraInput.dirty(value)));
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
    required String height,
    required String weight,
    required String notes,
    required String guardType,
    required String gender,
    required String guardCountry,
    required String guardState,
    required String guardCity,
    required String address,
    required PhoneDetail? phoneDetail,
    required List<dynamic> selectImageList,
    required List<DocumentResponseModel> guardDocuments,
    required List<DateTime> weekOffDates,
    required BuildContext context,
  }) {
    final genderType = GenderType.values
        .firstWhereOrNull((element) => element.name.toLowerCase() == gender.toLowerCase())
        ?.getLocalizedValue();
    emit(
      state.copyWith(
        fullName: UserNameInput.pure(fullName),
        emailAddress: EmailAddressInput.pure(emailAddress),
        mobile: MobileInput.pure(mobile, phoneDetail),
        guardType: ExtraInput.pure(guardType),
        gender: ExtraInput.pure(genderType),
        dateOfBirth: ExtraInput.pure(dateOfBirth),
        height: ExtraInput.pure(height),
        weight: ExtraInput.pure(weight),
        joinDate: ExtraInput.pure(joinDate),
        notes: ExtraInput.pure(notes),
        address: AddressInput.pure(address),
        guardCountry: ExtraInput.pure(guardCountry),
        guardState: ExtraInput.pure(guardState),
        guardCity: ExtraInput.pure(guardCity),
        password: const PasswordInput.pure('Test@123'),
        selectImageList: selectImageList,
        guardDocuments: guardDocuments,
        weekOffDates: weekOffDates,
      ),
    );
  }

  void onDateOfBirthChanged(String value) {
    emit(state.copyWith(dateOfBirth: ExtraInput.dirty(value)));
  }

  void onHeightChanged(String value) {
    emit(state.copyWith(height: ExtraInput.dirty(value)));
  }

  void onWeightChanged(String value) {
    emit(state.copyWith(weight: ExtraInput.dirty(value)));
  }

  void onJoinDateChanged(String value) {
    emit(state.copyWith(joinDate: ExtraInput.dirty(value)));
  }

  void onNotesChanged(String value) {
    emit(state.copyWith(notes: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onAddressChanged(String value) {
    emit(state.copyWith(address: AddressInput.dirty(value)));
  }

  void onCountryChanged(String value) {
    emit(state.copyWith(guardCountry: ExtraInput.dirty(value)));
  }

  void onStateChanged(String value) {
    emit(state.copyWith(guardState: ExtraInput.dirty(value)));
  }

  void onCityChanged(String value) {
    emit(state.copyWith(guardCity: ExtraInput.dirty(value)));
  }

  void onWeekOffDatesChanged(List<DateTime> dates) {
    emit(state.copyWith(weekOffDates: dates));
  }

  List<WeekOffDate> _formatWeekOffDates(List<DateTime> dates) {
    if (dates.isEmpty) return [];

    final grouped = <int, List<DateTime>>{};
    for (final date in dates) {
      grouped.putIfAbsent(date.year, () => []).add(date);
    }

    return grouped.entries
        .map(
          (e) => WeekOffDate(
            year: e.key,
            weekOffDates: e.value.map((d) {
              final timezone = _commonRepository.getCompanyTimeZone();
              return d.convertUtcToZone(timezone);
            }).toList(),
          ),
        )
        .toList();
  }

  bool isGuardDataEdited() {
    final original = state.args;
    final guard = original?.guard;
    final guardAddress = original?.address;

    final nameChanged = original?.name != state.fullName.value;
    final emailChanged = original?.email != state.emailAddress.value;
    final mobileChanged = original?.mobile != '+${state.mobile.phoneDetail?.code} ${state.mobile.value}';
    final guardTypeChanged = original?.guardType?.title?.toLowerCase() != state.guardType.value.toLowerCase();
    final genderChanged = guard?.gender?.toLowerCase() != state.gender.value.toLowerCase();
    final dobChanged = guard?.dateOfBirth?.dateFormat('yyyy-MM-dd') != state.dateOfBirth.value;
    final joinDateChanged =
        guard?.joinDate?.convertUtcToZone(_commonRepository.getCompanyTimeZone()) != state.joinDate.value;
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

    final originalDates = original?.weekoffDates?.expand((e) => e.weekOffDates ?? <String>[]).toSet() ?? {};
    final currentDates = state.weekOffDates.map((d) {
      final timezone = _commonRepository.getCompanyTimeZone();
      return d.convertUtcToZone(timezone);
    }).toSet();
    final weekOffDatesChanged = originalDates.length != currentDates.length || !originalDates.containsAll(currentDates);

    return nameChanged ||
        emailChanged ||
        mobileChanged ||
        guardTypeChanged ||
        genderChanged ||
        dobChanged ||
        joinDateChanged ||
        heightChanged ||
        weightChanged ||
        notesChanged ||
        addressChanged ||
        countryChanged ||
        stateChanged ||
        documentsChanged ||
        weekOffDatesChanged ||
        cityChanged;
  }

  Future<void> getCountryList() async {
    _loadingHandler.startLoading();
    try {
      final result = await processRequest(_commonRepository.getCountryList);
      if (result != null) {
        emit(state.copyWith(countryList: result, stateList: [], cityList: []));
        final selectedCountry = state.guardCountry.value.trim();
        if (state.args?.moduleType == FormActionType.edit.value && selectedCountry.isNotEmpty) {
          getStateList(selectedCountry);
        }
        if (state.args?.moduleType == FormActionType.add.value) {
          _loadingHandler.stopLoading();
        }
      }
    } catch (error, stackTrace) {
      _loadingHandler.stopLoading();
      handleError(error, stackTrace);
    }
  }

  void onCountryChangeClearData() {
    emit(
      state.copyWith(
        guardCity: const ExtraInput.pure(null),
        guardState: const ExtraInput.pure(null),
        cityList: [],
        stateList: [],
      ),
    );
  }

  void onStateChangeClearData() {
    emit(state.copyWith(guardCity: const ExtraInput.pure(null), cityList: []));
  }

  Future<bool> getStateList(String value) async {
    if (state.args?.moduleType == FormActionType.add.value) {
      _loadingHandler.startLoading();
    }
    final country = state.countryList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final countryId = country?.id ?? '';

    // Don't fetch again if already fetched for same countryId
    if (state.selectedCountryId == countryId && state.stateList.isNotEmpty) {
      return false;
    }

    try {
      final result = await processRequest(() => _commonRepository.getStateList(countryId: countryId));
      if (result != null) {
        emit(state.copyWith(stateList: result, selectedCountryId: countryId));
        if (state.stateList.isEmpty && state.countryList.isNotEmpty) {
          emit(
            state.copyWith(
              guardState: const ExtraInput.pure('This country has no state'),
              guardCity: const ExtraInput.pure('This state has no city'),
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
        emit(state.copyWith(cityList: result, selectedStateId: stateId));
        if (result.isEmpty) {
          emit(state.copyWith(guardCity: const ExtraInput.pure('This state has no city')));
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
        return _guardRepository.removeFile(path: path);
      }),
    );
    if (results.every((element) => element)) {
      if (!isClosed) emit(state.copyWith(removeSelectImageList: []));
    }
    return results.every((element) => element);
  }

  Future<void> submitEntry(BuildContext context) async {
    if (state.isNotValid) return;
    final guardType = state.guardTypeList.where((e) => e.title == state.guardType.value).map((e) => e.id).firstOrNull;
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

    emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));

    if (state.selectImageList.isNotEmpty) {
      final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
      await uploadGuardDocuments(uploadList);
    }
    final genderType = GenderType.values
        .firstWhereOrNull((element) => element.getLocalizedValue() == state.gender.value)
        ?.name;

    try {
      final result = await processRequest(() {
        return _guardRepository.addGuard(
          name: state.fullName.value.trim(),
          email: state.emailAddress.value.trim(),
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim(),
          password: state.password.value.trim(),
          gender: genderType?.toLowerCase() ?? '',
          dateOfBirth: state.dateOfBirth.value,
          height: state.height.value,
          weight: state.weight.value,
          guardDocument: state.guardDocument,
          notes: state.notes.value.trim(),
          joinDate: state.joinDate.value,
          guardType: guardType.toString(),
          street: null,
          city: state.guardCity.value != 'This state has no city' ? state.guardCity.value : null,
          state: state.guardState.value != 'This country has no state' ? state.guardState.value : null,
          country: state.guardCountry.value,
          zipcode: null,
          address: state.address.value.trim(),
          countryId: countryId,
          stateID: stateId,
          cityId: cityId,
          coordinates: [],
          weekOffDates: _formatWeekOffDates(state.weekOffDates),
          // guardType: state.guardType,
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
    if (state.isNotValid) return;

    emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));

    if (isGuardDataEdited()) {
      final guardType = state.guardTypeList.where((e) => e.title == state.guardType.value).map((e) => e.id).firstOrNull;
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

      if (state.selectImageList.isNotEmpty) {
        final uploadList = state.selectImageList.where((e) => e.runtimeType != String).toList();
        if (uploadList.isNotEmpty) {
          await uploadGuardDocuments(uploadList, isEdit: true);
        }
      }

      if (state.removeSelectImageList.isNotEmpty) {
        removeImagesIdListUpdate();
      }
      final genderType = GenderType.values
          .firstWhereOrNull((element) => element.getLocalizedValue() == state.gender.value)
          ?.name;

      try {
        final result = await processRequest(
          () => _guardRepository.updateGuard(
            language: _commonRepository.getLanguageCode() ?? '',
            id: state.args?.id ?? '',
            name: state.fullName.value.trim(),
            email: state.emailAddress.value.trim(),
            mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim(),
            gender: genderType?.toLowerCase() ?? '',
            dateOfBirth: state.dateOfBirth.value,
            height: state.height.value,
            weight: state.weight.value,
            guardDocument: state.guardDocument,
            notes: state.notes.value.trim(),
            joinDate: state.joinDate.value,
            guardType: guardType.toString(),
            street: null,
            city: state.guardCity.value != 'This state has no city' ? state.guardCity.value : null,
            state: state.guardState.value != 'This country has no state' ? state.guardState.value : null,
            country: state.guardCountry.value,
            zipcode: null,
            address: state.address.value.trim(),
            countryId: countryId,
            stateID: stateId,
            cityId: cityId,
            coordinates: [],
            removeSelectedIds: state.removeSelectImageList,
            weekOffDates: _formatWeekOffDates(state.weekOffDates),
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
}
