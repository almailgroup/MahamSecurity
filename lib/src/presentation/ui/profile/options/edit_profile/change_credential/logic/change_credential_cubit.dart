import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';

import 'change_credential_state.dart';

base class ChangeCredentialCubit extends BaseCubit<ChangeCredentialState> {
  ChangeCredentialCubit({
    required AuthRepository authRepository,
    required LoadingHandler loadingHandler,
    required int credentialType,
    required String oldCredToken,
  }) : _authRepository = authRepository,
       _loadingHandler = loadingHandler,
       super(
         ChangeCredentialState(
           credentialType: credentialType,
           oldCredToken: oldCredToken,
           step: ChangeCredentialStep.verifyOld,
         ),
       ) {
    _startTimer();
  }

  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;
  Timer? _timer;

  @override
  Future<void> close() {
    _timer?.cancel();
    return super.close();
  }

  // ─── Timer ───────────────────────────────────────────────────────────────

  void _startTimer() {
    _timer?.cancel();
    var duration = const Duration(seconds: 60);
    emit(state.copyWith(remainingDuration: duration));
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      duration -= const Duration(seconds: 1);
      emit(state.copyWith(remainingDuration: duration));
      if (duration == Duration.zero) t.cancel();
    });
  }

  // ─── OTP input ───────────────────────────────────────────────────────────

  void onOtpChanged(String value) {
    emit(state.copyWith(otpCode: value));
  }

  void onNewValueChanged(String value) {
    emit(state.copyWith(newValue: value));
  }

  // ─── Step 1 → 2: Verify OLD credential OTP ───────────────────────────────

  Future<void> verifyOldCredentialOtp(BuildContext context) async {
    if (state.otpCode.length < 4) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();

      final token = await processRequest(
        () => _authRepository.verifyForgotPasswordOtp(
          otpCode: state.otpCode,
          token: state.oldCredToken,
          verifyType: 2,
          // VERIFY_OLD_CREDS
          type: state.credentialType,
          loginUserType: userData?.userType,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (token != null) {
        _timer?.cancel();
        emit(
          state.copyWith(
            status: const ProgressStatus.initial(),
            oldCredToken: token,
            otpCode: '',
            step: ChangeCredentialStep.enterNew,
          ),
        );
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> resendOldCredOtp() async {
    try {
      final token = await processRequest(
        () => _authRepository.resendOtp(token: state.oldCredToken, type: state.credentialType),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (token != null) {
        emit(state.copyWith(oldCredToken: token, otpCode: ''));
        _startTimer();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  // ─── Step 2 → 3: Submit new credential ───────────────────────────────────

  Future<void> submitNewCredential() async {
    if (state.newValue.trim().isEmpty) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final token = await processRequest(
        () => _authRepository.changeCredential(
          type: state.credentialType,
          token: state.oldCredToken,
          mobile: state.isMobile ? state.newValue.trim() : null,
          email: !state.isMobile ? state.newValue.trim() : null,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (token != null) {
        emit(
          state.copyWith(
            status: const ProgressStatus.initial(),
            newCredToken: token,
            otpCode: '',
            step: ChangeCredentialStep.verifyNew,
          ),
        );
        _startTimer();
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  // ─── Step 3 → Done: Verify NEW credential OTP ────────────────────────────

  Future<void> verifyNewCredentialOtp(BuildContext context) async {
    if (state.otpCode.length < 4) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
      final verifiedToken = await processRequest(
        () => _authRepository.verifyForgotPasswordOtp(
          otpCode: state.otpCode,
          token: state.newCredToken,
          verifyType: 3,
          // VERIFY_NEW_CREDS
          type: state.credentialType,
          loginUserType: userData?.userType,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (verifiedToken != null) {
        emit(state.copyWith(verifiedToken: verifiedToken, status: const ProgressStatus.success(null)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> resendNewCredOtp() async {
    try {
      final token = await processRequest(
        () => _authRepository.resendOtp(token: state.newCredToken, type: state.credentialType),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (token != null) {
        emit(state.copyWith(newCredToken: token, otpCode: ''));
        _startTimer();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
