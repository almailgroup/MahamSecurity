import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/email_mobile.dart';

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
  }
}
