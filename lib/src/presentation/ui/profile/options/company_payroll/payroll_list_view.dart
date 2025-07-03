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
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/logic/payroll_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/logic/payroll_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../logic/user_profile/user_profile_bloc.dart';

class PayrollListScreen extends StatelessWidget {
  const PayrollListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<PayrollListBloc>(
      create:
          (context) => PayrollListBloc(
            const PayrollListState(),
            userRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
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
  @override
  void initState() {
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<PayrollListBloc, List<PayrollResponseData>>((value) => value.state.data);
    final state = context.read<PayrollListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).payrollList),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.payrollSettingList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<PayrollListBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const PayrollListItemShimmer(),
                  ),
                  onRetry: () => context.read<PayrollListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noPayrollListFound,
                    description: localizations.addPayrollDesc,
                  ),
                ),
              )
              : RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<PayrollListBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<PayrollListBloc>().add(const LoadMorePaginationList()),
                  child: SafeArea(
                    child: CustomScrollView(
                      slivers: [
                        const SliverGap(Spacing.normal),
                        SliverPayrollList(
                          itemCount: list.length,
                          itemBuilder:
                              (context, index) => PayrollListItemView(
                                showReleaseSalaryButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.payrollRelease.key))
                                        : true,
                                showEditButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.payrollSettingUpdate.key))
                                        : true,
                                data: list[index],
                                onEditTap: () => context
                                      .push(
                                        '${context.currentPath}/add-payroll',
                                        extra: list[index].copyWith(moduleType: FormActionType.edit.value),
                                      )
                                      .then((value) {
                                        if (value == true && context.mounted) {
                                          context.read<PayrollListBloc>().add(const RefreshPaginationList());
                                        }
                                      }),
                                onReleaseTap:
                                    () => context.push(
                                      '${context.currentPath}/release-salary',
                                      extra: ReleaseSalaryArgs(guardId: list[index].guard),
                                    ),
                              ),
                        ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.payrollSettingAdd.key))
              ? const SizedBox.shrink()
              : CommonFloatingButton(
                onPressed:
                    () => context
                        .push(
                          '${context.currentPath}/add-payroll',
                          extra: PayrollResponseData(moduleType: FormActionType.add.value),
                        )
                        .then((value) {
                          if (value == true && context.mounted) {
                            context.read<PayrollListBloc>().add(const RefreshPaginationList());
                          }
                        }),
              ),
    );
  }
}
