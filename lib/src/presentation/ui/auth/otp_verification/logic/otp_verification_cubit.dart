import 'dart:async';

import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

import 'otp_verification_state.dart';

base class OtpVerificationCubit extends BaseCubit<OtpVerificationState> {
  OtpVerificationCubit({
    required AuthRepository authRepository,
    required LoadingHandler loadingHandler,
    required this.verificationToken,
    required this.emailAddressORMobile,
    required this.resetByMobile,
  }) : _authRepository = authRepository,
       _loadingHandler = loadingHandler,
       super(OtpVerificationState(emailAddressORMobile: emailAddressORMobile, resetByMobile: resetByMobile)) {
    _startTimer();
  }

  String verificationToken;
  String emailAddressORMobile;
  bool resetByMobile;
  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;
  Timer? _timer;

  @override
  Future<void> close() {
    _timer?.cancel();
    return super.close();
  }

  void _startTimer() {
    Duration duration = const Duration(seconds: 60);
    _updateTimer(duration);
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      duration = duration - const Duration(seconds: 1);
      _updateTimer(duration);
      if (duration == Duration.zero) timer.cancel();
    });
  }

  void _updateTimer(Duration duration) {
    emit(state.copyWith(remainingDuration: duration));
  }

  void onOtpCodeChanged(String value) {
    emit(state.copyWith(otpCodeInput: OtpCodeInput.dirty(value)));
  }

  Future<void> resendOtpCode() async {
    _startTimer();
  }

  Future<void> onContinue() async {
    if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    Future<void>.delayed(const Duration(seconds: 2));
    emit(state.copyWith(status: ProgressStatus.success(OtpVerificationStatusData.token('s'))));
  }
}
