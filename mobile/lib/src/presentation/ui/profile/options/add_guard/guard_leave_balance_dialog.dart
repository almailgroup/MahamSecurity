import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

Future<void> showGuardLeaveBalanceDialog(
  BuildContext context, {
  required String guardId,
  String? policyName,
}) {
  final repository = RepositoryProvider.of<LeaveRepository>(context);
  return showDialog<void>(
    context: context,
    builder: (dialogContext) => _GuardLeaveBalanceDialog(
      repository: repository,
      guardId: guardId,
      policyName: policyName,
    ),
  );
}

class _LeaveBalanceItem {
  const _LeaveBalanceItem({
    required this.leaveName,
    required this.leaveCode,
    required this.leaveType,
    required this.allocated,
    required this.taken,
    required this.remaining,
    required this.carryForwardDays,
    required this.eligibleAfterDays,
    required this.documentsRequired,
    required this.advanceNoticeRequired,
    required this.advanceRules,
  });

  final String leaveName;
  final String leaveCode;
  final int leaveType;
  final num allocated;
  final num taken;
  final num remaining;
  final int carryForwardDays;
  final int eligibleAfterDays;
  final bool documentsRequired;
  final bool advanceNoticeRequired;
  final List<({int leaveDays, int applyBeforeDays})> advanceRules;

  static List<_LeaveBalanceItem> fromLeaveData(LeaveData data) {
    return (data.leaveBalancesRaw ?? const <dynamic>[])
        .whereType<Map<String, dynamic>>()
        .map(_LeaveBalanceItem.fromMap)
        .toList();
  }

  factory _LeaveBalanceItem.fromMap(Map<String, dynamic> item) {
    final allocated = item['allocatedDays'] as num? ?? 0;
    final taken = item['takenDays'] as num? ?? 0;
    final remaining = item['remainingDays'] as num? ?? (allocated - taken < 0 ? 0 : allocated - taken);
    final rules = (item['advanceNoticeDays'] as List<dynamic>? ?? const <dynamic>[])
        .whereType<Map<String, dynamic>>()
        .map(
          (rule) => (
            leaveDays: (rule['leaveDays'] as num?)?.toInt() ?? 0,
            applyBeforeDays: (rule['applyBeforeDays'] as num?)?.toInt() ?? 0,
          ),
        )
        .toList();

    return _LeaveBalanceItem(
      leaveName: item['leaveName']?.toString() ?? '',
      leaveCode: item['leaveCode']?.toString() ?? '',
      leaveType: (item['leaveType'] as num?)?.toInt() ?? 0,
      allocated: allocated,
      taken: taken,
      remaining: remaining,
      carryForwardDays: (item['carryForwardDays'] as num?)?.toInt() ?? 0,
      eligibleAfterDays: (item['eligibleAfterDays'] as num?)?.toInt() ?? 0,
      documentsRequired: item['medicalDocumentRequired'] == true,
      advanceNoticeRequired: item['advanceNoticeRequired'] == true,
      advanceRules: rules,
    );
  }
}

class _GuardLeaveBalanceDialog extends StatefulWidget {
  const _GuardLeaveBalanceDialog({
    required this.repository,
    required this.guardId,
    this.policyName,
  });

  final LeaveRepository repository;
  final String guardId;
  final String? policyName;

  @override
  State<_GuardLeaveBalanceDialog> createState() => _GuardLeaveBalanceDialogState();
}

class _GuardLeaveBalanceDialogState extends State<_GuardLeaveBalanceDialog> {
  List<_LeaveBalanceItem> _balances = const [];
  String? _policyName;
  bool _loading = true;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _policyName = widget.policyName;
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await widget.repository.getAvailableLeaves(guardId: widget.guardId);
      if (!mounted) return;
      setState(() {
        _balances = _LeaveBalanceItem.fromLeaveData(data);
        final fetchedName = data.policyName?.trim();
        if (fetchedName != null && fetchedName.isNotEmpty) {
          _policyName = fetchedName;
        }
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = error;
      });
    }
  }

  String _days(num value) {
    if (value == value.roundToDouble()) return value.toInt().toString();
    return value.toString();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final policyName = _policyName?.trim();
    final title = policyName == null || policyName.isEmpty
        ? l10n.leaveBalances
        : '${l10n.leaveBalances} - $policyName';

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xLarge),
      backgroundColor: colorScheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.large),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560, maxHeight: 680),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.medium, Spacing.small, Spacing.small),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      title,
                      style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            const CommonDivider(paddingSize: Spacing.none),
            Flexible(
              child: _loading
                  ? const Padding(
                      padding: EdgeInsets.symmetric(vertical: Spacing.xxLarge),
                      child: Center(child: LoadingIndicator()),
                    )
                  : _error != null
                  ? Padding(
                      padding: const EdgeInsets.all(Spacing.large),
                      child: DataErrorView(error: _error!, onRetry: _load),
                    )
                  : _balances.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.symmetric(vertical: Spacing.xxLarge, horizontal: Spacing.large),
                      child: Text(
                        l10n.noLeaveBalancesFound,
                        textAlign: TextAlign.center,
                        style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                      ),
                    )
                  : ListView.separated(
                      shrinkWrap: true,
                      padding: const EdgeInsets.all(Spacing.large),
                      itemCount: _balances.length,
                      separatorBuilder: (_, _) => const Gap(Spacing.medium),
                      itemBuilder: (context, index) => _LeaveBalanceCard(item: _balances[index], days: _days),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LeaveBalanceCard extends StatelessWidget {
  const _LeaveBalanceCard({required this.item, required this.days});

  final _LeaveBalanceItem item;
  final String Function(num value) days;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final success = StatusColor.maybeOf(context)?.success ?? const Color(0xFF16A34A);
    final paidLabel = switch (item.leaveType) {
      1 => l10n.leavePaidShort,
      0 || 2 => l10n.leaveUnpaidShort,
      _ => null,
    };
    final paid = item.leaveType == 1;

    return Container(
      padding: const EdgeInsets.all(Spacing.normal),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest.withValues(alpha: 0.35),
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: colorScheme.outline.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: Spacing.small,
            runSpacing: Spacing.small,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                item.leaveName.isEmpty ? item.leaveCode : item.leaveName,
                style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
              ),
              if (item.leaveCode.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
                  decoration: BoxDecoration(
                    color: colorScheme.onSurface.withValues(alpha: 0.12),
                    borderRadius: ShapeBorderRadius.small,
                  ),
                  child: Text(
                    item.leaveCode,
                    style: context.textTheme.labelSmall?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
              if (paidLabel != null)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
                  decoration: BoxDecoration(
                    color: (paid ? success : colorScheme.onSurfaceVariant).withValues(alpha: 0.15),
                    borderRadius: ShapeBorderRadius.small,
                  ),
                  child: Text(
                    paidLabel,
                    style: context.textTheme.labelSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: paid ? success : colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
            ],
          ),
          const Gap(Spacing.medium),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.medium),
            decoration: BoxDecoration(
              color: colorScheme.surface.withValues(alpha: 0.6),
              borderRadius: ShapeBorderRadius.small,
              border: Border.all(color: colorScheme.outline.withValues(alpha: 0.2)),
            ),
            child: Row(
              children: [
                _Stat(
                  label: l10n.leaveBalanceAllocated,
                  value: days(item.allocated),
                ),
                _Stat(
                  label: l10n.leaveBalanceTaken,
                  value: days(item.taken),
                  valueColor: colorScheme.error,
                ),
                _Stat(
                  label: l10n.leaveBalanceRemaining,
                  value: days(item.remaining),
                  valueColor: success,
                ),
              ],
            ),
          ),
          const Gap(Spacing.medium),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _Detail(label: l10n.carryForward, value: '${item.carryForwardDays}'),
              ),
              const Gap(Spacing.medium),
              Expanded(
                child: _Detail(label: l10n.eligibleAfter, value: '${item.eligibleAfterDays}'),
              ),
            ],
          ),
          const Gap(Spacing.medium),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _Detail(
                  label: l10n.medicalDoc,
                  value: item.documentsRequired ? l10n.yesLabel : l10n.noLabel,
                ),
              ),
              const Gap(Spacing.medium),
              Expanded(
                child: _Detail(
                  label: l10n.advanceNotice,
                  value: item.advanceNoticeRequired ? l10n.yesLabel : l10n.noLabel,
                  notes: item.advanceNoticeRequired
                      ? item.advanceRules
                            .map(
                              (rule) => l10n.advanceNoticeRuleHint(rule.leaveDays, rule.applyBeforeDays),
                            )
                            .toList()
                      : const [],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value, this.valueColor});

  final String label;
  final String value;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(
            label,
            textAlign: TextAlign.center,
            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
          ),
          const Gap(Spacing.xSmall),
          Text(
            value,
            style: context.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w700,
              color: valueColor,
            ),
          ),
        ],
      ),
    );
  }
}

class _Detail extends StatelessWidget {
  const _Detail({required this.label, required this.value, this.notes = const []});

  final String label;
  final String value;
  final List<String> notes;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
        ),
        const Gap(Spacing.xSmall),
        Text(value, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
        for (final note in notes) ...[
          const Gap(Spacing.xSmall),
          Text(
            note,
            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
          ),
        ],
      ],
    );
  }
}
