import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/logic/company_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../presentation.dart';
import 'logic/company_attendance_bloc.dart';
import 'logic/company_attendance_event.dart';

class CompanyAttendanceView extends StatelessWidget {
  const CompanyAttendanceView({super.key, this.initialSite, this.employeesOnly = false});

  final SiteData? initialSite;

  /// When true, the list stays on employees and hides the site-supervisor tab.
  final bool employeesOnly;

  @override
  Widget build(BuildContext context) {
    final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
    final loggedInType = UserType.fromValue(userData?.userType);
    final shouldFetchSiteList = loggedInType?.showsSiteFilterInLists ?? false;
    final showWorkforceTabs =
        loggedInType == UserType.company ||
        loggedInType == UserType.companyRole ||
        loggedInType == UserType.siteManagement;
    final lockToEmployees = employeesOnly || loggedInType == UserType.siteSupervisor;

    return BlocProvider(
      create: (context) {
        final bloc = CompanyAttendanceBloc(
          const CompanyAttendanceState(),
          guardRepository: RepositoryProvider.of(context),
          attendanceRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          userRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          initialSite: initialSite,
          filterByAssigneeType: showWorkforceTabs || lockToEmployees,
          employeesOnly: lockToEmployees,
        );
        if (shouldFetchSiteList) {
          bloc.add(const GetSiteList());
        }
        bloc.add(const GetGuardList());
        return bloc;
      },
      child: const _CompanyAttendanceView(),
    );
  }
}

class _CompanyAttendanceView extends StatefulWidget {
  const _CompanyAttendanceView();

  @override
  State<_CompanyAttendanceView> createState() => _CompanyAttendanceViewState();
}

class _CompanyAttendanceViewState extends State<_CompanyAttendanceView> {
  late final TextEditingController _fromDateController;
  late final TextEditingController _toDateController;
  late final ValueNotifier<bool> isExportingNotifier;
  late DateTime joinDate;

  @override
  void initState() {
    isExportingNotifier = ValueNotifier(false);
    _fromDateController = TextEditingController();
    _toDateController = TextEditingController();
    final userData = DependencyHelper.instance<LocalStorageService>().userData;
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    joinDate = DateTime.parse(userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '');
    super.initState();
  }

  @override
  void dispose() {
    isExportingNotifier.dispose();
    _fromDateController.dispose();
    _toDateController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final list = context.select<CompanyAttendanceBloc, List<AttendanceResponse>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<CompanyAttendanceBloc>();
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.attendanceList.key);
    final loading = context.select<CompanyAttendanceBloc, bool>((value) => value.state.loading);

    Widget buildBody() {
      if (!canView) {
        return const AccessDeniedView();
      }
      final listBody = RefreshIndicator(
        displacement: mediaQueryPadding.top + Spacing.small,
        onRefresh: () {
          bloc.add(const RefreshPaginationList());
          return Future.value();
        },
        child: LoadMoreListener(
          onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
          child: Builder(
            builder: (_) {
              if (loading) {
                return _buildLoadingShimmerList();
              } else if (list.isEmpty) {
                return _buildEmptyPlaceholder(l10n);
              } else {
                return Scrollbar(
                  child: CustomScrollView(
                    slivers: [
                      SliverAttendanceList(
                        itemCount: list.length,
                        itemBuilder: (context, index) => AttendanceOverviewCard(
                          data: list[index],
                          viewInfoOnTap: () => context
                              .push(
                                '${context.currentPath}/view-attendance-info',
                                extra: ViewAttendanceInfoArgs(attendanceResponse: list[index]),
                              )
                              .then((value) {
                                if (value == true && context.mounted) {
                                  context.read<CompanyAttendanceBloc>().add(const RefreshPaginationList());
                                }
                              }),
                        ),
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
      );
      if (!bloc.filterByAssigneeType || bloc.employeesOnly) return listBody;
      return Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, 0),
            child: FillTabBar(
              onTap: (index) {
                final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
                bloc.add(ChangeAttendanceWorkforce(assigneeUserType));
              },
              tabs: [
                Tab(text: l10n.employees),
                Tab(text: l10n.siteSupervisors),
              ],
            ),
          ),
          Expanded(child: listBody),
        ],
      );
    }

    final page = Scaffold(
      appBar: CustomAppBar(
        title: bloc.employeesOnly ? '${l10n.employee} ${l10n.attendance}' : l10n.attendance,
        action: canView
            ? [
                ExportPopupMenuButton(
                  isExportingNotifier: isExportingNotifier,
                  onSelected: (value) {
                    bloc.add(
                      ExportAttendanceListEvent(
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
                ),
                BlocSelector<CompanyAttendanceBloc, PaginationListState<AttendanceResponse>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return GestureDetector(
                      onTap: () async {
                        final result = await showFilterAttendanceDialog(
                          context: context,
                          selectSite: bloc.selectSite,
                          selectGuard: bloc.selectGuard,
                          selectStatus: bloc.selectStatusFilter,
                          siteList: bloc.siteList ?? [],
                          guardList: bloc.guardList ?? [],
                          fromDate: bloc.fromDate,
                          toDate: _toDateController.text,
                          joinDate: joinDate,
                          showSiteFilter: bloc.initialSite == null && (userType?.showsSiteFilterInLists ?? false),
                          hasAppliedFilters: isFilterApplied,
                        );
                        if (result == null) return;
                        if (result.reset) {
                          bloc.add(const ClearAttendanceFilters());
                          return;
                        }
                        bloc.add(
                          OnApplyFilterEvent(
                            fromDate: result.fromDate,
                            toDate: result.toDate,
                            selectSite: result.selectSite,
                            selectGuard: result.selectGuard,
                            selectStatus: result.selectStatus,
                          ),
                        );
                      },
                      child: Badge(
                        isLabelVisible: isFilterApplied,
                        smallSize: 7,
                        backgroundColor: context.colorScheme.error,
                        alignment: const Alignment(1.1, -1.1),
                        child: SvgImageFromAsset.square(
                          SvgIcons.icnFilter,
                          color: isFilterApplied
                              ? context.colorScheme.primary
                              : context.colorScheme.onPrimaryContainer,
                        ),
                      ),
                    );
                  },
                ),
                const Gap(Spacing.small),
              ]
            : [],
      ),
      body: SafeArea(top: false, child: buildBody()),
    );
    if (!bloc.filterByAssigneeType || bloc.employeesOnly) return page;
    return DefaultTabController(length: 2, child: page);
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.all(Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const AttendanceItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noAttendanceListFound,
    );
  }

  Widget _buildBottomLoader(List<AttendanceResponse> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<CompanyAttendanceBloc, bool>((value) => value.state.reachAtEnd);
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
