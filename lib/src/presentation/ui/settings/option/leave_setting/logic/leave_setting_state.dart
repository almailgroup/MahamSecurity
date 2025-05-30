import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class LeaveSettingState extends Equatable with FormzMixin {
  const LeaveSettingState({
    this.annualPaidLeaveDay = const LeaveInput.pure(),
    this.annualUnpaidLeaveDay = const LeaveInput.pure(),
    this.annualCompOffLeaveDay = const LeaveInput.pure(),
    this.annualFloaterLeaveDay = const LeaveInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.data,
  });

  final LeaveInput annualPaidLeaveDay;
  final LeaveInput annualUnpaidLeaveDay;
  final LeaveInput annualCompOffLeaveDay;
  final LeaveInput annualFloaterLeaveDay;
  final ProgressStatus<bool> status;
  final LeaveData? data;

  @override
  List<Object?> get props => [
    annualPaidLeaveDay,
    annualUnpaidLeaveDay,
    annualCompOffLeaveDay,
    annualFloaterLeaveDay,
    status,
    data,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    annualPaidLeaveDay,
    // annualUnpaidLeaveDay,
    annualCompOffLeaveDay,
    annualFloaterLeaveDay,
  ];

  LeaveSettingState copyWith({
    LeaveInput? annualPaidLeaveDay,
    LeaveInput? annualUnpaidLeaveDay,
    LeaveInput? annualCompOffLeaveDay,
    LeaveInput? annualFloaterLeaveDay,
    ProgressStatus<bool>? status,
    LeaveData? data,
  }) {
    return LeaveSettingState(
      annualPaidLeaveDay: annualPaidLeaveDay ?? this.annualPaidLeaveDay,
      annualUnpaidLeaveDay: annualUnpaidLeaveDay ?? this.annualUnpaidLeaveDay,
      annualCompOffLeaveDay: annualCompOffLeaveDay ?? this.annualCompOffLeaveDay,
      annualFloaterLeaveDay: annualFloaterLeaveDay ?? this.annualFloaterLeaveDay,
      status: status ?? this.status,
      data: data ?? this.data,
    );
  }
}
