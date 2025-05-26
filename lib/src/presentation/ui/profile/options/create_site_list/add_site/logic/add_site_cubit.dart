import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';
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
           name: UserNameInput.pure(args?.name),
           address: ExtraInput.pure(args?.address),
           password: PasswordInput.pure(args?.password),
           mobile: MobileInput.pure(args?.mobile ?? ''),
           country: ExtraInput.pure(args?.country),
           state: ExtraInput.pure(args?.state),
           city: ExtraInput.pure(args?.city),
         ),
       );

  final AddSiteArgs? args;
  final CompanyRepository _companyRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;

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
      if (result != null) {
        emit(state.copyWith(status: ProgressStatus.success(result)));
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
      final result = await processRequest(
        () => _companyRepository.updateSite(
          siteId: args?.siteId ?? '',
          name: state.name.value,
          password: state.password.value,
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}',
          email: state.email.value,
          city: state.city.value,
          state: state.state.value,
          country: state.country.value,
          countryId: countryId,
          address: state.address.value,
          stateId: stateId,
          cityId: cityId,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: ProgressStatus.success(result)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void onNameChanged(String value) {
    emit(state.copyWith(name: UserNameInput.dirty(value)));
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
    Log.debug('state.country.value==>${state.country.value}');
    try {
      final result = await processRequest(_commonRepository.getCountryList);
      if (result != null) {
        emit(state.copyWith(countryList: result));
        if (state.args?.moduleType == AddSiteType.edit.value) {
          String countryId =
              state.countryList
                  .firstWhereOrNull((element) => element.name?.toLowerCase() == state.country.value.toLowerCase())
                  ?.id ??
              '';
          Log.debug('countryId==>$countryId');

          getStateList(countryId);
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void onCountyChange() {
    emit(state.copyWith(state: const ExtraInput.pure(null)));
    emit(state.copyWith(city: const ExtraInput.pure(null)));
    emit(state.copyWith(cityList: []));
  }

  Future<void> getStateList(String value) async {
    String countryId =
        state.args?.moduleType == AddSiteType.add.value
            ? (state.countryList.firstWhereOrNull((element) {
                  Log.debug('element.name==>${element.name}======$value');
                  return element.name?.toLowerCase() == value.toLowerCase();
                })?.id ??
                '')
            : (state.countryList.firstWhereOrNull((element) {
                  Log.debug('element.name==>${element.id}======$value');
                  return element.id?.toLowerCase() == value.toLowerCase();
                })?.id ??
                '');
    try {
      final result = await processRequest(
        () => _commonRepository.getStateList(countryId: countryId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(stateList: result));
        if (state.args?.moduleType == AddSiteType.edit.value) {
          String stateId =
              state.stateList
                  .firstWhereOrNull((element) => element.name?.toLowerCase() == state.state.value.toLowerCase())
                  ?.id ??
              '';
          getCityList(stateId);
        }
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getCityList(String value) async {
    String stateId =
        state.args?.moduleType == AddSiteType.add.value
            ? (state.stateList.firstWhereOrNull((element) => element.name?.toLowerCase() == value.toLowerCase())?.id ??
                '')
            : (state.stateList.firstWhereOrNull((element) => element.id?.toLowerCase() == value.toLowerCase())?.id ??
                '');
    try {
      final result = await processRequest(
        () => _commonRepository.getCityList(stateId: stateId),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(cityList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
