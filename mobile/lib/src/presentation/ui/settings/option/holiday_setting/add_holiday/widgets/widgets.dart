import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/add_holiday/logic/add_holiday_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/add_holiday/logic/add_holiday_state.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:table_calendar/table_calendar.dart';

class AddHolidayForm extends StatefulWidget {
  final HolidayResponseData args;

  const AddHolidayForm({super.key, required this.args});

  @override
  State<AddHolidayForm> createState() => _AddHolidayFormState();
}

class _AddHolidayFormState extends State<AddHolidayForm> {
  late final TextEditingController _holidayDateController;
  late final TextEditingController _titleController;

  late final FocusNode _holidayDateFocusNode;
  late final FocusNode _titleFocusNode;

  @override
  void dispose() {
    _holidayDateController.dispose();
    _titleController.dispose();

    _holidayDateFocusNode.dispose();
    _titleFocusNode.dispose();
    super.dispose();
  }

  @override
  void initState() {
    _holidayDateController = TextEditingController();
    _titleController = TextEditingController();

    _holidayDateFocusNode = FocusNode();
    _titleFocusNode = FocusNode();

    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return AutofillGroup(
      child: Column(
        children: [
          InputFieldDecoration(
            labelText: localizations.date,
            child:
                BlocSelector<AddHolidayCubit, AddHolidayState, ({ExtraInput holidayDate, HolidayResponseData? data})>(
                  selector: (state) => (holidayDate: state.holidayDate, data: state.args),
                  builder: (context, value) {
                    final unavailableDates = value.data?.unavailableDates ?? [];
                    return CommonTextField(
                      controller: _holidayDateController,
                      focusNode: _holidayDateFocusNode,
                      hintText: localizations.selectDate,
                      readOnly: true,
                      suffixIcon: Icon(Icons.calendar_month, color: context.colorScheme.onSurface),
                      onTap: () async {
                        await pickDate(
                          context: context,
                          controller: _holidayDateController,
                          onChanged: (date) {
                            context.read<AddHolidayCubit>().onHolidayDateChanged(date);
                            _holidayDateController.text = date;
                            _titleFocusNode.requestFocus();
                          },
                          unavailableDates: unavailableDates,
                        );
                      },
                      onChanged: (p0) => context.read<AddHolidayCubit>().onHolidayDateChanged(p0),
                    );
                  },
                ),
          ),
          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: localizations.holidayTitle,
            child: BlocSelector<AddHolidayCubit, AddHolidayState, ExtraInput>(
              selector: (state) => state.title,
              builder: (context, value) {
                return CommonTextField(
                  controller: _titleController,
                  focusNode: _titleFocusNode,
                  hintText: localizations.pleaseAddTitle,
                  inputFormatters: [FilteringTextInputFormatter.allow(AppConstants.alphabetsOnlyRegExp)],
                  textInputAction: TextInputAction.done,
                  errorText: value.getErrorMessage(context),
                  onChanged: (value) => context.read<AddHolidayCubit>().onTitleChanged(value),
                  maxLength: 50,
                  maxLines: 2,
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

Future<void> pickDate({
  required BuildContext context,
  required TextEditingController controller,
  required void Function(String formattedDate) onChanged,
  required List<DateTime> unavailableDates,
}) async {
  final today = DateTime.now().add(const Duration(days: 1));
  final firstDate = today;
  final maxDate = DateTime(2100, 1, 1);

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

  if (initialDate.isAfter(maxDate)) {
    initialDate = maxDate;
  } else if (initialDate.isBefore(firstDate)) {
    initialDate = firstDate;
  }

  final DateTime? pickedDate = await showDialog<DateTime>(
    context: context,
    builder: (_) => BlocProvider.value(
      value: context.read<AddHolidayCubit>(),
      child: _CalendarDialog(unavailableDates: unavailableDates, initialDate: initialDate),
    ),
  );

  if (pickedDate != null) {
    final formatted = pickedDate.dateFormat('yyyy-MM-dd');
    controller.text = formatted;
    onChanged(formatted);
  }
}

class _CalendarDialog extends StatefulWidget {
  final List<DateTime> unavailableDates;
  final DateTime initialDate;

  const _CalendarDialog({required this.unavailableDates, required this.initialDate});

  @override
  State<_CalendarDialog> createState() => _CalendarDialogState();
}

class _CalendarDialogState extends State<_CalendarDialog> {
  @override
  void initState() {
    super.initState();
  }

  bool _isUnavailable(DateTime day) {
    return widget.unavailableDates.any((d) => d.year == day.year && d.month == day.month && d.day == day.day);
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: PaddingValue.normal,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              BlocSelector<AddHolidayCubit, AddHolidayState, ({DateTime? focusedDay, DateTime? selectedDay})>(
                selector: (state) => (focusedDay: state.focusedDay, selectedDay: state.selectedDay),
                builder: (context, value) {
                  final focusedDay = value.focusedDay ?? widget.initialDate;
                  final selectedDay = value.selectedDay;
                  return TableCalendar(
                    currentDay: DateTime.now().add(const Duration(days: 1)),
                    firstDay: DateTime.now().add(const Duration(days: 1)),
                    lastDay: DateTime(2100, 1, 1),
                    focusedDay: focusedDay,
                    selectedDayPredicate: (day) => isSameDay(selectedDay, day),
                    headerStyle: HeaderStyle(
                      leftChevronIcon: Icon(Icons.chevron_left, color: context.colorScheme.onSurface),
                      rightChevronIcon: Icon(Icons.chevron_right, color: context.colorScheme.onSurface),
                      titleCentered: true,
                      formatButtonVisible: false,
                    ),
                    onDaySelected: (selectedDay, focusedDay) {
                      if (!_isUnavailable(selectedDay)) {
                        context.read<AddHolidayCubit>().setSelectedDay(selectedDay);
                        context.read<AddHolidayCubit>().setFocusedDay(focusedDay);
                      }
                    },
                    enabledDayPredicate: (day) => !_isUnavailable(day),
                    calendarBuilders: CalendarBuilders<dynamic>(
                      dowBuilder: (context, day) {
                        if (day.weekday == DateTime.saturday || day.weekday == DateTime.sunday) {
                          return Center(
                            child: Text(DateFormat.E().format(day), style: TextStyle(color: context.colorScheme.error)),
                          );
                        }
                        return null;
                      },
                      // Handle unavailable days for all states
                      defaultBuilder: (context, day, _) {
                        if (_isUnavailable(day)) {
                          return _unavailableDayWidget(day);
                        }
                        return null;
                      },
                      todayBuilder: (context, day, _) {
                        if (_isUnavailable(day)) {
                          return _unavailableDayWidget(day);
                        }
                        // Return default today styling for available days
                        return Container(
                          margin: const EdgeInsets.all(4.0),
                          decoration: BoxDecoration(
                            color: context.colorScheme.primary.applyOpacity(0.1),
                            shape: BoxShape.circle,
                            border: Border.all(color: context.colorScheme.primary, width: 1),
                          ),
                          child: Center(
                            child: Text(
                              '${day.day}',
                              style: TextStyle(color: context.colorScheme.primary, fontWeight: FontWeight.bold),
                            ),
                          ),
                        );
                      },
                      selectedBuilder: (context, day, _) {
                        if (_isUnavailable(day)) {
                          return _unavailableDayWidget(day);
                        }
                        // Return default selected styling for available days
                        return Container(
                          margin: const EdgeInsets.all(4.0),
                          decoration: BoxDecoration(color: context.colorScheme.primary, shape: BoxShape.circle),
                          child: Center(
                            child: Text(
                              '${day.day}',
                              style: TextStyle(color: context.colorScheme.onPrimary, fontWeight: FontWeight.bold),
                            ),
                          ),
                        );
                      },
                      outsideBuilder: (context, day, _) {
                        if (_isUnavailable(day)) {
                          return _unavailableDayWidget(day);
                        }
                        return null;
                      },
                      // Add disabled builder for better unavailable day handling
                      disabledBuilder: (context, day, _) {
                        if (_isUnavailable(day)) {
                          return _unavailableDayWidget(day);
                        }
                        return null;
                      },
                    ),
                  );
                },
              ),
              const Gap(Spacing.normal),
              Padding(
                padding: const EdgeInsets.only(left: Spacing.small),
                child: Wrap(
                  spacing: Spacing.small,
                  runSpacing: Spacing.small,
                  children: [
                    StatusRow(label: localizations.unavailableSlots, backgroundColor: context.colorScheme.error),
                    StatusRow(label: localizations.availableSlots, backgroundColor: context.colorScheme.onSurface),
                    StatusRow(label: localizations.selectedSlots, backgroundColor: context.colorScheme.primary),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              BlocSelector<AddHolidayCubit, AddHolidayState, DateTime?>(
                selector: (state) => state.selectedDay,
                builder: (context, selectedDay) {
                  return Row(
                    children: [
                      Expanded(
                        child: TextButton(onPressed: () => context.pop(), child: Text(localizations.cancel)),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: ElevatedButton(
                          style: ElevatedButtonPrimaryStyle(context),
                          onPressed: selectedDay != null && !_isUnavailable(selectedDay)
                              ? () => context.pop(selectedDay)
                              : null,
                          child: Text(localizations.select),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _unavailableDayWidget(DateTime day) {
    return Container(
      margin: const EdgeInsets.all(4.0),
      decoration: BoxDecoration(
        color: context.colorScheme.error.applyOpacity(0.1),
        shape: BoxShape.circle,
        border: Border.all(color: context.colorScheme.error, width: 1),
      ),
      child: Center(
        child: Text(
          '${day.day}',
          style: TextStyle(
            color: context.colorScheme.error,
            fontWeight: FontWeight.bold,
            decoration: TextDecoration.lineThrough,
          ),
        ),
      ),
    );
  }
}

class StatusRow extends StatelessWidget {
  final String label;
  final Color backgroundColor;
  final TextStyle? textStyle;

  const StatusRow({required this.label, required this.backgroundColor, this.textStyle, super.key});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Padding(
          padding: const EdgeInsets.only(right: 8.0),
          child: Container(
            height: 9,
            width: 9,
            decoration: BoxDecoration(shape: BoxShape.circle, color: backgroundColor),
          ),
        ),
        Text(label, style: textStyle ?? context.textTheme.bodySmall?.copyWith(fontSize: 10, color: backgroundColor)),
      ],
    );
  }
}
