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
    this.fromCustomHalfDay = '',
    this.toCustomHalfDay = '',
    this.selectedIndex = 0,
    this.leaveDaysCount = 0.0,
    this.isCustom = false,
  });

  final ExtraInput leaveType;
  final ExtraInput note;
  final ExtraInput startDate;
  final ExtraInput endDate;
  final String fromCustomHalfDay;
  final String toCustomHalfDay;
  final int selectedIndex;
  final double leaveDaysCount;
  final bool isCustom;
  final ProgressStatus<VisitorData> status;

  @override
  List<Object?> get props => [
    leaveType,
    note,
    status,
    startDate,
    endDate,
    selectedIndex,
    isCustom,
    leaveDaysCount,
    fromCustomHalfDay,
    toCustomHalfDay,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [leaveType, note, startDate, endDate];

  LeaveState copyWith({
    ExtraInput? leaveType,
    ExtraInput? note,
    ExtraInput? startDate,
    ExtraInput? endDate,
    String? fromCustomHalfDay,
    String? toCustomHalfDay,
    int? selectedIndex,
    double? leaveDaysCount,
    bool? isCustom,
    ProgressStatus<VisitorData>? status,
  }) {
    return LeaveState(
      leaveType: leaveType ?? this.leaveType,
      note: note ?? this.note,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      fromCustomHalfDay: fromCustomHalfDay ?? this.fromCustomHalfDay,
      toCustomHalfDay: toCustomHalfDay ?? this.toCustomHalfDay,
      selectedIndex: selectedIndex ?? this.selectedIndex,
      leaveDaysCount: leaveDaysCount ?? this.leaveDaysCount,
      isCustom: isCustom ?? this.isCustom,
      status: status ?? this.status,
    );
  }
}
