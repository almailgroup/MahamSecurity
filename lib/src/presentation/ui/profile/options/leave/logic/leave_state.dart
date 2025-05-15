import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';

import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class LeaveState extends Equatable with FormzMixin {
  const LeaveState({
    this.leaveType = const ExtraInput.pure(),
    this.note = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.startDate = const ExtraInput.pure(),
    this.endDate = const ExtraInput.pure(),
  });

  final ExtraInput leaveType;
  final ExtraInput note;
  final ExtraInput startDate;
  final ExtraInput endDate;
  final ProgressStatus<VisitorData> status;

  @override
  List<Object?> get props => [leaveType, note, status, startDate, endDate];

  @override
  List<FormzInput<Object, Object?>> get inputs => [leaveType, note, startDate, endDate];

  LeaveState copyWith({
    ExtraInput? leaveType,
    ExtraInput? note,
    ExtraInput? startDate,
    ExtraInput? endDate,
    ProgressStatus<VisitorData>? status,
  }) {
    return LeaveState(
      leaveType: leaveType ?? this.leaveType,
      note: note ?? this.note,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      status: status ?? this.status,
    );
  }
}
