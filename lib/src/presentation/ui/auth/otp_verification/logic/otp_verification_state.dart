import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

enum OtpVerificationType { passwordReset, register }

class OtpVerificationStatusData {
  final String? token;
  final UserData? userData;

  OtpVerificationStatusData({this.userData, this.token});

  OtpVerificationStatusData.userData(this.userData) : token = null;

  OtpVerificationStatusData.token(this.token) : userData = null;
}

class OtpVerificationState extends Equatable with FormzMixin {
  const OtpVerificationState({
    required this.emailAddressORMobile,
    required this.resetByMobile,
    this.otpCodeInput = const OtpCodeInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.remainingDuration = const Duration(seconds: 60),
  });

  final String emailAddressORMobile;
  final bool resetByMobile;
  final OtpCodeInput otpCodeInput;
  final ProgressStatus<OtpVerificationStatusData> status;
  final Duration remainingDuration;

  @override
  List<Object?> get props => [emailAddressORMobile,resetByMobile, otpCodeInput, status, remainingDuration];

  @override
  List<FormzInput<Object, Object>> get inputs => [otpCodeInput];

  OtpVerificationState copyWith({
    String? emailAddressORMobile,
    bool? resetByMobile,
    OtpCodeInput? otpCodeInput,
    ProgressStatus<OtpVerificationStatusData>? status,
    Duration? remainingDuration,
  }) {
    return OtpVerificationState(
      emailAddressORMobile: emailAddressORMobile ?? this.emailAddressORMobile,
      resetByMobile: resetByMobile ?? this.resetByMobile,
      otpCodeInput: otpCodeInput ?? this.otpCodeInput,
      status: status ?? this.status,
      remainingDuration: remainingDuration ?? this.remainingDuration,
    );
  }
}
