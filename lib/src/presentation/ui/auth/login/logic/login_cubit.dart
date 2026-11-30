import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/validator.dart';

import 'login_state.dart';

base class LoginCubit extends BaseCubit<LoginState> {
  LoginCubit({
    required AuthRepository authRepository,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
  }) : _authRepository = authRepository,
       _userRepository = userRepository,
       _loadingHandler = loadingHandler,
       super(const LoginState());

  final AuthRepository _authRepository;
  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;

  void onEmailAddressChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(emailMobileInput: EmailMobileInput.dirty(value, phoneDetail)));
  }

  void onPasswordChanged(String value) {
    emit(state.copyWith(passwordInput: UserPasswordInput.dirty(value)));
  }

  Future<UserData?> _resolveLoggedInUser(AuthSuccessResponse? authResponse) async {
    if (authResponse == null) return null;

    final loginUser = authResponse.user;
    if (loginUser == null) return null;

    if (!UserType.allowsMobileAppLogin(loginUser.userType)) {
      return loginUser;
    }

    await _userRepository.getProfile();
    final profileUser = _userRepository.getCurrentUser();
    final resolvedUserType = profileUser?.userType ?? loginUser.userType;

    if (profileUser == null) {
      return loginUser;
    }

    if (profileUser.userType == null && loginUser.userType != null) {
      final mergedUser = profileUser.copyWith(userType: loginUser.userType);
      _userRepository.setUserData(mergedUser);
      return mergedUser;
    }

    return profileUser.copyWith(userType: resolvedUserType);
  }

  Future<void> onContinue() async {
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(() async {
        final mobile = isOnlyDigit(state.emailMobileInput.value.trim());
        final authResponse = mobile
            ? await _authRepository.login(
                type: LoginType.mobile.value,
                mobile: '+${state.emailMobileInput.phoneDetail?.code} ${state.emailMobileInput.value}',
                password: state.passwordInput.value,
              )
            : await _authRepository.login(
                type: LoginType.email.value,
                emailAddress: state.emailMobileInput.value.trim(),
                password: state.passwordInput.value,
              );

        if (authResponse?.message == '2fa_enable') {
          emit(state.copyWith(status: const ProgressStatus.success(UserData(google2faStatus: 1))));
          return null;
        }

        return _resolveLoggedInUser(authResponse);
      }, loadingHandler: _loadingHandler.handleLoading);

      if (result == null) return;

      if (UserType.allowsMobileAppLogin(result.userType)) {
        emit(state.copyWith(status: ProgressStatus.success(result)));
      } else {
        emit(
          state.copyWith(status: ProgressStatus.failed(AppLocalizations.current.thisUserHasNotLoggedInThroughTheApp)),
        );
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> google2faLoginVerify({
    required String otp,
    EmailMobileInput? emailMobile,
    required String password,
  }) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(() async {
        final mobile = isOnlyDigit(emailMobile?.value.trim() ?? '');
        final authResponse = mobile
            ? await _authRepository.google2faLogin(
                type: LoginType.mobile.value,
                mobile: '+${emailMobile?.phoneDetail?.code} ${emailMobile?.value}',
                password: password,
                otp: otp,
              )
            : await _authRepository.google2faLogin(
                type: LoginType.email.value,
                emailAddress: emailMobile?.value.trim(),
                password: password,
                otp: otp,
              );

        return _resolveLoggedInUser(authResponse);
      }, loadingHandler: _loadingHandler.handleLoading);

      if (result == null) return;

      if (UserType.allowsMobileAppLogin(result.userType)) {
        emit(state.copyWith(status: ProgressStatus.success(result)));
      } else {
        emit(
          state.copyWith(status: ProgressStatus.failed(AppLocalizations.current.thisUserHasNotLoggedInThroughTheApp)),
        );
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
