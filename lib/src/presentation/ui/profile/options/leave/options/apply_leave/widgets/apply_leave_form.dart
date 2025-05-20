import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/presentation/components/common_alert_dialog.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/options/apply_leave/logic/apply_leave_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/options/apply_leave/logic/apply_leave_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:syncfusion_flutter_datepicker/datepicker.dart';

class LeaveForm extends StatefulWidget {
  const LeaveForm({super.key});

  @override
  State<LeaveForm> createState() => _LeaveFormState();
}

class _LeaveFormState extends State<LeaveForm> {
  late final TextEditingController _leaveTypeController;
  late final TextEditingController _noteController;

  late final FocusNode _leaveTypeFocusNode;
  late final FocusNode _noteFocusNode;

  @override
  void initState() {
    super.initState();
    final state = context.read<LeaveCubit>().state;
    _leaveTypeController = TextEditingController(text: state.leaveType.value);
    _noteController = TextEditingController(text: state.note.value);

    _leaveTypeFocusNode = FocusNode();
    _noteFocusNode = FocusNode();
  }

  @override
  void dispose() {
    _leaveTypeController.dispose();
    _noteController.dispose();

    _leaveTypeFocusNode.dispose();
    _noteFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // final localizations = context.localizations;
    return AutofillGroup(
      child: Column(
        spacing: Spacing.xLarge,
        children: [
          Column(
            spacing: Spacing.normal,
            children: [
              const DateRangeCard(),
              InputFieldDecoration(
                labelText: 'Leave Type',
                child: BlocSelector<LeaveCubit, LeaveState, ExtraInput>(
                  selector: (state) => state.leaveType,
                  builder: (context, leaveInput) {
                    return CommonTextField(
                      controller: _leaveTypeController,
                      focusNode: _leaveTypeFocusNode,
                      hintText: 'Select leave type',
                      textInputAction: TextInputAction.next,
                      readOnly: true,
                      onTap: _showLeaveTypeDialog,
                      onChanged: (value) => context.read<LeaveCubit>().onLeaveTypeChanged(value),
                      onEditingComplete: () => _noteFocusNode.requestFocus(),
                      errorText: leaveInput.displayError?.getErrorMessage(context),
                      suffixIcon: SvgImageFromAsset(SvgIcons.arrowDown, color: context.colorScheme.onSurface),
                    );
                  },
                ),
              ),
              InputFieldDecoration(
                labelText: 'Note to approver',
                child: BlocSelector<LeaveCubit, LeaveState, ExtraInput>(
                  selector: (state) => state.note,
                  builder: (context, noteInput) {
                    return CommonTextField(
                      controller: _noteController,
                      focusNode: _noteFocusNode,
                      hintText: 'Ex: Need to attend a family function',
                      textInputAction: TextInputAction.done,
                      onChanged: (value) => context.read<LeaveCubit>().onNoteChanged(value),
                      errorText: noteInput.displayError?.getErrorMessage(context),
                      maxLines: 5,
                    );
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _showLeaveTypeDialog() {
    final leaveOptions = ['Unpaid Leave', 'Sick Leave', 'Casual Leave', 'Earned Leave', 'Maternity Leave'];

    showDialog<String>(
      context: context,
      builder: (value) {
        return CommonAlertDialog(
          title: 'Select Leave Type',
          customContent: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Gap(Spacing.small),
              ...leaveOptions.map((option) {
                final isUnpaid = option == 'Unpaid Leave';
                final trailingText = isUnpaid ? '∞' : '0';

                return AbsorbPointer(
                  absorbing: !isUnpaid, // Only allow tap if it's Unpaid Leave
                  child: Opacity(
                    opacity: isUnpaid ? 1.0 : 0.5, // Visually indicate disabled items
                    child: GestureDetector(
                      onTap: () {
                        if (isUnpaid) {
                          _leaveTypeController.text = option;
                          context.read<LeaveCubit>().onLeaveTypeChanged(option);
                          context.pop();
                          FocusScope.of(context).requestFocus(_noteFocusNode); // move to next
                        }
                      },
                      child: TransparentCard(
                        child: Padding(
                          padding: const EdgeInsets.all(8.0),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [Text(option), Text(trailingText)],
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              }),
            ],
          ),
        );
      },
    );
  }
}

class DateRangeCard extends StatefulWidget {
  const DateRangeCard({super.key});

  @override
  State<DateRangeCard> createState() => _DateRangeCardState();
}

class _DateRangeCardState extends State<DateRangeCard> {
  PickerDateRange? tempRange;

  void _onSelectionChanged(DateRangePickerSelectionChangedArgs args) {
    final dynamic value = args.value;
    if (value is PickerDateRange) {
      tempRange = value;
    } else {
      Log.debug('Unexpected value type: ${value.runtimeType}');
    }
  }

  void _handleStartDateSubmit() {
    if (tempRange != null && tempRange!.startDate != null) {
      final cubit = context.read<LeaveCubit>();
      cubit.setStartDate(tempRange!.startDate!);
      context.pop();
    }
  }

  void _handleEndDateSubmit() {
    if (tempRange != null) {
      final cubit = context.read<LeaveCubit>();
      final start = cubit.state.startDate.value;
      final end = tempRange!.endDate ?? tempRange!.startDate;

      final startDate = DateTime.parse(start);
      if (end != null && end.isBefore(startDate)) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('End date cannot be earlier than Start date')));
        return context.pop();
      }

      cubit.setEndDate(end!);
      context.pop();
    }
  }

  String? _formatDate(dynamic date) {
    Log.debug('Format Date >>>>. $date');

    if (date == null) return null;

    DateTime? parsedDate;

    if (date is DateTime) {
      parsedDate = date;
    } else if (date is String) {
      try {
        parsedDate = DateTime.parse(date);
        Log.debug('Parsed Date >>>>. $parsedDate');
      } catch (e) {
        return null;
      }
    } else {
      return null;
    }

    return DateFormat('dd MMM').format(parsedDate.toLocal());
  }

  int _calculateDaysBetween(String? start, String? end) {
    if (start == null || end == null) return 0;

    try {
      final startDate = DateTime.parse(start);
      final endDate = DateTime.parse(end);

      return endDate.difference(startDate).inDays + 1;
    } catch (e) {
      return 0; // return 0 if parsing fails
    }
  }

  @override
  Widget build(BuildContext context) {
    final Color borderColor = Colors.grey.applyOpacity(0.3);
    final Color dateColor = context.colorScheme.onPrimary;

    return Container(
      decoration: BoxDecoration(
        color: context.colorScheme.primary,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Row(
            children: [
              Expanded(
                child: GestureDetector(
                  onTap: () {
                    showDialog<void>(
                      context: context,
                      builder: (context) {
                        return CommonAlertDialog(
                          title: 'Select Date',
                          customContent: SfDateRangePicker(
                            selectionMode: DateRangePickerSelectionMode.range,
                            onSelectionChanged: _onSelectionChanged,
                            onSubmit: (_) => _handleStartDateSubmit(),
                            onCancel: () => context.pop(),
                            showActionButtons: true,
                            minDate: DateTime.now(),
                            maxDate: DateTime.now().add(const Duration(days: 30)),
                            monthViewSettings: const DateRangePickerMonthViewSettings(firstDayOfWeek: 1),
                            selectionColor: context.colorScheme.primary,
                            todayHighlightColor: context.colorScheme.primary,
                            backgroundColor: context.colorScheme.onPrimary,
                            headerStyle: DateRangePickerHeaderStyle(backgroundColor: context.colorScheme.onPrimary),
                          ),
                        );
                      },
                    );
                  },
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Start Date', style: TextStyle(color: dateColor, fontSize: 16)),
                      const SizedBox(height: 4),
                      BlocSelector<LeaveCubit, LeaveState, ExtraInput?>(
                        selector: (state) => state.startDate,
                        builder: (context, startDate) {
                          return Text(
                            _formatDate(startDate!.value) ?? '--',
                            style: TextStyle(color: dateColor, fontSize: 18, fontWeight: FontWeight.bold),
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: GestureDetector(
                  onTap: () {
                    final startDate = context.read<LeaveCubit>().state.startDate.value;
                    if (startDate.isNullOrEmpty) {
                      ScaffoldMessenger.of(
                        context,
                      ).showSnackBar(const SnackBar(content: Text('Please select Start Date first')));
                      return;
                    }
                    final cubit = context.read<LeaveCubit>();

                    final startDateString = cubit.state.startDate.value;
                    final endDateString = cubit.state.endDate.value;

                    final selectStartDate = DateTime.parse(startDateString);
                    final endDate = endDateString.isNotEmpty ? DateTime.parse(endDateString) : null;
                    showDialog<void>(
                      context: context,
                      builder: (context) {
                        return CommonAlertDialog(
                          title: 'Select Date',
                          customContent: SfDateRangePicker(
                            selectionMode: DateRangePickerSelectionMode.range,
                            onSelectionChanged: _onSelectionChanged,
                            onSubmit: (_) => _handleEndDateSubmit(),
                            onCancel: () => context.pop(),
                            showActionButtons: true,
                            minDate: DateTime.now(),
                            maxDate: DateTime.now().add(const Duration(days: 30)),
                            monthViewSettings: const DateRangePickerMonthViewSettings(firstDayOfWeek: 1),
                            selectionColor: context.colorScheme.primary,
                            todayHighlightColor: context.colorScheme.primary,
                            backgroundColor: context.colorScheme.onPrimary,
                            headerStyle: DateRangePickerHeaderStyle(backgroundColor: context.colorScheme.onPrimary),
                            initialSelectedRange: PickerDateRange(selectStartDate, endDate ?? selectStartDate),
                          ),
                        );
                      },
                    );
                  },
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('End Date', style: TextStyle(color: dateColor, fontSize: 16)),
                      const SizedBox(height: 4),
                      BlocSelector<LeaveCubit, LeaveState, ExtraInput?>(
                        selector: (state) => state.endDate,
                        builder: (context, endDate) {
                          return Text(
                            _formatDate(endDate!.value) ?? '--',
                            style: TextStyle(color: dateColor, fontSize: 18, fontWeight: FontWeight.bold),
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          BlocSelector<LeaveCubit, LeaveState, ({ExtraInput? startDate, ExtraInput? endDate})>(
            selector: (state) => (startDate: state.startDate, endDate: state.endDate),
            builder: (context, state) {
              if (state.startDate != null && state.endDate != null) {
                return Positioned(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                    decoration: BoxDecoration(
                      border: Border.all(color: dateColor),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      '${_calculateDaysBetween(state.startDate!.value, state.endDate!.value)} day${_calculateDaysBetween(state.startDate!.value, state.endDate!.value) > 1 ? 's' : ''}',
                      style: TextStyle(color: dateColor, fontSize: 14),
                    ),
                  ),
                );
              } else {
                return const SizedBox.shrink();
              }
            },
          ),
        ],
      ),
    );
  }
}
