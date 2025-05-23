import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:file_picker/file_picker.dart';
import 'package:geocoding/geocoding.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:path/path.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';
import 'package:security_saas/src/utils/log.dart';

base class GuardEntryCubit extends BaseCubit<GuardEntryState> {
  GuardEntryCubit({required AuthRepository authRepository, required UserRepository userRepository,required LoadingHandler loadingHandler})
    : _authRepository = authRepository,
      _loadingHandler = loadingHandler,
        _userRepository = userRepository,
      super(const GuardEntryState()) {
    // getCountryList();
  }

  final AuthRepository _authRepository;
  final UserRepository _userRepository;

  // final GuardRepository _visitorRepository;
  final LoadingHandler _loadingHandler;

  Future<void> getCountryList() async {
    // if (state.isNotValid) return;
    // emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        _authRepository.getCountryList,
        // loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        // emit(state.copyWith(status: ProgressStatus.success(result)));
        emit(state.copyWith(countryList: result));
      }
    } catch (error, stackTrace) {
      // emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
    Log.debug('Get Country ${state.countryList!.length}');
  }

  Future<void> getStateList({required String countryId}) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(_authRepository.getStateList, loadingHandler: _loadingHandler.handleLoading);
      if (result != null) {
        emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
        emit(state.copyWith(states: result));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
    Log.debug('Get Country ${state.countryList!.length}');
  }

  Future<void> getCityList({required String stateId}) async {
    // if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(_authRepository.getCityList, loadingHandler: _loadingHandler.handleLoading);
      if (result != null) {
        emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
        emit(state.copyWith(cities: result));
      }
    } catch (error, stackTrace) {
      // emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
    Log.debug('Get Country ${state.countryList!.length}');
  }

  Future<void> uploadGuardDocuments(List<String> paths) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
            () => _userRepository.uploadMultipleFiles(files:paths,type: 'document' ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
        // updateProfile(result.first.path);
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }


  void onFirstNameChanged(String value) {
    emit(state.copyWith(firstName: UserNameInput.dirty(value)));
  }

  void onLastNameChanged(String value) {
    emit(state.copyWith(lastName: UserNameInput.dirty(value)));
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

  void onPurposeChanged(String value) {
    emit(state.copyWith(purpose: ExtraInput.dirty(value)));
  }

  void onGenderChanged(String value) {
    emit(state.copyWith(gender: ExtraInput.dirty(value)));
  }

  void onDateOfBirthChanged(String value) {
    emit(state.copyWith(dateOfBirth: ExtraInput.dirty(value)));
  }

  void onVehicleNumberChanged(String value) {
    emit(state.copyWith(vehicleNumber: ExtraInput.dirty(value)));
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
    emit(state.copyWith(notes: ExtraInput.dirty(value)));
  }

  Future<void> setLatLong(LatLng? latLong) async {
    List<Placemark> placeMarks = await placemarkFromCoordinates(latLong?.latitude ?? 0, latLong?.longitude ?? 0);
    emit(state.copyWith(placeMark: placeMarks[0]));
    if ((latLong?.latitude == null || latLong?.latitude == 0) &&
        (latLong?.longitude == null || latLong?.longitude == 0)) {
      // showErrorMessage(context: context, title: l10n.labelOops, content: 'Please select location again');
      return;
    }
    // if (!isClosed) emit(state.copyWith(selectInfoLatLng: latLong));
    if (!state.countryList.isNullOrEmpty) {
      setLocationData();
    }
  }

  Future<void> setLocationData() async {
    String countryId =
        state.countryList
            ?.firstWhereOrNull((element) => element.name?.toLowerCase() == state.placeMark?.country?.toLowerCase())
            ?.id ??
        '';
    Log.debug('countryId======>$countryId');
     await getStateList(countryId: countryId);
    String stateId = state.states.firstWhereOrNull((element) => element.name?.toLowerCase() == state.placeMark?.administrativeArea?.toLowerCase())?.id ?? '';
    Log.debug('stateId======>$stateId');
    await getCityList(stateId: stateId);
    String cityId = state.cities.firstWhereOrNull((element) => element.name?.toLowerCase() == state.placeMark?.locality?.toLowerCase())?.id ?? '';
    Log.debug('cityId======>$cityId');
  }
  Future<void> submitEntry() async {
    if (state.isNotValid) return;
    if (state.vehicleNumber.value.isEmpty) return;

    /* await handleLoading(
      handler: _loadingHandler,
      emit: emit,
      future: () async {
        final visitorData = GuardData(
          name: state.name.value,
          mobileNumber: state.mobile.value,
          countryCode: state.mobile.phoneDetail.countryCode,
          isoCode: state.mobile.phoneDetail.isoCode,
          purpose: state.purpose.value,
          vehicleType: state.vehicleType.value,
          vehicleNumber: state.vehicleNumber.value,
        );
        await _visitorRepository.submitGuardEntry(visitorData);
        return visitorData;
      },
      onSuccess: (data) => state.copyWith(status: ProgressStatus.success(data)),
      onFailure: (e) => state.copyWith(status: ProgressStatus.failure(e)),
    );*/
  }
}
