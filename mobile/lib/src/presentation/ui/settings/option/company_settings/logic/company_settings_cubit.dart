import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'company_settings_state.dart';

base class CompanySettingsCubit extends BaseCubit<CompanySettingsState> {
  CompanySettingsCubit({
    required CompanyRepository companyRepository,
    required CommonRepository commonRepository,
    required UserRepository userRepository,
    required AmazonRepository amazonRepository,
    required LoadingHandler loadingHandler,
  }) : _companyRepository = companyRepository,
       _commonRepository = commonRepository,
       _userRepository = userRepository,
       _amazonRepository = amazonRepository,
       _loadingHandler = loadingHandler,
       super(CompanySettingsState());

  final CompanyRepository _companyRepository;
  final CommonRepository _commonRepository;
  final UserRepository _userRepository;
  final AmazonRepository _amazonRepository;
  final LoadingHandler _loadingHandler;

  void onNameChanged(String value) {
    emit(state.copyWith(name: ExtraTextInput.dirty(value)));
  }

  void onAddressChanged(String value) {
    emit(state.copyWith(address: ExtraInput.dirty(value)));
  }

  void onCountryChanged(String value) {
    emit(state.copyWith(country: ExtraInput.dirty(value)));
  }

  void onStateChanged(String value) {
    emit(state.copyWith(state: ExtraInput.dirty(value)));
  }

  void onCityChanged(String value) {
    emit(state.copyWith(city: ExtraInput.dirty(value)));
  }

  void onZipCodeChanged(String value) {
    emit(state.copyWith(zipCode: ExtraInput.dirty(value)));
  }

  void onTimezoneChanged(String value) {
    emit(state.copyWith(timezone: ExtraInput.dirty(value)));
  }

  void onCountryChangeClearData() {
    emit(
      state.copyWith(
        state: const ExtraInput.pure(null),
        city: const ExtraInput.pure(null),
        cityList: [],
        stateList: [],
      ),
    );
  }

  void onStateChangeClearData() {
    emit(state.copyWith(city: const ExtraInput.pure(null), cityList: []));
  }

  Future<void> getCountryList() async {
    _loadingHandler.startLoading();
    try {
      final result = await processRequest(_commonRepository.getCountryList);
      if (result != null) {
        emit(state.copyWith(countryList: result, stateList: [], cityList: []));
        if (!state.country.value.isNullOrEmpty) {
          final selectedCountry = state.country.value.trim();
          getStateList(selectedCountry);
        } else {
          _loadingHandler.stopLoading();
        }
      }
    } catch (error, stackTrace) {
      _loadingHandler.stopLoading();
      handleError(error, stackTrace);
    }
  }

  Future<void> getCompanyProfile() async {
    try {
      final result = await processRequest(
        _companyRepository.getCompanyProfile,
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        onNameChanged(result.companyName);
        onAddressChanged(result.address?.fullAddress ?? '');
        onCountryChanged(result.address?.country ?? '');
        onStateChanged(result.address?.state ?? '');
        onCityChanged(result.address?.city ?? '');
        onZipCodeChanged(result.address?.zipCode ?? '');
        onTimezoneChanged(result.attendanceTimezone ?? '');
        emit(
          state.copyWith(
            selectedCountryId: result.countryId,
            selectedStateId: result.stateId,
            selectImage: result.logo,
          ),
        );
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {}
  }

  Future<void> onCreateCompanyProfile() async {
    if (state.isNotValid) return;

    String countryId =
        state.countryList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.country.value.toLowerCase())
            ?.id ??
        '';
    String? stateId = state.stateList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.state.value.toLowerCase())
        ?.id;
    String? cityId = state.cityList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.city.value.toLowerCase())
        ?.id;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    if (state.selectImage != null && state.selectImage != '') {
      final uploadList = state.selectImage.runtimeType != String;
      if (uploadList) {
        final data = state.selectImage as PlatformFile;
        await uploadCompanyLogo(data.path);
      }
    }

    try {
      final result = await processRequest(
        () => _companyRepository.createCompanyProfile(
          name: state.name.value.trim(),
          zipCode: state.zipCode.value.trim(),
          city: state.city.value != 'This state has no city' ? state.city.value : null,
          state: state.state.value != 'This country has no state' ? state.state.value : null,
          country: state.country.value,
          countryId: countryId,
          address: state.address.value.trim(),
          cityId: cityId,
          stateId: stateId,
          attendanceTimezone: state.timezone.value,
          logo: state.companyLogo.isNullOrEmpty ? '' : state.companyLogo?.first.filename,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<bool> getStateList(String value, {bool isLoading = false}) async {
    final country = state.countryList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final countryId = country?.id ?? '';

    // Don't fetch again if already fetched for same countryId
    if (state.selectedCountryId == countryId && state.stateList.isNotEmpty) {
      return false;
    }

    try {
      final result = await processRequest(
        () => _commonRepository.getStateList(countryId: countryId),
        loadingHandler: (loading) => _loadingHandler.handleLoading(isLoading),
      );
      if (result != null) {
        emit(state.copyWith(stateList: result, selectedCountryId: countryId));
        if (state.stateList.isEmpty && state.countryList.isNotEmpty) {
          emit(
            state.copyWith(
              state: const ExtraInput.pure('This country has no state'),
              city: const ExtraInput.pure('This state has no city'),
            ),
          );
        }
        if (!state.state.value.isNullOrEmpty && state.state.value != 'This country has no state') {
          await getCityList(state.state.value);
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

  Future<bool> getCityList(String value, {bool isLoading = false}) async {
    final stateMatch = state.stateList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final stateId = stateMatch?.id ?? '';

    // Don't fetch again if already fetched for same stateId
    if (state.selectedStateId == stateId && state.cityList.isNotEmpty) return false;

    try {
      final result = await processRequest(
        () => _commonRepository.getCityList(stateId: stateId),
        loadingHandler: (loading) => _loadingHandler.handleLoading(isLoading),
      );
      if (result != null) {
        emit(state.copyWith(cityList: result, selectedStateId: stateId));
        if (result.isEmpty) {
          emit(state.copyWith(city: const ExtraInput.pure('This state has no city')));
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

  void addToFiles(dynamic path) {
    emit(state.copyWith(selectImage: path));
  }

  void removeFile(int index) {
    final photoList = state.selectImage;
    if (photoList is String) {
      emit(state.copyWith(removeSelectImage: photoList));
    }
    emit(state.copyWith(selectImage: ''));
  }

  Future<void> uploadCompanyLogo(String? path) async {
    try {
      if (path == null) return;
      final result = await processRequest(
        () => _amazonRepository.uploadUserImagesToS3(folderType: 'logo', images: [XFile(path)]),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null && result.isNotEmpty) {
        emit(state.copyWith(companyLogo: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> removeMultipleFile() async {
    if (state.removeSelectImage.isNullOrEmpty) return;
    await _userRepository.removeFile([state.removeSelectImage!]);
    if (!isClosed) emit(state.copyWith(removeSelectImage: ''));
  }
}
