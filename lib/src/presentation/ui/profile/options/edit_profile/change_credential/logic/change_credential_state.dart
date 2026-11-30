import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';

/// Steps in the change-credential flow.
enum ChangeCredentialStep {
  /// Verifying OTP sent to the OLD credential (verifyType = 2).
  verifyOld,

  /// Entering the new email / mobile value.
  enterNew,

  /// Verifying OTP sent to the NEW credential (verifyType = 3).
  verifyNew,
}

class ChangeCredentialState extends Equatable {
  const ChangeCredentialState({
    required this.credentialType,
    this.step = ChangeCredentialStep.verifyOld,
    this.oldCredToken = '',
    this.newCredToken = '',
    this.newValue = '',
    this.otpCode = '',
    this.remainingDuration = const Duration(seconds: 60),
    this.status = const ProgressStatus.initial(),
    this.verifiedToken,
  });

  /// 1 = Mobile, 2 = Email
  final int credentialType;
  final ChangeCredentialStep step;

  /// Token returned from send-otp-old-cred / verify-otp (old).
  final String oldCredToken;

  /// Token returned from change-credential (used for new-cred OTP).
  final String newCredToken;

  /// The new email or mobile the user typed.
  final String newValue;

  /// Current OTP digits the user entered.
  final String otpCode;

  final Duration remainingDuration;
  final ProgressStatus<void> status;

  /// Final token returned by verify-otp (verifyType=3). Passed back to
  /// EditProfile so it can be sent with update-personal-profile.
  final String? verifiedToken;

  bool get isMobile => credentialType == 1;

  @override
  List<Object?> get props => [
        credentialType,
        step,
        oldCredToken,
        newCredToken,
        newValue,
        otpCode,
        remainingDuration,
        status,
        verifiedToken,
      ];

  ChangeCredentialState copyWith({
    int? credentialType,
    ChangeCredentialStep? step,
    String? oldCredToken,
    String? newCredToken,
    String? newValue,
    String? otpCode,
    Duration? remainingDuration,
    ProgressStatus<void>? status,
    String? verifiedToken,
  }) {
    return ChangeCredentialState(
      credentialType: credentialType ?? this.credentialType,
      step: step ?? this.step,
      oldCredToken: oldCredToken ?? this.oldCredToken,
      newCredToken: newCredToken ?? this.newCredToken,
      newValue: newValue ?? this.newValue,
      otpCode: otpCode ?? this.otpCode,
      remainingDuration: remainingDuration ?? this.remainingDuration,
      status: status ?? this.status,
      verifiedToken: verifiedToken ?? this.verifiedToken,
    );
  }
}
