import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/log.dart';
import 'add_site_state.dart';

base class AddSiteCubit extends BaseCubit<AddSiteState> {
  AddSiteCubit({
    this.args,
    required CompanyRepository companyRepository,
    required LoadingHandler loadingHandler,
    required CommonRepository commonRepository,
  }) : _companyRepository = companyRepository,
       _commonRepository = commonRepository,
       _loadingHandler = loadingHandler,
       super(
         AddSiteState(
           args: args,
           email: EmailAddressInput.pure(args?.email),
           name: ExtraTextInput.pure(args?.name),
           address: ExtraInput.pure(args?.address),
           password: const PasswordInput.pure('Test@123'),
           mobile: MobileInput.pure(
             _getCountry(args?.mobile ?? '').mobile ?? '',
             _getCountry(args?.mobile ?? '').country?.phoneDetail,
           ),
           country: ExtraInput.pure(args?.country),
           state: ExtraInput.pure(args?.state),
           city: ExtraInput.pure(args?.city),
         ),
       );

  final AddSiteArgs? args;
  final CompanyRepository _companyRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;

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

  Future<void> onCreateSite() async {
    if (state.isNotValid) return;

    String countryId =
        state.countryList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.country.value.toLowerCase())
            ?.id ??
        '';
    String stateId =
        state.stateList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.state.value.toLowerCase())
            ?.id ??
        '';
    String cityId =
        state.cityList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.city.value.toLowerCase())
            ?.id ??
        '';

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _companyRepository.createSite(
          name: state.name.value,
          password: state.password.value,
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}',
          email: state.email.value,
          city: state.city.value,
          state: state.state.value,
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

  Future<void> onUpdateSite() async {
    if (state.isNotValid) return;

    String countryId =
        state.countryList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.country.value.toLowerCase())
            ?.id ??
        '';
    String stateId =
        state.stateList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.state.value.toLowerCase())
            ?.id ??
        '';
    String cityId =
        state.cityList
            .firstWhereOrNull((element) => element.name?.toLowerCase() == state.city.value.toLowerCase())
            ?.id ??
        '';
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      Log.debug('state.city.value==>${state.city.value}=======${state.state.value}');
      final result = await processRequest(() {
        final hasStates = state.stateList.isNotEmpty;
        final hasCities = state.cityList.isNotEmpty;

        final isStatePlaceholder = state.state.value == 'This country has no state';
        final isCityPlaceholder = state.city.value == 'This state has no city';

        final stateValue = (hasStates && !isStatePlaceholder) ? state.state.value : '';
        final cityValue = (hasCities && !isCityPlaceholder) ? state.city.value : '';

        // final stateIdValue = (hasStates && !isStatePlaceholder) ? stateId : '';
        // final cityIdValue = (hasCities && !isCityPlaceholder) ? cityId : '';

        return _companyRepository.updateSite(
          siteId: args?.siteId ?? '',
          name: state.name.value,
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}',
          email: state.email.value,
          city: cityValue,
          state: stateValue,
          country: state.country.value,
          countryId: countryId,
          address: state.address.value,
          stateId: stateId,
          cityId: cityId,
        );
      }, loadingHandler: _loadingHandler.handleLoading);
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void onNameChanged(String value) {
    emit(state.copyWith(name: ExtraTextInput.dirty(value)));
  }

  void onEmailChanged(String value) {
    emit(state.copyWith(email: EmailAddressInput.dirty(value)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.dirty(value, phoneDetail)));
  }

  void onPasswordChanged(String value) {
    emit(state.copyWith(password: PasswordInput.dirty(value)));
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

  void initializeMobile(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.pure(value, phoneDetail)));
  }

  Future<void> getCountryList() async {
    _loadingHandler.startLoading();
    try {
      final result = await processRequest(
        _commonRepository.getCountryList,
      );
      if (result != null) {
        emit(state.copyWith(countryList: result, stateList: [], cityList: []));
        final selectedCountry = state.country.value.trim();
        if (state.args?.moduleType == AddSiteType.edit.value && selectedCountry.isNotEmpty) {
          getStateList(selectedCountry);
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

  Future<bool> getStateList(String value) async {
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
      );
      if (result != null) {
        emit(state.copyWith(stateList: result, selectedCountryId: countryId));
        Log.debug('state.stateList.isEmpty ${state.stateList.isEmpty}');
        Log.debug('state.countryList.isEmpty ${state.countryList.isEmpty}');

        if (state.stateList.isEmpty && state.countryList.isNotEmpty) {
          Log.debug('state.stateList.isEmpty ${state.stateList.isEmpty}');
          Log.debug('state.countryList.isEmpty ${state.countryList.isEmpty}');
          emit(
            state.copyWith(
              state: const ExtraInput.pure('This country has no state'),
              city: const ExtraInput.pure('This state has no city'),
            ),
          );
        }
        if (state.args?.moduleType == AddSiteType.edit.value &&
            state.state.value.isNotEmpty &&
            state.state.value != 'This country has no state') {
          await getCityList(state.state.value);
        }
        if (result.isEmpty) {
          return true;
        }
      }
    } catch (error, stackTrace) {
      _loadingHandler.stopLoading();
      handleError(error, stackTrace);
    }
    return false;
  }

  Future<void> getCityList(String value) async {
    final stateMatch = state.stateList.firstWhereOrNull(
      (element) => (element.name?.toLowerCase() ?? '') == value.toLowerCase(),
    );

    final stateId = stateMatch?.id ?? '';

    // Don't fetch again if already fetched for same stateId
    if (state.selectedStateId == stateId && state.cityList.isNotEmpty) return;

    try {
      final result = await processRequest(
        () => _commonRepository.getCityList(stateId: stateId),
      );
      if (result != null) {
        emit(state.copyWith(cityList: result, selectedStateId: stateId));
        _loadingHandler.stopLoading();
      }
    } catch (error, stackTrace) {
      _loadingHandler.stopLoading();
      handleError(error, stackTrace);
    }
  }
}
