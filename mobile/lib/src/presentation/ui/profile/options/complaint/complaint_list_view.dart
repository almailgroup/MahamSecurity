import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/logic/complaint_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../data/model/dashboard_summary_model.dart';

class ComplaintListScreen extends StatelessWidget {
  const ComplaintListScreen({super.key, this.initialSite, this.argument});

  final SiteData? initialSite;
  final ComplaintListArgument? argument;

  @override
  Widget build(BuildContext context) {
    final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
    final userType = UserType.fromValue(userData?.userType);
    if (argument == null && initialSite == null && (userType == UserType.company || userType == UserType.companyRole)) {
      return const _CompanyComplaintCategoriesView();
    }
    if (argument == null && initialSite == null && userType == UserType.siteSupervisor) {
      return const _SiteSupervisorComplaintCategoriesView();
    }
    final listArgument = argument ??
        (initialSite != null && (userType == UserType.company || userType == UserType.companyRole)
            ? ComplaintListArgument(
                complainType: ComplainType.siteManagement.type,
                creatorUserType: UserType.siteManagement.value,
              )
            : null);
    return BlocProvider<ComplaintListBloc>(
      create: (context) {
        final bloc = ComplaintListBloc(
          const ComplaintListState(),
          taskRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          userRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          initialSite: initialSite,
          listArgument: listArgument,
        );
        if (userType?.showsSiteFilterInLists ?? false) {
          bloc.add(const GetSiteList());
        }
        return bloc;
      },
      child: const _ComplaintListView(),
    );
  }
}

class _ComplaintListView extends StatefulWidget {
  const _ComplaintListView();

  @override
  State<_ComplaintListView> createState() => _ComplaintListViewState();
}

class _ComplaintListViewState extends State<_ComplaintListView> {
  late final TextEditingController _searchController;
  late final ValueNotifier<bool> isExportingNotifier;

  @override
  void initState() {
    _searchController = TextEditingController();
    isExportingNotifier = ValueNotifier<bool>(false);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
      }
    });
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    isExportingNotifier.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<ComplaintListBloc, List<ComplaintResponseData>>((value) => value.state.data);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<ComplaintListBloc>();
    final loading = context.select<ComplaintListBloc, bool>((value) => value.state.loading);
    final isGuard = userType == UserType.guard;
    final isSiteUser = userType == UserType.siteSupervisor;
    final isSupervisor = userType == UserType.companyRole;
    final showsTypeTabs = (userType?.showsComplaintTypeTabs ?? false) && bloc.listArgument == null;
    final selectedComplainType = bloc.effectiveComplainType;
    final isOwnSiteSupervisorList = isSiteUser && (bloc.listArgument?.isOwnList ?? selectedComplainType == ComplainType.siteSupervisor.type);
    final isSiteSupervisorComplaintTab = isOwnSiteSupervisorList;
    final showSiteFilter =
        (userType?.showsSiteFilterInLists ?? false) &&
        !isGuard &&
        selectedComplainType == ComplainType.siteManagement.type &&
        bloc.initialSite == null;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.complaintList.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.complaintList),
        body: const AccessDeniedView(),
      );
    }

    Widget buildBody() {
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
              if (showsTypeTabs)
                FillTabBar(
                  isScrollable: true,
                  labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                  onTap: (index) {
                    final complainType = switch (index) {
                      0 => ComplainType.siteManagement.type,
                      1 => ComplainType.siteSupervisor.type,
                      _ => ComplainType.guard.type,
                    };
                    final bloc = context.read<ComplaintListBloc>();
                    bloc.add(ChangeComplaintType(complainType));
                    _searchController.text = bloc.search;
                  },
                  tabs: [
                    Tab(
                      child: TabBadgeText(
                        text: localizations.siteComplaint,
                        count: dashboardSummary?.pendingSiteManagementComplaintsCount,
                      ),
                    ),
                    Tab(
                      child: TabBadgeText(
                        text: localizations.siteSupervisorComplaint,
                        count: dashboardSummary?.pendingSiteSupervisorComplaintsCount,
                      ),
                    ),
                    Tab(
                      child: TabBadgeText(
                        text: localizations.employeeComplaint,
                        count: dashboardSummary?.pendingEmployeeComplaints,
                      ),
                    ),
                  ],
                ),
              if (_searchController.text.isNotEmpty || list.isNotEmpty || bloc.isFilterApplied)
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                  child: BlocSelector<ComplaintListBloc, PaginationListState<ComplaintResponseData>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchComplainList(value)),
                        onTapFilter: () async {
                          final result = await filterComplainDialog(
                            context: context,
                            selectStatus: bloc.selectStatus?.getLocalizedValue(),
                            selectSite: bloc.selectSite?.nameWithEmail,
                            siteList: bloc.siteList?.map((element) => element.nameWithEmail).toList() ?? [],
                            showSiteFilter: showSiteFilter,
                            fromDate: bloc.fromDate,
                            toDate: bloc.toDate,
                          );
                          if (result == null) return;
                          if (result['reset'] == true) {
                            _searchController.clear();
                            bloc.add(const ClearComplaintFilters());
                            return;
                          }
                          bloc.add(
                            OnApplyFilterEvent(
                              selectStatus: result['selectStatus'] as String?,
                              selectSite: result['selectSite'] as String?,
                              fromDate: result['fromDate'] as String?,
                              toDate: result['toDate'] as String?,
                            ),
                          );
                        },
                      );
                    },
                  ),
                ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverComplaintList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                final complaint = list[index];
                                final isPendingReview = complaint.reviewStatus == ComplainReviewStatus.pendingReview;
                                final canManageOwnPending =
                                    isPendingReview && (isGuard || (isSiteUser && isSiteSupervisorComplaintTab));
                                final canViewDetails =
                                    !isSupervisor ||
                                    rolePermissionList.contains(RolePermissionEnum.complaintViewDetails.key);
                                final canDelete = canManageOwnPending;
                                return ComplaintListItemView(
                                  data: complaint,
                                  isGuard: isGuard,
                                  showInfoButton: canViewDetails,
                                  showDeleteButton: canDelete,
                                  showEditButton: canManageOwnPending,
                                  onInfoIconTap: !canViewDetails
                                      ? null
                                      : () =>
                                            context.push(
                                              complaintActionPath(context.currentPath, 'complaint-details'),
                                              extra: complaint,
                                            ),
                                  onTapDelete: () => onDeleteComplain(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<ComplaintListBloc>().add(
                                        DeleteComplaintList(complaint.id.toString(), () {
                                          context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                                          showSuccessMessage(
                                            context: context,
                                            content: localizations.complainDeletedSuccessfully,
                                          );
                                        }),
                                      );
                                    },
                                  ),
                                  onUpdateTap: () {
                                    final editArgs = complaint;
                                    context.push(complaintActionPath(context.currentPath, 'add-complaint'), extra: editArgs).then((value) {
                                      if (value != null && context.mounted) {
                                        context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                                        context.read<ComplaintListBloc>().add(const RefreshPaginationList());
                                      }
                                    });
                                  },
                                  onApprovePressed: () {
                                    showApproveComplaintDialog(
                                      context: context,
                                      complaint: complaint,
                                      isReassignFlow: complaint.reviewStatus == ComplainReviewStatus.escalated,
                                    ).then((value) {
                                      if (value == true && context.mounted) {
                                        context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                                        context.read<ComplaintListBloc>().add(const RefreshPaginationList());
                                      }
                                    });
                                  },
                                  onReplyPressed: () {
                                    final editArgs = complaint;
                                    context.push(complaintActionPath(context.currentPath, 'update-complaint'), extra: editArgs).then((
                                      value,
                                    ) {
                                      if (value != null && context.mounted) {
                                        context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                                        context.read<ComplaintListBloc>().add(const RefreshPaginationList());
                                      }
                                    });
                                  },
                                );
                              },
                            ),
                            _buildBottomLoader(list),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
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
      );
    }

    final complaintContent = Scaffold(
      appBar: CustomAppBar(
        title: localizations.complaintList,
        action: [
          BlocBuilder<ComplaintListBloc, PaginationListState<ComplaintResponseData>>(
            builder: (context, state) {
              if (state.data.isEmpty) return const SizedBox.shrink();
              return ExportPopupMenuButton(
                isExportingNotifier: isExportingNotifier,
                onSelected: (value) {
                  bloc.add(
                    ExportComplaintListEvent(
                      exportType: value,
                      onStart: () {
                        if (mounted) isExportingNotifier.value = true;
                      },
                      onStop: () {
                        if (mounted) isExportingNotifier.value = false;
                      },
                      onSuccess: (filePath) => context.showExportSuccess(filePath),
                    ),
                  );
                },
              );
            },
          ),
          const Gap(Spacing.large),
        ],
      ),
      floatingActionButton: (isGuard || (isSiteUser && isSiteSupervisorComplaintTab))
          ? CommonFloatingButton(
              onPressed: () => context.push(complaintActionPath(context.currentPath, 'add-complaint')).then((value) {
                if (value == true && context.mounted) {
                  context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
                  context.read<ComplaintListBloc>().add(const RefreshPaginationList());
                }
              }),
            )
          : null,
      body: SafeArea(top: false, child: buildBody()),
    );

    return showsTypeTabs
        ? DefaultTabController(length: 3, initialIndex: isSiteUser ? 1 : 0, child: complaintContent)
        : complaintContent;
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      separatorBuilder: (context, index) => const Gap(Spacing.large),
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.normal),
      itemCount: 20,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const ComplaintListItemShimmer(),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noComplaintListFound,
      description: l10n.noComplaintListFoundDesc,
    );
  }

  Widget _buildBottomLoader(List<ComplaintResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<ComplaintListBloc, bool>((value) => value.state.reachAtEnd);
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

class _CompanyComplaintCategoriesView extends StatefulWidget {
  const _CompanyComplaintCategoriesView();

  @override
  State<_CompanyComplaintCategoriesView> createState() => _CompanyComplaintCategoriesViewState();
}

class _CompanyComplaintCategoriesViewState extends State<_CompanyComplaintCategoriesView> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
    });
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.fromValue(userData?.userType);
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    if (userType == UserType.companyRole && !rolePermissionList.contains(RolePermissionEnum.complaintList.key)) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.complaintList),
        body: const AccessDeniedView(),
      );
    }

    final categories = <Widget>[
      MenuListWidget(
        showIcon: false,
        title: localizations.employee,
        badgeCount: dashboardSummary?.pendingEmployeeComplaints,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: ComplaintListArgument(complainType: ComplainType.guard.type),
        ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.sitesManagement,
        badgeCount: dashboardSummary?.pendingSiteManagementComplaintsCount,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: ComplaintListArgument(
            complainType: ComplainType.siteManagement.type,
            creatorUserType: UserType.siteManagement.value,
          ),
        ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.siteSupervisor,
        badgeCount: dashboardSummary?.pendingSiteSupervisorComplaintsCount,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: ComplaintListArgument(
            complainType: ComplainType.siteSupervisor.type,
            creatorUserType: UserType.siteSupervisor.value,
          ),
        ),
      ),
    ];

    return Scaffold(
      appBar: CustomAppBar(title: localizations.complaintList),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.normal),
            buildSectionWidget(context: context, title: localizations.complaintList, items: categories),
          ],
        ),
      ),
    );
  }
}

class _SiteSupervisorComplaintCategoriesView extends StatefulWidget {
  const _SiteSupervisorComplaintCategoriesView();

  @override
  State<_SiteSupervisorComplaintCategoriesView> createState() => _SiteSupervisorComplaintCategoriesViewState();
}

class _SiteSupervisorComplaintCategoriesViewState extends State<_SiteSupervisorComplaintCategoriesView> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<DashboardSummaryBloc>().add(const FetchDashboardSummary());
    });
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);
    final categories = <Widget>[
      MenuListWidget(
        showIcon: false,
        title: localizations.siteSupervisor,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: ComplaintListArgument(complainType: ComplainType.siteSupervisor.type, listScope: 'own'),
        ),
      ),
      MenuListWidget(
        showIcon: false,
        title: localizations.employee,
        badgeCount: dashboardSummary?.pendingEmployeeComplaints,
        onTap: () => context.push(
          '${context.currentPath}/list',
          extra: ComplaintListArgument(complainType: ComplainType.guard.type, listScope: 'assigned'),
        ),
      ),
    ];

    return Scaffold(
      appBar: CustomAppBar(title: localizations.complaintList),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.normal),
            buildSectionWidget(context: context, title: localizations.complaintList, items: categories),
          ],
        ),
      ),
    );
  }
}

Future<void> onDeleteComplain(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}
