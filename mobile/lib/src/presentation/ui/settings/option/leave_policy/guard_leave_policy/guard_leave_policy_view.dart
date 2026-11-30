import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/guard_leave_policy/logic/guard_leave_policy_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/guard_leave_policy/logic/guard_leave_policy_state.dart';

class GuardLeavePolicyView extends StatelessWidget {
  const GuardLeavePolicyView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GuardLeavePolicyCubit(
        leaveRepository: RepositoryProvider.of<LeaveRepository>(context),
      )..load(),
      child: const _GuardLeavePolicyBody(),
    );
  }
}

class _GuardLeavePolicyBody extends StatelessWidget {
  const _GuardLeavePolicyBody();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;

    return Scaffold(
      appBar: CustomAppBar(title: l10n.leavePolicy),
      body: BlocBuilder<GuardLeavePolicyCubit, GuardLeavePolicyState>(
        builder: (context, state) {
          if (state.isLoading) {
            return const Center(child: LoadingIndicator());
          }

          if (state.status is ProgressStatusFailed<bool>) {
            return Center(
              child: EmptyDataView(
                icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                title: l10n.noLeavePolicyFound,
                action: EmptyViewAction(
                  label: l10n.retry,
                  onPressed: () => context.read<GuardLeavePolicyCubit>().load(),
                ),
              ),
            );
          }

          final leaveData = state.leaveData;
          final balances = leaveData?.leaveBalancesRaw?.whereType<Map<String, dynamic>>().toList() ?? [];
          final hasPolicy = leaveData?.hasAssignment == true && (leaveData?.policyName?.isNotEmpty ?? false);

          if (!hasPolicy || balances.isEmpty) {
            return Center(
              child: EmptyDataView(
                icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                title: l10n.noLeavePolicyFound,
                description: l10n.noLeavePolicyAssigned,
              ),
            );
          }

          return RefreshIndicator(
            onRefresh: () => context.read<GuardLeavePolicyCubit>().load(),
            child: Scrollbar(
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: EdgeInsets.fromLTRB(
                  Spacing.large,
                  Spacing.large,
                  Spacing.large,
                  mediaQueryPadding.bottom + Spacing.large,
                ),
                children: [
                  _PolicySentence(l10n.leavePolicyIntro),
                  _PolicySentence(
                    l10n.leavePolicyEffectiveSentence(
                      leaveData!.policyName ?? l10n.leavePolicy,
                      _formatEffectiveFrom(context, leaveData.effectiveFrom),
                    ),
                  ),
                  _PolicySentence(l10n.leavePolicyYearTypeSentence(_leaveYearLabel(l10n, leaveData.leaveYearType))),
                  const Gap(Spacing.medium),
                  ...balances.map((balance) => _LeaveTypeSentences(balance: balance)),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _LeaveTypeSentences extends StatelessWidget {
  const _LeaveTypeSentences({required this.balance});

  final Map<String, dynamic> balance;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final isPaid = (balance['leaveType'] as num?)?.toInt() == 1;
    final leaveName = balance['leaveName']?.toString() ?? '';
    final leaveCode = balance['leaveCode']?.toString() ?? '';
    final allocated = _formatNumber(balance['allocatedDays']);
    final taken = _formatNumber(balance['takenDays']);
    final remaining = _formatNumber(balance['remainingDays']);
    final carryForward = _formatNumber(balance['carryForwardDays']);
    final eligibleAfter = _formatNumber(balance['eligibleAfterDays']);
    final carryForwardDays = _asNumber(balance['carryForwardDays']);
    final eligibleAfterDays = _asNumber(balance['eligibleAfterDays']);
    final medicalRequired = balance['medicalDocumentRequired'] == true;
    final advanceRequired = balance['advanceNoticeRequired'] == true;
    final noticeRules = (balance['advanceNoticeDays'] as List<dynamic>?)
            ?.whereType<Map<String, dynamic>>()
            .map(AdvanceNoticeDaysData.fromJson)
            .toList() ??
        const <AdvanceNoticeDaysData>[];
    final title = leaveCode.isEmpty ? leaveName : '$leaveName ($leaveCode)';

    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.large),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
          const Gap(Spacing.small),
          _PolicySentence(
            isPaid
                ? l10n.leaveTypePaidAllocationSentence(leaveName, leaveCode, allocated)
                : l10n.leaveTypeUnpaidAllocationSentence(leaveName, leaveCode, allocated),
          ),
          _PolicySentence(l10n.leaveTypeBalanceSentence(taken, remaining)),
          _PolicyCallout(
            carryForwardDays > 0
                ? l10n.leaveTypeCarryForwardSentence(carryForward)
                : l10n.leaveTypeNoCarryForwardSentence,
          ),
          _PolicyCallout(
            eligibleAfterDays > 0
                ? l10n.leaveTypeEligibleAfterSentence(eligibleAfter)
                : l10n.leaveTypeEligibleImmediatelySentence,
          ),
          _PolicyCallout(
            medicalRequired ? l10n.leaveTypeDocumentRequiredSentence : l10n.leaveTypeDocumentNotRequiredSentence,
          ),
          _PolicyCallout(
            advanceRequired
                ? l10n.leaveTypeAdvanceNoticeRequiredSentence
                : l10n.leaveTypeAdvanceNoticeNotRequiredSentence,
          ),
          if (advanceRequired)
            ...noticeRules.map(
              (rule) => _PolicyCallout(
                l10n.leaveTypeNoticeRuleSentence(_formatNumber(rule.leaveDays), _formatNumber(rule.applyBeforeDays)),
              ),
            ),
        ],
      ),
    );
  }
}

class _PolicySentence extends StatelessWidget {
  const _PolicySentence(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.small),
      child: Text(text, style: context.textTheme.bodyMedium?.copyWith(height: 1.45)),
    );
  }
}

class _PolicyCallout extends StatelessWidget {
  const _PolicyCallout(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: Spacing.small),
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small + 2),
      decoration: BoxDecoration(
        color: context.colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        text,
        style: context.textTheme.bodyMedium?.copyWith(height: 1.45, color: context.colorScheme.onSurface),
      ),
    );
  }
}

String _leaveYearLabel(AppLocalizations l10n, int? leaveYearType) {
  return switch (leaveYearType) {
    1 => l10n.calendarYear,
    2 => l10n.financialYear,
    3 => l10n.anniversaryYear,
    _ => '—',
  };
}

String _formatEffectiveFrom(BuildContext context, String? raw) {
  if (raw == null || raw.trim().isEmpty) return '—';
  final parsed = DateTime.tryParse(raw);
  if (parsed == null) return raw;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  if (timezone.trim().isEmpty) return DateFormat('d MMM yyyy').format(parsed.toLocal());
  return parsed.convertUtcToZone(timezone, 'd MMM yyyy');
}

num _asNumber(dynamic value) {
  if (value is num) return value;
  return num.tryParse(value?.toString() ?? '') ?? 0;
}

String _formatNumber(dynamic value) {
  final number = value is num ? value : num.tryParse(value?.toString() ?? '');
  if (number == null) return '0';
  if (number == number.roundToDouble()) return number.toInt().toString();
  return number.toString();
}
