import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/logic/attendance_grace_settings_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_widgets.dart';

class GracePreviewTab extends StatelessWidget {
  const GracePreviewTab({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final state = context.watch<AttendanceGraceSettingsCubit>().state;
    final cubit = context.read<AttendanceGraceSettingsCubit>();
    final siteSupervisorTrack = state.siteSupervisorTrack;

    return GraceOverlapScroll(
      slivers: [
        SliverPadding(
          padding: EdgeInsets.fromLTRB(
            Spacing.medium,
            Spacing.medium,
            Spacing.medium,
            Spacing.xLarge + MediaQuery.viewPaddingOf(context).bottom,
          ),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              Text(l10n.gracePreviewTitle, style: context.textTheme.titleMedium),
              const Gap(Spacing.xSmall),
              Text(
                siteSupervisorTrack ? l10n.gracePreviewDescriptionSiteSupervisor : l10n.gracePreviewDescription,
                style: context.textTheme.bodySmall,
              ),
              const Gap(Spacing.medium),
              GraceTargetPicker(
                scopeType: GraceScope.guard,
                selected: (state.selectedGuardId ?? '').isEmpty
                    ? null
                    : GraceNamedOption(id: state.selectedGuardId!, name: state.selectedGuardName ?? ''),
                label: l10n.graceSelectTarget(siteSupervisorTrack ? l10n.siteSupervisor : l10n.employee),
                hint: siteSupervisorTrack ? l10n.graceSearchGuardSiteSupervisor : l10n.graceSearchGuard,
                onSelected: cubit.selectPreviewGuard,
              ),
              const Gap(Spacing.medium),
              ElevatedButton(
                onPressed: state.selectedGuardId == null || state.previewLoading
                    ? null
                    : () {
                        if ((state.selectedGuardId ?? '').isEmpty) return;
                        cubit.calculatePreview();
                      },
                child: Text(state.previewLoading ? l10n.graceResolving : l10n.graceCalculate),
              ),
              if (state.selectedGuardId == null) ...[
                const Gap(Spacing.small),
                Text(
                  siteSupervisorTrack ? l10n.graceSelectGuardFirstSiteSupervisor : l10n.graceSelectGuardFirst,
                  style: context.textTheme.bodySmall,
                ),
              ],
              if (state.preview != null) ...[const Gap(Spacing.medium), _PreviewResult(preview: state.preview!)],
            ]),
          ),
        ),
      ],
    );
  }
}

class _PreviewResult extends StatelessWidget {
  const _PreviewResult({required this.preview});

  final ResolvedGracePreview preview;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final siteSupervisorTrack = context.select<AttendanceGraceSettingsCubit, bool>(
      (cubit) => cubit.state.siteSupervisorTrack,
    );
    return CommonCard(
      padding: const EdgeInsets.all(Spacing.medium),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.check_circle_outline, color: colorScheme.primary),
              const Gap(Spacing.small),
              Expanded(child: Text(l10n.graceEffectivePolicy, style: context.textTheme.titleMedium)),
              GraceStatusChip(
                label: preview.inherited
                    ? l10n.graceInherited
                    : (siteSupervisorTrack ? l10n.graceGuardOverrideSiteSupervisor : l10n.graceGuardOverride),
                highlighted: !preview.inherited,
              ),
            ],
          ),
          const Gap(Spacing.medium),
          _PreviewMetric(label: l10n.graceLateGrace, value: '${preview.lateCheckInTime} ${l10n.graceMinutesUnit}'),
          const Gap(Spacing.small),
          _PreviewMetric(
            label: l10n.graceEarlyCheckout,
            value: '${preview.earlyCheckOutTime} ${l10n.graceMinutesUnit}',
          ),
          const Gap(Spacing.small),
          _PreviewMetric(
            label: l10n.graceSource,
            value: preview.sourceName?.trim().isNotEmpty == true ? preview.sourceName! : preview.sourceType,
          ),
          const Gap(Spacing.medium),
          Text(_explanation(l10n, siteSupervisorTrack: siteSupervisorTrack), style: context.textTheme.bodySmall),
        ],
      ),
    );
  }

  String _explanation(AppLocalizations l10n, {required bool siteSupervisorTrack}) {
    final site = preview.siteName?.trim().isNotEmpty == true ? preview.siteName! : l10n.unknownSite;
    final group = preview.groupName?.trim().isNotEmpty == true ? preview.groupName! : l10n.graceGroup;
    final source = switch (preview.sourceType) {
      'GUARD' => siteSupervisorTrack ? l10n.graceExplainGuardSiteSupervisor : l10n.graceExplainGuard,
      'GROUP' => l10n.graceExplainGroup(group, site),
      'SITE' => l10n.graceExplainSite(site),
      'LEGACY_SETTING' => l10n.graceExplainLegacy,
      _ => l10n.graceExplainCompany,
    };
    final siteSource = switch (preview.siteSource) {
      'SCHEDULE' => l10n.graceSiteFromSchedule(site),
      'PROFILE' => l10n.graceSiteFromProfile(site),
      _ => l10n.graceSiteFromNone,
    };
    final groupLine = preview.groupName?.trim().isNotEmpty == true
        ? l10n.graceGroupUsed(preview.groupName!.trim())
        : (siteSupervisorTrack ? l10n.graceNoGroupSiteSupervisor : l10n.graceNoGroup);
    return '$source $siteSource $groupLine';
  }
}

class _PreviewMetric extends StatelessWidget {
  const _PreviewMetric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(child: Text(label, style: context.textTheme.bodyMedium)),
        Text(value, style: context.textTheme.titleMedium),
      ],
    );
  }
}
