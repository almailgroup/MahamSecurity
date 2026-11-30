import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../localization/localization.dart';
import 'logic/missed_selfie_actions_bloc.dart';
import 'logic/missed_selfie_actions_event.dart';
import 'missed_selfie_action_detail_view.dart';
import 'selfie_reminder_flow.dart';
import 'widgets/accept_selfie_reminder_dialog.dart';
import 'widgets/reject_selfie_reminder_dialog.dart';
import 'widgets/send_selfie_reminder_sheet.dart';

// =============================================================================
// Provider wrapper
// =============================================================================

class MissedSelfieActionsScreen extends StatelessWidget {
  const MissedSelfieActionsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.fromValue(userData?.userType);
    final canView = userType != UserType.companyRole || permissions.contains(RolePermissionEnum.missedSelfieList.key);
    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.missedSelfieActions),
        body: const AccessDeniedView(),
      );
    }

    return BlocProvider(
      create: (context) => MissedSelfieActionsBloc(
        const PaginationListState.value(data: []),
        guardRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(const RefreshPaginationList()),
      child: const _MissedSelfieActionsScreen(),
    );
  }
}

// =============================================================================
// Stateful screen
// =============================================================================

class _MissedSelfieActionsScreen extends StatefulWidget {
  const _MissedSelfieActionsScreen();

  @override
  State<_MissedSelfieActionsScreen> createState() => _MissedSelfieActionsScreenState();
}

class _MissedSelfieActionsScreenState extends State<_MissedSelfieActionsScreen> with SingleTickerProviderStateMixin {
  static const _listTypes = [
    SelfieReminderListType.sent,
    SelfieReminderListType.responded,
    SelfieReminderListType.missed,
    SelfieReminderListType.resolved,
  ];

  late final TextEditingController _searchController;
  late final TabController _tabController;
  final ValueNotifier<bool> _isExportingNotifier = ValueNotifier(false);
  bool _isFilterDialogOpen = false;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
    _tabController = TabController(
      length: _listTypes.length,
      vsync: this,
      initialIndex: _listTypes.indexOf(SelfieReminderListType.missed),
    );
  }

  @override
  void dispose() {
    _tabController.dispose();
    _searchController.dispose();
    _isExportingNotifier.dispose();
    super.dispose();
  }

  void _selectListType(int index) {
    context.read<MissedSelfieActionsBloc>().add(ChangeMissedSelfieListType(_listTypes[index]));
  }

  Future<void> _openReminderDetails(MissedSelfieActionModel item) async {
    final revoked = await context.push<bool>(
      '${GoRouterState.of(context).uri.path}/details',
      extra: MissedSelfieActionDetailArgs(item: item),
    );
    if (revoked == true && mounted) {
      context.read<MissedSelfieActionsBloc>().add(const RefreshPaginationList());
    }
  }

  Future<void> _revokeSelfie(MissedSelfieActionModel item) async {
    final result = await showRevokePenaltyDialog(
      context: context,
      requireAttendanceAction: true,
      previousActionExists: item.hasPreviousDayFinalAction == true,
      previousActionLabel: item.previousDayFinalActionLabel,
      previousRejectionActionType: item.previousDayFinalRejectionActionType,
      previousPenaltyAmount: item.previousDayFinalPenaltyAmount,
    );
    if (result == null || !mounted) return;
    final id = item.id?.trim() ?? '';
    if (id.isEmpty) return;

    try {
      await context.read<GuardRepository>().revokeSelfieReminder(
        id: id,
        revokeReason: result.revokeReason,
        attendanceAction: result.attendanceAction,
      );
      if (!mounted) return;
      showSuccessMessage(context: context, content: context.localizations.actionRevokedSuccessfully);
      context.read<MissedSelfieActionsBloc>().add(const RefreshPaginationList());
    } catch (error) {
      if (mounted) showErrorMessage(context: context, content: selfieReminderErrorMessage(error));
    }
  }

  // ---------------------------------------------------------------------------
  // Filter sheet (private method — no top-level function needed)
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>?> _openFilterSheet({
    required List<SiteData?> siteList,
    String? selectedSiteId,
    required TextEditingController fromDateController,
    required TextEditingController toDateController,
    required bool hasAppliedFilters,
    bool showSiteFilter = true,
  }) {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final now = getTimezoneCurrentDate(timezone);

    return showModalBottomSheet<Map<String, dynamic>?>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (dialogContext) {
        String? tempSiteId = selectedSiteId;
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final dropdownItems = <SiteData?>[null, ...siteList];
            final matchingSites = siteList.where((e) => e?.id == tempSiteId);
            final selectedSite = matchingSites.isNotEmpty ? matchingSites.first : null;

            return CommonFilterBottomSheet(
              title: l10n.filter,
              subtitle: '${l10n.missedSelfieActions} ${l10n.filter}',
              onClear: hasAppliedFilters ? () => ctx.pop({'reset': true}) : null,
              onApply: () {
                ctx.pop({
                  'siteId': tempSiteId,
                  'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                  'toDate': CommonDateFilterField.toApiDate(toDateController.text),
                });
              },
              child: Column(
                spacing: Spacing.medium,
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (showSiteFilter)
                    InputFieldDecoration(
                      labelText: l10n.site,
                      child: CustomDropDown<SiteData?>(
                        items: dropdownItems,
                        itemModel: (item) => item == null ? l10n.all : item.nameWithEmail,
                        value: selectedSite,
                        onChanged: (value) {
                          setModalState(() => tempSiteId = value?.id);
                        },
                        hintText: l10n.selectSite,
                      ),
                    ),
                  CommonDateRangeRow(
                    fromDateController: fromDateController,
                    toDateController: toDateController,
                    firstDate: DateTime(now.year - 2),
                    lastDate: now,
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Build
  // ---------------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    final list = context.select<MissedSelfieActionsBloc, List<MissedSelfieActionModel>>((value) => value.state.data);
    final loading = context.select<MissedSelfieActionsBloc, bool>((value) => value.state.loading);
    final reachAtEnd = context.select<MissedSelfieActionsBloc, bool>((value) => value.state.reachAtEnd);
    final bloc = context.read<MissedSelfieActionsBloc>();
    final mediaQueryPadding = context.mediaQueryPadding;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final permissions = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.fromValue(userData?.userType);
    final canSend = canSendSelfieReminder(userType: userType, permissions: permissions);
    final canRevokeSelfie = canReviewPenalties(userType, permissions);
    final listType = context.select<MissedSelfieActionsBloc, String>((value) => value.listType);

    return Scaffold(
      appBar: CustomAppBar(
        title: context.localizations.missedSelfieActions,
        onPressed: () => context.pop(),
        action: [
          if (canSend)
            IconButton(
              tooltip: context.localizations.selfieReminderSend,
              onPressed: () async {
                final sent = await showSendSelfieReminderSheet(context);
                if (sent == true && context.mounted) {
                  _tabController.animateTo(_listTypes.indexOf(SelfieReminderListType.sent));
                  context.read<MissedSelfieActionsBloc>().add(
                    const ChangeMissedSelfieListType(SelfieReminderListType.sent),
                  );
                  context.read<MissedSelfieActionsBloc>().add(const RefreshPaginationList());
                }
              },
              icon: const Icon(Icons.add_a_photo_outlined),
            ),
          BlocBuilder<MissedSelfieActionsBloc, PaginationListState<MissedSelfieActionModel>>(
            builder: (context, state) {
              if (state.data.isEmpty) return const SizedBox.shrink();
              return ExportPopupMenuButton(
                isExportingNotifier: _isExportingNotifier,
                onSelected: (exportType) {
                  bloc.add(
                    ExportMissedSelfieActionsListEvent(
                      exportType: exportType,
                      onStart: () => _isExportingNotifier.value = true,
                      onStop: () {
                        if (mounted) _isExportingNotifier.value = false;
                      },
                      onSuccess: (filePath) => context.showExportSuccess(filePath),
                    ),
                  );
                },
              );
            },
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () async {
            bloc.add(const RefreshPaginationList());
          },
          child: LoadMoreListener(
            onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.xMedium, Spacing.large, Spacing.small),
                  child: FillTabBar(
                    controller: _tabController,
                    isScrollable: true,
                    onTap: _selectListType,
                    tabs: [
                      Tab(text: context.localizations.selfieReminderTabSent),
                      Tab(text: context.localizations.selfieReminderTabResponded),
                      Tab(text: context.localizations.selfieReminderTabMissed),
                      Tab(text: context.localizations.selfieReminderTabResolved),
                    ],
                  ),
                ),
                // Search + Filter bar
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                  child: BlocSelector<MissedSelfieActionsBloc, PaginationListState<MissedSelfieActionModel>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchMissedSelfieActions(value)),
                        onTapFilter: () async {
                          if (_isFilterDialogOpen) return;
                          _isFilterDialogOpen = true;

                          if ((userType?.showsSiteFilterInLists ?? false) && bloc.siteList.isEmpty) {
                            await bloc.getFilterData();
                          }
                          if (!context.mounted) {
                            _isFilterDialogOpen = false;
                            return;
                          }

                          final result = await _openFilterSheet(
                            siteList: bloc.siteList,
                            selectedSiteId: bloc.siteId,
                            fromDateController: TextEditingController(
                              text: CommonDateFilterField.toDisplayDate(bloc.fromDate ?? bloc.startDate),
                            ),
                            toDateController: TextEditingController(
                              text: CommonDateFilterField.toDisplayDate(bloc.toDate ?? bloc.endDate),
                            ),
                            hasAppliedFilters: isFilterApplied,
                            showSiteFilter: userType?.showsSiteFilterInLists ?? false,
                          );

                          _isFilterDialogOpen = false;

                          if (result != null) {
                            if (result['reset'] == true) {
                              bloc.add(const ClearMissedSelfieActionsFilters());
                              return;
                            }
                            bloc.add(
                              FilterMissedSelfieActions(
                                siteId: result['siteId'] as String?,
                                startDate: result['fromDate'] as String?,
                                endDate: result['toDate'] as String?,
                                fromDate: result['fromDate'] as String?,
                                toDate: result['toDate'] as String?,
                              ),
                            );
                          }
                        },
                      );
                    },
                  ),
                ),

                // List / shimmer / empty
                Expanded(
                  child: Builder(
                    builder: (_) {
                      if (loading && list.isEmpty) {
                        return ListView.separated(
                          padding: const EdgeInsets.fromLTRB(Spacing.large, 0, Spacing.large, Spacing.large),
                          itemCount: 10,
                          physics: const NeverScrollableScrollPhysics(),
                          shrinkWrap: true,
                          itemBuilder: (c, _) => const MissedSelfieActionItemShimmer(),
                          separatorBuilder: (context, index) => const Gap(Spacing.large),
                        );
                      } else if (list.isEmpty) {
                        return Center(
                          child: EmptyDataView(
                            icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                            title: context.localizations.noRecordFound,
                            description: context.localizations.noMissedSelfieActionsAvailable,
                          ),
                        );
                      } else {
                        return Scrollbar(
                          child: CustomScrollView(
                            slivers: [
                              SliverMainAxisGroup(
                                slivers: [
                                  SliverSafeArea(
                                    top: false,
                                    bottom: false,
                                    minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                                    sliver: SliverList.separated(
                                      itemCount: list.length,
                                      itemBuilder: (context, index) {
                                        final data = list[index];
                                        final commonRepository = RepositoryProvider.of<CommonRepository>(context);
                                        final timezone = commonRepository.getCompanyTimeZone();

                                        final deadlineSource = (data.graceDeadlineAt ?? '').trim().isNotEmpty
                                            ? data.graceDeadlineAt
                                            : data.deadlineAt;
                                        final isSentTab = listType == SelfieReminderListType.sent;
                                        final isRespondedTab = listType == SelfieReminderListType.responded;
                                        final isMissedTab = listType == SelfieReminderListType.missed;
                                        final isResolvedTab = listType == SelfieReminderListType.resolved;
                                        final canReview = canReviewSelfieReminder(
                                          row: data,
                                          userType: userType,
                                          listType: listType,
                                        );
                                        final actor = (isMissedTab || isResolvedTab)
                                            ? selfieReminderActorStatus(data)
                                            : null;
                                        final selfieUrl = isRespondedTab ? _selfieImageUrl(data.selfieImageUrl) : '';
                                        final showRecommendation =
                                            actor != null && selfieReminderShowsSiteRecommendation(actor);
                                        final escalatedToCompany =
                                            actor != null && actor.siteStatus == selfieReminderEscalatedStatus;

                                        return CommonCard(
                                          child: InkWell(
                                            onTap: isSentTab ? null : () => _openReminderDetails(data),
                                            child: Padding(
                                              padding: const EdgeInsets.all(Spacing.normal),
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  Row(
                                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                                    crossAxisAlignment: CrossAxisAlignment.start,
                                                    children: [
                                                      Expanded(
                                                        child: Text(
                                                          data.guard?.name ?? context.localizations.unknownGuard,
                                                          style: context.textTheme.titleMedium,
                                                        ),
                                                      ),
                                                      _ReminderStatusBadge(status: data.status),
                                                    ],
                                                  ),
                                                  const Gap(Spacing.xSmall),
                                                  if (data.site?.name != null)
                                                    _IconTextRow(
                                                      icon: Icons.location_on,
                                                      text: data.site!.name!,
                                                      color: context.colorScheme.onPrimaryContainer,
                                                      textColor: context.colorScheme.onSurface,
                                                    ),
                                                  if (data.shift?.shiftName != null)
                                                    _IconTextRow(
                                                      icon: Icons.access_time_filled,
                                                      text:
                                                          '${data.shift!.shiftName} (${data.shift!.startTime} - ${data.shift!.endTime})',
                                                      color: context.colorScheme.onPrimaryContainer,
                                                      textColor: context.colorScheme.onSurface,
                                                    ),
                                                  if (isSentTab || isRespondedTab || isMissedTab || isResolvedTab) ...[
                                                    const Gap(Spacing.xSmall),
                                                    Text(
                                                      '${context.localizations.sentBy}: ${_sentByLabel(data, context.localizations)}',
                                                      style: context.textTheme.bodySmall,
                                                    ),
                                                  ],
                                                  if ((data.guardReason ?? '').trim().isNotEmpty) ...[
                                                    const Gap(Spacing.xSmall),
                                                    Text(
                                                      '${context.localizations.selfieReminderGuardReason}: ${data.guardReason}',
                                                      style: context.textTheme.bodySmall,
                                                    ),
                                                  ],
                                                  if ((data.siteReviewNotes ?? '').trim().isNotEmpty) ...[
                                                    const Gap(Spacing.xSmall),
                                                    Text(
                                                      '${context.localizations.selfieReminderSiteReviewReason}: ${data.siteReviewNotes}',
                                                      style: context.textTheme.bodySmall,
                                                    ),
                                                  ],
                                                  if (selfieUrl.isNotEmpty) ...[
                                                    const Gap(Spacing.xSmall),
                                                    _SelfieImageIcon(
                                                      imageUrl: selfieUrl,
                                                      tooltip: context.localizations.selfieReminderUploadedSelfie,
                                                    ),
                                                  ],
                                                  const CommonDivider(paddingSize: Spacing.small),
                                                  Row(
                                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                                    children: [
                                                      Column(
                                                        crossAxisAlignment: CrossAxisAlignment.start,
                                                        children: [
                                                          Text(
                                                            context.localizations.sentAt,
                                                            style: context.textTheme.bodySmall,
                                                          ),
                                                          Text(
                                                            data.sentAt != null
                                                                ? (DateTime.tryParse(data.sentAt!)?.convertUtcToZone(
                                                                        timezone,
                                                                        'dd MMM yyyy, HH:mm',
                                                                      ) ??
                                                                      '-')
                                                                : '-',
                                                            style: context.textTheme.bodyMedium,
                                                          ),
                                                        ],
                                                      ),
                                                      Column(
                                                        crossAxisAlignment: CrossAxisAlignment.end,
                                                        children: [
                                                          Text(
                                                            context.localizations.deadline,
                                                            style: context.textTheme.bodySmall,
                                                          ),
                                                          Text(
                                                            deadlineSource != null
                                                                ? (DateTime.tryParse(deadlineSource)?.convertUtcToZone(
                                                                        timezone,
                                                                        'dd MMM yyyy, HH:mm',
                                                                      ) ??
                                                                      '-')
                                                                : '-',
                                                            style: context.textTheme.bodyMedium?.copyWith(
                                                              color: context.colorScheme.error,
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ],
                                                  ),
                                                  if (actor != null) ...[
                                                    const Gap(Spacing.small),
                                                    _ApprovalLine(
                                                      label: context.localizations.siteSupervisorApproval,
                                                      status: actor.siteStatus,
                                                    ),
                                                    if (escalatedToCompany) ...[
                                                      const Gap(Spacing.xSmall),
                                                      Text(
                                                        context.localizations.selfieReminderEscalatedToCompany,
                                                        style: context.textTheme.labelSmall,
                                                      ),
                                                    ],
                                                    if (showRecommendation) ...[
                                                      const Gap(Spacing.xSmall),
                                                      Text(
                                                        context.localizations.selfieReminderSiteRecommendation,
                                                        style: context.textTheme.labelSmall,
                                                      ),
                                                    ],
                                                    const Gap(Spacing.xSmall),
                                                    _ApprovalLine(
                                                      label: context.localizations.companyApproval,
                                                      status: actor.companyStatus,
                                                    ),
                                                  ],
                                                  if (isResolvedTab) ...[
                                                    _LabeledValue(
                                                      label: context.localizations.selfieReminderDecision,
                                                      value: _decisionLabel(data.reviewDecision, context.localizations),
                                                    ),
                                                    _LabeledValue(
                                                      label: context.localizations.selfieReminderReviewAction,
                                                      value:
                                                          data.reviewDecision == SelfieReminderReviewDecision.rejected
                                                          ? _reviewActionLabel(data.reviewAction, context.localizations)
                                                          : '-',
                                                    ),
                                                    if (selfieDayFinalOwnership(data) case final ownership?) ...[
                                                      const Gap(Spacing.xSmall),
                                                      DayFinalOwnershipBadge(ownership: ownership),
                                                    ],
                                                    _LabeledValue(
                                                      label: context.localizations.selfieReminderPenaltyAmount,
                                                      value: _penaltyAmountText(data),
                                                    ),
                                                    _LabeledValue(
                                                      label: context.localizations.selfieReminderCompanyReviewReason,
                                                      value: (data.reviewNotes ?? '').trim().isEmpty
                                                          ? '-'
                                                          : data.reviewNotes!.trim(),
                                                    ),
                                                    _LabeledValue(
                                                      label: context.localizations.selfieReminderReviewedAt,
                                                      value: _formatListWhen(data.reviewedAt, timezone),
                                                    ),
                                                  ],
                                                  if (isResolvedTab &&
                                                      canRevokeSelfie &&
                                                      canRevokeSelfieDayFinal(data)) ...[
                                                    const Gap(Spacing.small),
                                                    AttendanceApprovalActionButton(
                                                      label: context.localizations.approvalRevokeCurrentFinal
                                                          .toUpperCase(),
                                                      color: context.colorScheme.error,
                                                      onPressed: () => _revokeSelfie(data),
                                                      textStyle: context.textTheme.labelMedium,
                                                    ),
                                                  ],
                                                  if (canReview) ...[
                                                    const Gap(Spacing.small),
                                                    AttendanceApprovalInlineActionButtons(
                                                      onReject: () async {
                                                        final done = await showRejectSelfieReminderDialog(
                                                          context,
                                                          data,
                                                        );
                                                        if (done == true && context.mounted) {
                                                          bloc.add(const RefreshPaginationList());
                                                        }
                                                      },
                                                      onApprove: () async {
                                                        final done = await showAcceptSelfieReminderDialog(
                                                          context,
                                                          data,
                                                        );
                                                        if (done == true && context.mounted) {
                                                          bloc.add(const RefreshPaginationList());
                                                        }
                                                      },
                                                    ),
                                                  ],
                                                ],
                                              ),
                                            ),
                                          ),
                                        );
                                      },
                                      separatorBuilder: (context, index) => const Gap(Spacing.large),
                                    ),
                                  ),
                                  SliverVisibility(
                                    visible: !reachAtEnd && list.isNotEmpty,
                                    sliver: const SliverMainAxisGroup(
                                      slivers: [
                                        SliverPadding(
                                          padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                          sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SliverGap(Spacing.large),
                            ],
                          ),
                        );
                      }
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

String _selfieImageUrl(String? path) {
  final value = path?.trim() ?? '';
  if (value.isEmpty) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  final base = AppEnvironment.fromDartEnvironment().imageBaseUrl;
  return '$base${value.startsWith('/') ? value.substring(1) : value}';
}

String _sentByLabel(MissedSelfieActionModel data, AppLocalizations l10n) {
  final name = data.requestedByUser?.name?.trim() ?? '';
  if (name.isNotEmpty) return name;
  if (data.source == SelfieReminderSource.scheduled) return l10n.selfieReminderSentBySystem;
  return '-';
}

String _decisionLabel(int? decision, AppLocalizations l10n) {
  if (decision == SelfieReminderReviewDecision.accepted) return l10n.approve;
  if (decision == SelfieReminderReviewDecision.rejected) return l10n.reject;
  return '-';
}

String _reviewActionLabel(int? action, AppLocalizations l10n) {
  return switch (action) {
    SelfieReminderReviewAction.absent => l10n.selfieReminderActionAbsent,
    SelfieReminderReviewAction.halfDay => l10n.selfieReminderActionHalfDay,
    SelfieReminderReviewAction.penalty => l10n.selfieReminderActionPenalty,
    _ => '-',
  };
}

String _penaltyAmountText(MissedSelfieActionModel data) {
  final isPenalty =
      data.reviewDecision == SelfieReminderReviewDecision.rejected &&
      data.reviewAction == SelfieReminderReviewAction.penalty;
  if (!isPenalty) return '-';
  final amount = data.penalty?.sitePenaltyAmount ?? data.penalty?.companyPenaltyAmount;
  if (amount == null || amount <= 0) return '-';
  return amount.toStringAsFixed(2);
}

String _formatListWhen(String? raw, String timezone) {
  final value = raw?.trim() ?? '';
  if (value.isEmpty) return '-';
  return DateTime.tryParse(value)?.convertUtcToZone(timezone, 'dd MMM yyyy, HH:mm') ?? '-';
}

// =============================================================================
// Small reusable widgets (file-private)
// =============================================================================

class _SelfieImageIcon extends StatelessWidget {
  const _SelfieImageIcon({required this.imageUrl, required this.tooltip});

  final String imageUrl;
  final String tooltip;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: IconButton(
        tooltip: tooltip,
        visualDensity: VisualDensity.compact,
        padding: EdgeInsets.zero,
        constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
        onPressed: () => _showSelfiePreview(context, imageUrl),
        icon: ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: NetworkImageBuilder(
            imageUrl: imageUrl,
            width: 40,
            height: 40,
            fit: BoxFit.cover,
            placeholderBuilder: (context) => Icon(Icons.image_outlined, color: context.colorScheme.primary),
          ),
        ),
      ),
    );
  }
}

void _showSelfiePreview(BuildContext context, String imageUrl) {
  showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return Dialog(
        insetPadding: const EdgeInsets.all(Spacing.large),
        backgroundColor: Colors.transparent,
        child: Stack(
          alignment: Alignment.center,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.network(
                imageUrl,
                fit: BoxFit.contain,
                errorBuilder: (context, error, stackTrace) => const Padding(
                  padding: EdgeInsets.all(Spacing.xLarge),
                  child: Icon(Icons.broken_image_rounded, size: 48, color: Colors.white),
                ),
              ),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: Material(
                color: Colors.black54,
                shape: const CircleBorder(),
                child: IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: MaterialLocalizations.of(dialogContext).closeButtonTooltip,
                  icon: const Icon(Icons.close, color: Colors.white, size: 22),
                  onPressed: () => Navigator.of(dialogContext).pop(),
                ),
              ),
            ),
          ],
        ),
      );
    },
  );
}

class _ApprovalLine extends StatelessWidget {
  const _ApprovalLine({required this.label, required this.status});

  final String label;
  final int status;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final text = selfieReminderActorStatusLabel(l10n, status);
    final color = selfieReminderActorStatusColor(status);
    return Row(
      children: [
        Expanded(child: Text(label, style: context.textTheme.bodySmall)),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(color: color.applyOpacity(0.15), borderRadius: BorderRadius.circular(16)),
          child: Text(text, style: context.textTheme.labelSmall?.copyWith(color: color)),
        ),
      ],
    );
  }
}

class _LabeledValue extends StatelessWidget {
  const _LabeledValue({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Spacing.xSmall),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: Text(label, style: context.textTheme.bodySmall)),
          const Gap(Spacing.small),
          Flexible(
            child: Text(value, style: context.textTheme.bodyMedium, textAlign: TextAlign.end),
          ),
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

class _IconTextRow extends StatelessWidget {
  const _IconTextRow({required this.icon, required this.text, required this.color, required this.textColor});

  final IconData icon;
  final String text;
  final Color color;
  final Color textColor;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, color: color, size: 16),
        const Gap(Spacing.xSmall),
        Expanded(
          child: Text(
            text,
            style: context.textTheme.bodyMedium?.copyWith(color: textColor),
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}

class MissedSelfieActionItemShimmer extends StatelessWidget {
  const MissedSelfieActionItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const CommonCard(
      child: Padding(
        padding: EdgeInsets.all(Spacing.normal),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [TextShimmer(width: 120), BoxShimmer(width: 60, height: 24, radius: 16)],
            ),
            Gap(Spacing.xSmall),
            Row(children: [IconShimmer(size: 16), Gap(Spacing.xSmall), TextShimmer(width: 150)]),
            Gap(Spacing.xSmall),
            Row(children: [IconShimmer(size: 16), Gap(Spacing.xSmall), TextShimmer(width: 180)]),
            CommonDivider(paddingSize: Spacing.small),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [TextShimmer(width: 50), Gap(Spacing.xSmall), TextShimmer(width: 100)],
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [TextShimmer(width: 50), Gap(Spacing.xSmall), TextShimmer(width: 100)],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
