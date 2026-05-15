import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart' hide Guard;
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class AddManualAttendanceForm extends StatefulWidget {
  const AddManualAttendanceForm({super.key});

  @override
  State<AddManualAttendanceForm> createState() => _AddManualAttendanceFormState();
}

class _AddManualAttendanceFormState extends State<AddManualAttendanceForm> {
  late final TextEditingController _dateController;
  late final TextEditingController _checkInTimeController;
  late final TextEditingController _checkOutTimeController;
  late final TextEditingController _guardController;
  late final FocusNode _scheduleFocusNode;
  late final FocusNode _dateFocusNode;
  late final FocusNode _checkInTimeFocusNode;
  late final FocusNode _checkOutTimeFocusNode;

  @override
  void initState() {
    _dateController = TextEditingController();
    _checkInTimeController = TextEditingController();
    _checkOutTimeController = TextEditingController();
    _guardController = TextEditingController();
    _scheduleFocusNode = FocusNode();
    _dateFocusNode = FocusNode();
    _checkInTimeFocusNode = FocusNode();
    _checkOutTimeFocusNode = FocusNode();
    super.initState();
  }

  @override
  void dispose() {
    _dateController.dispose();
    _checkInTimeController.dispose();
    _checkOutTimeController.dispose();
    _guardController.dispose();
    _scheduleFocusNode.dispose();
    _dateFocusNode.dispose();
    _checkInTimeFocusNode.dispose();
    _checkOutTimeFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    return BlocSelector<AddManualAttendanceBloc, AddManualAttendanceState, ViewAttendanceInfoArgs?>(
      selector: (state) => state.args,
      builder: (context, args) {
        if (args?.moduleType == AttendanceActionType.fromViewInfo.value) {
          _guardController.text = args?.attendanceResponse?.guard?.name ?? '';
          _dateController.text = args?.attendanceResponse?.date?.convertUtcToZone(timezone) ?? '';
          context.read<AddManualAttendanceBloc>().add(ChangeDate(value: _dateController.text));
        }
        return AutofillGroup(
          child: Column(
            spacing: Spacing.medium,
            children: [
              InputFieldDecoration(
                labelText: l10n.guard,
                child:
                    BlocSelector<
                      AddManualAttendanceBloc,
                      AddManualAttendanceState,
                      ({ExtraInput guard, List<GuardResponseData> guardList})
                    >(
                      selector: (state) => (guard: state.guard, guardList: state.guardList),
                      builder: (context, value) {
                        final guard = value.guard;
                        final guardList = value.guardList
                            .where((e) => e.isActive == ActiveStatus.active.value)
                            .map((e) => e.name ?? '')
                            .toList();
                        return CommonTextField(
                          controller: _guardController,
                          readOnly: true,
                          hintText: context.localizations.selectGuard,
                          onTap: () async {
                            if (args?.moduleType == AttendanceActionType.fromViewInfo.value) return;
                            context
                                .push(
                                  '${context.currentPath}/common-list',
                                  extra: CommonListArgs(
                                    data: guardList,
                                    title: context.localizations.guardListTitle,
                                    selectedItem: guard.value,
                                  ),
                                )
                                .then((value) {
                                  if (value != null) {
                                    if (context.mounted) {
                                      context.read<AddManualAttendanceBloc>().add(ChangeGuard(value: value.toString()));
                                      _guardController.text = value.toString();
                                    }
                                    _scheduleFocusNode.requestFocus();
                                  }
                                });
                          },
                          textInputAction: TextInputAction.next,
                          onChanged: (value) =>
                              context.read<AddManualAttendanceBloc>().add(ChangeGuard(value: value.toString())),
                        );
                      },
                    ),
              ),
              InputFieldDecoration(
                labelText: l10n.schedule,
                child:
                    BlocSelector<
                      AddManualAttendanceBloc,
                      AddManualAttendanceState,
                      ({ScheduleResponseData? scheduling, List<ScheduleResponseData> schedulingList, ExtraInput guard})
                    >(
                      selector: (state) =>
                          (scheduling: state.selectSchedule, schedulingList: state.schedulingList, guard: state.guard),
                      builder: (context, value) {
                        final scheduling = value.scheduling;
                        final schedulingList = value.schedulingList
                            .where((e) => e.isCancel == CancelStatus.active.value)
                            .toList();
                        return CustomDropDown<ScheduleResponseData>(
                          key: ValueKey(schedulingList),
                          isReadOnly: args?.moduleType == AttendanceActionType.fromViewInfo.value
                              ? args?.attendanceResponse?.site != null
                              : false,
                          items: schedulingList,
                          dropDownPadding: false,
                          noDataText: value.guard.isValid ? l10n.noSchedulingAvailable : l10n.selectGuardFirst,
                          value: scheduling,
                          onChanged: (value) {
                            _dateFocusNode.requestFocus();
                            context.read<AddManualAttendanceBloc>().add(ChangeSchedule(value: value));
                          },
                          hintText: l10n.selectScheduling,
                          focus: _scheduleFocusNode,
                          itemModel: (e) => e != null && e != const ScheduleResponseData()
                              ? '${e.site?.name ?? ''} (${e.shift?.shiftName ?? ''} / ${convertTo12HourFormat(e.shift?.startTime ?? '')} To ${convertTo12HourFormat(e.shift?.endTime ?? '')})'
                              : '',
                        );
                      },
                    ),
              ),

              /// date
              InputFieldDecoration(
                labelText: l10n.date,
                child: BlocSelector<AddManualAttendanceBloc, AddManualAttendanceState, ExtraInput>(
                  selector: (state) => state.selectDate,
                  builder: (context, dateOfBirth) {
                    return CommonTextField(
                      controller: _dateController,
                      focusNode: _dateFocusNode,
                      hintText: l10n.selectDate,
                      readOnly: true,
                      suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                      onTap: () async {
                        if (args?.moduleType == AttendanceActionType.fromViewInfo.value) return;
                        await pickDate(
                          context: context,
                          controller: _dateController,
                          maxSelectableDate: getTimezoneCurrentDate(timezone),
                          onChanged: (date) {
                            final cubit = context.read<AddManualAttendanceBloc>();
                            cubit.add(ChangeDate(value: date));
                            _checkInTimeFocusNode.requestFocus();
                          },
                        );
                      },
                    );
                  },
                ),
              ),

              /// check in - out time
              IntrinsicHeight(
                child:
                    BlocSelector<
                      AddManualAttendanceBloc,
                      AddManualAttendanceState,
                      ({ExtraInput checkInTime, ExtraInput checkOutTime})
                    >(
                      selector: (state) => (checkInTime: state.checkInTime, checkOutTime: state.checkOutTime),
                      builder: (context, state) {
                        return Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Expanded(
                              child: InputFieldDecoration(
                                labelText: l10n.checkinTime,
                                child: CommonTextField(
                                  constraints: const BoxConstraints(minHeight: 53),
                                  controller: _checkInTimeController,
                                  readOnly: true,
                                  onTap: () => _onPickTime(
                                    context: context,
                                    timeController: _checkInTimeController,
                                    type: CheckTimeType.checkIn,
                                  ),
                                  hintText: l10n.selectTime,
                                  suffixIcon: SvgImageFromAsset.square(
                                    SvgIcons.icnShift,
                                    size: 20,
                                    color: context.colorScheme.onSurface,
                                  ),
                                ),
                              ),
                            ),
                            const Gap(Spacing.small),
                            Expanded(
                              child: IgnorePointer(
                                ignoring: state.checkInTime.value.isNullOrEmpty,
                                child: InputFieldDecoration(
                                  labelText: l10n.checkoutTime,
                                  child: CommonTextField(
                                    // constraints: const BoxConstraints(minHeight: 53),
                                    controller: _checkOutTimeController,
                                    readOnly: true,
                                    onTap: () => _onPickTime(
                                      context: context,
                                      timeController: _checkOutTimeController,
                                      type: CheckTimeType.checkOut,
                                    ),
                                    hintText: l10n.selectTime,
                                    suffixIcon: SvgImageFromAsset.square(
                                      SvgIcons.icnShift,
                                      size: 20,
                                      color: context.colorScheme.onSurface,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        );
                      },
                    ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<void> pickDate({
    required BuildContext context,
    required TextEditingController controller,
    required void Function(String formattedDate) onChanged,
    DateTime? minSelectableDate,
    DateTime? maxSelectableDate,
  }) async {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final today = getTimezoneCurrentDate(timezone);

    final firstDate = minSelectableDate ?? DateTime(DateTime.now().year - 2, 1, 1);
    final lastDate = maxSelectableDate ?? today;

    DateTime initialDate;
    if (controller.text.isNotEmpty) {
      try {
        initialDate = DateFormat('yyyy-MM-dd').parse(controller.text);
      } catch (_) {
        initialDate = today;
      }
    } else {
      initialDate = today;
    }

    if (initialDate.isBefore(firstDate)) {
      initialDate = firstDate;
    } else if (initialDate.isAfter(lastDate)) {
      initialDate = lastDate;
    }

    final DateTime? dateTime = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: lastDate,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );

    if (dateTime != null) {
      final formattedDate = dateTime.dateFormat('yyyy-MM-dd');
      controller.text = formattedDate;

      if (context.mounted) {
        onChanged(formattedDate);
      }
    }
  }

  Future<void> _onPickTime({
    required BuildContext context,
    required TextEditingController timeController,
    required CheckTimeType type,
  }) async {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    final l10n = context.localizations;
    final cubit = context.read<AddManualAttendanceBloc>();
    await onTimePickerOpen(context).then((value) {
      if (value == null) return;
      DateTime now = getTimezoneCurrentDate(timezone);
      if (type == CheckTimeType.checkOut) {
        final tempVal = cubit.state.checkInTime.value.parseTimeOfDay;
        final tempVal2 = value;

        if (tempVal.hour > tempVal2.hour && context.mounted) {
          return showErrorMessage(context: context, content: l10n.checkOutLowerDes);
        }
      } else if (!cubit.state.checkOutTime.value.isNullOrEmpty) {
        final tempVal = value;
        final tempVal2 = cubit.state.checkOutTime.value.parseTimeOfDay;

        if (tempVal.hour > tempVal2.hour && context.mounted) {
          return showErrorMessage(context: context, content: l10n.checkInGreaterDes);
        }
      }

      DateTime timePickedDateTime = DateTime(now.year, now.month, now.day, value.hour, value.minute);
      timeController.text = DateFormat('hh:mm a', 'en_US').format(timePickedDateTime);
      if (context.mounted) {
        context.read<AddManualAttendanceBloc>().add(ChangeCheckTime(value: timeController.text, type: type));
      }
    });
  }
}

String convertToIso(String date, String time) {
  final localDateTime = DateTime.parse('$date $time');
  final utcDateTime = localDateTime.toUtc();
  return utcDateTime.toIso8601String();
}
