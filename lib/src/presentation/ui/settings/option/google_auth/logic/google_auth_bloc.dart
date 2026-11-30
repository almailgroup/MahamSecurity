import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/logic/google_auth_state.dart';

final class GoogleAuthBloc extends BaseBloc<GoogleAuthEvent, GoogleAuthState> {
  GoogleAuthBloc(
    super.initialState, {
    required this.userRepository,
    required this.loadingHandler,
    required this.localStorageService,
  }) {
    on<GoogleAuthEnableRequestSubmitted>(_onEnableRequestSubmitted);
    on<GoogleAuthDisableRequestSubmitted>(_onDisableRequestSubmitted);
    on<GoogleAuthRegenerateRequestSubmitted>(_onRegenerateRequestSubmitted);
  }

  final UserRepository userRepository;
  final LoadingHandler loadingHandler;
  final LocalStorageService localStorageService;

  Future<void> _onRegenerateRequestSubmitted(
    GoogleAuthRegenerateRequestSubmitted event,
    Emitter<GoogleAuthState> emit,
  ) async {
    try {
      final result = await processRequest(
        userRepository.onRegenerateGoogle2faCode,
        loadingHandler: loadingHandler.handleLoading,
      );
      if (result != null) {
        final userData = localStorageService.userData;
        emit(GoogleAuthQrSuccessState(userInfo: userData!.copyWith(google2faSecret: result.secret)));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    } finally {}
  }

  FutureOr<void> _onEnableRequestSubmitted(
    GoogleAuthEnableRequestSubmitted event,
    Emitter<GoogleAuthState> emit,
  ) async {
    final result = await processRequest(
      () => userRepository.check2FAVerification(verificationCode: event.verificationCode),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result != null) {
      emit(const GoogleAuthEnableSuccessState());
    }
  }

  FutureOr<void> _onDisableRequestSubmitted(
    GoogleAuthDisableRequestSubmitted event,
    Emitter<GoogleAuthState> emit,
  ) async {
    final result = await processRequest(
      () => userRepository.check2FAVerification(verificationCode: event.verificationCode),
      loadingHandler: loadingHandler.handleLoading,
    );
    if (result != null) {
      emit(const GoogleAuthDisableSuccessState());
    }
  }
}
