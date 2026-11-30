import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/helpers/attendance_approval_action_ui_helper.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_helpers.dart';

class ManualEntryShiftDetailAccordion extends StatefulWidget {
  const ManualEntryShiftDetailAccordion({
    super.key,
    required this.shiftContext,
    required this.timezone,
    this.title,
    this.descriptionWidget,
    this.showGuardShiftDetails = true,
    this.webCreateLayout = false,
    this.initiallyExpanded = false,
  });

  final ShiftContext shiftContext;
  final String timezone;
  final String? title;
  final Widget? descriptionWidget;
  final bool showGuardShiftDetails;
  final bool webCreateLayout;
  final bool initiallyExpanded;

  @override
  State<ManualEntryShiftDetailAccordion> createState() => _ManualEntryShiftDetailAccordionState();
}

class _ManualEntryShiftDetailAccordionState extends State<ManualEntryShiftDetailAccordion> {
  late bool _isExpanded;

  @override
  void initState() {
    super.initState();
    _isExpanded = widget.initiallyExpanded;
  }

  String _formatDate(DateTime? dateTime) {
    if (dateTime == null) return '—';
    return dateTime.convertUtcToZone(widget.timezone, 'dd-MM-yyyy');
  }

  String _formatTime(DateTime? dateTime) {
    if (dateTime == null) return '—';
    return dateTime.convertUtcToZone(widget.timezone, 'hh:mm a');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;

    final existingActions = widget.shiftContext.existingRequestActions ?? const <ExistingRequestAction>[];
    final displayableActions =
        widget.shiftContext.dayRequests ?? widget.shiftContext.displayableExistingActions ?? existingActions;

    return CommonCard(
      child: Column(
        children: [
          InkWell(
            onTap: () => setState(() => _isExpanded = !_isExpanded),
            borderRadius: ShapeBorderRadius.medium,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
              child: Row(
                children: [
                  Icon(Icons.assignment_outlined, size: 20, color: colorScheme.onSurface.applyOpacity(0.7)),
                  const Gap(Spacing.small),
                  Expanded(
                    child: Text(
                      widget.title ?? 'Manual entry requests for this day',
                      style: textTheme.labelMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: colorScheme.onSurface.applyOpacity(0.85),
                      ),
                    ),
                  ),
                  Icon(
                    _isExpanded ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down,
                    size: 20,
                    color: colorScheme.onSurface.applyOpacity(0.7),
                  ),
                ],
              ),
            ),
          ),
          if (_isExpanded) ...[
            const Divider(height: 1),
            Padding(
              padding: const EdgeInsets.all(Spacing.medium),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (widget.showGuardShiftDetails) ...[
                    if (widget.webCreateLayout)
                      _buildWebCreateMeta(context)
                    else
                      Wrap(
                        spacing: Spacing.small,
                        runSpacing: Spacing.small,
                        children: [
                          _buildChip(context, l10n.employee, widget.shiftContext.guardName ?? '—', Icons.person_outline),
                          _buildChip(
                            context,
                            l10n.date,
                            _formatDate(widget.shiftContext.shiftDate),
                            Icons.calendar_today_outlined,
                          ),
                          _buildChip(context, l10n.shift, widget.shiftContext.shiftName ?? '—', Icons.wb_sunny_outlined),
                        ],
                      ),
                    const Gap(Spacing.normal),
                  ],
                  widget.descriptionWidget ??
                      Text(
                        'Review all manual entry requests submitted for this guard on the same shift day before proceeding.',
                        style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                      ),
                  const Gap(Spacing.normal),
                  _buildRequestsTable(context, displayableActions),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildChip(BuildContext context, String label, String value, IconData icon) {
    final colorScheme = context.colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: colorScheme.onSurface.applyOpacity(0.5)),
          const Gap(Spacing.small),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: context.textTheme.labelSmall?.copyWith(
                  color: colorScheme.onSurface.applyOpacity(0.5),
                  fontSize: 10,
                ),
              ),
              Text(value, style: context.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.bold)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildWebCreateMeta(BuildContext context) {
    final colorScheme = context.colorScheme;
    final labelStyle = context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.6));
    final valueStyle = context.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600);

    Widget item(String label, String value) {
      return Text.rich(
        TextSpan(
          children: [
            TextSpan(text: '$label: ', style: labelStyle),
            TextSpan(text: value, style: valueStyle),
          ],
        ),
      );
    }

    return Wrap(
      spacing: Spacing.medium,
      runSpacing: Spacing.xSmall,
      children: [
        item('Employee Name', widget.shiftContext.guardName ?? '—'),
        item('Date', _formatDate(widget.shiftContext.shiftDate)),
        item('Shift', widget.shiftContext.shiftName ?? '—'),
      ],
    );
  }

  String _formatRequestTime(DateTime? dateTime) {
    if (dateTime == null) return '—';
    return dateTime.convertUtcToZone(widget.timezone, 'dd/MM/yyyy hh:mm a');
  }

  String _sessionClock(String? raw) {
    final value = raw?.trim() ?? '';
    if (value.isEmpty) return '';
    if (value.contains('T')) {
      final parsed = DateTime.tryParse(value);
      if (parsed != null) return parsed.convertUtcToZone(widget.timezone, 'HH:mm');
    }
    final twelveHour = RegExp(r'am|pm', caseSensitive: false);
    if (twelveHour.hasMatch(value)) {
      try {
        final parsed = DateFormat('hh:mm a').parse(value);
        return DateFormat('HH:mm').format(parsed);
      } catch (_) {}
    }
    return value;
  }

  String _webActionSummary(ExistingRequestAction action) {
    final type = action.actionType;
    String label;
    if (type == null) {
      if ((action.checkInTime?.trim().isNotEmpty ?? false) || (action.checkOutTime?.trim().isNotEmpty ?? false)) {
        label = 'Check-in / Check-out';
      } else {
        return '—';
      }
    } else {
      switch (type) {
        case 1:
          label = 'Deduct penalty from salary';
          final penalty = action.penaltyAmount;
          if (penalty != null) {
            final amount = penalty == penalty.roundToDouble() ? penalty.toInt().toString() : penalty.toString();
            label = '$label (KWD $amount)';
          }
          break;
        case 2:
          label = 'Half day';
          break;
        case 3:
          label = 'Absent';
          break;
        case 4:
          label = 'Delete attendance';
          break;
        case 5:
          label = 'Attendance edited';
          break;
        default:
          label = 'Check-in / Check-out';
          break;
      }
    }

    if (type == 3) return label;

    final start = _sessionClock(action.checkInTime);
    final end = _sessionClock(action.checkOutTime);
    final time = start.isNotEmpty && end.isNotEmpty
        ? '$start - $end'
        : start.isNotEmpty
        ? start
        : end;
    if (time.isNotEmpty && time != '—') {
      label = '$label · $time';
    }
    return label;
  }

  String _webStatusLabel(int? status) {
    switch (status) {
      case 2:
        return 'Approved';
      case 3:
        return 'Rejected';
      case 4:
        return 'Cancelled';
      case 5:
        return 'Replaced';
      case 1:
      default:
        return 'Pending';
    }
  }

  Widget _buildWebCreateTable(BuildContext context, List<ExistingRequestAction> actions) {
    final colorScheme = context.colorScheme;
    final headerStyle = context.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600);
    final cellStyle = context.textTheme.bodySmall;

    Widget headerCell(String text, {int flex = 1, double? width}) {
      final child = Text(text, style: headerStyle);
      if (width != null) return SizedBox(width: width, child: child);
      return Expanded(flex: flex, child: child);
    }

    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.25)),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Container(
            color: colorScheme.onSurface.applyOpacity(0.06),
            padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.small),
            child: Row(
              children: [
                headerCell('Id', width: 28),
                headerCell('Action', flex: 3),
                headerCell('Request time', flex: 2),
                headerCell('Status', width: 72),
              ],
            ),
          ),
          ...actions.map((action) {
            final statusColor = ManualEntryStatusHelper.color(action.status, context);
            return Container(
              decoration: BoxDecoration(
                border: Border(top: BorderSide(color: colorScheme.outline.applyOpacity(0.2))),
              ),
              padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.small),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 28,
                    child: Text('${action.requestNumber ?? 1}', style: cellStyle),
                  ),
                  Expanded(
                    flex: 3,
                    child: Text(_webActionSummary(action), style: cellStyle),
                  ),
                  Expanded(
                    flex: 2,
                    child: Text(
                      _formatRequestTime(action.createdAt),
                      style: cellStyle?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
                    ),
                  ),
                  SizedBox(
                    width: 72,
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall, vertical: 2),
                        decoration: BoxDecoration(
                          color: statusColor.applyOpacity(0.15),
                          borderRadius: ShapeBorderRadius.small,
                        ),
                        child: Text(
                          _webStatusLabel(action.status),
                          style: context.textTheme.labelSmall?.copyWith(
                            color: statusColor,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildRequestsTable(BuildContext context, List<ExistingRequestAction> actions) {
    if (actions.isEmpty) return const SizedBox.shrink();
    if (widget.webCreateLayout) return _buildWebCreateTable(context, actions);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: actions
          .map(
            (action) => Padding(
              padding: const EdgeInsets.only(bottom: Spacing.small),
              child: CompactActionRow(
                action: action,
                formatDate: _formatDate,
                formatTime: _formatTime,
                isManualEntryContext: true,
              ),
            ),
          )
          .toList(),
    );
  }
}

class CompactActionRow extends StatelessWidget {
  const CompactActionRow({
    super.key,
    required this.action,
    required this.formatDate,
    required this.formatTime,
    this.isManualEntryContext = false,
  });

  final ExistingRequestAction action;
  final String Function(DateTime?) formatDate;
  final String Function(DateTime?) formatTime;
  final bool isManualEntryContext;

  String? _approvalRequestTypeLabel(int? type) {
    return switch (type) {
      1 || 2 => AttendanceApprovalTypeHelper.requestTypeLabel(type),
      3 => AppLocalizations.current.missedSelfieActions,
      _ => null,
    };
  }

  Widget _buildTimingRow(BuildContext context, String label, String value) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          flex: 2,
          child: Text(
            label,
            style: textTheme.bodySmall?.copyWith(
              color: colorScheme.onSurface.applyOpacity(0.55),
              fontWeight: FontWeight.w500,
            ),
          ),
        ),
        Expanded(
          flex: 3,
          child: Text(value, style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface)),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.55);
    final statusColor = ManualEntryStatusHelper.color(action.status, context);

    final String actionText = (action.actionType == null && action.checkInTime != null && action.checkOutTime != null)
        ? 'Check-in / Check-out - ${action.checkInTime} - ${action.checkOutTime}'
        : AttendanceApprovalActionUiHelper.formatDisplayApprovalActionLabel(context, action);

    final String actorText = AttendanceApprovalActionUiHelper.formatApprovalActorDisplay(
      context,
      action.performedByName,
      action.performedByUserType,
    );

    final dateStr = action.performedAt != null ? formatDate(action.performedAt) : '';
    final timeStr = action.performedAt != null ? formatTime(action.performedAt) : '';
    final dateTimeStr = [dateStr, timeStr].where((s) => s.isNotEmpty).join(' ');

    final String requestTypeLabel = action.actionType != null
        ? (isManualEntryContext || action.manualEntryRequestId != null
              ? action.manualEntryActionLabel
              : AttendanceApprovalTypeHelper.label(action.actionType))
        : '—';
    final approvalRequestType = _approvalRequestTypeLabel(action.type);

    return Container(
      padding: const EdgeInsets.all(Spacing.medium),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(
          color: colorScheme.outline.applyOpacity(Theme.of(context).brightness == Brightness.light ? 0.3 : 0.12),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Row
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  approvalRequestType ??
                      (requestTypeLabel != '—'
                          ? requestTypeLabel
                          : (action.checkInTime != null && action.checkOutTime != null
                                ? 'Check-in / Check-out'
                                : 'Manual Entry')),
                  style: textTheme.titleSmall?.copyWith(color: colorScheme.onSurface, fontWeight: FontWeight.bold),
                ),
              ),
              const Gap(Spacing.small),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
                decoration: BoxDecoration(
                  color: statusColor.applyOpacity(0.15),
                  borderRadius: ShapeBorderRadius.small,
                  border: Border.all(color: statusColor.applyOpacity(0.3)),
                ),
                child: Text(
                  ManualEntryStatusHelper.label(action.status),
                  style: textTheme.labelSmall?.copyWith(color: statusColor, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),

          // Timings Box (Only show if we have scheduled or actual times)
          if (action.scheduledTime != null || action.actualTime != null)
            Container(
              margin: const EdgeInsets.only(top: Spacing.medium, bottom: Spacing.medium),
              padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
              decoration: BoxDecoration(
                color: colorScheme.onSurface.applyOpacity(0.025),
                borderRadius: ShapeBorderRadius.small,
                border: Border.all(
                  color: colorScheme.onSurface.applyOpacity(
                    Theme.of(context).brightness == Brightness.light ? 0.15 : 0.06,
                  ),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (approvalRequestType != null) ...[
                    _buildTimingRow(context, '${l10n.requestType}:', approvalRequestType),
                    const Gap(Spacing.xSmall),
                  ],
                  _buildTimingRow(
                    context,
                    '${l10n.attendanceApprovalScheduledTime}:',
                    action.scheduledTime != null
                        ? '${formatDate(action.scheduledTime)} ${formatTime(action.scheduledTime)}'
                        : '—',
                  ),
                  const Gap(Spacing.xSmall),
                  _buildTimingRow(
                    context,
                    '${l10n.attendanceApprovalActualTime}:',
                    action.actualTime != null
                        ? '${formatDate(action.actualTime)} ${formatTime(action.actualTime)}'
                        : '—',
                  ),
                ],
              ),
            )
          else
            const Gap(Spacing.medium),

          // Footer
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${l10n.attendanceApprovalActionColumn}: $actionText',
                      style: textTheme.labelMedium?.copyWith(
                        color: colorScheme.onSurface.applyOpacity(0.9),
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const Gap(Spacing.xSmall),
                    Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(
                            text: 'By: $actorText',
                            style: textTheme.bodySmall?.copyWith(color: mutedColor),
                          ),
                          if (dateTimeStr.isNotEmpty) ...[
                            TextSpan(
                              text: ' · ',
                              style: textTheme.bodySmall?.copyWith(color: mutedColor),
                            ),
                            TextSpan(
                              text: dateTimeStr,
                              style: textTheme.bodySmall?.copyWith(color: mutedColor),
                            ),
                          ],
                        ],
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
