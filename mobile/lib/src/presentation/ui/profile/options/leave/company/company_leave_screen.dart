import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/widgets/widgets.dart'
    hide SliverLeaveBalance, StatusContainer;
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/dashboard_summary/dashboard_summary.dart';
import '../../../../../logic/user_profile/user_profile_bloc.dart';

class CompanyLeaveScreen extends StatelessWidget {
  const CompanyLeaveScreen({super.key, this.initialSite, this.embedded = false});

  final SiteData? initialSite;

  /// Hides the page app bar when this list sits under another leave screen.
  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final canView = userType != UserType.companyRole || rolePermissionList.contains(RolePermissionEnum.leaveList.key);
    if (!canView) {
      return Scaffold(
        appBar: embedded ? null : CustomAppBar(title: context.localizations.leaveList),
        body: const SafeArea(top: false, child: AccessDeniedView()),
      );
    }

    return BlocProvider(
      create: (context) {
        final loggedInType = UserType.fromValue(
          RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType,
        );
        final showWorkforceTabs = loggedInType == UserType.company || loggedInType == UserType.companyRole;
        return CompanyLeaveHistoryBloc(
          const CompanyLeaveHistoryState(),
          leaveRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          localStorageService: DependencyHelper.instance.get(),
          initialSite: initialSite,
          filterByAssigneeType: showWorkforceTabs,
        );
      },
      child: _CompanyLeaveScreen(embedded: embedded),
    );
  }
}

class _CompanyLeaveScreen extends StatefulWidget {
  const _CompanyLeaveScreen({required this.embedded});

  final bool embedded;

  @override
  State<_CompanyLeaveScreen> createState() => _CompanyLeaveScreenState();
}

class _CompanyLeaveScreenState extends State<_CompanyLeaveScreen> {
  late final TextEditingController rejectReasonController;
  late final TextEditingController _searchController;
  DateTime joinDate = DateTime.now();
  final userData = DependencyHelper.instance<LocalStorageService>().userData;
  final isExportingNotifier = ValueNotifier<bool>(false);

  @override
  void initState() {
    rejectReasonController = TextEditingController();
    _searchController = TextEditingController();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    final rawDate = userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd');
    joinDate = DateTime.tryParse(rawDate ?? '') ?? DateTime.now();
    super.initState();
  }

  @override
  void dispose() {
    isExportingNotifier.dispose();
    rejectReasonController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<CompanyLeaveHistoryBloc, List<LeaveResponseData>>((value) => value.state.data);
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<CompanyLeaveHistoryBloc>();
    final showWorkforceTabs = bloc.filterByAssigneeType;
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leaveList.key);

    Widget buildBody() {
      if (!canView) {
        return const AccessDeniedView();
      }
      return RefreshIndicator(
        displacement: mediaQueryPadding.top + Spacing.small,
        onRefresh: () {
          bloc.add(const RefreshPaginationList());
          return Future.value();
        },
        child: LoadMoreListener(
          onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
          child: Column(
            children: [
              if (showWorkforceTabs)
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, 0),
                  child: FillTabBar(
                    onTap: (index) {
                      final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
                      bloc.add(ChangeLeaveWorkforceTab(assigneeUserType));
                    },
                    tabs: [
                      Tab(
                        child: TabBadgeText(
                          text: localizations.employees,
                          count: dashboardSummary?.pendingLeaveRequests,
                        ),
                      ),
                      Tab(
                        child: TabBadgeText(
                          text: localizations.siteSupervisors,
                          count: dashboardSummary?.pendingLeaveRequestsSiteSupervisors,
                        ),
                      ),
                    ],
                  ),
                ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                child: BlocSelector<CompanyLeaveHistoryBloc, PaginationListState<LeaveResponseData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchLeaveList(value)),
                      onTapFilter: () async {
                        final result = await filterLeaveDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue().toLowerCase().capitalize,
                          fromDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.fromDate)),
                          toDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.toDate)),
                          joinDate: joinDate,
                          selectLeaveType: bloc.selectLeaveType?.getLocalizedValue(),
                          onClearFilter: isFilterApplied
                              ? () => context.read<CompanyLeaveHistoryBloc>().add(const ClearLeaveFilters())
                              : null,
                        );
                        if (result == null) return;
                        bloc.add(
                          OnApplyFilterEvent(
                            selectStatus: result['selectStatus'],
                            selectLeaveType: result['selectLeaveType'],
                            startDate: result['startDate'],
                            endDate: result['endDate'],
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
              Expanded(
                child: EmptyStateView<CompanyLeaveHistoryBloc>(
                  loadingWidget: _buildLoadingShimmerList(),
                  onRetry: () => bloc.add(const RefreshPaginationList()),
                  placeholder: list.isEmpty
                      ? _buildEmptyPlaceholder(localizations)
                      : Scrollbar(
                          child: CustomScrollView(
                            slivers: [
                              SliverLeaveBalance(
                                leaves: list,
                                onLeaveTap: (leave) {
                                  if (isSupervisor
                                      ? rolePermissionList.contains(RolePermissionEnum.leaveView.key)
                                      : true) {
                                    context
                                        .push('${context.currentPath}/leave-details', extra: leave.id ?? '')
                                        .then((value) {
                                          if (value == true && context.mounted) {
                                            context.read<CompanyLeaveHistoryBloc>().add(
                                              const RefreshPaginationList(),
                                            );
                                          }
                                        });
                                  }
                                },
                                onTapReject: (leave) {
                                  rejectReasonController.clear();
                                  onRejectLeave(
                                    context,
                                    onTap: () {
                                      if (rejectReasonController.text.isEmpty) {
                                        showErrorMessage(
                                          context: context,
                                          content: localizations.rejectReasonCannotBeEmpty,
                                        );
                                      } else {
                                        context.pop();
                                        context.read<CompanyLeaveHistoryBloc>().add(
                                          RejectLeave(leave.id ?? '', rejectReasonController.text.trim()),
                                        );
                                      }
                                    },
                                    reasonTextField: InputFieldDecoration(
                                      labelText: localizations.rejectReason,
                                      child: CommonTextField(
                                        controller: rejectReasonController,
                                        textInputAction: TextInputAction.done,
                                      ),
                                    ),
                                  );
                                },
                                onTapApprove: (leave) {
                                  onApproveLeave(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<CompanyLeaveHistoryBloc>().add(ApproveLeave(leave.id ?? ''));
                                    },
                                  );
                                },
                                onTapCancel: (leave) {
                                  onCancelLeave(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<CompanyLeaveHistoryBloc>().add(CancelCompanyLeave(leave.id ?? ''));
                                    },
                                  );
                                },
                              ),
                              _buildBottomLoader(list),
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                            ],
                          ),
                        ),
                ),
              ),
            ],
          ),
        ),
      );
    }

    final exportAction = BlocBuilder<CompanyLeaveHistoryBloc, PaginationListState<LeaveResponseData>>(
      builder: (context, state) {
        if (state.data.isEmpty) return const SizedBox.shrink();
        return ExportPopupMenuButton(
          isExportingNotifier: isExportingNotifier,
          onSelected: (exportType) {
            context.read<CompanyLeaveHistoryBloc>().add(
              ExportLeaveListEvent(
                exportType: exportType,
                onStart: () => isExportingNotifier.value = true,
                onStop: () {
                  if (context.mounted) {
                    isExportingNotifier.value = false;
                  }
                },
                onSuccess: (filePath) => context.showExportSuccess(filePath),
              ),
            );
          },
        );
      },
    );
    final page = Scaffold(
      appBar: widget.embedded
          ? null
          : CustomAppBar(
              title: localizations.leaveList,
              action: [if (canView) exportAction],
            ),
      body: SafeArea(
        top: false,
        child: widget.embedded
            ? Column(
                children: [
                  if (canView) Align(alignment: AlignmentDirectional.centerEnd, child: exportAction),
                  Expanded(child: buildBody()),
                ],
              )
            : buildBody(),
      ),
      floatingActionButton:
          isSupervisor &&
              (!(rolePermissionList.contains(RolePermissionEnum.leaveAdd.key)) ||
                  !(rolePermissionList.contains(RolePermissionEnum.leaveList.key)))
          ? null
          : CommonFloatingButton(
              onPressed: () {
                context
                    .push(
                      '${context.currentPath}/apply-leave',
                      extra: LeaveResponseData(
                        moduleType: FormActionType.add.value,
                        assigneeUserType: showWorkforceTabs
                            ? bloc.assigneeUserType
                            : userType == UserType.siteSupervisor
                            ? UserType.guard.value
                            : null,
                      ),
                    )
                    .then((value) {
                      if (value == true && context.mounted) {
                        context.read<CompanyLeaveHistoryBloc>().add(const RefreshPaginationList());
                      }
                    });
              },
            ),
    );
    if (!showWorkforceTabs) return page;
    return DefaultTabController(length: 2, child: page);
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const CompanyLeaveItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noLeaveListFound,
      description: l10n.addLeaveUsingTheBottomRightButton,
    );
  }

  Widget _buildBottomLoader(List<LeaveResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<CompanyLeaveHistoryBloc, bool>((value) => value.state.reachAtEnd);
        final showLoaderMore = !reachAtEnd && list.isNotEmpty;
        return SliverVisibility(
          visible: showLoaderMore,
          sliver: const SliverMainAxisGroup(
            slivers: [
              SliverPadding(
                padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
              ),
            ],
          ),
        );
      },
    );
  }
}
