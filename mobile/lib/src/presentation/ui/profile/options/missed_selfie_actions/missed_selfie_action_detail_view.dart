import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/environment/environment.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/model/missed_selfie_action_model.dart';
import 'package:security_saas/src/data/model/user_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/helpers/attendance_approval_action_ui_helper.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/selfie_reminder_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/utils/enum.dart';

class MissedSelfieActionDetailArgs {
  const MissedSelfieActionDetailArgs({required this.item});

  final MissedSelfieActionModel item;
}

class MissedSelfieActionDetailScreen extends StatefulWidget {
  const MissedSelfieActionDetailScreen({super.key, required this.args});

  final MissedSelfieActionDetailArgs args;

  @override
  State<MissedSelfieActionDetailScreen> createState() => _MissedSelfieActionDetailScreenState();
}

class _MissedSelfieActionDetailScreenState extends State<MissedSelfieActionDetailScreen> {
  SelfieReminderDetailPayload _payload = const SelfieReminderDetailPayload();
  bool _loadingHistory = true;

  MissedSelfieActionModel get _item => widget.args.item;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadHistory());
  }

  Future<void> _revoke() async {
    final result = await showRevokePenaltyDialog(
      context: context,
      requireAttendanceAction: true,
      previousActionExists: _item.hasPreviousDayFinalAction == true,
      previousActionLabel: _item.previousDayFinalActionLabel,
      previousRejectionActionType: _item.previousDayFinalRejectionActionType,
      previousPenaltyAmount: _item.previousDayFinalPenaltyAmount,
    );
    if (result == null || !mounted) return;
    final id = _item.id?.trim() ?? '';
    if (id.isEmpty) return;

    try {
      await context.read<GuardRepository>().revokeSelfieReminder(
        id: id,
        revokeReason: result.revokeReason,
        attendanceAction: result.attendanceAction,
      );
      if (!mounted) return;
      showSuccessMessage(context: context, content: context.localizations.actionRevokedSuccessfully);
      context.pop(true);
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: selfieReminderErrorMessage(error));
    }
  }

  Future<void> _loadHistory() async {
    final id = _item.id?.trim() ?? '';
    if (id.isEmpty) {
      if (mounted) setState(() => _loadingHistory = false);
      return;
    }
    try {
      final payload = await context.read<GuardRepository>().getSelfieReminderActionHistory(id);
      if (mounted) setState(() => _payload = payload);
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: selfieReminderErrorMessage(error));
    } finally {
      if (mounted) setState(() => _loadingHistory = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final timezone = context.read<CommonRepository>().getCompanyTimeZone();
    final actor = selfieReminderActorStatus(_item);
    final imageUrl = _selfieImageUrl(_item.selfieImageUrl);
    final sender = _senderLabel(l10n);
    final deadline = (_item.graceDeadlineAt ?? '').trim().isNotEmpty ? _item.graceDeadlineAt : _item.deadlineAt;
    final isOnTime = _item.status == SelfieReminderRequestStatus.responded;
    final showRecommendation = !isOnTime && selfieReminderShowsSiteRecommendation(actor);
    final escalatedToCompany = !isOnTime && actor.siteStatus == selfieReminderEscalatedStatus;
    final penaltyAmount = _item.penalty?.sitePenaltyAmount ?? _item.penalty?.companyPenaltyAmount;
    final showPenalty =
        _item.reviewDecision == SelfieReminderReviewDecision.rejected &&
        _item.reviewAction == SelfieReminderReviewAction.penalty &&
        penaltyAmount != null &&
        penaltyAmount > 0;

    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.fromValue(userData?.userType);
    final showRevoke = canReviewPenalties(userType, permissions) && canRevokeSelfieDayFinal(_item);
    final ownership = selfieDayFinalOwnership(_item);

    return Scaffold(
      appBar: CustomAppBar(title: l10n.selfieReminderDetails, onPressed: () => context.pop()),
      bottomNavigationBar: showRevoke
          ? BottomButtonView(
              child: AttendanceApprovalActionButton(
                label: l10n.approvalRevokeCurrentFinal.toUpperCase(),
                color: context.colorScheme.error,
                onPressed: _revoke,
                textStyle: context.textTheme.labelMedium,
              ),
            )
          : null,
      body: SafeArea(
        top: false,
        child: ListView(
          padding: EdgeInsets.fromLTRB(
            Spacing.large,
            Spacing.medium,
            Spacing.large,
            Spacing.large + MediaQuery.viewInsetsOf(context).bottom,
          ),
          children: [
            if (_loadingHistory || _payload.existingActions.isNotEmpty) ...[
              _ExistingActionsPanel(
                loading: _loadingHistory,
                actions: _payload.existingActions,
                warningMessageKey: _payload.warningMessageKey,
                timezone: timezone,
              ),
              const Gap(Spacing.large),
            ],
            CommonCard(
              padding: const EdgeInsets.all(Spacing.normal),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(_item.guard?.name ?? l10n.unknownGuard, style: context.textTheme.titleMedium),
                      ),
                      _ReminderStatusBadge(status: _item.status),
                    ],
                  ),
                  if ((_item.site?.name ?? '').trim().isNotEmpty) ...[
                    const Gap(Spacing.xSmall),
                    _DetailLine(label: l10n.siteName, value: _item.site!.name!),
                  ],
                  if ((_item.shift?.shiftName ?? '').trim().isNotEmpty) ...[
                    const Gap(Spacing.xSmall),
                    _DetailLine(
                      label: l10n.shift,
                      value: '${_item.shift!.shiftName} (${_item.shift!.startTime} - ${_item.shift!.endTime})',
                    ),
                  ],
                  const Gap(Spacing.xSmall),
                  _DetailLine(label: l10n.sentBy, value: sender),
                  const Gap(Spacing.xSmall),
                  _DetailLine(label: l10n.sentAt, value: _formatWhen(_item.sentAt, timezone)),
                  const Gap(Spacing.xSmall),
                  _DetailLine(label: l10n.deadline, value: _formatWhen(deadline, timezone)),
                ],
              ),
            ),
            if (!isOnTime) ...[
              const Gap(Spacing.medium),
              Wrap(
                spacing: Spacing.small,
                runSpacing: Spacing.xSmall,
                children: [
                  _StatusChip(label: l10n.siteStatus, status: actor.siteStatus),
                  _StatusChip(label: l10n.companyStatus, status: actor.companyStatus),
                ],
              ),
            ],
            if (escalatedToCompany) ...[
              const Gap(Spacing.small),
              Text(l10n.selfieReminderEscalatedToCompany, style: context.textTheme.labelMedium),
            ],
            if (showRecommendation) ...[
              const Gap(Spacing.small),
              Text(l10n.selfieReminderSiteRecommendation, style: context.textTheme.labelMedium),
              const Gap(Spacing.xSmall),
              _DetailLine(label: l10n.selfieReminderDecision, value: _decisionLabel(l10n, _item.siteReviewDecision)),
              if (_item.siteReviewDecision == SelfieReminderReviewDecision.rejected) ...[
                const Gap(Spacing.xSmall),
                _DetailLine(label: l10n.selfieReminderReviewAction, value: _actionLabel(l10n, _item.siteReviewAction)),
              ],
            ],
            if ((_item.siteReviewNotes ?? '').trim().isNotEmpty) ...[
              const Gap(Spacing.medium),
              Text(l10n.selfieReminderSiteReviewReason, style: context.textTheme.titleSmall),
              const Gap(Spacing.xSmall),
              Text(_item.siteReviewNotes!.trim(), style: context.textTheme.bodyMedium),
            ],
            if ((_item.guardReason ?? '').trim().isNotEmpty) ...[
              const Gap(Spacing.medium),
              Text(l10n.selfieReminderGuardReason, style: context.textTheme.titleSmall),
              const Gap(Spacing.xSmall),
              Text(_item.guardReason!.trim(), style: context.textTheme.bodyMedium),
            ],
            if (imageUrl.isNotEmpty) ...[
              const Gap(Spacing.medium),
              Text(l10n.selfieReminderUploadedSelfie, style: context.textTheme.titleSmall),
              const Gap(Spacing.xSmall),
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: ColoredBox(
                  color: context.colorScheme.surfaceContainerHighest,
                  child: Image.network(
                    imageUrl,
                    width: double.infinity,
                    fit: BoxFit.fitWidth,
                    errorBuilder: (context, error, stackTrace) =>
                        const SizedBox(height: 120, child: Center(child: Icon(Icons.broken_image_outlined))),
                  ),
                ),
              ),
            ],
            if (_item.reviewDecision != null) ...[
              const Gap(Spacing.medium),
              _DetailLine(label: l10n.selfieReminderDecision, value: _decisionLabel(l10n, _item.reviewDecision)),
              if (_item.reviewDecision == SelfieReminderReviewDecision.rejected) ...[
                const Gap(Spacing.xSmall),
                _DetailLine(label: l10n.selfieReminderReviewAction, value: _actionLabel(l10n, _item.reviewAction)),
                if (ownership != null) ...[const Gap(Spacing.xSmall), DayFinalOwnershipBadge(ownership: ownership)],
              ],
              if (showPenalty) ...[
                const Gap(Spacing.xSmall),
                _DetailLine(label: l10n.selfieReminderPenaltyAmount, value: penaltyAmount.toStringAsFixed(2)),
              ],
              if ((_item.reviewNotes ?? '').trim().isNotEmpty) ...[
                const Gap(Spacing.xSmall),
                _DetailLine(label: l10n.selfieReminderCompanyReviewReason, value: _item.reviewNotes!.trim()),
              ],
              const Gap(Spacing.xSmall),
              _DetailLine(label: l10n.selfieReminderReviewedAt, value: _formatWhen(_item.reviewedAt, timezone)),
            ],
            const Gap(Spacing.large),
            Text(l10n.selfieReminderActionHistory, style: context.textTheme.titleSmall),
            const Gap(Spacing.xSmall),
            Text(l10n.selfieReminderHistoryThisReminder, style: context.textTheme.bodySmall),
            const Gap(Spacing.small),
            if (_loadingHistory)
              const LoadingIndicator(size: 24)
            else if (_payload.history.isEmpty)
              Text(l10n.selfieReminderActionHistoryEmpty, style: context.textTheme.bodyMedium)
            else
              ..._payload.history.map((entry) => _HistoryTile(entry: entry, timezone: timezone)),
          ],
        ),
      ),
    );
  }

  String _senderLabel(AppLocalizations l10n) {
    final name = _item.requestedByUser?.name?.trim() ?? '';
    if (name.isNotEmpty) return name;
    if (_item.source == SelfieReminderSource.scheduled) return l10n.selfieReminderSentBySystem;
    return '-';
  }

  String _decisionLabel(AppLocalizations l10n, int? decision) {
    if (decision == SelfieReminderReviewDecision.accepted) return l10n.approve;
    if (decision == SelfieReminderReviewDecision.rejected) return l10n.reject;
    return '-';
  }

  String _actionLabel(AppLocalizations l10n, int? action) {
    return switch (action) {
      SelfieReminderReviewAction.absent => l10n.selfieReminderActionAbsent,
      SelfieReminderReviewAction.halfDay => l10n.selfieReminderActionHalfDay,
      SelfieReminderReviewAction.penalty => l10n.selfieReminderActionPenalty,
      _ => '-',
    };
  }
}

const _missedSelfieRequestType = 3;
const _earlyCheckoutRequestType = 2;
const _halfDayRejectionAction = 2;
const _rejectedActionStatus = 3;
const _shiftWarningMultiple = 'attendance.Shift_action_warning_multiple';

class _ExistingActionsPanel extends StatefulWidget {
  const _ExistingActionsPanel({
    required this.loading,
    required this.actions,
    required this.warningMessageKey,
    required this.timezone,
  });

  final bool loading;
  final List<SelfieExistingAction> actions;
  final String? warningMessageKey;
  final String timezone;

  @override
  State<_ExistingActionsPanel> createState() => _ExistingActionsPanelState();
}

class _ExistingActionsPanelState extends State<_ExistingActionsPanel> {
  bool _expanded = true;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final borderColor = colorScheme.outline.applyOpacity(0.22);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.28),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: widget.loading
          ? Padding(
              padding: const EdgeInsets.symmetric(vertical: Spacing.xLarge),
              child: Column(
                children: [
                  const LoadingIndicator(size: 24),
                  const Gap(Spacing.small),
                  Text(l10n.selfieExistingActionsLoading, style: context.textTheme.bodySmall),
                ],
              ),
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                InkWell(
                  onTap: () => setState(() => _expanded = !_expanded),
                  borderRadius: BorderRadius.circular(12),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.medium),
                    child: Row(
                      children: [
                        Icon(Icons.assignment_outlined, size: 18, color: colorScheme.onSurface.applyOpacity(0.7)),
                        const Gap(Spacing.small),
                        Expanded(
                          child: Text(
                            l10n.attendanceApprovalExistingActionsFound,
                            style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                          ),
                        ),
                        Icon(
                          _expanded ? Icons.expand_less : Icons.expand_more,
                          color: colorScheme.onSurface.applyOpacity(0.6),
                        ),
                      ],
                    ),
                  ),
                ),
                if (_expanded) ...[
                  Divider(height: 1, color: borderColor),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.medium, Spacing.normal, Spacing.normal),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        _ExistingActionsHelp(message: _warningMessage(l10n)),
                        const Gap(Spacing.medium),
                        _ExistingActionsTable(actions: widget.actions, timezone: widget.timezone),
                      ],
                    ),
                  ),
                ],
              ],
            ),
    );
  }

  String _warningMessage(AppLocalizations l10n) {
    if (widget.warningMessageKey == _shiftWarningMultiple) {
      return l10n.selfieExistingActionWarningMultiple;
    }
    return l10n.selfieExistingActionWarningSingle;
  }
}

class _ExistingActionsHelp extends StatelessWidget {
  const _ExistingActionsHelp({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.45),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.info_outline, size: 16, color: colorScheme.onSurface.applyOpacity(0.6)),
            const Gap(Spacing.small),
            Expanded(
              child: Text(
                message,
                style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.75)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ExistingActionsTable extends StatelessWidget {
  const _ExistingActionsTable({required this.actions, required this.timezone});

  final List<SelfieExistingAction> actions;
  final String timezone;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final headerStyle = context.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600);
    const highlightBorder = Color(0xFF9E9E9E);

    return DecoratedBox(
      position: DecorationPosition.foreground,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: highlightBorder, width: 1.5),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(8),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final tableWidth = constraints.maxWidth < 980 ? 980.0 : constraints.maxWidth;
            return SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: SizedBox(
                width: tableWidth,
                child: Table(
                  border: const TableBorder(horizontalInside: BorderSide(color: highlightBorder)),
                  columnWidths: const {
                    0: FlexColumnWidth(0.7),
                    1: FlexColumnWidth(1.7),
                    2: FlexColumnWidth(2.2),
                    3: FlexColumnWidth(2.8),
                    4: FlexColumnWidth(1.3),
                    5: FlexColumnWidth(1.6),
                    6: FlexColumnWidth(2.2),
                  },
                  defaultVerticalAlignment: TableCellVerticalAlignment.middle,
                  children: [
                    TableRow(
                      decoration: BoxDecoration(color: colorScheme.surfaceContainerHighest.applyOpacity(0.7)),
                      children: [
                        _headerCell(l10n.selfieExistingActionColumnId, headerStyle),
                        _headerCell(l10n.requestType, headerStyle),
                        _headerCell(l10n.selfieExistingActionScheduledTime, headerStyle),
                        _headerCell(l10n.selfieExistingActionActualTime, headerStyle),
                        _headerCell(l10n.attendanceApprovalActionColumn, headerStyle),
                        _headerCell(l10n.selfieExistingActionBy, headerStyle),
                        _headerCell(l10n.selfieExistingActionDateTime, headerStyle),
                      ],
                    ),
                    for (var index = 0; index < actions.length; index++)
                      TableRow(
                        children: [
                          _bodyCell(Text('${_rowId(actions[index], index)}', style: context.textTheme.bodySmall)),
                          _bodyCell(_RequestTypeBadge(type: actions[index].type)),
                          _bodyCell(
                            Text(
                              _formatTableWhen(actions[index].scheduledTime, timezone),
                              style: context.textTheme.bodySmall,
                            ),
                          ),
                          _bodyCell(_ActualTimeCell(action: actions[index], timezone: timezone)),
                          _bodyCell(
                            Text(_existingActionLabel(context, actions[index]), style: context.textTheme.bodySmall),
                          ),
                          _bodyCell(
                            Text(
                              AttendanceApprovalActionUiHelper.formatApprovalActorDisplay(
                                context,
                                actions[index].performedByName,
                                actions[index].performedByUserType,
                              ),
                              style: context.textTheme.bodySmall,
                            ),
                          ),
                          _bodyCell(
                            Text(
                              _formatTableWhen(actions[index].performedAt, timezone),
                              style: context.textTheme.bodySmall,
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  int _rowId(SelfieExistingAction action, int index) {
    final number = action.requestNumber;
    if (number == null || number <= 0) return index + 1;
    return number;
  }
}

class _RequestTypeBadge extends StatelessWidget {
  const _RequestTypeBadge({required this.type});

  final int? type;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 3),
          child: Text(
            _requestTypeLabel(context.localizations, type),
            style: context.textTheme.labelSmall?.copyWith(fontWeight: FontWeight.w500),
          ),
        ),
      ),
    );
  }
}

class _ActualTimeCell extends StatelessWidget {
  const _ActualTimeCell({required this.action, required this.timezone});

  final SelfieExistingAction action;
  final String timezone;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final prefix = _actualTimePrefix(context.localizations, action.type);
    return Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: '$prefix: ',
            style: context.textTheme.labelSmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.6), fontSize: 11),
          ),
          TextSpan(text: _formatTableWhen(action.actualTime, timezone), style: context.textTheme.bodySmall),
        ],
      ),
    );
  }
}

Widget _headerCell(String label, TextStyle? style) {
  return Padding(
    padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.medium),
    child: Text(label, style: style),
  );
}

Widget _bodyCell(Widget child) {
  return Padding(
    padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.medium),
    child: child,
  );
}

String _requestTypeLabel(AppLocalizations l10n, int? type) {
  if (type == _missedSelfieRequestType) return l10n.selfieExistingActionMissedSelfie;
  if (type == _earlyCheckoutRequestType) return l10n.attendanceApprovalEarlyCheckOutTitle;
  if (type == 1) return l10n.attendanceApprovalLateCheckInTitle;
  return l10n.unknown;
}

String _actualTimePrefix(AppLocalizations l10n, int? type) {
  if (type == _missedSelfieRequestType) return l10n.deadline;
  if (type == _earlyCheckoutRequestType) return l10n.checkOut;
  return l10n.checkIn;
}

String _existingActionLabel(BuildContext context, SelfieExistingAction action) {
  final status = action.companyStatus ?? action.status;
  if (action.rejectionActionType == _halfDayRejectionAction && status == _rejectedActionStatus) {
    return context.localizations.selfieReminderActionHalfDay;
  }
  return AttendanceApprovalActionUiHelper.formatDisplayApprovalActionLabel(
    context,
    ExistingRequestAction(
      requestLabel: action.requestLabel,
      requestNumber: action.requestNumber,
      actionLabel: action.actionLabel,
      performedByName: action.performedByName,
      performedAt: _parseDate(action.performedAt),
      status: action.status,
      rejectionActionType: action.rejectionActionType,
      penaltyAmount: action.penaltyAmount,
      siteApprovedAt: _parseDate(action.siteApprovedAt),
      companyStatus: action.companyStatus,
      siteStatus: action.siteStatus,
    ),
  );
}

DateTime? _parseDate(String? raw) {
  final value = raw?.trim() ?? '';
  if (value.isEmpty) return null;
  return DateTime.tryParse(value);
}

String _formatTableWhen(String? raw, String timezone) {
  final value = raw?.trim() ?? '';
  if (value.isEmpty) return '-';
  return DateTime.tryParse(value)?.convertUtcToZone(timezone, 'dd/MM/yyyy hh:mm a') ?? '-';
}

String _formatWhen(String? raw, String timezone) {
  final value = raw?.trim() ?? '';
  if (value.isEmpty) return '-';
  return DateTime.tryParse(value)?.convertUtcToZone(timezone, 'dd MMM yyyy, HH:mm') ?? '-';
}

String _selfieImageUrl(String? path) {
  final value = path?.trim() ?? '';
  if (value.isEmpty) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  final base = AppEnvironment.fromDartEnvironment().imageBaseUrl;
  return '$base${value.startsWith('/') ? value.substring(1) : value}';
}

String _historyEventLabel(AppLocalizations l10n, SelfieReminderHistoryEntry entry) {
  if (entry.eventType == SelfieReminderHistoryEventType.escalated) {
    return l10n.selfieReminderHistoryEscalated;
  }
  if (entry.eventType == SelfieReminderHistoryEventType.revoked) {
    return l10n.selfieReminderHistoryRevoked;
  }
  if (entry.eventType == SelfieReminderHistoryEventType.approved) {
    return l10n.selfieReminderHistoryApproved;
  }
  if (entry.eventType == SelfieReminderHistoryEventType.superseded) {
    return l10n.selfieReminderHistorySuperseded;
  }
  if (entry.eventType == SelfieReminderHistoryEventType.actionUpdated) {
    return l10n.selfieReminderHistoryUpdated;
  }
  final action = switch (entry.newReviewAction) {
    SelfieReminderReviewAction.halfDay => l10n.selfieReminderActionHalfDay,
    SelfieReminderReviewAction.penalty => l10n.selfieReminderActionPenalty,
    SelfieReminderReviewAction.absent => l10n.selfieReminderActionAbsent,
    _ => '',
  };
  if (action.isEmpty) return l10n.selfieReminderHistoryRejected;
  return '${l10n.selfieReminderHistoryRejected} · $action';
}

class _HistoryTile extends StatelessWidget {
  const _HistoryTile({required this.entry, required this.timezone});

  final SelfieReminderHistoryEntry entry;
  final String timezone;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final amount = entry.newPenaltyAmount;
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.medium),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: CircleAvatar(radius: 4, backgroundColor: context.colorScheme.primary),
          ),
          const Gap(Spacing.small),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_formatWhen(entry.performedAt, timezone), style: context.textTheme.bodySmall),
                Text(_historyEventLabel(l10n, entry), style: context.textTheme.bodyMedium),
                if (amount != null && amount > 0)
                  Text(
                    '${l10n.selfieReminderPenaltyAmount}: ${amount.toStringAsFixed(2)}',
                    style: context.textTheme.bodySmall,
                  ),
                if ((entry.remark ?? '').trim().isNotEmpty)
                  Text(entry.remark!.trim(), style: context.textTheme.bodySmall),
                if ((entry.performedByName ?? '').trim().isNotEmpty)
                  Text('${l10n.selfieReminderChangedBy} ${entry.performedByName}', style: context.textTheme.bodySmall),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailLine extends StatelessWidget {
  const _DetailLine({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return RichText(
      text: TextSpan(
        style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface),
        children: [
          TextSpan(text: '$label: ', style: context.textTheme.bodySmall),
          TextSpan(text: value),
        ],
      ),
    );
  }
}

class _ReminderStatusBadge extends StatelessWidget {
  const _ReminderStatusBadge({required this.status});

  final int? status;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final (label, color) = switch (status) {
      SelfieReminderRequestStatus.sent => (l10n.selfieReminderStatusSent, context.colorScheme.primary),
      SelfieReminderRequestStatus.responded => (l10n.selfieReminderStatusResponded, const Color(0xFF00AA73)),
      SelfieReminderRequestStatus.warning => (l10n.selfieReminderStatusWarning, const Color(0xFFF5AF19)),
      SelfieReminderRequestStatus.reasonSubmitted => (l10n.selfieReminderStatusReview, const Color(0xFFF5AF19)),
      SelfieReminderRequestStatus.resolved => (l10n.selfieReminderStatusResolved, const Color(0xFF00AA73)),
      _ => (l10n.selfieReminderStatusMissed, context.colorScheme.error),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(16)),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(color: Colors.white, fontWeight: FontWeight.bold),
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.label, required this.status});

  final String label;
  final int status;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final text = selfieReminderActorStatusLabel(l10n, status);
    final color = selfieReminderActorStatusColor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: color.applyOpacity(0.15), borderRadius: BorderRadius.circular(16)),
      child: Text('$label: $text', style: context.textTheme.labelSmall?.copyWith(color: color)),
    );
  }
}
