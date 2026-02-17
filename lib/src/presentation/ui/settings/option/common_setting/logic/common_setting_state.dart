import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/update_attendance_setting_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class CommonSettingState extends Equatable with FormzMixin {
  final ExtraInput attendanceDays;
  final ProgressStatus<bool>? status;
  final List<UpdateAttendanceSettingModel>? data;

  @override
  List<Object?> get props => [attendanceDays, status, data];

  @override
  List<FormzInput<Object, Object?>> get inputs => [attendanceDays];

  const CommonSettingState({this.attendanceDays = const ExtraInput.pure(), this.status, this.data});

  CommonSettingState copyWith({
    ExtraInput? attendanceDays,
    ProgressStatus<bool>? status,
    List<UpdateAttendanceSettingModel>? data,
  }) {
    return CommonSettingState(
      attendanceDays: attendanceDays ?? this.attendanceDays,
      status: status ?? this.status,
      data: data ?? this.data,
    );
  }
}
