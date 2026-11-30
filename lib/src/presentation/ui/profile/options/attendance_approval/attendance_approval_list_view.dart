import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/attendance_approval_detail_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/logic/attendance_approval_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_actions.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_filter_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_list_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/revoke_penalty_dialog.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../localization/localization.dart';

class AttendanceApprovalListScreen extends StatelessWidget {
  const AttendanceApprovalListScreen({super.key, this.embedded = false});

  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final content = const _AttendanceApprovalListView();

    if (embedded) {
      return content;
    }

    final loggedInType = UserType.fromValue(
      RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType,
    );
    final showWorkforceTabs =
        loggedInType == UserType.company ||
        loggedInType == UserType.companyRole ||
        loggedInType == UserType.siteManagement ||
        loggedInType == UserType.siteSupervisor;

    return BlocProvider(
      create: (context) => AttendanceApprovalListBloc(
        const AttendanceApprovalListState(),
        repository: RepositoryProvider.of<AttendanceApprovalRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..assigneeUserType = showWorkforceTabs ? UserType.guard.value : null,
      child: content,
    );
  }
}

class _AttendanceApprovalListView extends StatefulWidget {
  const _AttendanceApprovalListView();

  @override
  State<_AttendanceApprovalListView> createState() => _AttendanceApprovalListViewState();
}

class _AttendanceApprovalListViewState extends State<_AttendanceApprovalListView> {
  late final TextEditingController _searchController;

  bool get _embedded {
    final provider = context.findAncestorWidgetOfExactType<AttendanceApprovalListScreen>();
    return provider?.embedded ?? false;
  }

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _openDetail(AttendanceApprovalModel item) async {
    final result = await Navigator.of(context).push<dynamic>(
      MaterialPageRoute<dynamic>(
        builder: (ctx) => BlocProvider.value(
          value: context.read<AttendanceApprovalListBloc>(),
          child: AttendanceApprovalDetailScreen(item: item),
        ),
      ),
    );

    if (!mounted || result == null) return;
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());

    final bloc = context.read<AttendanceApprovalListBloc>();
    if (result is Map<String, dynamic> && result['penaltyRevoked'] == true) {
      bloc.add(
        UpdateAttendanceApprovalItem(
          item.copyWith(
            penaltyRevoked: true,
            penaltyRevokeReason: result['penaltyRevokeReason'] as String?,
            isDayFinalAttendanceAction: false,
          ),
        ),
      );
      return;
    }
    if (bloc.statusFilter == 1) {
      bloc.add(RemoveAttendanceApprovalItem(item.id));
    } else {
      if (result is Map<String, dynamic>) {
        final status = result['status'] as int;
        bloc.add(
          UpdateAttendanceApprovalItem(
            item.copyWith(
              companyStatus: status,
              effectiveStatus: status,
              rejectionReason: result['rejectionReason'] as String?,
              rejectionActionType: result['rejectionActionType'] as int?,
              penaltyAmount: result['penaltyAmount'] as num?,
            ),
          ),
        );
      }
    }
  }

  Future<void> _onApprove(AttendanceApprovalModel item) async {
    final bloc = context.read<AttendanceApprovalListBloc>();
    
    // Fetch full detail data first to get complete shiftContext
    try {
      bloc.loadingHandler.startLoading();
      final detailData = await bloc.repository.getApprovalDetail(
        approvalRequestId: item.id,
      );
      bloc.loadingHandler.stopLoading();
      
      if (!mounted) return;
      
      await AttendanceApprovalActions.showApproveDialog(
        context: context,
        item: item,
        shiftContext: detailData.shiftContext,
        onApprove: () async {
          final success = await bloc.approveItem(item.id);
          if (success && mounted) {
            context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
          }
          return success;
        },
      );
    } catch (error) {
      bloc.loadingHandler.stopLoading();
      if (!mounted) return;
      bloc.handleError(error, StackTrace.current);
    }
  }

  Future<void> _onReject(AttendanceApprovalModel item) async {
    final bloc = context.read<AttendanceApprovalListBloc>();
    
    // Fetch full detail data first to get complete shiftContext
    final detailData = await bloc.getApprovalDetail(item.id);
    if (detailData == null || !mounted) return;

    await AttendanceApprovalActions.showRejectFlow(
      context: context,
      item: item,
      shiftContext: detailData.shiftContext,
      onReject: (result) async {
        final success = await bloc.rejectItem(
          approvalRequestId: item.id,
          rejectionReason: result.rejectionReason,
          rejectionActionType: result.rejectionActionType,
          penaltyAmount: result.penaltyAmount,
          penaltyOptionId: result.penaltyOptionId,
        );
        if (success && mounted) {
          context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
        }
        return success;
      },
    );
  }

  Future<void> _onRevoke(AttendanceApprovalModel item) async {
    final result = await showRevokePenaltyDialog(
      context: context,
      requireAttendanceAction: true,
      previousActionExists: item.hasPreviousDayFinalAction == true,
      previousActionLabel: item.previousDayFinalActionLabel,
      previousRejectionActionType: item.previousDayFinalRejectionActionType,
      previousPenaltyAmount: item.previousDayFinalPenaltyAmount,
    );
    if (result == null || !mounted) return;

    final success = await context.read<AttendanceApprovalListBloc>().revokePenalty(
      approvalRequestId: item.id,
      revokeReason: result.revokeReason,
      attendanceAction: result.attendanceAction,
    );
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: context.localizations.actionRevokedSuccessfully);
    context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<AttendanceApprovalListBloc>();
    final l10n = context.localizations;

    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.attendanceApprovalList.key);
    final canReview = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.attendanceApprovalAdd.key);
    final canRevokePenalty = canReviewPenalties(userType, rolePermissionList);

    if (!canView) {
      return _embedded
          ? const AccessDeniedView()
          : Scaffold(appBar: CustomAppBar(title: l10n.attendanceApproval), body: const AccessDeniedView());
    }

    final loggedInType = userType ??
        UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final showWorkforceTabs =
        !_embedded &&
        (loggedInType == UserType.company ||
            loggedInType == UserType.companyRole ||
            loggedInType == UserType.siteManagement ||
            loggedInType == UserType.siteSupervisor);

    final body = SafeArea(
      top: false,
      child: Column(
        children: [
          if (showWorkforceTabs)
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, 0),
              child: FillTabBar(
                onTap: (index) {
                  final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
                  bloc.applyAssigneeUserType(assigneeUserType);
                },
                tabs: [
                  Tab(
                    child: TabBadgeText(text: l10n.employees, count: dashboardSummary?.pendingApprovals),
                  ),
                  Tab(
                    child: TabBadgeText(
                      text: l10n.siteSupervisors,
                      count: dashboardSummary?.pendingApprovalsSiteSupervisors,
                    ),
                  ),
                ],
              ),
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
            child: BlocSelector<AttendanceApprovalListBloc, AttendanceApprovalListState, bool>(
              selector: (_) => bloc.isFilterApplied,
              builder: (context, isFilterApplied) {
                return SearchTextField(
                  controller: _searchController,
                  hasActiveFilter: bloc.filtersLocked ? false : isFilterApplied,
                  onChanged: (value) => bloc.add(SearchAttendanceApprovalList(value)),
                  onTapFilter: bloc.filtersLocked ? null : () async {
                    final isCompanyView = userType == UserType.company || userType == UserType.companyRole;
                    final result = await showAttendanceApprovalFilterDialog(
                      context: context,
                      selectedType: bloc.typeFilter,
                      selectedSiteStatus: isCompanyView ? bloc.siteStatusFilter : bloc.statusFilter,
                      selectedCompanyStatus: isCompanyView ? bloc.statusFilter : bloc.companyStatusFilter,
                      fromDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.fromDateFilter)),
                      toDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.toDateFilter)),
                      onClearFilter: isFilterApplied
                          ? () => bloc.add(const ClearAttendanceApprovalFilters())
                          : null,
                    );
                    if (result != null) {
                      final typeValue = result['type'] as int?;
                      final siteStatusValue = result['siteStatus'] as int?;
                      final companyStatusValue = result['companyStatus'] as int?;

                      final apiStatus = isCompanyView ? companyStatusValue : siteStatusValue;
                      final apiSiteStatus = isCompanyView ? siteStatusValue : null;
                      final apiCompanyStatus = !isCompanyView ? companyStatusValue : null;

                      bloc.add(
                        ApplyAttendanceApprovalFilter(
                          type: typeValue,
                          status: apiStatus,
                          siteStatus: apiSiteStatus,
                          companyStatus: apiCompanyStatus,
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
          Expanded(
            child: BlocBuilder<AttendanceApprovalListBloc, AttendanceApprovalListState>(
              builder: (context, state) {
                final loading = state.loading;
                final list = state.data;
                final error = state.error;

                if (error != null && list.isEmpty && !loading) {
                  return Center(
                    child: DataErrorView(
                      error: error,
                      onRetry: () => bloc.add(const RefreshPaginationList()),
                    ),
                  );
                }

                return RefreshIndicator(
                  displacement: mediaQueryPadding.top + Spacing.small,
                  onRefresh: () {
                    bloc.add(const RefreshPaginationList());
                    return Future.value();
                  },
                  child: LoadMoreListener(
                    onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                    child: CustomScrollView(
                      slivers: [
                        if (loading && list.isEmpty)
                          SliverList(
                            delegate: SliverChildBuilderDelegate(
                              (context, index) => const Padding(
                                padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
                                child: AttendanceApprovalListItemShimmer(),
                              ),
                              childCount: 5,
                            ),
                          )
                        else if (!loading && list.isEmpty)
                          SliverFillRemaining(
                            child: Center(
                              child: EmptyDataView(
                                icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                                title: l10n.noAttendanceApprovals,
                                description: l10n.noAttendanceApprovalsDesc,
                              ),
                            ),
                          )
                        else ...[
                          SliverSafeArea(
                            top: false,
                            bottom: false,
                            minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                            sliver: SliverList.separated(
                              itemCount: list.length,
                              separatorBuilder: (context, index) => const Gap(Spacing.normal),
                              itemBuilder: (context, index) {
                                return AttendanceApprovalListItem(
                                  item: list[index],
                                  onTap: () => _openDetail(list[index]),
                                  showInlineActions: canReview,
                                  onApprove: canReview ? () => _onApprove(list[index]) : null,
                                  onReject: canReview ? () => _onReject(list[index]) : null,
                                  onRevoke: canRevokePenalty ? () => _onRevoke(list[index]) : null,
                                );
                              },
                            ),
                          ),
                          SliverVisibility(
                            visible: !state.reachAtEnd && list.isNotEmpty,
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
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );

    if (_embedded) {
      return body;
    }

    final page = Scaffold(
      appBar: CustomAppBar(
        title: l10n.attendanceApproval,
      ),
      body: body,
    );
    if (!showWorkforceTabs) return page;
    return DefaultTabController(length: 2, child: page);
  }
}
