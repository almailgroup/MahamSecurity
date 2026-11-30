import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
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
           radius: RadiusInput.pure(args?.radius?.toString()),
           latLng: args?.latLng,
           fullAddress: ExtraInput.pure(args?.displayAddress),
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
    String? stateId = state.stateList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.state.value.toLowerCase())
        ?.id;
    String? cityId = state.cityList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.city.value.toLowerCase())
        ?.id;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _companyRepository.createSite(
          name: state.name.value.trim(),
          password: state.password.value.trim(),
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim(),
          email: state.email.value.trim(),
          city: state.city.value != 'This state has no city' ? state.city.value.trim() : null,
          state: state.state.value != 'This country has no state' ? state.state.value.trim() : null,
          country: state.country.value.trim(),
          countryId: countryId,
          address: state.address.value.trim(),
          cityId: cityId,
          stateId: stateId,
          radius: double.tryParse(state.radius.value),
          latitude: state.latLng?.latitude,
          longitude: state.latLng?.longitude,
          displayAddress: state.fullAddress.value,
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
    String? stateId = state.stateList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.state.value.toLowerCase())
        ?.id;
    String? cityId = state.cityList
        .firstWhereOrNull((element) => element.name?.toLowerCase() == state.city.value.toLowerCase())
        ?.id;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(() {
        return _companyRepository.updateSite(
          siteId: args?.siteId ?? '',
          name: state.name.value.trim(),
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim(),
          email: state.email.value.trim(),
          city: state.city.value != 'This state has no city' ? state.city.value.trim() : null,
          state: state.state.value != 'This country has no state' ? state.state.value.trim() : null,
          country: state.country.value.trim(),
          countryId: countryId,
          address: state.address.value.trim(),
          stateId: stateId,
          cityId: cityId,
          radius: double.tryParse(state.radius.value),
          latitude: state.latLng?.latitude,
          longitude: state.latLng?.longitude,
          displayAddress: state.fullAddress.value,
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

  void onRadiusChanged(String value) {
    emit(state.copyWith(radius: RadiusInput.dirty(value)));
  }

  void initializeMobile(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.pure(value, phoneDetail)));
  }

  Future<void> getCountryList() async {
    _loadingHandler.startLoading();
    try {
      final result = await processRequest(_commonRepository.getCountryList);
      if (result != null) {
        emit(state.copyWith(countryList: result, stateList: [], cityList: []));
        final selectedCountry = state.country.value.trim();
        if (state.args?.moduleType == AddSiteType.edit.value && selectedCountry.isNotEmpty) {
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

        if (state.args?.moduleType == FormActionType.add.value) {
          _loadingHandler.stopLoading();
        }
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

  void onLocationChanged(String fullAddress, LatLng latLng) {
    emit(state.copyWith(fullAddress: ExtraInput.pure(fullAddress), latLng: latLng));
  }
}
