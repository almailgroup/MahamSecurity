import 'package:common_extensions/common_extensions.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'company_settings_state.dart';

base class CompanySettingsCubit extends BaseCubit<CompanySettingsState> {
  CompanySettingsCubit({
    required CompanyRepository companyRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
  }) : _companyRepository = companyRepository,
       _commonRepository = commonRepository,
       _loadingHandler = loadingHandler,
       super(CompanySettingsState());

  final CompanyRepository _companyRepository;
  final CommonRepository _commonRepository;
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
        emit(state.copyWith(selectedCountryId: result.countryId, selectedStateId: result.stateId));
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
    try {
      final result = await processRequest(
        () => _companyRepository.createCompanyProfile(
          name: state.name.value,
          zipCode: state.zipCode.value,
          city: state.city.value != 'This state has no city' ? state.city.value : null,
          state: state.state.value != 'This country has no state' ? state.state.value : null,
          country: state.country.value,
          countryId: countryId,
          address: state.address.value,
          cityId: cityId,
          stateId: stateId,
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
}
