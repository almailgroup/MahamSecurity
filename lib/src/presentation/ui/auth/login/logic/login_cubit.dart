import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/validator.dart';

import 'login_state.dart';

base class LoginCubit extends BaseCubit<LoginState> {
  LoginCubit({required AuthRepository authRepository, required LoadingHandler loadingHandler})
    : _authRepository = authRepository,
      _loadingHandler = loadingHandler,
      super(const LoginState());

  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;

  void onEmailAddressChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(emailMobileInput: EmailMobileInput.dirty(value, phoneDetail)));
  }

  void onPasswordChanged(String value) {
    emit(state.copyWith(passwordInput: UserPasswordInput.dirty(value)));
  }

  Future<void> onContinue() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(() {
        if (isOnlyDigit(state.emailMobileInput.value.trim())) {
          return _authRepository.login(
            type: LoginType.mobile.value,
            mobile: '+${state.emailMobileInput.phoneDetail?.code} ${state.emailMobileInput.value}',
            password: state.passwordInput.value,
          );
        } else {
          return _authRepository.login(
            type: LoginType.email.value,
            emailAddress: state.emailMobileInput.value,
            password: state.passwordInput.value,
          );
        }
      }, loadingHandler: _loadingHandler.handleLoading);
      if (result != null) {
        if (result.userType == UserType.company.value ||
            result.userType == UserType.supervisor.value ||
            result.userType == UserType.guard.value) {
          emit(state.copyWith(status: ProgressStatus.success(result)));
        } else {
          emit(
            state.copyWith(status: ProgressStatus.failed(AppLocalizations.current.thisUserHasNotLoggedInThroughTheApp)),
          );
        }
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      Log.debug('error===>$error=======$stackTrace');
      handleError(error, stackTrace);
    }
  }
}
