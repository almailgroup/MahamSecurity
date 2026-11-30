import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/logic/attendance_grace_settings_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/logic/attendance_grace_settings_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_sheets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_widgets.dart';

class GraceSitesTab extends StatelessWidget {
  const GraceSitesTab({super.key, required this.canUpdate});

  final bool canUpdate;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final list = context.select<AttendanceGraceSettingsCubit, GraceListState<SiteGraceRow>>(
      (cubit) => cubit.state.sites,
    );
    final companyLate = context.select<AttendanceGraceSettingsCubit, int>((cubit) => cubit.state.companyLate);
    final companyEarly = context.select<AttendanceGraceSettingsCubit, int>((cubit) => cubit.state.companyEarly);
    final cubit = context.read<AttendanceGraceSettingsCubit>();

    return GracePagedBody(
      header: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _TabHeader(
            title: l10n.graceSitesTitle,
            description: l10n.graceSitesDescription,
            actionLabel: canUpdate ? l10n.graceAddSiteOverride : null,
            onAction: canUpdate
                ? () => showGraceMinutesSheet(
                    context,
                    scopeType: GraceScope.site,
                    lateMinutes: companyLate,
                    earlyMinutes: companyEarly,
                  )
                : null,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(Spacing.medium, 0, Spacing.medium, Spacing.small),
            child: GraceSearchField(hint: l10n.graceSearchSites, onChanged: cubit.searchSites),
          ),
        ],
      ),
      loading: list.loading,
      loadingMore: list.loadingMore,
      error: list.error,
      itemCount: list.items.length,
      onRefresh: cubit.refreshSites,
      onLoadMore: cubit.loadMoreSites,
      onRetry: () => cubit.loadSites(reset: true),
      empty: EmptyDataView(title: l10n.graceNoSites),
      itemBuilder: (context, index) {
        final site = list.items[index];
        final grace = site.grace;
        final late = grace?.lateCheckInTime ?? companyLate;
        final early = grace?.earlyCheckOutTime ?? companyEarly;
        return CommonCard(
          padding: const EdgeInsets.all(Spacing.medium),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(site.name, style: context.textTheme.titleMedium),
              if ((site.email ?? '').isNotEmpty) Text(site.email!, style: context.textTheme.bodySmall),
              const Gap(Spacing.small),
              GraceStatusChip(
                label: grace == null ? l10n.graceCompanyDefault : l10n.graceOverride,
                highlighted: grace != null,
              ),
              const Gap(Spacing.small),
              Text('${l10n.graceLateGrace}: $late ${l10n.graceMinutesUnit}'),
              Text('${l10n.graceEarlyCheckout}: $early ${l10n.graceMinutesUnit}'),
              if (canUpdate) ...[
                const Gap(Spacing.xSmall),
                Wrap(
                  spacing: Spacing.small,
                  runSpacing: Spacing.small,
                  children: [
                    if (grace == null)
                      GraceActionButton(
                        label: l10n.graceOverride,
                        icon: Icons.add,
                        onPressed: () => showGraceMinutesSheet(
                          context,
                          scopeType: GraceScope.site,
                          targetId: site.id,
                          targetName: site.name,
                          lateMinutes: companyLate,
                          earlyMinutes: companyEarly,
                        ),
                      )
                    else ...[
                      GraceActionButton(
                        label: l10n.edit,
                        onPressed: () => showGraceMinutesSheet(
                          context,
                          scopeType: GraceScope.site,
                          targetId: site.id,
                          targetName: site.name,
                          configId: grace.id,
                          lateMinutes: grace.lateCheckInTime,
                          earlyMinutes: grace.earlyCheckOutTime,
                        ),
                      ),
                      GraceActionButton(
                        label: l10n.graceRemove,
                        icon: Icons.delete_outline,
                        destructive: true,
                        onPressed: () => _removeOverride(context, grace.id, site.name),
                      ),
                    ],
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class GraceGroupsTab extends StatelessWidget {
  const GraceGroupsTab({super.key, required this.canUpdate});

  final bool canUpdate;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final list = context.select<AttendanceGraceSettingsCubit, GraceListState<GuardGroupItem>>(
      (cubit) => cubit.state.groups,
    );
    final companyLate = context.select<AttendanceGraceSettingsCubit, int>((cubit) => cubit.state.companyLate);
    final companyEarly = context.select<AttendanceGraceSettingsCubit, int>((cubit) => cubit.state.companyEarly);
    final cubit = context.read<AttendanceGraceSettingsCubit>();
    final searching = list.search.trim().isNotEmpty;
    final siteSupervisorTrack = context.select<AttendanceGraceSettingsCubit, bool>(
      (cubit) => cubit.state.siteSupervisorTrack,
    );

    return GracePagedBody(
      header: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _TabHeader(
            title: siteSupervisorTrack ? l10n.graceGroupsTitleSiteSupervisor : l10n.graceGroupsTitle,
            description: siteSupervisorTrack ? l10n.graceGroupsDescriptionSiteSupervisor : l10n.graceGroupsDescription,
            actionLabel: canUpdate
                ? (siteSupervisorTrack ? l10n.graceCreateGroupSiteSupervisor : l10n.graceCreateGroup)
                : null,
            onAction: canUpdate ? () => showGroupFormSheet(context) : null,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(Spacing.medium, 0, Spacing.medium, Spacing.small),
            child: GraceSearchField(hint: l10n.graceSearchGroups, onChanged: cubit.searchGroups),
          ),
        ],
      ),
      loading: list.loading,
      loadingMore: list.loadingMore,
      error: list.error,
      itemCount: list.items.length,
      onRefresh: cubit.refreshGroups,
      onLoadMore: cubit.loadMoreGroups,
      onRetry: () => cubit.loadGroups(reset: true),
      empty: EmptyDataView(
        title: searching
            ? l10n.graceNoGroupsMatch
            : (siteSupervisorTrack ? l10n.graceNoGroupsTitleSiteSupervisor : l10n.graceNoGroupsTitle),
        description: searching ? null : (siteSupervisorTrack ? l10n.graceNoGroupsTextSiteSupervisor : l10n.graceNoGroupsText),
        action: !searching && canUpdate
            ? EmptyViewAction(label: l10n.graceCreateFirstGroup, onPressed: () => showGroupFormSheet(context))
            : null,
      ),
      itemBuilder: (context, index) {
        final group = list.items[index];
        final grace = group.graceConfig;
        return CommonCard(
          padding: const EdgeInsets.all(Spacing.medium),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(group.name, style: context.textTheme.titleMedium),
              if ((group.description ?? '').trim().isNotEmpty)
                Text(group.description!.trim(), style: context.textTheme.bodySmall),
              const Gap(Spacing.small),
              Text('${l10n.graceMembers}: ${group.memberCount}'),
              const Gap(Spacing.xSmall),
              if (grace == null)
                Text(l10n.graceInheritsParent, style: context.textTheme.bodySmall)
              else
                GraceStatusChip(
                  label: l10n.graceLateEarly(grace.lateCheckInTime, grace.earlyCheckOutTime),
                  highlighted: true,
                ),
              if (canUpdate) ...[
                const Gap(Spacing.xSmall),
                Wrap(
                  spacing: Spacing.small,
                  runSpacing: Spacing.small,
                  children: [
                    GraceActionButton(
                      label: l10n.graceMembers,
                      icon: Icons.groups_outlined,
                      onPressed: () => showGroupMembersSheet(context, group: group),
                    ),
                    GraceActionButton(
                      label: grace == null ? l10n.graceSetGrace : l10n.graceEditGrace,
                      icon: Icons.schedule,
                      onPressed: () => showGraceMinutesSheet(
                        context,
                        scopeType: GraceScope.group,
                        targetId: group.id,
                        targetName: group.name,
                        configId: grace?.id,
                        lateMinutes: grace?.lateCheckInTime ?? companyLate,
                        earlyMinutes: grace?.earlyCheckOutTime ?? companyEarly,
                      ),
                    ),
                    if (grace != null)
                      GraceActionButton(
                        label: l10n.reset,
                        icon: Icons.restart_alt,
                        destructive: true,
                        onPressed: () => _removeOverride(context, grace.id, group.name),
                      ),
                    GraceActionButton(
                      label: l10n.edit,
                      onPressed: () => showGroupFormSheet(context, group: group),
                    ),
                    GraceActionButton(
                      label: l10n.delete,
                      icon: Icons.delete_outline,
                      destructive: true,
                      onPressed: () => _deleteGroup(context, group),
                    ),
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class GraceGuardsTab extends StatelessWidget {
  const GraceGuardsTab({super.key, required this.canUpdate});

  final bool canUpdate;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final list = context.select<AttendanceGraceSettingsCubit, GraceListState<GuardGraceRow>>(
      (cubit) => cubit.state.guards,
    );
    final companyLate = context.select<AttendanceGraceSettingsCubit, int>((cubit) => cubit.state.companyLate);
    final companyEarly = context.select<AttendanceGraceSettingsCubit, int>((cubit) => cubit.state.companyEarly);
    final cubit = context.read<AttendanceGraceSettingsCubit>();
    final siteSupervisorTrack = context.select<AttendanceGraceSettingsCubit, bool>(
      (cubit) => cubit.state.siteSupervisorTrack,
    );

    return GracePagedBody(
      header: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _TabHeader(
            title: siteSupervisorTrack ? l10n.graceGuardsTitleSiteSupervisor : l10n.graceGuardsTitle,
            description: siteSupervisorTrack ? l10n.graceGuardsDescriptionSiteSupervisor : l10n.graceGuardsDescription,
            actionLabel: canUpdate
                ? (siteSupervisorTrack ? l10n.graceAddGuardOverrideSiteSupervisor : l10n.graceAddGuardOverride)
                : null,
            onAction: canUpdate
                ? () => showGraceMinutesSheet(
                    context,
                    scopeType: GraceScope.guard,
                    lateMinutes: companyLate,
                    earlyMinutes: companyEarly,
                  )
                : null,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(Spacing.medium, 0, Spacing.medium, Spacing.small),
            child: GraceSearchField(
              hint: siteSupervisorTrack ? l10n.graceSearchGuardsSiteSupervisor : l10n.graceSearchGuards,
              onChanged: cubit.searchGuards,
            ),
          ),
        ],
      ),
      loading: list.loading,
      loadingMore: list.loadingMore,
      error: list.error,
      itemCount: list.items.length,
      onRefresh: cubit.refreshGuards,
      onLoadMore: cubit.loadMoreGuards,
      onRetry: () => cubit.loadGuards(reset: true),
      empty: EmptyDataView(title: siteSupervisorTrack ? l10n.graceNoGuardsSiteSupervisor : l10n.graceNoGuards),
      itemBuilder: (context, index) {
        final guard = list.items[index];
        final grace = guard.grace;
        final badge = guard.guardNumber?.trim();
        return CommonCard(
          padding: const EdgeInsets.all(Spacing.medium),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(guard.name, style: context.textTheme.titleMedium),
              if (badge != null && badge.isNotEmpty) Text('#$badge', style: context.textTheme.bodySmall),
              if ((guard.email ?? '').isNotEmpty) Text(guard.email!, style: context.textTheme.bodySmall),
              const Gap(Spacing.small),
              GraceStatusChip(
                label: grace == null
                    ? l10n.graceInherited
                    : (siteSupervisorTrack ? l10n.graceGuardOverrideSiteSupervisor : l10n.graceGuardOverride),
                highlighted: grace != null,
              ),
              const Gap(Spacing.small),
              Text(
                '${l10n.graceLateGrace}: ${grace == null ? l10n.graceInherited : '${grace.lateCheckInTime} ${l10n.graceMinutesUnit}'}',
              ),
              Text(
                '${l10n.graceEarlyCheckout}: ${grace == null ? l10n.graceInherited : '${grace.earlyCheckOutTime} ${l10n.graceMinutesUnit}'}',
              ),
              if (canUpdate) ...[
                const Gap(Spacing.xSmall),
                Wrap(
                  spacing: Spacing.small,
                  runSpacing: Spacing.small,
                  children: [
                    if (grace == null)
                      GraceActionButton(
                        label: l10n.graceOverride,
                        icon: Icons.add,
                        onPressed: () => showGraceMinutesSheet(
                          context,
                          scopeType: GraceScope.guard,
                          targetId: guard.id,
                          targetName: guard.name,
                          lateMinutes: companyLate,
                          earlyMinutes: companyEarly,
                        ),
                      )
                    else ...[
                      GraceActionButton(
                        label: l10n.edit,
                        onPressed: () => showGraceMinutesSheet(
                          context,
                          scopeType: GraceScope.guard,
                          targetId: guard.id,
                          targetName: guard.name,
                          configId: grace.id,
                          lateMinutes: grace.lateCheckInTime,
                          earlyMinutes: grace.earlyCheckOutTime,
                        ),
                      ),
                      GraceActionButton(
                        label: l10n.graceRemove,
                        icon: Icons.delete_outline,
                        destructive: true,
                        onPressed: () => _removeOverride(context, grace.id, guard.name),
                      ),
                    ],
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _TabHeader extends StatelessWidget {
  const _TabHeader({required this.title, required this.description, this.actionLabel, this.onAction});

  final String title;
  final String description;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.medium, Spacing.medium, Spacing.small),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: context.textTheme.titleMedium),
          const Gap(Spacing.xSmall),
          Text(description, style: context.textTheme.bodySmall),
          if (actionLabel != null && onAction != null) ...[
            const Gap(Spacing.small),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: ElevatedButton.icon(
                onPressed: onAction,
                icon: const Icon(Icons.add, size: 18),
                label: Text(actionLabel!),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

Future<void> _removeOverride(BuildContext context, String configId, String name) async {
  final l10n = context.localizations;
  final confirmed = await confirmGraceAction(
    context,
    title: l10n.graceRemoveOverrideTitle,
    content: l10n.graceRemoveOverrideBody(name),
    confirmLabel: l10n.graceYesRemove,
    destructive: true,
  );
  if (!confirmed || !context.mounted) return;
  await context.read<AttendanceGraceSettingsCubit>().deleteGrace(configId);
}

Future<void> _deleteGroup(BuildContext context, GuardGroupItem group) async {
  final l10n = context.localizations;
  final confirmed = await confirmGraceAction(
    context,
    title: l10n.graceDeleteGroupTitle(group.name),
    content: l10n.graceDeleteGroupBody,
    confirmLabel: l10n.graceYesDeleteGroup,
    destructive: true,
  );
  if (!confirmed || !context.mounted) return;
  await context.read<AttendanceGraceSettingsCubit>().deleteGroup(group.id);
}
