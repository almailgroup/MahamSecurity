import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/logic/attendance_grace_settings_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/logic/attendance_grace_settings_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_lists.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_preview_tab.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_sheets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

bool graceSettingsCanUpdate(BuildContext context) {
  final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
  final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
  final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
  if (userType == UserType.company) return true;
  return userType == UserType.companyRole && permissions.contains(RolePermissionEnum.graceSettingUpdate.key);
}

bool graceSettingsCanView(BuildContext context) {
  final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
  final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
  final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
  if (userType == UserType.company) return true;
  return userType == UserType.companyRole && permissions.contains(RolePermissionEnum.graceSettingView.key);
}

class AttendanceGraceSettingsView extends StatelessWidget {
  const AttendanceGraceSettingsView({super.key});

  @override
  Widget build(BuildContext context) {
    if (!graceSettingsCanView(context)) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.attendanceGraceSettings),
        body: const AccessDeniedView(),
      );
    }

    return BlocProvider(
      create: (context) => AttendanceGraceSettingsCubit(
        settingRepository: RepositoryProvider.of<SettingRepository>(context),
        companyRepository: RepositoryProvider.of<CompanyRepository>(context),
        guardRepository: RepositoryProvider.of<GuardRepository>(context),
        siteSupervisorRepository: RepositoryProvider.of<SiteSupervisorRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..loadBaseline(),
      child: const _AttendanceGraceSettingsView(),
    );
  }
}

class _AttendanceGraceSettingsView extends StatefulWidget {
  const _AttendanceGraceSettingsView();

  @override
  State<_AttendanceGraceSettingsView> createState() => _AttendanceGraceSettingsViewState();
}

class _AttendanceGraceSettingsViewState extends State<_AttendanceGraceSettingsView>
    with TickerProviderStateMixin {
  late final TabController _controller;
  late final TabController _workforceController;
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    _controller = TabController(length: 5, vsync: this);
    _workforceController = TabController(length: 2, vsync: this);
    _controller.addListener(_onTabChanged);
  }

  @override
  void dispose() {
    _controller.removeListener(_onTabChanged);
    _controller.dispose();
    _workforceController.dispose();
    super.dispose();
  }

  void _onWorkforceTap(int index) {
    final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
    context.read<AttendanceGraceSettingsCubit>().setWorkforce(assigneeUserType, tabIndex: _controller.index);
  }

  void _onTabChanged() {
    if (_tab == _controller.index) return;
    _tab = _controller.index;
    final cubit = context.read<AttendanceGraceSettingsCubit>();
    switch (_tab) {
      case 1:
        cubit.ensureSites();
      case 2:
        cubit.ensureGroups();
      case 3:
        cubit.ensureGuards();
    }
  }

  void _onAction(BuildContext context, AttendanceGraceSettingsState state) {
    final l10n = context.localizations;
    switch (state.actionStatus) {
      case ProgressStatusSuccess(:final result):
        showSuccessMessage(context: context, content: _actionMessage(l10n, result));
      case ProgressStatusFailed(:final error):
        showErrorMessage(context: context, content: graceErrorMessage(error, l10n));
      default:
        break;
    }
  }

  String _actionMessage(AppLocalizations l10n, GraceFeedback feedback) {
    return switch (feedback.kind) {
      GraceActionKind.created => l10n.graceGraceCreated,
      GraceActionKind.updated => l10n.graceGraceUpdated,
      GraceActionKind.removed => l10n.graceOverrideRemoved,
      GraceActionKind.groupCreated => l10n.graceGroupCreated,
      GraceActionKind.groupUpdated => l10n.graceGroupUpdated,
      GraceActionKind.groupDeleted => l10n.graceGroupDeleted,
      GraceActionKind.membersUpdated => l10n.graceMembersSaved(feedback.count ?? 0),
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final canUpdate = graceSettingsCanUpdate(context);
    return BlocListener<AttendanceGraceSettingsCubit, AttendanceGraceSettingsState>(
      listenWhen: (previous, current) => previous.actionToken != current.actionToken,
      listener: _onAction,
      child: BlocBuilder<AttendanceGraceSettingsCubit, AttendanceGraceSettingsState>(
        buildWhen: (previous, current) => previous.assigneeUserType != current.assigneeUserType,
        builder: (context, graceState) {
          final siteSupervisorTrack = graceState.siteSupervisorTrack;
          return Scaffold(
        appBar: CustomAppBar(title: l10n.attendanceGraceSettings),
        body: NestedScrollView(
          headerSliverBuilder: (context, innerBoxIsScrolled) {
            return [
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.medium, Spacing.medium, Spacing.small),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      FillTabBar(
                        controller: _workforceController,
                        onTap: _onWorkforceTap,
                        tabs: [
                          Tab(text: l10n.employees),
                          Tab(text: l10n.siteSupervisors),
                        ],
                      ),
                      const Gap(Spacing.small),
                      Align(
                        alignment: AlignmentDirectional.centerEnd,
                        child: _CascadeBadge(label: l10n.graceCascadeBadge),
                      ),
                      const Gap(Spacing.small),
                      CommonCard(
                        padding: const EdgeInsets.all(Spacing.medium),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(Icons.info_outline, color: context.colorScheme.primary),
                            const Gap(Spacing.small),
                            Expanded(
                              child: Text(
                                siteSupervisorTrack ? l10n.graceBannerSiteSupervisor : l10n.graceBanner,
                                style: context.textTheme.bodySmall,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              SliverOverlapAbsorber(
                handle: NestedScrollView.sliverOverlapAbsorberHandleFor(context),
                sliver: SliverPersistentHeader(
                  pinned: true,
                  delegate: _PinnedGraceTabBarDelegate(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(
                        Spacing.medium,
                        Spacing.xSmall,
                        Spacing.medium,
                        Spacing.xSmall,
                      ),
                      child: FillTabBar(
                        controller: _controller,
                        isScrollable: true,
                        tabs: [
                          Tab(text: l10n.graceTabCompany),
                          Tab(text: l10n.graceTabSites),
                          Tab(text: l10n.graceTabGroups),
                          Tab(text: siteSupervisorTrack ? l10n.siteSupervisors : l10n.employees),
                          Tab(text: l10n.graceTabPreview),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ];
          },
          body: TabBarView(
            controller: _controller,
            children: [
              const _CompanyGraceTab(),
              GraceSitesTab(canUpdate: canUpdate),
              GraceGroupsTab(canUpdate: canUpdate),
              GraceGuardsTab(canUpdate: canUpdate),
              GracePreviewTab(key: ValueKey(siteSupervisorTrack)),
            ],
          ),
        ),
          );
        },
      ),
    );
  }
}

class _CompanyGraceTab extends StatelessWidget {
  const _CompanyGraceTab();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final status = context.select<AttendanceGraceSettingsCubit, ProgressStatus<bool>>(
      (cubit) => cubit.state.baselineStatus,
    );
    final baseline = context.select<AttendanceGraceSettingsCubit, CompanyGraceBaseline?>(
      (cubit) => cubit.state.baseline,
    );
    final canUpdate = graceSettingsCanUpdate(context);
    final cubit = context.read<AttendanceGraceSettingsCubit>();

    if (status is ProgressStatusProcessing || status is ProgressStatusInitial) {
      return const GraceOverlapScroll(
        slivers: [SliverFillRemaining(hasScrollBody: false, child: Center(child: LoadingIndicator()))],
      );
    }
    if (status case ProgressStatusFailed<bool>(:final error) when baseline == null) {
      return GraceOverlapScroll(
        slivers: [
          SliverFillRemaining(
            hasScrollBody: false,
            child: Padding(
              padding: PaddingValue.large,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(graceErrorMessage(error, l10n), textAlign: TextAlign.center),
                  const Gap(Spacing.medium),
                  ElevatedButton(onPressed: cubit.loadBaseline, child: Text(l10n.retry)),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final late = cubit.state.companyLate;
    final early = cubit.state.companyEarly;
    final siteSupervisorTrack = cubit.state.siteSupervisorTrack;
    final usesFallback = cubit.state.companyUsesFallback;
    final title = siteSupervisorTrack ? l10n.graceCompanyTitleSiteSupervisor : l10n.graceCompanyTitle;
    final description = usesFallback
        ? l10n.graceCompanyFallbackDescription
        : siteSupervisorTrack
        ? l10n.graceCompanyDescriptionSiteSupervisor
        : l10n.graceCompanyDescription;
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
              Text(title, style: context.textTheme.titleMedium),
              const Gap(Spacing.xSmall),
              Text(description, style: context.textTheme.bodySmall),
              if (canUpdate) ...[
                const Gap(Spacing.small),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: ElevatedButton.icon(
                    onPressed: () => showGraceMinutesSheet(
                      context,
                      scopeType: GraceScope.company,
                      configId: baseline?.configId,
                      lateMinutes: late,
                      earlyMinutes: early,
                    ),
                    icon: const Icon(Icons.edit_outlined, size: 18),
                    label: Text(baseline?.configId == null ? l10n.graceSetDefault : l10n.graceEditDefault),
                  ),
                ),
              ],
              if (usesFallback) ...[
                const Gap(Spacing.medium),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
                  decoration: BoxDecoration(
                    color: context.colorScheme.primary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: context.colorScheme.primary.withValues(alpha: 0.35)),
                  ),
                  child: Text(l10n.graceFallbackNote, style: context.textTheme.bodySmall),
                ),
              ],
              const Gap(Spacing.medium),
              GraceMetricTile(
                label: l10n.graceLateLabel,
                minutes: late,
                unit: l10n.graceMinutesUnit,
                hint: l10n.graceLateHint,
              ),
              const Gap(Spacing.small),
              GraceMetricTile(
                label: l10n.graceEarlyLabel,
                minutes: early,
                unit: l10n.graceMinutesUnit,
                hint: l10n.graceEarlyHint,
              ),
            ]),
          ),
        ),
      ],
    );
  }
}

class _CascadeBadge extends StatelessWidget {
  const _CascadeBadge({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: colorScheme.onSurface),
      ),
      child: Text(label, style: context.textTheme.labelMedium?.copyWith(color: colorScheme.onSurface)),
    );
  }
}

class _PinnedGraceTabBarDelegate extends SliverPersistentHeaderDelegate {
  _PinnedGraceTabBarDelegate({required this.child});

  final Widget child;

  static const double extent = 48;

  @override
  double get minExtent => extent;

  @override
  double get maxExtent => extent;

  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) {
    return ColoredBox(
      color: context.colorScheme.surface,
      child: SizedBox(height: extent, child: child),
    );
  }

  @override
  bool shouldRebuild(covariant _PinnedGraceTabBarDelegate oldDelegate) => child != oldDelegate.child;
}
