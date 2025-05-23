import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';
import 'add_site_state.dart';

base class AddSiteCubit extends BaseCubit<AddSiteState> {
  AddSiteCubit({this.args, required CompanyRepository companyRepository, required LoadingHandler loadingHandler})
    : _companyRepository = companyRepository,
      _loadingHandler = loadingHandler,
      super(
        AddSiteState(
          args: args,
          email: EmailAddressInput.pure(args?.email),
          name: UserNameInput.pure(args?.name),
          address: ExtraInput.pure(args?.address),
          password: PasswordInput.pure(args?.password),
          mobile: MobileInput.pure(args?.mobile ?? ''),
        ),
      );
  final AddSiteArgs? args;
  final CompanyRepository _companyRepository;
  final LoadingHandler _loadingHandler;

  Future<void> onCreateSite() async {
    // if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _companyRepository.createSite(
          name: state.name.value,
          password: state.password.value,
          mobile: state.mobile.value,
          email: state.email.value,
          street: 'Amroli',
          city: 'Surat',
          state: 'Gujarat',
          country: 'India',
          zipcode: '394107',
          countryId: '',
          coordinates: [],
          address: state.address.value,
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
    // if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _companyRepository.updateSite(
          siteId: args?.siteId ?? '',
          name: state.name.value,
          password: state.password.value,
          mobile: state.mobile.value,
          email: state.email.value,
          street: 'Amroli',
          city: 'Surat',
          state: 'Gujarat',
          country: 'India',
          zipcode: '394107',
          countryId: '',
          coordinates: [],
          address: state.address.value,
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
}
