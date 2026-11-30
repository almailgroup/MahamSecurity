import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class CommonDateFilterField extends StatelessWidget {
  const CommonDateFilterField({
    super.key,
    required this.labelText,
    required this.controller,
    this.hintText,
    this.initialDate,
    this.firstDate,
    this.firstDateGetter,
    this.lastDate,
    this.lastDateGetter,
    this.onChanged,
    this.onClear,
    this.dateFormat = 'dd-MM-yyyy',
  });

  final String labelText;
  final TextEditingController controller;
  final String? hintText;
  final DateTime? initialDate;
  final DateTime? firstDate;
  final DateTime? Function()? firstDateGetter;
  final DateTime? lastDate;
  final DateTime? Function()? lastDateGetter;
  final ValueChanged<String>? onChanged;
  final VoidCallback? onClear;
  final String dateFormat;

  /// Helper to safely parse date string (supports dd-MM-yyyy or yyyy-MM-dd)
  static DateTime? parseDate(String? text) {
    if (text == null || text.trim().isEmpty) return null;
    final trimmed = text.trim();
    try {
      if (trimmed.contains('-')) {
        final parts = trimmed.split('-');
        if (parts.length == 3) {
          if (parts[0].length == 4) {
            // yyyy-MM-dd format
            return DateTime.parse(trimmed);
          } else if (parts[2].length == 4) {
            // dd-MM-yyyy format
            return DateFormat('dd-MM-yyyy').parse(trimmed);
          }
        }
      }
      return DateTime.tryParse(trimmed);
    } catch (_) {
      return null;
    }
  }

  /// Format DateTime to dd-MM-yyyy or given format
  static String formatDate(DateTime dateTime, [String format = 'dd-MM-yyyy']) {
    return DateFormat(format).format(dateTime);
  }

  /// Converts display date (dd-MM-yyyy) or DateTime string to API format (yyyy-MM-dd).
  static String? toApiDate(String? text) {
    if (text == null || text.trim().isEmpty) return null;
    final dt = parseDate(text);
    if (dt == null) return null;
    return DateFormat('yyyy-MM-dd').format(dt);
  }

  /// Converts API date (yyyy-MM-dd) to display format (dd-MM-yyyy) for controller initial text.
  static String toDisplayDate(String? text) {
    if (text == null || text.trim().isEmpty) return '';
    final dt = parseDate(text);
    if (dt == null) return text;
    return DateFormat('dd-MM-yyyy').format(dt);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: controller,
      builder: (context, value, child) {
        final hasValue = !value.text.isNullOrEmpty;
        return InputFieldDecoration(
          labelText: labelText,
          child: CommonTextField(
            controller: controller,
            hintText: hintText ?? l10n.select,
            readOnly: true,
            suffixIconConstraints: const BoxConstraints(minWidth: 32, maxHeight: 40),
            suffixIcon: hasValue
                ? GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () {
                      controller.clear();
                      if (onClear != null) {
                        onClear!();
                      }
                    },
                    child: const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 4.0, vertical: 8.0),
                      child: Icon(
                        Icons.close,
                        size: 18,
                      ),
                    ),
                  )
                : const Icon(Icons.calendar_month, size: 20),
            onTap: () async {
              final now = DateTime.now();
              final parsed = parseDate(controller.text);

              final computedFirstDate = firstDateGetter?.call() ?? firstDate;
              final effectiveFirstDate = computedFirstDate ?? DateTime(now.year - 5);
              final computedLastDate = lastDateGetter?.call() ?? lastDate;
              final effectiveLastDate = computedLastDate ?? DateTime(now.year + 5);

              DateTime effectiveInitialDate = initialDate ?? parsed ?? now;

              // Ensure initialDate is within bounds
              if (effectiveInitialDate.isBefore(effectiveFirstDate)) {
                effectiveInitialDate = effectiveFirstDate;
              }
              if (effectiveInitialDate.isAfter(effectiveLastDate)) {
                effectiveInitialDate = effectiveLastDate;
              }

              final DateTime? dateTime = await showDatePicker(
                context: context,
                initialDate: effectiveInitialDate,
                firstDate: effectiveFirstDate,
                lastDate: effectiveLastDate,
                initialEntryMode: DatePickerEntryMode.calendarOnly,
              );

              if (dateTime != null) {
                final formattedDate = formatDate(dateTime, dateFormat);
                controller.text = formattedDate;
                if (context.mounted && onChanged != null) {
                  onChanged!(formattedDate);
                }
              }
            },
          ),
        );
      },
    );
  }
}

class CommonDateRangeRow extends StatelessWidget {
  const CommonDateRangeRow({
    super.key,
    required this.fromDateController,
    required this.toDateController,
    this.fromDateLabel,
    this.toDateLabel,
    this.firstDate,
    this.lastDate,
    this.onFromDateChanged,
    this.onToDateChanged,
    this.spacing = Spacing.small,
  });

  final TextEditingController fromDateController;
  final TextEditingController toDateController;
  final String? fromDateLabel;
  final String? toDateLabel;
  final DateTime? firstDate;
  final DateTime? lastDate;
  final ValueChanged<String>? onFromDateChanged;
  final ValueChanged<String>? onToDateChanged;
  final double spacing;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final now = DateTime.now();
    final defaultFirstDate = firstDate ?? DateTime(now.year - 5);
    final defaultLastDate = lastDate ?? now;

    return Row(
      spacing: spacing,
      children: [
        Expanded(
          child: CommonDateFilterField(
            labelText: fromDateLabel ?? l10n.fromDate,
            controller: fromDateController,
            firstDate: defaultFirstDate,
            lastDateGetter: () => CommonDateFilterField.parseDate(toDateController.text) ?? defaultLastDate,
            onChanged: (date) {
              final fromDate = CommonDateFilterField.parseDate(date);
              final toDate = CommonDateFilterField.parseDate(toDateController.text);
              if (fromDate != null && toDate != null && toDate.isBefore(fromDate)) {
                toDateController.clear();
              }
              onFromDateChanged?.call(date);
            },
          ),
        ),
        Expanded(
          child: CommonDateFilterField(
            labelText: toDateLabel ?? l10n.toDate,
            controller: toDateController,
            firstDateGetter: () => CommonDateFilterField.parseDate(fromDateController.text) ?? defaultFirstDate,
            lastDate: defaultLastDate,
            onChanged: (date) {
              final fromDate = CommonDateFilterField.parseDate(fromDateController.text);
              final toDate = CommonDateFilterField.parseDate(date);
              if (fromDate != null && toDate != null && fromDate.isAfter(toDate)) {
                fromDateController.clear();
              }
              onToDateChanged?.call(date);
            },
          ),
        ),
      ],
    );
  }
}

