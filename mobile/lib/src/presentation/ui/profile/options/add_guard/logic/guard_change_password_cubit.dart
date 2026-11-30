import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'guard_change_password_state.dart';

base class GuardChangePasswordCubit extends BaseCubit<GuardChangePasswordState> {
  GuardChangePasswordCubit({
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
    required String userId,
  }) : _userRepository = userRepository,
       _loadingHandler = loadingHandler,
       _userId = userId,
       super(const GuardChangePasswordState());

  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;
  final String _userId;

  void onNewPasswordChanged(String value) {
    emit(state.copyWith(newPasswordInput: PasswordInput.dirty(value)));
  }

  void onConfirmPasswordChanged(String value) {
    emit(state.copyWith(confirmPasswordInput: ConfirmPasswordInput.dirty(value)));
  }

  Future<void> onSubmit() async {
    if (!state.canSubmit) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _userRepository.resetUserPassword(
          userId: _userId,
          newPassword: state.newPasswordInput.value,
          confirmPassword: state.confirmPasswordInput.value,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      } else {
        emit(state.copyWith(status: const ProgressStatus.initial()));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
