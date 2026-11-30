import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/logic/payroll_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/logic/payroll_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/manage_payslips_args.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/payroll_list_event.dart';

class PayrollListScreen extends StatelessWidget {
  const PayrollListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final loggedInType = UserType.fromValue(RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType);
    final showWorkforceTabs =
        loggedInType == UserType.company ||
        loggedInType == UserType.companyRole ||
        loggedInType == UserType.siteManagement;

    return BlocProvider<PayrollListBloc>(
      create: (context) => PayrollListBloc(
        const PayrollListState(),
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        filterByAssigneeType: showWorkforceTabs,
      ),
      child: const _PayrollListView(),
    );
  }
}

class _PayrollListView extends StatefulWidget {
  const _PayrollListView();

  @override
  State<_PayrollListView> createState() => _PayrollListViewState();
}

class _PayrollListViewState extends State<_PayrollListView> with TickerProviderStateMixin {
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<PayrollListBloc, List<PayrollResponseData>>((value) => value.state.data);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<PayrollListBloc>();
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final showWorkforceTabs = bloc.filterByAssigneeType;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.payrollSettingList.key);
    final canAdd =
        {UserType.company, UserType.companyRole}.contains(userType) &&
        (!isSupervisor ||
            (rolePermissionList.contains(RolePermissionEnum.payrollSettingAdd.key) &&
                rolePermissionList.contains(RolePermissionEnum.payrollSettingList.key)));
    final canViewHistory =
        !isSupervisor || rolePermissionList.contains(RolePermissionEnum.payrollSettingHistoryList.key);
    final loading = context.select<PayrollListBloc, bool>((value) => value.state.loading);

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
                      if (bloc.assigneeUserType == assigneeUserType) return;
                      _searchController.clear();
                      bloc.add(ChangePayrollWorkforceTab(assigneeUserType));
                    },
                    tabs: [
                      Tab(text: localizations.employees),
                      Tab(text: localizations.siteSupervisors),
                    ],
                  ),
                ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                child: SearchTextField(
                  controller: _searchController,
                  onChanged: (value) => bloc.add(SearchPayrollList(value)),
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading && list.isEmpty) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverPayrollList(
                              itemCount: list.length,
                              itemBuilder: (context, index) => PayrollListItemView(
                                showReleaseSalaryButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.payrollSummary.key))
                                    : true,
                                showEditButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.payrollSettingUpdate.key))
                                    : true,
                                data: list[index],
                                onTapHistory: canViewHistory
                                    ? () => context.push(
                                          '${context.currentPath}/payroll-guard-detail',
                                          extra: list[index].guard,
                                        )
                                    : null,
                                onEditTap: () => context
                                    .push(
                                      '${context.currentPath}/add-payroll',
                                      extra: list[index].copyWith(
                                        moduleType: FormActionType.edit.value,
                                        employeeUserType:
                                            list[index].employeeUserType ??
                                            (showWorkforceTabs ? bloc.assigneeUserType : UserType.guard.value),
                                      ),
                                    )
                                    .then((value) {
                                      if (value == true && context.mounted) {
                                        context.read<PayrollListBloc>().add(const RefreshPaginationList());
                                      }
                                    }),
                                onReleaseTap: () => context.push(
                                  '${context.currentPath}/release-salary',
                                  extra: ReleaseSalaryArgs(
                                    guardId: list[index].guard,
                                    assigneeUserType: showWorkforceTabs ? bloc.assigneeUserType : UserType.guard.value,
                                  ),
                                ),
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
            ],
          ),
        ),
      );
    }

    final page = Scaffold(
      appBar: CustomAppBar(
        title: AppLocalizations.of(context).payrollList,
        action: [
          if ({UserType.company, UserType.companyRole}.contains(userType)) ...[
            if (isSupervisor
                ? (rolePermissionList.contains(RolePermissionEnum.payrollRelease.key) &&
                      rolePermissionList.contains(RolePermissionEnum.payrollSettingList.key))
                : true) ...[
              const Gap(Spacing.large),
              IconButton(
                onPressed: () => context.push(
                  '${context.currentPath}/manage-payslips',
                  extra: ManagePayslipsArgs(
                    assigneeUserType: showWorkforceTabs ? bloc.assigneeUserType : null,
                  ),
                ),
                icon: Container(
                  padding: PaddingValue.xSmall,
                  decoration: BoxDecoration(
                    borderRadius: ShapeBorderRadius.medium,
                    color: context.colorScheme.surface,
                    border: Border.all(color: context.colorScheme.onSurface),
                  ),
                  child: Icon(Icons.subject, color: context.colorScheme.onSurface),
                ),
              ),
              const Gap(Spacing.medium),
            ],
          ],
        ],
      ),
      body: SafeArea(top: false, child: buildBody()),
      /*floatingActionButton: canAdd
          ? CommonFloatingButton(
              onPressed: () {
                context
                    .push(
                      '${context.currentPath}/add-payroll',
                      extra: PayrollResponseData(
                        moduleType: FormActionType.add.value,
                        employeeUserType: showWorkforceTabs ? bloc.assigneeUserType : UserType.guard.value,
                      ),
                    )
                    .then((value) {
                      if (value == true && context.mounted) {
                        context.read<PayrollListBloc>().add(const RefreshPaginationList());
                      }
                    });
              },
            )
          : null,*/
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
      itemBuilder: (c, _) => const PayrollListItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noPayrollListFound,
      description: l10n.addPayrollDesc,
    );
  }

  Widget _buildBottomLoader(List<PayrollResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<PayrollListBloc, bool>((value) => value.state.reachAtEnd);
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
