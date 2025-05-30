import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddHolidayState extends Equatable with FormzMixin {
  final ExtraInput title;
  final ExtraInput holidayDate;
  final HolidayResponseData? args;
  final DateTime? focusedDay;
  final DateTime? selectedDay;

  final ProgressStatus<bool> status;

  const AddHolidayState({
    this.title = const ExtraInput.pure(),
    this.holidayDate = const ExtraInput.pure(),
    this.args,
    this.status = const ProgressStatus.initial(),
    this.focusedDay,
    this.selectedDay,
  });

  @override
  // TODO: implement props
  List<Object?> get props => [title, holidayDate, status, args, focusedDay, selectedDay];

  @override
  List<FormzInput<Object, Object?>> get inputs => [title, holidayDate];

  AddHolidayState copyWith({
    ExtraInput? title,
    ExtraInput? holidayDate,
    HolidayResponseData? args,
    ProgressStatus<bool>? status,
    DateTime? focusedDay,
    DateTime? selectedDay,
  }) {
    return AddHolidayState(
      title: title ?? this.title,
      holidayDate: holidayDate ?? this.holidayDate,
      args: args ?? this.args,
      status: status ?? this.status,
      selectedDay: selectedDay ?? this.selectedDay,
      focusedDay: focusedDay ?? this.focusedDay,
    );
  }
}
