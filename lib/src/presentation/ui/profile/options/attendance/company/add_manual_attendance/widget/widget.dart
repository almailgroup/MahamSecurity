import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart' hide Guard;
import 'package:security_saas/src/data/model/attendance_approval_model.dart' as approval_model;
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/add_manual_attendance/logic/add_manual_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/cascade_action_note.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_shift_detail_accordion.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/guard_selection.dart';

import '../../../../../../../../data/services/network/response/manual_shift_context_response.dart';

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
  late final TextEditingController _penaltyAmountController;
  late final TextEditingController _reasonController;
  late final FocusNode _scheduleFocusNode;
  late final FocusNode _dateFocusNode;
  late final FocusNode _checkInTimeFocusNode;
  late final FocusNode _checkOutTimeFocusNode;
  late final FocusNode _penaltyFocusNode;
  late final FocusNode _reasonFocusNode;

  @override
  void initState() {
    _dateController = TextEditingController();
    _checkInTimeController = TextEditingController();
    _checkOutTimeController = TextEditingController();
    _guardController = TextEditingController();
    _penaltyAmountController = TextEditingController();
    _reasonController = TextEditingController();
    _scheduleFocusNode = FocusNode();
    _dateFocusNode = FocusNode();
    _checkInTimeFocusNode = FocusNode();
    _checkOutTimeFocusNode = FocusNode();
    _penaltyFocusNode = FocusNode();
    _reasonFocusNode = FocusNode();
    super.initState();
  }

  @override
  void dispose() {
    _dateController.dispose();
    _checkInTimeController.dispose();
    _checkOutTimeController.dispose();
    _guardController.dispose();
    _penaltyAmountController.dispose();
    _reasonController.dispose();
    _scheduleFocusNode.dispose();
    _dateFocusNode.dispose();
    _checkInTimeFocusNode.dispose();
    _checkOutTimeFocusNode.dispose();
    _penaltyFocusNode.dispose();
    _reasonFocusNode.dispose();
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
        final isFromViewInfo = args?.moduleType == AttendanceActionType.fromViewInfo.value;
        final isAddFromDay = args?.moduleType == AttendanceActionType.addFromDay.value;
        final isDayLocked = isFromViewInfo || isAddFromDay;
        return BlocListener<AddManualAttendanceBloc, AddManualAttendanceState>(
          listenWhen: (previous, current) =>
              previous.guard != current.guard ||
              previous.selectDate != current.selectDate ||
              previous.selectSchedule != current.selectSchedule ||
              previous.checkInTime != current.checkInTime ||
              previous.checkOutTime != current.checkOutTime,
          listener: (context, state) {
            if (!isDayLocked) return;
            if (_guardController.text != state.guard.value) {
              _guardController.text = state.guard.value;
            }
            if (_dateController.text != state.selectDate.value) {
              _dateController.text = state.selectDate.value;
            }
            if (_checkInTimeController.text != state.checkInTime.value) {
              _checkInTimeController.text = state.checkInTime.value;
            }
            if (_checkOutTimeController.text != state.checkOutTime.value) {
              _checkOutTimeController.text = state.checkOutTime.value;
            }
          },
          child: AutofillGroup(
            child: Column(
              spacing: Spacing.medium,
              children: [
                if (isFromViewInfo && args?.attendanceResponse != null)
                  AttendanceOverviewCard(
                    data: args!.attendanceResponse!,
                    viewInfoOnTap: () {},
                    isDetailView: true,
                  ),
              if (!isFromViewInfo)
                BlocSelector<
                  AddManualAttendanceBloc,
                  AddManualAttendanceState,
                  ({ShiftContextData? shiftContext, ProgressStatus<bool> status})
                >(
                  selector: (state) => (shiftContext: state.shiftContext, status: state.shiftContextStatus),
                  builder: (context, value) {
                    if (value.status is ProgressStatusProcessing) {
                      return const Padding(
                        padding: EdgeInsets.symmetric(vertical: Spacing.small),
                        child: Center(
                          child: SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        ),
                      );
                    }

                    final requests = value.shiftContext?.dayRequests ?? const <ManualEntryExistingAction>[];
                    if (value.shiftContext == null || requests.isEmpty) {
                      return const SizedBox.shrink();
                    }

                    final shiftContext = value.shiftContext!;
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (_appliedDayNotice(context, args?.attendanceResponse) case final notice?) ...[
                          notice,
                          const Gap(Spacing.medium),
                        ],
                        ManualEntryShiftDetailAccordion(
                          timezone: timezone,
                          webCreateLayout: true,
                          initiallyExpanded: true,
                          descriptionWidget: Text(
                            'Manual entry requests already submitted for this employee on this day and the action performed on each.',
                            style: context.textTheme.bodySmall?.copyWith(
                              color: context.colorScheme.onSurface.applyOpacity(0.7),
                            ),
                          ),
                          shiftContext: approval_model.ShiftContext(
                            guardName: shiftContext.guardName,
                            shiftDate: DateTime.tryParse(shiftContext.shiftDate ?? ''),
                            shiftName: shiftContext.shiftName,
                            dayRequests: requests.map((e) {
                              return approval_model.ExistingRequestAction(
                                approvalRequestId: e.requestId,
                                requestLabel: e.requestLabel,
                                requestNumber: e.requestNumber,
                                actionType: e.actionType,
                                actionLabel: e.actionLabel,
                                checkInTime: e.checkInTime,
                                checkOutTime: e.checkOutTime,
                                status: e.displayStatus ?? e.status,
                                penaltyAmount: e.penaltyAmount,
                                performedByName: e.performedByName,
                                performedAt: DateTime.tryParse(e.performedAt ?? ''),
                                createdAt: DateTime.tryParse(e.createdAt ?? ''),
                              );
                            }).toList(),
                          ),
                        ),
                      ],
                    );
                  },
                ),
              InputFieldDecoration(
                labelText: l10n.employee,
                child:
                    BlocSelector<
                      AddManualAttendanceBloc,
                      AddManualAttendanceState,
                      ({ExtraInput guard, List<GuardResponseData> guardList})
                    >(
                      selector: (state) => (guard: state.guard, guardList: state.guardList),
                      builder: (context, value) {
                        final guard = value.guard;
                        final guardList = guardPickerItems(
                          value.guardList,
                          includeId: context.read<AddManualAttendanceBloc>().state.args?.attendanceResponse?.guard?.id,
                        );
                        return CommonTextField(
                          controller: _guardController,
                          readOnly: true,
                          hintText: context.localizations.selectEmployee,
                          onTap: () async {
                            if (isDayLocked) return;
                            context
                                .push(
                                  '${context.currentPath}/common-list',
                                  extra: CommonListArgs(
                                    data: guardList,
                                    title: context.localizations.employeeListTitle,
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
                          isReadOnly: isDayLocked,
                          items: schedulingList,
                          dropDownPadding: false,
                          noDataText: value.guard.isValid ? l10n.noSchedulingAvailable : l10n.selectEmployeeFirst,
                          value: scheduling,
                          onChanged: (value) {
                            _dateFocusNode.requestFocus();
                            context.read<AddManualAttendanceBloc>().add(ChangeSchedule(value: value));
                          },
                          hintText: l10n.selectScheduling,
                          focus: _scheduleFocusNode,
                          itemModel: (schedule) => _manualScheduleLabel(schedule, timezone),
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
                        if (isDayLocked) return;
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
                      ({ExtraInput checkInTime, ExtraInput checkOutTime, int? actionType})
                    >(
                      selector: (state) => (checkInTime: state.checkInTime, checkOutTime: state.checkOutTime, actionType: state.actionType),
                      builder: (context, state) {
                        if (state.actionType == 3) {
                          return const SizedBox.shrink();
                        }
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
              BlocBuilder<AddManualAttendanceBloc, AddManualAttendanceState>(
                builder: (context, state) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const InputFieldLabel('Entry Action'),
                      const Gap(Spacing.small),
                      RadioGroup<int>(
                        groupValue: state.actionType,
                        onChanged: (val) {
                          if (val != null) {
                            context.read<AddManualAttendanceBloc>().add(ChangeActionType(value: val));
                          }
                        },
                        child: Column(
                          children: [
                            _buildRadioListTile(context, 1, context.localizations.attendanceApprovalPenaltyDeduction),
                            _buildRadioListTile(context, 2, context.localizations.attendanceApprovalHalfDayLeave),
                            _buildRadioListTile(context, 3, context.localizations.attendanceApprovalFullDayAbsent),
                          ],
                        ),
                      ),
                      if ((state.shiftContext?.dayRequests?.length ?? 0) > 0) ...[
                        const Gap(Spacing.small),
                        const CascadeActionNote(),
                      ],
                      if (state.actionType == 1) ...[
                        const Gap(Spacing.medium),
                        InputFieldDecoration(
                          labelText: context.localizations.attendanceApprovalPenaltyAmountLabel,
                          child: CommonTextField(
                            controller: _penaltyAmountController,
                            focusNode: _penaltyFocusNode,
                            hintText: context.localizations.enterAmount,
                            keyboardType: TextInputType.number,
                            onChanged: (value) => context.read<AddManualAttendanceBloc>().add(ChangePenaltyAmount(value: value)),
                          ),
                        ),
                      ],
                      if (state.actionType != null) ...[
                        const Gap(Spacing.medium),
                        InputFieldDecoration(
                          labelText: context.localizations.reason,
                          child: CommonTextField(
                            controller: _reasonController,
                            focusNode: _reasonFocusNode,
                            hintText: context.localizations.enterNotes,
                            onChanged: (value) => context.read<AddManualAttendanceBloc>().add(ChangeReason(value: value)),
                          ),
                        ),
                      ],
                    ],
                  );
                },
              ),
            ],
          ),
        ),
        );
      },
    );
  }

  Widget? _appliedDayNotice(BuildContext context, AttendanceResponse? attendance) {
    if (attendance == null) return null;

    final userType = UserType.values.firstWhereOrNull(
      (element) => element.value == context.read<UserProfileBloc>().state.data?.userType,
    );
    final isSiteUser = userType == UserType.siteManagement;
    final hasPending = (attendance.pendingManualEntryRequests ?? []).isNotEmpty;
    final hasApplied = attendance.hasManualEntryAction == true;

    final String? message;
    if (hasPending && isSiteUser) {
      message =
          'A manual entry request is pending company approval. You can add check-in/out times or submit another action for this day.';
    } else if (hasApplied && !hasPending && isSiteUser) {
      message =
          'A manual entry action was already applied for this day. You can submit a new action request; after company approval, the latest approved request will replace the previous action on daily attendance.';
    } else if (hasApplied && !hasPending && !isSiteUser) {
      message =
          'A manual entry action is already applied for this day. You can add check-in/out times or submit a new action to replace the previous one.';
    } else {
      message = null;
    }
    if (message == null) return null;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final borderColor = isDark ? const Color(0xFF8A6A12) : const Color(0xFFD4A017);
    final background = isDark ? const Color(0xFF2A2208) : const Color(0xFFFFF8E1);
    final textColor = isDark ? const Color(0xFFF5E27A) : const Color(0xFF6B4E00);

    return Container(
      padding: const EdgeInsets.all(Spacing.medium),
      decoration: BoxDecoration(
        color: background,
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: borderColor),
      ),
      child: Text(message, style: context.textTheme.bodySmall?.copyWith(color: textColor)),
    );
  }

  Widget _buildRadioListTile(BuildContext context, int value, String label) {
    return RadioListTile<int>(
      contentPadding: EdgeInsets.zero,
      dense: true,
      visualDensity: VisualDensity.compact,
      title: Text(
        label,
        style: context.textTheme.bodyMedium,
      ),
      value: value,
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

String _twoDigitClock(String value) {
  final match = RegExp(r'^(\d{1,2}):(\d{2})$').firstMatch(value.trim());
  if (match == null) return value.trim();
  return '${match.group(1)!.padLeft(2, '0')}:${match.group(2)}';
}

/// Custom shifts already store the time in the name. Show only that range.
String _customShiftTimeOnly(String shiftName, String? startTime, String? endTime) {
  final match = RegExp(r'(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})').firstMatch(shiftName);
  if (match != null) {
    return 'Custom ${_twoDigitClock(match.group(1)!)}-${_twoDigitClock(match.group(2)!)}';
  }
  final start = (startTime ?? '').trim();
  final end = (endTime ?? '').trim();
  if (start.isNotEmpty && end.isNotEmpty) {
    return 'Custom ${_twoDigitClock(start)}-${_twoDigitClock(end)}';
  }
  return shiftName.trim();
}

String _scheduleDateLabel(DateTime? date, String timezone) {
  if (date == null) return '';
  return date.convertUtcToZone(timezone, 'dd/MM/yyyy');
}

/// Same schedule value as the web manual attendance field.
/// Custom: `Orion plaza (Custom 23:45-00:00) - 28/10/2026 to 29/10/2026`
String _manualScheduleLabel(ScheduleResponseData? schedule, String timezone) {
  if (schedule == null || schedule == const ScheduleResponseData()) return '';

  final site = schedule.site?.name ?? '';
  final shiftName = (schedule.shift?.shiftName ?? '').trim();
  final start = schedule.shift?.startTime ?? '';
  final end = schedule.shift?.endTime ?? '';
  final isCustom = RegExp(r'^Custom\b', caseSensitive: false).hasMatch(shiftName);
  final shiftLabel = isCustom
      ? _customShiftTimeOnly(shiftName, start, end)
      : (shiftName.isEmpty ? '' : '$shiftName / ${convertTo12HourFormat(start)} To ${convertTo12HourFormat(end)}');

  final from = _scheduleDateLabel(schedule.fromDate, timezone);
  final to = _scheduleDateLabel(schedule.toDate, timezone);
  final period = from.isNotEmpty && to.isNotEmpty
      ? ' - $from to $to'
      : from.isNotEmpty
          ? ' - $from'
          : '';

  if (shiftLabel.isEmpty) return '$site$period'.trim();
  return '$site ($shiftLabel)$period';
}

String convertToIso(String date, String time) {
  final localDateTime = DateTime.parse('$date $time');
  final utcDateTime = localDateTime.toUtc();
  return utcDateTime.toIso8601String();
}
