import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:cross_file/cross_file.dart';
import 'package:geocoding/geocoding.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';
import 'package:security_saas/src/utils/log.dart';

base class GuardEntryCubit extends BaseCubit<GuardEntryState> {
  GuardEntryCubit({
    this.args,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
    required GuardRepository guardRepository,
  }) : _loadingHandler = loadingHandler,
       _userRepository = userRepository,
       _guardRepository = guardRepository,
       super(GuardEntryState(args: args));

  final GuardResponseData? args;
  final UserRepository _userRepository;
  final GuardRepository _guardRepository;

  final LoadingHandler _loadingHandler;

  Future<List<GuardType>> fetchGuardTypeData(int page) async {
    return await _guardRepository.getGuardType(page: page);
  }

  Future<void> getGuardTypeData() async {
    try {
      final result = await processRequest(_guardRepository.getGuardType);
      if (result != null) {
        emit(state.copyWith(guardTypeList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> uploadGuardDocuments(List<dynamic> paths) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      /*final result = await processRequest(
        () => _userRepository.uploadMultipleFiles(files: paths, type: 'document'),
        loadingHandler: _loadingHandler.handleLoading,
      );*/
      final result = await processRequest(
        () => _userRepository.uploadFiles(upload: XFile((paths[0].path ?? '').toString()), type: 'document'),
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

  void addToFiles(List<dynamic> paths) {
    if (state.filePathList.isNotEmpty) {
      emit(state.copyWith(filePathList: List.from(state.filePathList)..addAll(paths)));
    } else {
      emit(state.copyWith(filePathList: paths));
    }
  }

  void removeFile(int index) {
    emit(state.copyWith(filePathList: List.from(state.filePathList)..removeAt(index)));
  }

  void onFirstNameChanged(String value) {
    emit(state.copyWith(fullName: UserNameInput.dirty(value)));
  }

  /* void onLocationChanged(String value) {
    emit(state.copyWith(location: ExtraInput.dirty(value)));
  }*/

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
    //await getStateList(countryId: countryId);
    String stateId =
        state.states
            .firstWhereOrNull(
              (element) => element.name?.toLowerCase() == state.placeMark?.administrativeArea?.toLowerCase(),
            )
            ?.id ??
        '';
    Log.debug('stateId======>$stateId');
    // await getCityList(stateId: stateId);
    String cityId =
        state.cities
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.placeMark?.locality?.toLowerCase())
            ?.id ??
        '';
    Log.debug('cityId======>$cityId');
  }

  Future<void> submitEntry() async {
    if (state.isNotValid) return;
    final guardType = state.guardTypeList.where((e) => e.title == state.guardType.value).map((e) => e.id).firstOrNull;
    emit(state.copyWith(status: const ProgressStatus.processing()));

    Log.debug('Full Name: ${state.fullName.value}');
    Log.debug('Email: ${state.emailAddress.value}');
    Log.debug('Mobile: ${state.mobile.value}');
    Log.debug('Password: ${state.password.value}');
    Log.debug('Gender: ${state.gender.value}');
    Log.debug('Date of Birth: ${state.dateOfBirth.value}');
    Log.debug('Height: ${state.height.value}');
    Log.debug('Weight: ${state.weight.value}');
    Log.debug('Notes: ${state.notes.value}');
    Log.debug('Join Date: ${state.joinDate.value}');

    // Guard Type processing
    Log.debug('Guard Type List Length: ${state.guardTypeList.length}');
    Log.debug('Guard Type List: ${state.guardTypeList.map((e) => 'id: ${e.id}, title: ${e.title}').toList()}');
    Log.debug('Guard Type : $guardType');

    if (state.filePathList.isNotEmpty) {
      Log.debug('File path list ${state.filePathList}');
      Log.debug((state.filePathList[0].path ?? '').toString());
      // uploadGuardDocuments(state.filePathList);
    }

    try {
      final result = await processRequest(() {
        return _guardRepository.addGuard(
          name: state.fullName.value,
          email: state.emailAddress.value,
          mobile: state.mobile.value,
          password: state.password.value,
          gender: state.gender.value.toLowerCase(),
          dateOfBirth: state.dateOfBirth.value,
          height: state.height.value,
          weight: state.weight.value,
          guardDocument: state.guardDocuments,
          notes: state.notes.value,
          joinDate: state.joinDate.value,
          guardType: guardType.toString(),
          street: '45 Lakeview Road',
          city: 'Chicago',
          state: 'IL',
          country: 'USA',
          zipcode: '60601',
          address: '45 Lakeview Road, Chicago, IL 60601',
          countryId: '6822f703a51c15613c0f040f',
          stateID: '6822f706a51c15613c0f0606',
          cityId: '6822f730a51c15613c0f2dc1',

          coordinates: [],
          // guardType: state.guardType,
        );
      }, loadingHandler: _loadingHandler.handleLoading);
      if (result ?? false) {
        emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
