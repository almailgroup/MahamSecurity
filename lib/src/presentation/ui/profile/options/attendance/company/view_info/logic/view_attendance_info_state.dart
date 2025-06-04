import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class ViewAttendanceInfoState extends Equatable with FormzMixin {
  final ExtraInput checkInOutTime;
  final ProgressStatus<bool> status;

  const ViewAttendanceInfoState({
    this.checkInOutTime = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
  });

  @override
  List<FormzInput<Object, Object?>> get inputs => [checkInOutTime];

  @override
  List<Object?> get props => [checkInOutTime, status];

  ViewAttendanceInfoState copyWith({ExtraInput? checkInOutTime, ProgressStatus<bool>? status}) {
    return ViewAttendanceInfoState(
      checkInOutTime: checkInOutTime ?? this.checkInOutTime,
      status: status ?? this.status,
    );
  }
}
